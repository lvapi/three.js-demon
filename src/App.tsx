/**
 * ============================================
 * Three.js React 主应用组件
 * ============================================
 * 
 * 技术点：
 * 1. Canvas组件 - React Three Fiber核心
 *    - 自动创建WebGL渲染器、场景、相机
 *    - 管理渲染循环
 *    - 提供React式的Three.js API
 * 
 * 2. Camera配置
 *    - position: [x, y, z] 相机位置
 *    - fov: 视野角度（Field of View）
 *    - 默认透视相机（PerspectiveCamera）
 * 
 * 3. Suspense - React异步加载
 *    - 包裹可能异步加载的组件
 *    - fallback: 加载时显示的内容
 *    - 用于模型、纹理等资源加载
 * 
 * 4. OrbitControls - 轨道控制器
 *    - enableDamping: 启用阻尼（惯性效果）
 *    - dampingFactor: 阻尼系数（0-1）
 *    - 鼠标拖拽旋转、滚轮缩放、右键平移
 * 
 * 5. 光照系统
 *    - ambientLight: 环境光（无方向，整体照明）
 *    - directionalLight: 方向光（模拟太阳光）
 *    - castShadow: 投射阴影
 *    - shadow-mapSize: 阴影贴图分辨率
 * 
 * 6. shadows属性
 *    - 在Canvas上启用阴影系统
 *    - 需要光源和物体的castShadow/receiveShadow配合
 * 
 * 光照说明：
 * - ambientLight：提供基础照明，避免完全黑暗
 * - directionalLight：主光源，产生阴影和明暗
 * - intensity：光照强度（0-1或更高）
 */
import { Canvas } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import { Suspense } from 'react'
import Scene from './components/Scene'

function App() {
  return (
    <div style={{ width: '100vw', height: '100vh' }}>
      {/* Canvas：React Three Fiber的核心组件，自动创建WebGL场景 */}
      <Canvas
        camera={{ position: [5, 5, 5], fov: 50 }}  // 相机位置和视野角度
        shadows  // 启用阴影系统
      >
        {/* Suspense：处理异步资源加载 */}
        <Suspense fallback={null}>
          {/* 场景内容 */}
          <Scene />
          
          {/* OrbitControls：轨道控制器（鼠标交互） */}
          <OrbitControls 
            enableDamping={true}      // 启用阻尼（惯性效果）
            dampingFactor={0.05}      // 阻尼系数（越小越平滑）
          />
          
          {/* ambientLight：环境光（无方向，整体照明） */}
          <ambientLight intensity={0.5} />
          
          {/* directionalLight：方向光（模拟太阳光） */}
          <directionalLight
            position={[10, 10, 5]}    // 光源位置
            intensity={1}             // 光照强度
            castShadow                // 投射阴影
            shadow-mapSize-width={2048}   // 阴影贴图宽度（分辨率）
            shadow-mapSize-height={2048}  // 阴影贴图高度（分辨率）
          />
        </Suspense>
      </Canvas>
    </div>
  )
}

export default App
