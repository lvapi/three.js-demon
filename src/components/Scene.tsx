/**
 * ============================================
 * 基础旋转几何体 Demo
 * ============================================
 * 
 * 技术点：
 * 1. useRef Hook - 获取Three.js对象的引用
 *    - 用于访问底层的Three.js Mesh对象
 *    - 避免每次渲染都创建新引用
 * 
 * 2. useFrame Hook - React Three Fiber的动画循环
 *    - 每帧执行一次，类似requestAnimationFrame
 *    - state参数：包含clock、camera、gl等全局状态
 *    - delta参数：上一帧到当前帧的时间差（秒），用于时间无关的动画
 * 
 * 3. 旋转动画原理
 *    - rotation.x/y/z：绕对应轴的旋转角度（弧度）
 *    - delta * speed：确保动画速度与帧率无关
 *    - 0.5 rad/s：旋转速度，可调整
 * 
 * 4. 几何体和材质
 *    - boxGeometry：立方体几何体，args=[width, height, depth]
 *    - meshStandardMaterial：PBR标准材质，支持光照和阴影
 *    - castShadow：该物体可以投射阴影
 */
import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Mesh } from 'three'
import ParticleSystem from './ParticleSystem'
import { GlowingMaterial, TransparentMaterial, ReflectiveMaterial } from './MaterialEffects'
import { EasingAnimation, BouncingAnimation, PulsingAnimation } from './AnimationEffects'
import { WaveDeformation, SpiralMotion } from './GeometryEffects'

function RotatingBox() {
  // 使用useRef获取Mesh对象的引用，用于在useFrame中访问和修改
  const meshRef = useRef<Mesh>(null)
  
  // useFrame：每帧执行，实现平滑动画
  // delta：时间差，确保动画速度与帧率无关
  useFrame((_state, delta) => {
    if (meshRef.current) {
      // 绕X轴旋转：delta * 0.5 表示每秒旋转0.5弧度
      meshRef.current.rotation.x += delta * 0.5
      // 绕Y轴旋转：不同的速度创造更自然的旋转效果
      meshRef.current.rotation.y += delta * 0.3
    }
  })

  return (
    <mesh ref={meshRef} position={[-2, 1, 0]} castShadow>
      {/* boxGeometry：创建立方体，参数为[宽度, 高度, 深度] */}
      <boxGeometry args={[1, 1, 1]} />
      {/* meshStandardMaterial：PBR标准材质，支持真实光照 */}
      <meshStandardMaterial color="orange" />
    </mesh>
  )
}

/**
 * ============================================
 * 旋转球体 Demo
 * ============================================
 * 
 * 技术点：
 * 1. sphereGeometry - 球体几何体
 *    - args[0]：半径 radius
 *    - args[1]：水平分段数 widthSegments（经线数）
 *    - args[2]：垂直分段数 heightSegments（纬线数）
 *    - 分段数越高，球体越平滑，但性能开销越大
 * 
 * 2. 多轴旋转组合
 *    - 同时旋转X和Y轴创造更复杂的运动轨迹
 *    - 不同速度的组合产生更自然的视觉效果
 */
function RotatingSphere() {
  const meshRef = useRef<Mesh>(null)
  
  useFrame((_state, delta) => {
    if (meshRef.current) {
      // 多轴旋转：创造更复杂的运动效果
      meshRef.current.rotation.x += delta * 0.3
      meshRef.current.rotation.y += delta * 0.5
    }
  })

  return (
    <mesh ref={meshRef} position={[2, 1, 0]} castShadow>
      {/* sphereGeometry：球体，参数为[半径, 水平分段, 垂直分段] */}
      {/* 32x32的分段提供平滑的球面，适合中等性能需求 */}
      <sphereGeometry args={[0.8, 32, 32]} />
      <meshStandardMaterial color="hotpink" />
    </mesh>
  )
}

function Scene() {
  return (
    <>
      {/* 基础几何体 */}
      <RotatingBox />
      <RotatingSphere />
      
      {/* 粒子系统 */}
      <ParticleSystem />
      
      {/* 材质效果 */}
      <GlowingMaterial />
      <TransparentMaterial />
      <ReflectiveMaterial />
      
      {/* 动画效果 */}
      <EasingAnimation />
      <BouncingAnimation />
      <PulsingAnimation />
      
      {/* 几何体变形效果 */}
      <WaveDeformation />
      <SpiralMotion />
      
      {/* 地面 */}
      <mesh receiveShadow rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.5, 0]}>
        <planeGeometry args={[10, 10]} />
        <meshStandardMaterial color="lightblue" />
      </mesh>
    </>
  )
}

export default Scene
