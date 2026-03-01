/**
 * ============================================
 * 鸟群模拟 - 简化版本（适合初学者）
 * ============================================
 * 
 * 这是一个简化版本，使用 CPU 计算，更容易理解
 * 建议按照 TUTORIAL.md 中的步骤逐步学习
 */

import { useRef, useEffect, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'

// ========== 配置参数 ==========
const BIRDS = 50           // 鸟的数量（可以调整）
const BOUNDS = 200         // 边界范围
const SEPARATION_DISTANCE = 20.0   // 分离距离
const ALIGNMENT_DISTANCE = 40.0    // 对齐距离
const COHESION_DISTANCE = 40.0     // 凝聚距离
const SPEED_LIMIT = 5.0            // 最大速度
const PREDATOR_RADIUS = 150.0      // 捕食者影响半径

// ========== 数据结构 ==========
interface Bird {
  position: THREE.Vector3  // 位置
  velocity: THREE.Vector3  // 速度
}

// ========== 主组件 ==========
function FlockingBirdsSimple() {
  const { camera } = useThree()
  const meshRef = useRef<THREE.InstancedMesh>(null)
  const birdsRef = useRef<Bird[]>([])
  const [mouse, setMouse] = useState({ x: 0, y: 0 })

  // ========== 步骤 1：创建鸟的几何体 ==========
  const birdGeometry = new THREE.BufferGeometry()
  
  // 定义顶点（简单的三角形）
  const vertices = new Float32Array([
    0, 0, 30,      // 头部
    0, 4, -20,     // 背部
    0, -4, -20,   // 腹部
  ])
  
  birdGeometry.setAttribute('position', new THREE.BufferAttribute(vertices, 3))
  birdGeometry.scale(0.2, 0.2, 0.2)

  // ========== 步骤 2：创建材质 ==========
  const material = new THREE.MeshBasicMaterial({ color: 0xff6600 })

  // ========== 步骤 3：初始化相机 ==========
  useEffect(() => {
    camera.position.set(0, 0, 350)
    camera.lookAt(0, 0, 0)
  }, [camera])

  // ========== 步骤 4：初始化鸟的数据 ==========
  useEffect(() => {
    birdsRef.current = Array.from({ length: BIRDS }, () => ({
      position: new THREE.Vector3(
        (Math.random() - 0.5) * BOUNDS,
        (Math.random() - 0.5) * BOUNDS,
        (Math.random() - 0.5) * BOUNDS
      ),
      velocity: new THREE.Vector3(
        (Math.random() - 0.5) * 2,
        (Math.random() - 0.5) * 2,
        (Math.random() - 0.5) * 2
      ),
    }))

    // 初始化实例矩阵
    if (meshRef.current) {
      const matrix = new THREE.Matrix4()
      birdsRef.current.forEach((bird, i) => {
        matrix.setPosition(bird.position)
        meshRef.current!.setMatrixAt(i, matrix)
      })
      meshRef.current.instanceMatrix.needsUpdate = true
    }
  }, [])

  // ========== 步骤 5：处理鼠标移动 ==========
  useEffect(() => {
    const handlePointerMove = (event: PointerEvent) => {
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

  // ========== 步骤 6：动画循环（核心逻辑） ==========
  useFrame((state, delta) => {
    if (!meshRef.current || birdsRef.current.length === 0) return

    const matrix = new THREE.Matrix4()
    const birds = birdsRef.current

    // 计算捕食者位置（鼠标位置）
    const predator = new THREE.Vector3(
      0.5 * mouse.x * BOUNDS / (window.innerWidth / 2),
      -0.5 * mouse.y * BOUNDS / (window.innerHeight / 2),
      0
    )

    // 更新每只鸟
    birds.forEach((bird, i) => {
      let velocity = bird.velocity.clone()

      // ========== 6.1 逃离捕食者 ==========
      const dirToPredator = predator.clone().sub(bird.position)
      dirToPredator.z = 0
      const distToPredator = dirToPredator.length()

      if (distToPredator < PREDATOR_RADIUS && distToPredator > 0.01) {
        const f = (1 - distToPredator / PREDATOR_RADIUS) * delta * 50
        velocity.add(dirToPredator.normalize().multiplyScalar(f))
      }

      // ========== 6.2 Boids 算法 ==========
      const separation = new THREE.Vector3()  // 分离向量
      const alignment = new THREE.Vector3()   // 对齐向量
      const cohesion = new THREE.Vector3()    // 凝聚向量
      let separationCount = 0
      let alignmentCount = 0
      let cohesionCount = 0

      // 遍历所有其他鸟
      birds.forEach((other, j) => {
        if (i === j) return

        const dir = other.position.clone().sub(bird.position)
        const dist = dir.length()

        if (dist < 0.0001) return  // 跳过自己

        // 分离：距离太近，远离
        if (dist < SEPARATION_DISTANCE) {
          separation.add(dir.normalize().multiplyScalar(-1 / dist))
          separationCount++
        }

        // 对齐：中等距离，保持相同方向
        if (dist < ALIGNMENT_DISTANCE) {
          alignment.add(other.velocity)
          alignmentCount++
        }

        // 凝聚：距离较远，向中心移动
        if (dist < COHESION_DISTANCE) {
          cohesion.add(other.position)
          cohesionCount++
        }
      })

      // 应用群体行为
      if (separationCount > 0) {
        velocity.add(separation.divideScalar(separationCount))
      }
      if (alignmentCount > 0) {
        velocity.add(alignment.divideScalar(alignmentCount).normalize().multiplyScalar(delta))
      }
      if (cohesionCount > 0) {
        const center = cohesion.divideScalar(cohesionCount)
        velocity.add(center.sub(bird.position).normalize().multiplyScalar(delta))
      }

      // ========== 6.3 速度限制 ==========
      if (velocity.length() > SPEED_LIMIT) {
        velocity.normalize().multiplyScalar(SPEED_LIMIT)
      }

      // ========== 6.4 更新位置和速度 ==========
      bird.velocity.copy(velocity)
      bird.position.add(velocity.clone().multiplyScalar(delta * 10))

      // ========== 6.5 边界检测 ==========
      if (Math.abs(bird.position.x) > BOUNDS) bird.velocity.x *= -1
      if (Math.abs(bird.position.y) > BOUNDS) bird.velocity.y *= -1
      if (Math.abs(bird.position.z) > BOUNDS) bird.velocity.z *= -1

      // ========== 6.6 更新矩阵 ==========
      matrix.setPosition(bird.position)
      meshRef.current!.setMatrixAt(i, matrix)
    })

    // ========== 6.7 标记需要更新 GPU 缓冲区 ==========
    meshRef.current.instanceMatrix.needsUpdate = true
  })

  // ========== 渲染 ==========
  return (
    <>
      <color attach="background" args={[0xffffff]} />
      <fog attach="fog" args={[0xffffff, 100, 1000]} />
      
      {/* 使用 InstancedMesh 高效渲染多只鸟 */}
      <instancedMesh
        ref={meshRef}
        args={[birdGeometry, material, BIRDS]}
      />
    </>
  )
}

export default FlockingBirdsSimple
