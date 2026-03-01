/**
 * ============================================
 * Three.js 粒子波浪效果 - React 版本
 * ============================================
 * 
 * 功能说明：
 * 1. 创建大量粒子（50x50 = 2500个）
 * 2. 使用自定义 Shader 实现粒子渲染
 * 3. 粒子位置根据正弦波函数动态变化，形成波浪效果
 * 4. 粒子大小也根据波浪动态变化
 * 5. 鼠标控制相机位置，实现交互效果
 * 
 * 核心知识点详解：
 * 
 * 1. BufferGeometry 和 BufferAttribute
 *    - BufferGeometry：高性能几何体，数据存储在 GPU 缓冲区
 *    - BufferAttribute：将 TypedArray 数据绑定到几何体属性
 *    - 适合大量粒子的渲染（数千到数万个）
 *    - 数据格式：[x0, y0, z0, x1, y1, z1, ...] 每3个元素为一个顶点
 * 
 * 2. ShaderMaterial 自定义着色器
 *    - vertexShader：顶点着色器，控制每个顶点的位置和属性
 *    - fragmentShader：片段着色器，控制每个像素的颜色
 *    - uniforms：全局变量，所有顶点/片段共享
 *    - attributes：顶点属性，每个顶点独有
 * 
 * 3. 顶点着色器（Vertex Shader）详解
 *    - gl_PointSize：点的大小（像素）
 *    - modelViewMatrix：模型视图矩阵（世界坐标 -> 视图坐标）
 *    - projectionMatrix：投影矩阵（视图坐标 -> 屏幕坐标）
 *    - 点大小根据距离相机的距离动态调整（透视效果）
 * 
 * 4. 片段着色器（Fragment Shader）详解
 *    - gl_PointCoord：点在屏幕上的坐标（0-1范围）
 *    - 使用圆形遮罩：距离中心 > 0.475 则丢弃（discard）
 *    - 实现圆形粒子而非方形
 * 
 * 5. 波浪动画算法
 *    - Y 坐标：Math.sin((ix + count) * 0.3) * 50 + Math.sin((iy + count) * 0.5) * 50
 *    - 两个正弦波叠加，创造复杂的波浪效果
 *    - count 随时间递增，形成动态波浪
 *    - 不同频率（0.3 和 0.5）创造更自然的波动
 * 
 * 6. 粒子大小动画
 *    - scale = (sin(...) + 1) * 20 + (sin(...) + 1) * 20
 *    - sin 值范围 [-1, 1]，+1 后变为 [0, 2]
 *    - 乘以 20 放大，两个波叠加
 *    - 粒子大小随波浪起伏变化
 * 
 * 7. 相机平滑跟随
 *    - camera.position.x += (mouseX - camera.position.x) * 0.05
 *    - 使用线性插值（Lerp）实现平滑移动
 *    - 0.05 是插值系数，值越小越平滑但响应越慢
 *    - camera.lookAt() 确保相机始终看向场景中心
 * 
 * 8. 性能优化
 *    - 使用 Float32Array 而非普通数组（内存连续，GPU 读取更快）
 *    - 使用 needsUpdate 标志，只在数据变化时更新 GPU 缓冲区
 *    - 避免每帧创建新对象，复用几何体和材质
 * 
 * 应用场景：
 * - 粒子特效（雨、雪、火花）
 * - 数据可视化（3D 图表、热力图）
 * - 背景动画效果
 * - 水面波浪模拟
 */
import { useRef, useEffect, useState, useMemo } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { Points, BufferGeometry, Float32BufferAttribute, ShaderMaterial } from 'three'

// 粒子配置常量
const SEPARATION = 100  // 粒子之间的间距
const AMOUNTX = 50      // X 方向粒子数量
const AMOUNTY = 50      // Y 方向粒子数量

// 顶点着色器：控制粒子的位置和大小
const vertexShader = `
  attribute float scale;  // 每个粒子的缩放属性

  void main() {
    // 将顶点从模型空间转换到视图空间
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    
    // 根据距离相机的距离动态调整点的大小
    // 距离越远，点越小（透视效果）
    // 使用 max 防止除零错误
    float distance = max(-mvPosition.z, 0.1);
    gl_PointSize = scale * (500.0 / distance);
    
    // 将视图坐标投影到屏幕坐标
    gl_Position = projectionMatrix * mvPosition;
  }
`

// 片段着色器：控制粒子的颜色和形状
const fragmentShader = `
  uniform vec3 color;  // 粒子颜色（uniform 变量，所有粒子共享）

  void main() {
    // gl_PointCoord 是点在屏幕上的坐标（0-1 范围）
    // 计算当前像素到点中心的距离
    float dist = length(gl_PointCoord - vec2(0.5, 0.5));
    
    // 如果距离中心超过 0.475，则丢弃该像素
    // 这样形成圆形粒子而非方形
    if (dist > 0.475) discard;
    
    // 设置像素颜色
    gl_FragColor = vec4(color, 1.0);
  }
`

