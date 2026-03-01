/**
 * ============================================
 * Three.js WebGPU RTT Demo - React 版本
 * ============================================
 * 
 * 功能说明：
 * 1. 渲染到纹理（Render-to-Texture）
 * 2. 后处理效果：根据鼠标位置调整色相和饱和度
 * 3. 旋转的盒子，使用纹理贴图
 * 
 * 技术点：
 * 1. useFBO - 创建离屏渲染目标（Frame Buffer Object）
 * 2. useFrame - 实现渲染循环和动画
 * 3. 自定义 ShaderMaterial - 实现后处理效果
 * 4. 鼠标事件处理 - 更新后处理参数
 */
import { useRef, useEffect, useState, useMemo } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { useFBO } from '@react-three/drei'
import * as THREE from 'three'
import { Mesh, ShaderMaterial } from 'three'

// 后处理着色器
const postProcessShader = {
  uniforms: {
    tDiffuse: { value: null },
    uMouse: { value: new THREE.Vector2(0.5, 0.5) },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform vec2 uMouse;
    varying vec2 vUv;

    // RGB 转 HSV
    vec3 rgb2hsv(vec3 c) {
      vec4 K = vec4(0.0, -1.0 / 3.0, 2.0 / 3.0, -1.0);
      vec4 p = mix(vec4(c.bg, K.wz), vec4(c.gb, K.xy), step(c.b, c.g));
      vec4 q = mix(vec4(p.xyw, c.r), vec4(c.r, p.yzx), step(p.x, c.r));
      float d = q.x - min(q.w, q.y);
      float e = 1.0e-10;
      return vec3(abs(q.z + (q.w - q.y) / (6.0 * d + e)), d / (q.x + e), q.x);
    }

    // HSV 转 RGB
    vec3 hsv2rgb(vec3 c) {
      vec4 K = vec4(1.0, 2.0 / 3.0, 1.0 / 3.0, 3.0);
      vec3 p = abs(fract(c.xxx + K.xyz) * 6.0 - K.www);
      return c.z * mix(K.xxx, clamp(p - K.xxx, 0.0, 1.0), c.y);
    }

    void main() {
      vec4 texColor = texture2D(tDiffuse, vUv);
      vec3 color = texColor.rgb;
      
      // 转换为 HSV
      vec3 hsv = rgb2hsv(color);
      
      // 调整饱和度：鼠标 X 位置控制（0 = 无饱和度，1 = 全饱和度）
      // 原始代码：saturation(scenePassTexture.rgb, screenFXNode.x.oneMinus())
      // oneMinus() 表示 1 - x，所以鼠标在左边时饱和度高，右边时饱和度低
      float saturationFactor = 1.0 - uMouse.x;
      hsv.y *= saturationFactor;
      
      // 调整色相：鼠标 Y 位置控制
      // 原始代码：hue(..., screenFXNode.y)
      hsv.x += uMouse.y;
      hsv.x = mod(hsv.x, 1.0); // 保持在 0-1 范围
      
      // 转换回 RGB
      color = hsv2rgb(hsv);
      
      gl_FragColor = vec4(color, texColor.a);
    }
  `,
}

// 创建 UV 网格纹理的工具函数
function createUVTexture(): THREE.Texture {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 256
  const ctx = canvas.getContext('2d')!
  
  // 创建 UV 网格纹理
  const gridSize = 8
  const cellSize = canvas.width / gridSize
  for (let i = 0; i < gridSize; i++) {
    for (let j = 0; j < gridSize; j++) {
      ctx.fillStyle = (i + j) % 2 === 0 ? '#ffffff' : '#000000'
      ctx.fillRect(i * cellSize, j * cellSize, cellSize, cellSize)
    }
  }
  
  // 添加网格线
  ctx.strokeStyle = '#666666'
  ctx.lineWidth = 1
  for (let i = 0; i <= gridSize; i++) {
    ctx.beginPath()
    ctx.moveTo(i * cellSize, 0)
    ctx.lineTo(i * cellSize, canvas.height)
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(0, i * cellSize)
    ctx.lineTo(canvas.width, i * cellSize)
    ctx.stroke()
  }
  
  const texture = new THREE.CanvasTexture(canvas)
  texture.wrapS = THREE.RepeatWrapping
  texture.wrapT = THREE.RepeatWrapping
  return texture
}

// 后处理平面组件
function PostProcessQuad({ 
  renderTarget, 
  mouse 
}: { 
  renderTarget: THREE.WebGLRenderTarget
  mouse: THREE.Vector2 
}) {
  const meshRef = useRef<Mesh>(null)
  const materialRef = useRef<ShaderMaterial>(null)
  const { camera, size } = useThree()

  useEffect(() => {
    if (materialRef.current) {
      materialRef.current.uniforms.tDiffuse.value = renderTarget.texture
    }
  }, [renderTarget])

  useFrame(() => {
    if (materialRef.current) {
      materialRef.current.uniforms.uMouse.value.copy(mouse)
    }
    
    // 更新平面尺寸以覆盖整个视口
    if (meshRef.current && camera instanceof THREE.PerspectiveCamera) {
      const distance = Math.abs(camera.position.z)
      const fov = camera.fov * (Math.PI / 180)
      const height = 2 * Math.tan(fov / 2) * distance
      const width = height * (size.width / size.height)
      meshRef.current.scale.set(width, height, 1)
      // 确保平面在相机前面
      meshRef.current.position.z = 0
    }
  })

  return (
    <mesh ref={meshRef} position={[0, 0, 0]}>
      <planeGeometry args={[1, 1]} />
      <shaderMaterial
        ref={materialRef}
        {...postProcessShader}
      />
    </mesh>
  )
}

// 主组件
function RTTDemo() {
  const { gl, size } = useThree()
  const dpr = window.devicePixelRatio
  const renderTarget = useFBO(size.width * dpr, size.height * dpr)
  const [mouse, setMouse] = useState(new THREE.Vector2(0.5, 0.5))
  
  // 创建纹理（只创建一次）
  const texture = useMemo(() => createUVTexture(), [])
  
  // 创建用于渲染到纹理的场景和相机
  const rttScene = useMemo(() => {
    const scene = new THREE.Scene()
    scene.background = new THREE.Color(0x0066ff)
    return scene
  }, [])
  
  const rttCamera = useMemo(() => {
    const camera = new THREE.PerspectiveCamera(
      70,
      window.innerWidth / window.innerHeight,
      0.1,
      10
    )
    camera.position.z = 3
    return camera
  }, [])

  // 处理鼠标移动
  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      setMouse(new THREE.Vector2(
        e.offsetX / window.innerWidth,
        e.offsetY / window.innerHeight
      ))
    }

    window.addEventListener('mousemove', handleMouseMove)
    return () => window.removeEventListener('mousemove', handleMouseMove)
  }, [])

  // 处理窗口大小变化
  useEffect(() => {
    const handleResize = () => {
      const dpr = window.devicePixelRatio
      renderTarget.setSize(window.innerWidth * dpr, window.innerHeight * dpr)
      rttCamera.aspect = window.innerWidth / window.innerHeight
      rttCamera.updateProjectionMatrix()
    }

    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [renderTarget, rttCamera])

  // 创建盒子并添加到 RTT 场景
  useEffect(() => {
    const boxGeometry = new THREE.BoxGeometry()
    const boxMaterial = new THREE.MeshBasicMaterial({ map: texture })
    const box = new THREE.Mesh(boxGeometry, boxMaterial)
    rttScene.add(box)

    return () => {
      rttScene.remove(box)
      boxGeometry.dispose()
      boxMaterial.dispose()
    }
  }, [rttScene, texture])

  // 渲染循环：渲染到纹理
  useFrame(() => {
    // 更新盒子旋转
    const box = rttScene.children[0] as THREE.Mesh
    if (box) {
      box.rotation.x += 0.01
      box.rotation.y += 0.02
    }

    // 渲染到纹理
    gl.setRenderTarget(renderTarget)
    gl.render(rttScene, rttCamera)
    gl.setRenderTarget(null)
  })

  return (
    <>
      <PostProcessQuad renderTarget={renderTarget} mouse={mouse} />
    </>
  )
}

export default RTTDemo
