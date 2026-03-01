/**
 * ============================================
 * Three.js 鸟群模拟（GPU 计算版本）- React 版本
 * ============================================
 * 
 * 功能说明：
 * 1. 使用 GPUComputationRenderer 在 GPU 上计算鸟群行为
 * 2. 模拟鸟群行为（分离、对齐、凝聚）
 * 3. 鼠标作为捕食者影响鸟群
 * 4. 使用自定义几何体和着色器渲染鸟类
 * 
 * 核心知识点详解：
 * 
 * 1. GPU 计算（GPGPU）
 *    - 使用 GPUComputationRenderer 在 GPU 上并行计算
 *    - 将位置和速度存储在纹理中
 *    - 使用片段着色器更新位置和速度
 *    - 性能极佳，适合大量个体（1024+）
 * 
 * 2. 纹理存储
 *    - texturePosition: 存储每只鸟的位置 (x, y, z, phase)
 *    - textureVelocity: 存储每只鸟的速度 (x, y, z, w)
 *    - 使用 32x32 纹理存储 1024 只鸟的数据
 * 
 * 3. 计算着色器
 *    - fragmentShaderPosition: 更新位置 = position + velocity * delta * 15
 *    - fragmentShaderVelocity: 更新速度（包含 Boids 算法）
 * 
 * 4. 渲染着色器
 *    - birdVS: 顶点着色器，从纹理读取位置和速度，计算鸟的变换
 *    - birdFS: 片段着色器，根据深度计算颜色
 */