function ParticlesWaves() {
  const { camera } = useThree()
  const particlesRef = useRef<Points>(null)
  const [mouse, setMouse] = useState({ x: 0, y: 0 })
  const countRef = useRef(0)

  // 初始化相机位置
  useEffect(() => {
    camera.position.set(0, 0, 1000)
    camera.lookAt(0, 0, 0)
  }, [camera])

  // 初始化粒子位置和缩放
  const { positions, scales } = useMemo(() => {
    const numParticles = AMOUNTX * AMOUNTY
    const positions = new Float32Array(numParticles * 3)
    const scales = new Float32Array(numParticles)

    let i = 0
    let j = 0

    // 创建网格布局的粒子
    for (let ix = 0; ix < AMOUNTX; ix++) {
      for (let iy = 0; iy < AMOUNTY; iy++) {
        // X 坐标：从 -总宽度/2 到 +总宽度/2
        positions[i] = ix * SEPARATION - ((AMOUNTX * SEPARATION) / 2)
        // Y 坐标：初始为 0，后续在动画中更新
        positions[i + 1] = 0
        // Z 坐标：从 -总深度/2 到 +总深度/2
        positions[i + 2] = iy * SEPARATION - ((AMOUNTY * SEPARATION) / 2)

        // 初始缩放为 1
        scales[j] = 1

        i += 3
        j++
      }
    }

    return { positions, scales }
  }, [])

  // 创建几何体和材质
  const geometry = useMemo(() => {
    const geom = new BufferGeometry()
    geom.setAttribute('position', new Float32BufferAttribute(positions, 3))
    geom.setAttribute('scale', new Float32BufferAttribute(scales, 1))
    return geom
  }, [positions, scales])

  const material = useMemo(() => {
    return new ShaderMaterial({
      uniforms: {
        color: { value: new THREE.Color(0xffffff) },
      },
      vertexShader,
      fragmentShader,
      transparent: false,
      depthWrite: true,
    })
  }, [])

  // 处理鼠标移动
  useEffect(() => {
    const handlePointerMove = (event: PointerEvent) => {
      if (event.isPrimary === false) return

      const windowHalfX = window.innerWidth / 2
      const windowHalfY = window.innerHeight / 2

      setMouse({
        x: event.clientX - windowHalfX,
        y: event.clientY - windowHalfY,
      })
    }

    window.addEventListener('pointermove', handlePointerMove)
    return () => window.removeEventListener('pointermove', handlePointerMove)
  }, [])

  // 动画循环
  useFrame(() => {
    if (!particlesRef.current) return

    const particles = particlesRef.current
    const positionAttribute = particles.geometry.attributes.position as Float32BufferAttribute
    const scaleAttribute = particles.geometry.attributes.scale as Float32BufferAttribute

    const positions = positionAttribute.array as Float32Array
    const scales = scaleAttribute.array as Float32Array

    let i = 0
    let j = 0

    // 更新每个粒子的位置和大小
    for (let ix = 0; ix < AMOUNTX; ix++) {
      for (let iy = 0; iy < AMOUNTY; iy++) {
        // 波浪效果：两个正弦波叠加
        // 第一个波：基于 X 索引和时间的正弦波
        // 第二个波：基于 Y 索引和时间的正弦波
        // 频率不同（0.3 和 0.5）创造更复杂的波浪
        positions[i + 1] =
          Math.sin((ix + countRef.current) * 0.3) * 50 +
          Math.sin((iy + countRef.current) * 0.5) * 50

        // 粒子大小也根据波浪变化
        // sin 值范围 [-1, 1]，+1 后变为 [0, 2]
        // 乘以 20 放大，两个波叠加
        scales[j] =
          (Math.sin((ix + countRef.current) * 0.3) + 1) * 20 +
          (Math.sin((iy + countRef.current) * 0.5) + 1) * 20

        i += 3
        j++
      }
    }

    // 标记属性需要更新
    positionAttribute.needsUpdate = true
    scaleAttribute.needsUpdate = true

    // 相机平滑跟随鼠标
    // 使用线性插值实现平滑移动
    // 0.05 是插值系数，值越小越平滑但响应越慢
    const windowHalfX = window.innerWidth / 2
    const windowHalfY = window.innerHeight / 2
    const targetX = (mouse.x / windowHalfX) * 1000
    const targetY = (-mouse.y / windowHalfY) * 1000
    camera.position.x += (targetX - camera.position.x) * 0.05
    camera.position.y += (targetY - camera.position.y) * 0.05
    camera.lookAt(0, 0, 0)  // 始终看向场景中心

    // 增加时间计数器，驱动波浪动画
    countRef.current += 0.1
  })

  return (
    <>
      <color attach="background" args={[0x000000]} />
      <points ref={particlesRef} geometry={geometry} material={material} />
    </>
  )
}

export default ParticlesWaves
