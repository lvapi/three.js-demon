/**. . 
 * ============================================
 * 动画效果 Demo - 缓动动画（正弦波）
 * ============================================
 * 
 * 技术点：
 * 1. Math.sin() - 正弦函数
 *    - 返回值：-1 到 1 之间周期性变化
 *    - 周期：2π（约6.28秒）
 *    - 平滑的加速和减速（缓动效果）
 * 
 * 2. elapsedTime - 绝对时间
 *    - 从场景开始到现在的总时间（秒）
 *    - 适合创建周期性动画
 *    - 不受帧率影响，动画速度恒定
 * 
 * 3. 正弦波动画公式
 *    - y = amplitude * sin(frequency * time) + offset
 *    - amplitude：振幅（0.5 = 上下各0.5单位）
 *    - frequency：频率（1 = 每2π秒一个周期）
 *    - offset：偏移量（1.5 = 中心位置）
 * 
 * 4. 缓动效果优势
 *    - 自然的加速和减速
 *    - 无限循环，无需重置
 *    - 数学函数保证平滑性
 * 
 * 应用场景：
 * - 呼吸动画
 * - 悬浮效果
 * - 周期性运动
 * - UI元素动画
 */
import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Mesh } from 'three'

// 缓动动画效果（使用正弦波）
function EasingAnimation() {
  const meshRef = useRef<Mesh>(null)
  
  useFrame((state) => {
    if (meshRef.current) {
      const time = state.clock.elapsedTime

      /**
       * 正弦波动画公式：
       * y = amplitude * sin(frequency * time) + offset
       * - Math.sin(time)：基础正弦波（-1到1）
       * - * 0.5：振幅（上下各0.5单位）
       * - + 1.5：垂直偏移（中心位置在y=1.5）
       * 结果：物体在y=1.0到y=2.0之间平滑上下运动
       */
      const y = Math.sin(time) * 0.5 + 1.5
      meshRef.current.position.y = y
      
      // 同时旋转，增加视觉复杂度
      meshRef.current.rotation.y = time * 0.5
    }
  })

  return (
    <mesh ref={meshRef} position={[-3, 1.5, 2]}>
      {/* coneGeometry：圆锥体，参数为[底部半径, 高度, 分段数] */}
      <coneGeometry args={[0.5, 1, 8]} />
      <meshStandardMaterial color="#ff9500" />
    </mesh>
  )
}

/**
 * ============================================
 * 动画效果 Demo - 物理弹跳动画
 * ============================================
 * 
 * 技术点：
 * 1. 物理模拟 - 重力和速度
 *    - 使用delta时间确保物理准确性
 *    - 重力加速度：9.8 m/s²（真实物理值）
 *    - 速度累积：v = v + a * dt
 *    - 位置更新：p = p + v * dt
 * 
 * 2. useRef存储状态
 *    - velocity：当前速度（可正可负）
 *    - position：当前位置
 *    - 使用ref避免触发重新渲染
 * 
 * 3. 碰撞检测
 *    - 检测位置是否低于地面（0.5）
 *    - 碰撞时反转速度方向
 *    - 乘以衰减系数（0.8）模拟能量损失
 * 
 * 4. 能量衰减
 *    - velocity *= -0.8：每次弹跳损失20%能量
 *    - 负号：反转方向（向上弹起）
 *    - 最终物体会停止在地面
 * 
 * 5. delta vs elapsedTime
 *    - delta：用于物理模拟（时间步长）
 *    - elapsedTime：用于周期性动画
 *    - 物理模拟必须用delta保证准确性
 * 
 * 物理公式：
 * - 重力：v -= g * dt
 * - 位移：p += v * dt
 * - 碰撞：v = -v * damping
 * 
 * 应用场景：
 * - 球类物理
 * - 掉落动画
 * - 游戏物理
 * - 交互反馈
 */
// 弹跳动画效果
function BouncingAnimation() {
  const meshRef = useRef<Mesh>(null)
  // 使用ref存储物理状态，避免触发重新渲染
  const velocity = useRef(0)      // 当前速度（m/s）
  const position = useRef(1.5)    // 当前位置（初始高度）
  
  useFrame((_state, delta) => {
    if (meshRef.current) {
      /**
       * 物理模拟：重力 + 速度 + 位置更新
       * 使用delta确保物理准确性（与帧率无关）
       */
      // 重力加速度：每秒减少9.8 m/s的速度
      velocity.current -= 9.8 * delta
      // 位置更新：根据速度移动
      position.current += velocity.current * delta
      
      // 碰撞检测：如果低于地面（0.5）
      if (position.current < 0.5) {
        position.current = 0.5  // 限制在地面
        // 弹跳：反转速度并衰减（损失20%能量）
        velocity.current *= -0.8
      }
      
      meshRef.current.position.y = position.current
      // 旋转增加视觉效果
      meshRef.current.rotation.x += delta * 2
    }
  })

  return (
    <mesh ref={meshRef} position={[3, 1.5, 2]}>
      {/* dodecahedronGeometry：十二面体，参数为[半径, 细节级别] */}
      <dodecahedronGeometry args={[0.4, 0]} />
      <meshStandardMaterial color="#9b59b6" />
    </mesh>
  )
}

/**
 * ============================================
 * 动画效果 Demo - 缩放脉冲动画
 * ============================================
 * 
 * 技术点：
 * 1. scale属性 - 缩放变换
 *    - scale.set(x, y, z)：设置各轴缩放
 *    - 1.0 = 原始大小
 *    - >1.0 = 放大，<1.0 = 缩小
 *    - 统一缩放：x=y=z 保持形状
 * 
 * 2. 脉冲效果公式
 *    - scale = base + amplitude * sin(frequency * time)
 *    - base = 1.0（基础大小）
 *    - amplitude = 0.3（缩放幅度30%）
 *    - frequency = 2（频率，控制脉冲速度）
 *    - 结果：在0.7到1.3之间周期性变化
 * 
 * 3. 组合动画
 *    - 同时进行缩放和旋转
 *    - 创造更丰富的视觉效果
 *    - 不同速度的组合增加复杂度
 * 
 * 4. scale.set() vs scale.x/y/z
 *    - set()：一次性设置所有轴
 *    - 统一缩放时更简洁
 *    - 性能相同
 * 
 * 应用场景：
 * - 心跳动画
 * - 呼吸效果
 * - 能量聚集
 * - 选中高亮
 * - UI反馈
 */
// 缩放脉冲动画
function PulsingAnimation() {
  const meshRef = useRef<Mesh>(null)
  
  useFrame((state) => {
    if (meshRef.current) {
      /**
       * 脉冲缩放公式：
       * scale = 1.0 + sin(time * 2) * 0.3
       * - 基础大小：1.0
       * - 振幅：0.3（±30%变化）
       * - 频率：2（每π秒一个周期，约1.57秒）
       * 结果：在0.7到1.3之间平滑缩放
       */
      const scale = 1 + Math.sin(state.clock.elapsedTime * 2) * 0.3
      // 统一缩放：保持形状不变
      meshRef.current.scale.set(scale, scale, scale)
      // 同时旋转，增加视觉复杂度
      meshRef.current.rotation.y = state.clock.elapsedTime
    }
  })

  return (
    <mesh ref={meshRef} position={[0, 1.5, 2]}>
      {/* icosahedronGeometry：二十面体，参数为[半径, 细节级别] */}
      <icosahedronGeometry args={[0.5, 0]} />
      <meshStandardMaterial color="#e74c3c" />
    </mesh>
  )
}

export { EasingAnimation, BouncingAnimation, PulsingAnimation }
