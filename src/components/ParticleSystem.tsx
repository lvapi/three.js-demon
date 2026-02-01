/**
 * ============================================
 * 粒子系统 Demo
 * ============================================
 * 
 * 技术点：
 * 1. BufferGeometry - 高性能几何体
 *    - 使用BufferAttribute存储顶点数据
 *    - 适合大量粒子的渲染（数千到数百万）
 *    - 数据存储在GPU缓冲区，渲染效率极高
 * 
 * 2. Float32Array - TypedArray优化
 *    - 比普通数组性能更好
 *    - 内存连续，GPU读取更快
 *    - 每个粒子需要3个float（x, y, z坐标）
 * 
 * 3. useMemo - 性能优化
 *    - 几何体数据只计算一次，避免每帧重建
 *    - 空依赖数组[]确保只初始化一次
 * 
 * 4. Points对象 - Three.js粒子系统
 *    - 专门用于渲染大量点
 *    - 比Mesh更轻量，适合粒子效果
 * 
 * 5. pointsMaterial - 粒子材质
 *    - size：粒子大小（世界单位）
 *    - sizeAttenuation：是否根据距离调整大小（透视效果）
 *    - color：粒子颜色
 * 
 * 6. Float32BufferAttribute
 *    - 将Float32Array包装为Three.js属性
 *    - 参数：(array, itemSize)
 *    - itemSize=3表示每3个元素为一个顶点(x,y,z)
 * 
 * 应用场景：
 * - 星空、烟雾、雨雪效果
 * - 爆炸、火花特效
 * - 数据可视化点云
 */
import { useRef, useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import { Points, BufferGeometry, Float32BufferAttribute } from 'three'

function ParticleSystem() {
  const pointsRef = useRef<Points>(null)
  
  /**
   * 创建粒子几何体
   * 使用useMemo优化：几何体数据只计算一次
   */
  const particles = useMemo(() => {
    const count = 1000 // 粒子数量
    // 每个粒子3个坐标(x,y,z)，所以需要count*3个float
    const positions = new Float32Array(count * 3)
    
    // 随机生成粒子位置
    // (Math.random() - 0.5) * 10：生成-5到5之间的随机数
    for (let i = 0; i < count * 3; i++) {
      positions[i] = (Math.random() - 0.5) * 10
    }
    
    // 创建BufferGeometry并设置位置属性
    const geometry = new BufferGeometry()
    // Float32BufferAttribute：将数组包装为Three.js属性
    // 参数：(数组, itemSize) - itemSize=3表示每3个元素为一个顶点
    geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
    return geometry
  }, []) // 空依赖数组：只初始化一次

  // 粒子系统整体旋转动画
  useFrame((state) => {
    if (pointsRef.current) {
      // 使用elapsedTime创建连续旋转
      // 注意：这里用elapsedTime而不是delta，因为要基于绝对时间
      pointsRef.current.rotation.x = state.clock.elapsedTime * 0.1
      pointsRef.current.rotation.y = state.clock.elapsedTime * 0.15
    }
  })

  return (
    <points ref={pointsRef} position={[0, 3, 0]}>
      {/* primitive + attach：将原生Three.js对象附加到React组件 */}
      <primitive object={particles} attach="geometry" />
      {/* pointsMaterial：专门用于渲染点的材质 */}
      <pointsMaterial 
        size={0.05}              // 粒子大小（世界单位）
        color="#ffffff"          // 白色粒子
        sizeAttenuation={true}   // 根据距离调整大小（透视效果）
      />
    </points>
  )
}

export default ParticleSystem
