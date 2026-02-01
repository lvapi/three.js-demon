/**
 * ============================================
 * 材质效果 Demo - 发光材质
 * ============================================
 * 
 * 技术点：
 * 1. emissive - 自发光颜色
 *    - 材质自身发出的光，不受场景光照影响
 *    - 常用于霓虹灯、LED、能量效果
 *    - 即使没有光源也能看到物体
 * 
 * 2. emissiveIntensity - 发光强度
 *    - 控制自发光亮度
 *    - 0-1之间，值越大越亮
 *    - 可以超过1实现过曝效果
 * 
 * 3. torusGeometry - 圆环几何体
 *    - args[0]：主半径（圆环中心到管中心的距离）
 *    - args[1]：管半径（圆环管的粗细）
 *    - args[2]：径向分段数
 *    - args[3]：管分段数
 * 
 * 应用场景：
 * - 霓虹灯效果
 * - 能量球、魔法效果
 * - UI元素高亮
 */
import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Mesh } from 'three'

// 发光材质效果
function GlowingMaterial() {
  const meshRef = useRef<Mesh>(null)
  
  useFrame((state) => {
    if (meshRef.current) {
      meshRef.current.rotation.y = state.clock.elapsedTime * 0.5
    }
  })

  return (
    <mesh ref={meshRef} position={[-3, 2, -2]}>
      {/* torusGeometry：圆环，参数为[主半径, 管半径, 径向分段, 管分段] */}
      <torusGeometry args={[0.5, 0.2, 16, 100]} />
      <meshStandardMaterial 
        color="#00ff88"           // 基础颜色
        emissive="#00ff88"         // 自发光颜色（不受光照影响）
        emissiveIntensity={0.5}     // 发光强度（0-1，可超过1）
      />
    </mesh>
  )
}

/**
 * ============================================
 * 材质效果 Demo - 透明材质
 * ============================================
 * 
 * 技术点：
 * 1. transparent - 启用透明度
 *    - 必须设置为true才能使用opacity
 *    - 开启后支持alpha混合
 * 
 * 2. opacity - 不透明度
 *    - 0：完全透明
 *    - 1：完全不透明
 *    - 0.6：60%不透明，40%透明
 * 
 * 3. roughness - 粗糙度（PBR材质）
 *    - 0：完全光滑（镜面反射）
 *    - 1：完全粗糙（漫反射）
 *    - 0.1：接近镜面，高反射
 * 
 * 4. metalness - 金属度（PBR材质）
 *    - 0：非金属（如塑料、陶瓷）
 *    - 1：金属（如钢铁、黄金）
 *    - 0.8：接近金属材质
 * 
 * 5. octahedronGeometry - 八面体几何体
 *    - args[0]：半径
 *    - args[1]：细节级别（细分次数）
 * 
 * PBR材质说明：
 * - meshStandardMaterial基于物理的渲染
 * - roughness + metalness 控制材质外观
 * - 低roughness + 高metalness = 金属光泽
 * - 高roughness + 低metalness = 磨砂塑料
 * 
 * 应用场景：
 * - 玻璃、水晶效果
 * - 半透明UI元素
 * - 水、气泡效果
 */
// 透明材质效果
function TransparentMaterial() {
  const meshRef = useRef<Mesh>(null)
  
  useFrame((state) => {
    if (meshRef.current) {
      // 多轴旋转创造更复杂的视觉效果
      meshRef.current.rotation.x = state.clock.elapsedTime * 0.3
      meshRef.current.rotation.z = state.clock.elapsedTime * 0.2
    }
  })

  return (
    <mesh ref={meshRef} position={[3, 2, -2]}>
      {/* octahedronGeometry：八面体，参数为[半径, 细节级别] */}
      <octahedronGeometry args={[0.6, 0]} />
      <meshStandardMaterial 
        color="#ff6b9d"        // 基础颜色
        transparent            // 启用透明度（必须）
        opacity={0.6}          // 不透明度（0-1）
        roughness={0.1}        // 粗糙度：接近镜面（0=光滑，1=粗糙）
        metalness={0.8}        // 金属度：接近金属（0=非金属，1=金属）
      />
    </mesh>
  )
}

/**
 * ============================================
 * 材质效果 Demo - 反射材质
 * ============================================
 * 
 * 技术点：
 * 1. 高金属度 + 低粗糙度 = 镜面反射
 *    - metalness: 0.9（接近金属）
 *    - roughness: 0.1（接近镜面）
 *    - 组合效果：类似抛光金属或镜子
 * 
 * 2. torusKnotGeometry - 圆环扭结几何体
 *    - args[0]：半径
 *    - args[1]：管半径
 *    - args[2]：径向分段数（影响平滑度）
 *    - args[3]：管分段数
 *    - 复杂的几何形状展示反射效果
 * 
 * 3. PBR材质反射原理
 *    - 低roughness：表面光滑，反射清晰
 *    - 高metalness：金属特性，反射环境光
 *    - 反射内容来自场景中的环境贴图或光源
 * 
 * 应用场景：
 * - 金属材质（钢铁、黄金、银）
 * - 镜面效果
 * - 水面反射
 * - 汽车漆面
 */
// 反射材质效果
function ReflectiveMaterial() {
  const meshRef = useRef<Mesh>(null)
  
  useFrame((state) => {
    if (meshRef.current) {
      meshRef.current.rotation.y = state.clock.elapsedTime * 0.4
    }
  })

  return (
    <mesh ref={meshRef} position={[0, 2, -3]}>
      {/* torusKnotGeometry：圆环扭结，复杂几何体展示反射效果 */}
      <torusKnotGeometry args={[0.4, 0.15, 100, 16]} />
      <meshStandardMaterial 
        color="#4a90e2"        // 基础颜色（金属会受此影响）
        roughness={0.1}        // 低粗糙度：接近镜面
        metalness={0.9}        // 高金属度：接近金属
        // 组合效果：抛光金属/镜面反射
      />
    </mesh>
  )
}

export { GlowingMaterial, TransparentMaterial, ReflectiveMaterial }