import { useRef, useEffect, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { GPUComputationRenderer } from 'three/examples/jsm/misc/GPUComputationRenderer.js'

// 配置常量
const WIDTH = 32
const BIRDS = WIDTH * WIDTH  // 1024 只鸟
const BOUNDS = 800
const BOUNDS_HALF = BOUNDS / 2

// 位置更新着色器：在 GPU 上更新每只鸟的位置
const fragmentShaderPosition = `
  uniform float time;      // 当前时间
  uniform float delta;     // 时间间隔

  void main() {
    // 获取当前像素对应的鸟的纹理坐标
    vec2 uv = gl_FragCoord.xy / resolution.xy;
    
    // 从纹理读取当前位置和速度
    vec4 tmpPos = texture2D( texturePosition, uv );
    vec3 position = tmpPos.xyz;  // 位置 (x, y, z)
    vec3 velocity = texture2D( textureVelocity, uv ).xyz;  // 速度
    float phase = tmpPos.w;  // 相位（用于翅膀扇动）

    // 更新相位：根据速度计算翅膀扇动频率
    phase = mod( ( phase + delta +
      length( velocity.xz ) * delta * 3. +
      max( velocity.y, 0.0 ) * delta * 6. ), 62.83 );

    // 更新位置：position = position + velocity * delta * 15
    gl_FragColor = vec4( position + velocity * delta * 15. , phase );
  }
`

// 速度更新着色器：实现 Boids 算法，计算每只鸟的新速度
const fragmentShaderVelocity = `
  uniform float time;
  uniform float testing;
  uniform float delta;                    // 时间间隔
  uniform float separationDistance;      // 分离距离
  uniform float alignmentDistance;       // 对齐距离
  uniform float cohesionDistance;        // 凝聚距离
  uniform float freedomFactor;
  uniform vec3 predator;                 // 捕食者位置（鼠标）

  const float width = resolution.x;
  const float height = resolution.y;

  const float PI = 3.141592653589793;
  const float PI_2 = PI * 2.0;

  float zoneRadius = 40.0;
  float zoneRadiusSquared = 1600.0;

  float separationThresh = 0.45;
  float alignmentThresh = 0.65;

  const float UPPER_BOUNDS = ${BOUNDS.toFixed(2)};
  const float LOWER_BOUNDS = -UPPER_BOUNDS;

  const float SPEED_LIMIT = 9.0;

  float rand( vec2 co ){
    return fract( sin( dot( co.xy, vec2(12.9898,78.233) ) ) * 43758.5453 );
  }

  void main() {
    // 计算影响区域半径和阈值
    zoneRadius = separationDistance + alignmentDistance + cohesionDistance;
    separationThresh = separationDistance / zoneRadius;  // 分离阈值
    alignmentThresh = ( separationDistance + alignmentDistance ) / zoneRadius;  // 对齐阈值
    zoneRadiusSquared = zoneRadius * zoneRadius;

    // 获取当前鸟的位置和速度
    vec2 uv = gl_FragCoord.xy / resolution.xy;
    vec3 birdPosition, birdVelocity;
    vec3 selfPosition = texture2D( texturePosition, uv ).xyz;  // 自己的位置
    vec3 selfVelocity = texture2D( textureVelocity, uv ).xyz;   // 自己的速度

    float dist;
    vec3 dir;
    float distSquared;

    float separationSquared = separationDistance * separationDistance;
    float cohesionSquared = cohesionDistance * cohesionDistance;

    float f;
    float percent;

    vec3 velocity = selfVelocity;  // 从当前速度开始
    float limit = SPEED_LIMIT;

    // 1. 逃离捕食者（鼠标位置）
    dir = predator * UPPER_BOUNDS - selfPosition;
    dir.z = 0.;  // 只在 X-Y 平面
    dist = length( dir );
    distSquared = dist * dist;
    float preyRadius = 150.0;
    float preyRadiusSq = preyRadius * preyRadius;

    if ( dist < preyRadius ) {
      // 距离越近，逃离速度越快
      f = ( distSquared / preyRadiusSq - 1.0 ) * delta * 100.;
      velocity += normalize( dir ) * f;
      limit += 5.0;  // 逃离时允许更快速度
    }

    // 2. 向中心吸引（防止鸟群飞散）
    vec3 central = vec3( 0., 0., 0. );
    dir = selfPosition - central;
    dist = length( dir );
    dir.y *= 2.5;  // Y 方向吸引力更强
    velocity -= normalize( dir ) * delta * 5.;

    // 3. Boids 算法：遍历所有其他鸟，计算群体行为
    for ( float y = 0.0; y < height; y++ ) {
      for ( float x = 0.0; x < width; x++ ) {
        // 获取其他鸟的位置
        vec2 ref = vec2( x + 0.5, y + 0.5 ) / resolution.xy;
        birdPosition = texture2D( texturePosition, ref ).xyz;

        // 计算距离
        dir = birdPosition - selfPosition;
        dist = length( dir );
        if ( dist < 0.0001 ) continue;  // 跳过自己
        distSquared = dist * dist;
        if ( distSquared > zoneRadiusSquared ) continue;  // 超出影响范围

        percent = distSquared / zoneRadiusSquared;  // 距离百分比

        if ( percent < separationThresh ) {
          // 分离规则：距离太近，远离
          f = ( separationThresh / percent - 1.0 ) * delta;
          velocity -= normalize( dir ) * f;
        } else if ( percent < alignmentThresh ) {
          // 对齐规则：中等距离，与邻近个体保持相同方向
          float threshDelta = alignmentThresh - separationThresh;
          float adjustedPercent = ( percent - separationThresh ) / threshDelta;
          birdVelocity = texture2D( textureVelocity, ref ).xyz;
          f = ( 0.5 - cos( adjustedPercent * PI_2 ) * 0.5 + 0.5 ) * delta;
          velocity += normalize( birdVelocity ) * f;
        } else {
          // 凝聚规则：距离较远，向邻近个体中心移动
          float threshDelta = 1.0 - alignmentThresh;
          float adjustedPercent;
          if( threshDelta == 0. ) adjustedPercent = 1.;
          else adjustedPercent = ( percent - alignmentThresh ) / threshDelta;
          f = ( 0.5 - ( cos( adjustedPercent * PI_2 ) * -0.5 + 0.5 ) ) * delta;
          velocity += normalize( dir ) * f;
        }
      }
    }

    // 4. 速度限制：防止速度过大
    if ( length( velocity ) > limit ) {
      velocity = normalize( velocity ) * limit;
    }

    gl_FragColor = vec4( velocity, 1.0 );
  }
`

// 鸟的顶点着色器：从纹理读取位置和速度，计算每只鸟的最终位置和朝向
const birdVS = `
  attribute vec2 reference;      // 纹理坐标（用于查找对应的鸟数据）
  attribute float birdVertex;     // 顶点索引（用于识别翅膀顶点）
  attribute vec3 birdColor;        // 顶点颜色

  uniform sampler2D texturePosition;  // 位置纹理
  uniform sampler2D textureVelocity;  // 速度纹理
  uniform float time;

  varying vec4 vColor;
  varying float z;                // 深度值（用于片段着色器）

  void main() {
    // 从纹理读取这只鸟的位置和速度
    vec4 tmpPos = texture2D( texturePosition, reference );
    vec3 pos = tmpPos.xyz;  // 位置
    vec3 velocity = normalize(texture2D( textureVelocity, reference ).xyz);  // 速度方向
    float phase = tmpPos.w;  // 相位（翅膀扇动）

    vec3 newPosition = position;  // 初始位置（相对于鸟的局部坐标系）

    // 翅膀扇动动画：特定顶点（翅膀）根据相位上下移动
    if ( birdVertex == 4.0 || birdVertex == 7.0 ) {
      newPosition.y = sin( phase ) * 5.;
    }

    // 应用模型矩阵变换
    newPosition = mat3( modelMatrix ) * newPosition;

    // 计算旋转矩阵：使鸟朝向速度方向
    velocity.z *= -1.;  // 翻转 Z 轴
    float xz = length( velocity.xz );
    float xyz = 1.;
    float x = sqrt( 1. - velocity.y * velocity.y );

    // 计算 Y 轴旋转（偏航角）
    float cosry = velocity.x / xz;
    float sinry = velocity.z / xz;

    // 计算 Z 轴旋转（俯仰角）
    float cosrz = x / xyz;
    float sinrz = velocity.y / xyz;

    // 构建旋转矩阵
    mat3 maty = mat3(  // Y 轴旋转矩阵
      cosry, 0, -sinry,
      0    , 1, 0     ,
      sinry, 0, cosry
    );

    mat3 matz = mat3(  // Z 轴旋转矩阵
      cosrz , sinrz, 0,
      -sinrz, cosrz, 0,
      0     , 0    , 1
    );

    // 应用旋转并移动到世界位置
    newPosition = maty * matz * newPosition;
    newPosition += pos;

    z = newPosition.z;  // 保存深度值
    vColor = vec4( birdColor, 1.0 );
    gl_Position = projectionMatrix * viewMatrix * vec4( newPosition, 1.0 );
  }
`

// 鸟的片段着色器：根据深度计算颜色（距离越近越亮）
const birdFS = `
  varying vec4 vColor;
  varying float z;        // 深度值
  uniform vec3 color;

  void main() {
    // 根据深度计算灰度值：距离越近（z 越小）越亮
    float z2 = 0.2 + ( 1000. - z ) / 1000. * vColor.x;
    gl_FragColor = vec4( z2, z2, z2, 1. );  // 灰度输出
  }
`

// 自定义鸟几何体：每只鸟由 3 个三角形组成（身体 + 两个翅膀）
class BirdGeometry extends THREE.BufferGeometry {
  constructor() {
    super()

    const trianglesPerBird = 3  // 每只鸟 3 个三角形
    const triangles = BIRDS * trianglesPerBird
    const points = triangles * 3  // 总顶点数

    // 创建顶点属性
    const vertices = new THREE.BufferAttribute(new Float32Array(points * 3), 3)  // 位置
    const birdColors = new THREE.BufferAttribute(new Float32Array(points * 3), 3)  // 颜色
    const references = new THREE.BufferAttribute(new Float32Array(points * 2), 2)  // 纹理坐标（用于查找鸟数据）
    const birdVertex = new THREE.BufferAttribute(new Float32Array(points), 1)  // 顶点索引

    this.setAttribute('position', vertices)
    this.setAttribute('birdColor', birdColors)
    this.setAttribute('reference', references)
    this.setAttribute('birdVertex', birdVertex)

    let v = 0

    // 辅助函数：添加顶点
    function verts_push(...args: number[]) {
      for (let i = 0; i < args.length; i++) {
        vertices.array[v++] = args[i]
      }
    }

    const wingsSpan = 20  // 翅膀跨度

    // 为每只鸟创建几何形状
    for (let f = 0; f < BIRDS; f++) {
      // 身体三角形（3 个顶点）
      verts_push(0, -0, -20, 0, 4, -20, 0, 0, 30)

      // 左翅膀三角形
      verts_push(0, 0, -15, -wingsSpan, 0, 0, 0, 0, 15)

      // 右翅膀三角形
      verts_push(0, 0, 15, wingsSpan, 0, 0, 0, 0, -15)
    }

    // 为每个顶点设置属性
    for (let v = 0; v < triangles * 3; v++) {
      const triangleIndex = ~~(v / 3)
      const birdIndex = ~~(triangleIndex / trianglesPerBird)
      
      // 计算这只鸟在纹理中的坐标（用于查找对应的位置和速度数据）
      const x = (birdIndex % WIDTH) / WIDTH
      const y = ~~(birdIndex / WIDTH) / WIDTH

      // 设置颜色（每只鸟略有不同）
      const c = new THREE.Color(0x666666 + ~~(v / 9) / BIRDS * 0x666666)
      birdColors.array[v * 3 + 0] = c.r
      birdColors.array[v * 3 + 1] = c.g
      birdColors.array[v * 3 + 2] = c.b

      // 设置纹理坐标（用于在着色器中查找对应的鸟数据）
      references.array[v * 2] = x
      references.array[v * 2 + 1] = y

      // 设置顶点索引（用于识别翅膀顶点，实现扇动动画）
      birdVertex.array[v] = v % 9
    }

    this.scale(0.2, 0.2, 0.2)  // 缩小到合适尺寸
  }
}

function FlockingBirds() {
  const { gl, camera } = useThree()
  const meshRef = useRef<THREE.Mesh>(null)
  const gpuComputeRef = useRef<GPUComputationRenderer | null>(null)
  const velocityVariableRef = useRef<any>(null)  // 速度计算变量
  const positionVariableRef = useRef<any>(null)   // 位置计算变量
  const positionUniformsRef = useRef<any>(null)   // 位置着色器的 uniform
  const velocityUniformsRef = useRef<any>(null)   // 速度着色器的 uniform
  const birdUniformsRef = useRef<any>(null)        // 渲染着色器的 uniform
  const geometryRef = useRef<BirdGeometry | null>(null)
  const materialRef = useRef<THREE.ShaderMaterial | null>(null)
  const [mouse, setMouse] = useState({ x: 0, y: 0 })  // 鼠标位置
  const lastTimeRef = useRef(performance.now())

  // 初始化相机位置
  useEffect(() => {
    camera.position.z = 350
    camera.lookAt(0, 0, 0)
  }, [camera])

  // 初始化 GPU 计算渲染器
  useEffect(() => {
    // 创建 GPU 计算渲染器（32x32 纹理，存储 1024 只鸟的数据）
    const gpuCompute = new GPUComputationRenderer(WIDTH, WIDTH, gl)
    gpuComputeRef.current = gpuCompute

    // 创建位置纹理（存储每只鸟的位置和相位）
    const dtPosition = gpuCompute.createTexture()
    fillPositionTexture(dtPosition)

    // 创建速度纹理（存储每只鸟的速度）
    const dtVelocity = gpuCompute.createTexture()
    fillVelocityTexture(dtVelocity)

    // 添加计算变量：速度更新
    const velocityVariable = gpuCompute.addVariable('textureVelocity', fragmentShaderVelocity, dtVelocity)
    // 添加计算变量：位置更新
    const positionVariable = gpuCompute.addVariable('texturePosition', fragmentShaderPosition, dtPosition)

    // 设置依赖关系：速度依赖位置和速度，位置依赖位置和速度
    gpuCompute.setVariableDependencies(velocityVariable, [positionVariable, velocityVariable])
    gpuCompute.setVariableDependencies(positionVariable, [positionVariable, velocityVariable])

    // 获取着色器的 uniform 对象
    const positionUniforms = positionVariable.material.uniforms
    const velocityUniforms = velocityVariable.material.uniforms

    // 初始化位置着色器的 uniform
    positionUniforms['time'] = { value: 0.0 }
    positionUniforms['delta'] = { value: 0.0 }
    
    // 初始化速度着色器的 uniform
    velocityUniforms['time'] = { value: 1.0 }
    velocityUniforms['delta'] = { value: 0.0 }
    velocityUniforms['testing'] = { value: 1.0 }
    velocityUniforms['separationDistance'] = { value: 20.0 }  // 分离距离
    velocityUniforms['alignmentDistance'] = { value: 20.0 }   // 对齐距离
    velocityUniforms['cohesionDistance'] = { value: 20.0 }    // 凝聚距离
    velocityUniforms['freedomFactor'] = { value: 0.75 }
    velocityUniforms['predator'] = { value: new THREE.Vector3() }  // 捕食者位置
    velocityVariable.material.defines.BOUNDS = BOUNDS.toFixed(2)  // 边界值

    // 设置纹理包装模式
    velocityVariable.wrapS = THREE.RepeatWrapping
    velocityVariable.wrapT = THREE.RepeatWrapping
    positionVariable.wrapS = THREE.RepeatWrapping
    positionVariable.wrapT = THREE.RepeatWrapping

    // 初始化 GPU 计算渲染器
    const error = gpuCompute.init()
    if (error !== null) {
      console.error('GPUComputationRenderer init error:', error)
    }

    // 保存引用，供后续使用
    velocityVariableRef.current = velocityVariable
    positionVariableRef.current = positionVariable
    positionUniformsRef.current = positionUniforms
    velocityUniformsRef.current = velocityUniforms

    // 创建渲染着色器的 uniform（用于渲染鸟的网格）
    const birdUniforms = {
      color: { value: new THREE.Color(0xff2200) },
      texturePosition: { value: null },   // 将在每帧更新
      textureVelocity: { value: null },    // 将在每帧更新
      time: { value: 1.0 },
      delta: { value: 0.0 },
    }
    birdUniformsRef.current = birdUniforms

    // 创建几何体和材质
    const geometry = new BirdGeometry()
    const material = new THREE.ShaderMaterial({
      uniforms: birdUniforms,
      vertexShader: birdVS,      // 顶点着色器
      fragmentShader: birdFS,    // 片段着色器
      side: THREE.DoubleSide,    // 双面渲染
    })

    geometryRef.current = geometry
    materialRef.current = material

    return () => {
      geometry.dispose()
      material.dispose()
      dtPosition.dispose()
      dtVelocity.dispose()
    }
  }, [gl])

  // 处理鼠标移动：将鼠标位置转换为捕食者位置
  useEffect(() => {
    const handlePointerMove = (event: PointerEvent) => {
      if (event.isPrimary === false) return
      const windowHalfX = window.innerWidth / 2
      const windowHalfY = window.innerHeight / 2
      setMouse({
        x: event.clientX - windowHalfX,   // 相对于屏幕中心的 X 偏移
        y: event.clientY - windowHalfY,   // 相对于屏幕中心的 Y 偏移
      })
    }

    window.addEventListener('pointermove', handlePointerMove)
    return () => window.removeEventListener('pointermove', handlePointerMove)
  }, [])

  // 动画循环：每帧更新位置和速度
  useFrame(() => {
    const gpuCompute = gpuComputeRef.current
    if (!gpuCompute || !meshRef.current) return

    // 计算时间间隔
    const now = performance.now()
    let delta = (now - lastTimeRef.current) / 1000
    if (delta > 1) delta = 1  // 限制最大 delta，防止卡顿
    lastTimeRef.current = now

    const positionUniforms = positionUniformsRef.current
    const velocityUniforms = velocityUniformsRef.current
    const birdUniforms = birdUniformsRef.current

    if (!positionUniforms || !velocityUniforms || !birdUniforms) return

    // 更新所有着色器的 uniform
    positionUniforms['time'].value = now
    positionUniforms['delta'].value = delta
    velocityUniforms['time'].value = now
    velocityUniforms['delta'].value = delta
    birdUniforms['time'].value = now
    birdUniforms['delta'].value = delta

    // 更新捕食者位置（鼠标位置）
    const windowHalfX = window.innerWidth / 2
    const windowHalfY = window.innerHeight / 2
    velocityUniforms['predator'].value.set(
      0.5 * mouse.x / windowHalfX,   // 归一化到 -0.5 到 0.5
      -0.5 * mouse.y / windowHalfY,   // Y 轴翻转
      0
    )

    // 执行 GPU 计算：更新位置和速度纹理
    gpuCompute.compute()

    // 更新渲染着色器的纹理引用（使用最新计算的结果）
    birdUniforms['texturePosition'].value = gpuCompute.getCurrentRenderTarget(
      positionVariableRef.current
    ).texture
    birdUniforms['textureVelocity'].value = gpuCompute.getCurrentRenderTarget(
      velocityVariableRef.current
    ).texture
  })

  return (
    <>
      <color attach="background" args={[0xffffff]} />
      <fog attach="fog" args={[0xffffff, 100, 1000]} />
      {geometryRef.current && materialRef.current && (
        <mesh
          ref={meshRef}
          geometry={geometryRef.current}
          material={materialRef.current}
          rotation-y={Math.PI / 2}
          matrixAutoUpdate={false}
          onUpdate={(self) => self.updateMatrix()}
        />
      )}
    </>
  )
}

// 填充位置纹理：为每只鸟设置随机初始位置
function fillPositionTexture(texture: THREE.DataTexture) {
  const theArray = texture.image.data  // RGBA 数据数组

  // 每个像素代表一只鸟，RGBA 分别存储 x, y, z, phase
  for (let k = 0, kl = theArray.length; k < kl; k += 4) {
    const x = Math.random() * BOUNDS - BOUNDS_HALF  // 随机 X 位置
    const y = Math.random() * BOUNDS - BOUNDS_HALF  // 随机 Y 位置
    const z = Math.random() * BOUNDS - BOUNDS_HALF  // 随机 Z 位置

    theArray[k + 0] = x
    theArray[k + 1] = y
    theArray[k + 2] = z
    theArray[k + 3] = 1  // phase 初始值
  }
}

// 填充速度纹理：为每只鸟设置随机初始速度
function fillVelocityTexture(texture: THREE.DataTexture) {
  const theArray = texture.image.data  // RGBA 数据数组

  // 每个像素代表一只鸟，RGBA 分别存储 vx, vy, vz, w
  for (let k = 0, kl = theArray.length; k < kl; k += 4) {
    const x = (Math.random() - 0.5) * 10  // 随机 X 速度（-5 到 5）
    const y = (Math.random() - 0.5) * 10  // 随机 Y 速度
    const z = (Math.random() - 0.5) * 10  // 随机 Z 速度

    theArray[k + 0] = x
    theArray[k + 1] = y
    theArray[k + 2] = z
    theArray[k + 3] = 1
  }
}

export default FlockingBirds
