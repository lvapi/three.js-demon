/**
 * ============================================
 * 几何体变形 Demo - 波浪变形
 * ============================================
 * 
 * 技术点：
 * 1. 顶点位置修改 - 直接操作几何体
 *    - 访问geometry.attributes.position.array
 *    - 数组格式：[x0, y0, z0, x1, y1, z1, ...]
 *    - 每3个元素为一个顶点的坐标
 * 
 * 2. 波浪函数 - 正弦和余弦组合
 *    - Math.sin(x * frequency + time)：X方向波浪
 *    - Math.cos(z * frequency + time)：Z方向波浪
 *    - 组合创造复杂的水面效果
 * 
 * 3. needsUpdate标志
 *    - 修改BufferGeometry后必须设置
 *    - 告诉Three.js几何体已改变
 *    - 触发GPU缓冲区更新
 * 
 * 4. wireframe模式
 *    - 只显示网格线，不填充面
 *    - 适合展示几何结构
 *    - 性能更好（不渲染面）
 * 
 * 5. 高分段数
 *    - planeGeometry args[2,3]：20x20分段
 *    - 更多顶点 = 更平滑的波浪
 *    - 但性能开销更大
 * 
 * 6. 实时顶点更新性能
 *    - 每帧修改所有顶点位置
 *    - 适合中等数量顶点（数百到数千）
 *    - 大量顶点考虑使用Shader
 * 
 * 数学原理：
 * - y = sin(x * freq + time) + cos(z * freq + time)
 * - 创造双方向波浪叠加效果
 * 
 * 应用场景：
 * - 水面动画
 * - 布料模拟
 * - 地形变形
 * - 数据可视化
 */
import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Mesh } from 'three'

// 波浪变形效果
function WaveDeformation() {
  const meshRef = useRef<Mesh>(null)
  
  useFrame((state) => {
    if (meshRef.current && meshRef.current.geometry) {
      /**
       * 获取顶点位置数组
       * 格式：[x0, y0, z0, x1, y1, z1, ...]
       * 每3个元素为一个顶点的(x, y, z)坐标
       */
      const positions = meshRef.current.geometry.attributes.position.array as Float32Array
      const time = state.clock.elapsedTime
      
      /**
       * 遍历所有顶点，修改Y坐标创建波浪效果
       * i += 3：每次跳过3个元素（一个顶点）
       */
      for (let i = 0; i < positions.length; i += 3) {
        const x = positions[i]      // 顶点X坐标
        const z = positions[i + 2]   // 顶点Z坐标
        
        /**
         * 波浪函数：
         * y = sin(x * 2 + time) * 0.2 + cos(z * 2 + time) * 0.2
         * - sin项：X方向波浪
         * - cos项：Z方向波浪
         * - 0.2：波浪幅度
         * - time：随时间变化，创造动画
         */
        positions[i + 1] = Math.sin(x * 2 + time) * 0.2 + Math.cos(z * 2 + time) * 0.2
      }
      
      /**
       * 重要：标记几何体需要更新
       * 修改BufferGeometry后必须调用，否则GPU不会更新
       */
      meshRef.current.geometry.attributes.position.needsUpdate = true
      // 整体旋转增加视觉效果
      meshRef.current.rotation.y = time * 0.2
    }
  })

  return (
    <mesh ref={meshRef} position={[-3, 1, -2]}>
      {/* planeGeometry：平面，参数为[宽度, 高度, 宽度分段, 高度分段] */}
      {/* 20x20分段提供足够的顶点用于平滑波浪 */}
      <planeGeometry args={[2, 2, 20, 20]} />
      {/* wireframe：只显示网格线，适合展示几何结构 */}
      <meshStandardMaterial color="#3498db" wireframe />
    </mesh>
  )
}

/**
 * ============================================
 * 几何体变形 Demo - 螺旋运动
 * ============================================
 * 
 * 技术点：
 * 1. 极坐标转笛卡尔坐标
 *    - x = cos(angle) * radius
 *    - z = sin(angle) * radius
 *    - 在XZ平面创建圆形轨迹
 * 
 * 2. 螺旋上升
 *    - height = time * speed
 *    - 随时间线性增加高度
 *    - 模运算(%)实现循环：height % maxHeight
 * 
 * 3. 组合运动
 *    - 水平：圆形运动（cos/sin）
 *    - 垂直：线性上升（time * speed）
 *    - 旋转：自转（rotation.y）
 *    - 三种运动组合创造螺旋效果
 * 
 * 4. 模运算循环
 *    - height % 3：高度在0-3之间循环
 *    - + 0.5：偏移到0.5-3.5范围
 *    - 实现无限上升循环
 * 
 * 5. 螺旋参数
 *    - radius：螺旋半径
 *    - time * 0.5：上升速度
 *    - time * 2：旋转速度
 *    - 调整这些值改变螺旋特性
 * 
 * 数学原理：
 * - 水平圆：x = r*cos(θ), z = r*sin(θ)
 * - 垂直运动：y = v*t
 * - 组合：3D螺旋线
 * 
 * 应用场景：
 * - 粒子轨迹
 * - 相机路径
 * - 动画路径
 * - 游戏机制
 */
// 螺旋运动
function SpiralMotion() {
  const meshRef = useRef<Mesh>(null)
  
  useFrame((state) => {
    if (meshRef.current) {
      const time = state.clock.elapsedTime
      const radius = 1.5  // 螺旋半径
      
      /**
       * 螺旋运动计算：
       * 1. 水平圆形运动（XZ平面）
       *    - x = cos(time) * radius
       *    - z = sin(time) * radius
       * 2. 垂直上升
       *    - height = time * 0.5（上升速度）
       *    - height % 3：在0-3之间循环
       *    - + 0.5：偏移到0.5-3.5范围
       */
      const height = time * 0.5
      
      // XZ平面圆形运动
      meshRef.current.position.x = Math.cos(time) * radius
      meshRef.current.position.z = Math.sin(time) * radius
      // Y轴上升（使用模运算实现循环）
      meshRef.current.position.y = (height % 3) + 0.5
      // 自转增加视觉效果
      meshRef.current.rotation.y = time * 2
    }
  })

  return (
    <mesh ref={meshRef} position={[3, 1, -2]}>
      {/* cylinderGeometry：圆柱体，参数为[顶部半径, 底部半径, 高度, 分段数] */}
      <cylinderGeometry args={[0.3, 0.3, 0.8, 16]} />
      <meshStandardMaterial color="#2ecc71" />
    </mesh>
  )
}

export { WaveDeformation, SpiralMotion }
