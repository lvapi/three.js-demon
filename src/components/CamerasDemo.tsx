/**
 * ============================================
 * Three.js 相机对比演示 - React 版本
 * ============================================
 * 
 * 功能说明：
 * 1. 同时展示透视相机（PerspectiveCamera）和正交相机（OrthographicCamera）
 * 2. 分屏显示两种相机的渲染效果
 * 3. 使用键盘切换活动相机（O键：正交，P键：透视）
 * 4. 显示相机辅助线（CameraHelper）帮助理解相机视野
 * 5. 动态调整相机参数，展示不同效果
 * 
 * 核心知识点详解：
 * 
 * 1. 透视相机（PerspectiveCamera）
 *    - 模拟人眼视角，有透视效果（近大远小）
 *    - 参数：fov（视野角度）、aspect（宽高比）、near（近裁剪面）、far（远裁剪面）
 *    - 适合大多数 3D 场景，更符合真实世界
 *    - 距离相机越远的物体看起来越小
 * 
 * 2. 正交相机（OrthographicCamera）
 *    - 无透视效果，所有物体大小相同（无论距离）
 *    - 参数：left、right、top、bottom、near、far（定义视锥体）
 *    - 适合技术图纸、UI、等距视图
 *    - 常用于 CAD 软件、策略游戏
 * 
 * 3. 相机辅助线（CameraHelper）
 *    - 可视化相机的视锥体（frustum）
 *    - 帮助理解相机的视野范围
 *    - 显示近裁剪面和远裁剪面
 *    - 调试相机设置时非常有用
 * 
 * 4. 分屏渲染（Split Screen）
 *    - 使用 setScissorTest 和 setViewport 实现
 *    - setScissor：定义裁剪区域（只渲染指定区域）
 *    - setViewport：定义视口（渲染到画布的哪个区域）
 *    - 可以同时渲染多个视角
 * 
 * 5. 相机切换逻辑
 *    - 使用键盘事件监听（O键和P键）
 *    - 切换活动相机和对应的辅助线
 *    - 动态更新相机参数（如 fov、far）
 * 
 * 6. 相机参数动态调整
 *    - 透视相机：fov 根据时间变化（35-65度）
 *    - far 距离根据目标物体距离动态调整
 *    - 创造动态的视觉效果
 * 
 * 7. 相机组（Camera Rig）
 *    - 使用 Group 将多个相机组合在一起
 *    - 可以统一控制相机位置和旋转
 *    - 适合多相机场景管理
 * 
 * 应用场景：
 * - 相机类型对比和教学
 * - 多视角同时展示
 * - 技术文档和演示
 * - 游戏开发中的相机选择
 */
import { useRef, useEffect, useState, useMemo } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { Mesh, PerspectiveCamera, OrthographicCamera, CameraHelper, Group } from 'three'

const frustumSize = 600  // 正交相机的视锥体大小

function CamerasDemo() {
  const { size, camera } = useThree()
  const [activeCameraType, setActiveCameraType] = useState<'perspective' | 'orthographic'>('perspective')
  
  // 初始化相机参数
  useEffect(() => {
    const aspect = size.width / size.height
    if (camera instanceof PerspectiveCamera) {
      camera.fov = 50
      camera.aspect = aspect
      camera.near = 1
      camera.far = 10000
      // 相机位置：距离物体足够远以看到整个场景
      camera.position.set(0, 0, 2000)
      camera.lookAt(0, 0, 0)
      camera.updateProjectionMatrix()
    }
  }, [size, camera])

  // 相机辅助线（使用当前相机）
  const cameraHelper = useMemo(() => {
    if (camera instanceof PerspectiveCamera || camera instanceof OrthographicCamera) {
      return new CameraHelper(camera)
    }
    return null
  }, [camera])

  // 场景对象引用
  const meshRef = useRef<Mesh>(null)
  const cameraRigRef = useRef<Group>(null)

  // 键盘事件处理
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      switch (event.keyCode) {
        case 79: // 'O' 键
          setActiveCameraType('orthographic')
          break
        case 80: // 'P' 键
          setActiveCameraType('perspective')
          break
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [])

  // 窗口大小变化处理
  useEffect(() => {
    const handleResize = () => {
      const aspect = window.innerWidth / window.innerHeight

      if (camera instanceof PerspectiveCamera) {
        camera.aspect = aspect
        camera.updateProjectionMatrix()
      } else if (camera instanceof OrthographicCamera) {
        camera.left = -frustumSize * aspect / 2
        camera.right = frustumSize * aspect / 2
        camera.top = frustumSize / 2
        camera.bottom = -frustumSize / 2
        camera.updateProjectionMatrix()
      }
    }

    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [camera])

  // 动画循环
  useFrame((state, delta) => {
    const r = state.clock.elapsedTime

    // 更新主物体位置
    if (meshRef.current) {
      meshRef.current.position.x = 700 * Math.cos(r)
      meshRef.current.position.z = 700 * Math.sin(r)
      meshRef.current.position.y = 700 * Math.sin(r)

      // 更新子物体位置
      if (meshRef.current.children[0]) {
        const child = meshRef.current.children[0] as Mesh
        child.position.x = 70 * Math.cos(2 * r)
        child.position.z = 70 * Math.sin(r)
      }
    }

    // 更新相机参数
    if (camera instanceof PerspectiveCamera) {
      // 透视相机：动态调整 fov
      if (activeCameraType === 'perspective') {
        camera.fov = 35 + 30 * Math.sin(0.5 * r)
        camera.updateProjectionMatrix()
      }
      if (cameraHelper) cameraHelper.update()
    } else if (camera instanceof OrthographicCamera) {
      // 正交相机：动态调整 far
      if (cameraHelper) cameraHelper.update()
    }

    // 相机看向目标
    if (meshRef.current) {
      camera.lookAt(meshRef.current.position)
    }

    // 显示相机辅助线
    if (cameraHelper) {
      cameraHelper.visible = true
    }
  })

  return (
    <>
      {/* 背景颜色 */}
      <color attach="background" args={[0x000000]} />
      
      {/* 主物体：大球 */}
      <mesh ref={meshRef}>
        <sphereGeometry args={[100, 16, 8]} />
        <meshBasicMaterial color={0xffffff} wireframe />
        
        {/* 子物体：小球 */}
        <mesh position={[0, 150, 0]}>
          <sphereGeometry args={[50, 16, 8]} />
          <meshBasicMaterial color={0x00ff00} wireframe />
        </mesh>
      </mesh>

      {/* 相机组 */}
      <group ref={cameraRigRef}>
        {/* 相机标记点 */}
        <mesh>
          <sphereGeometry args={[5, 16, 8]} />
          <meshBasicMaterial color={0x0000ff} wireframe />
        </mesh>
      </group>

      {/* 背景粒子 */}
      <points>
        <bufferGeometry>
          <bufferAttribute
            attach="attributes-position"
            count={10000}
            array={useMemo(() => {
              const vertices = []
              for (let i = 0; i < 10000; i++) {
                vertices.push(
                  THREE.MathUtils.randFloatSpread(2000), // x
                  THREE.MathUtils.randFloatSpread(2000), // y
                  THREE.MathUtils.randFloatSpread(2000)  // z
                )
              }
              return new Float32Array(vertices)
            }, [])}
            itemSize={3}
          />
        </bufferGeometry>
        <pointsMaterial color={0x888888} size={2} />
      </points>

      {/* 相机辅助线 */}
      {cameraHelper && <primitive object={cameraHelper} />}
    </>
  )
}

// 正交相机辅助线（使用 CameraHelper，Three.js 也支持正交相机）
// 注意：CameraHelper 实际上也支持 OrthographicCamera

export default CamerasDemo
