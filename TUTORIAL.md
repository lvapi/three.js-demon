# 鸟群模拟效果 - 分步骤实现教程

## 📚 目录
1. [前置知识](#前置知识)
2. [步骤 1：创建基础场景](#步骤-1创建基础场景)
3. [步骤 2：创建单只鸟的几何体](#步骤-2创建单只鸟的几何体)
4. [步骤 3：渲染单只鸟](#步骤-3渲染单只鸟)
5. [步骤 4：创建多只鸟（CPU 版本）](#步骤-4创建多只鸟cpu-版本)
6. [步骤 5：实现基础动画](#步骤-5实现基础动画)
7. [步骤 6：实现 Boids 算法](#步骤-6实现-boids-算法)
8. [步骤 7：添加鼠标交互](#步骤-7添加鼠标交互)
9. [步骤 8：优化为 GPU 版本（高级）](#步骤-8优化为-gpu-版本高级)

---

## 前置知识

在开始之前，你需要了解：

### 1. React Three Fiber 基础
- `Canvas`：3D 场景容器
- `mesh`：3D 对象（几何体 + 材质）
- `useFrame`：动画循环 Hook
- `useThree`：访问 Three.js 对象

### 2. Three.js 基础概念
- **几何体（Geometry）**：定义物体的形状（顶点、面）
- **材质（Material）**：定义物体的外观（颜色、纹理）
- **网格（Mesh）**：几何体 + 材质 = 可见的 3D 对象
- **向量（Vector3）**：表示 3D 空间中的位置或方向

### 3. Boids 算法核心思想
- **分离（Separation）**：避免与邻近个体碰撞
- **对齐（Alignment）**：与邻近个体保持相同方向
- **凝聚（Cohesion）**：向邻近个体的中心移动

---

## 步骤 1：创建基础场景

### 目标
创建一个空的 3D 场景，设置相机和背景。

### 代码

```tsx
import { Canvas } from '@react-three/fiber'

function FlockingBirds() {
  return (
    <Canvas
      camera={{ position: [0, 0, 350], fov: 75 }}
      style={{ width: '100vw', height: '100vh' }}
    >
      {/* 背景颜色 */}
      <color attach="background" args={[0xffffff]} />
      
      {/* 雾效（可选） */}
      <fog attach="fog" args={[0xffffff, 100, 1000]} />
    </Canvas>
  )
}

export default FlockingBirds
```

### 解释
- `Canvas`：创建 3D 场景
- `camera`：设置相机位置和视野角度
- `color`：设置背景颜色
- `fog`：添加雾效，增加深度感

### 测试
运行后应该看到一个白色的场景。

---

## 步骤 2：创建单只鸟的几何体

### 目标
创建一个简单的鸟形状（三角形）。

### 代码

```tsx
import { useMemo } from 'react'
import * as THREE from 'three'

function FlockingBirds() {
  // 创建鸟的几何体（简单的三角形）
  const birdGeometry = useMemo(() => {
    const geometry = new THREE.BufferGeometry()
    
    // 定义 3 个顶点（形成一个三角形）
    const vertices = new Float32Array([
      0, 0, 0,      // 顶点 1：头部
      -10, -5, 0,  // 顶点 2：左翅膀
      10, -5, 0,   // 顶点 3：右翅膀
    ])
    
    // 设置顶点属性
    geometry.setAttribute('position', new THREE.BufferAttribute(vertices, 3))
    
    return geometry
  }, [])

  return (
    <Canvas camera={{ position: [0, 0, 350] }}>
      <color attach="background" args={[0xffffff]} />
      
      {/* 渲染单只鸟 */}
      <mesh geometry={birdGeometry}>
        <meshBasicMaterial color="orange" />
      </mesh>
    </Canvas>
  )
}

export default FlockingBirds
```

### 解释
- `BufferGeometry`：高性能几何体
- `Float32Array`：存储顶点坐标（x, y, z）
- `setAttribute`：将顶点数据绑定到几何体
- `mesh`：将几何体和材质组合成可见对象

### 测试
应该看到一个橙色三角形在屏幕中央。

---

## 步骤 3：改进鸟的形状

### 目标
创建更真实的鸟形状（身体 + 两个翅膀）。

### 代码

```tsx
const birdGeometry = useMemo(() => {
  const geometry = new THREE.BufferGeometry()
  
  // 定义 6 个顶点（形成 3 个三角形）
  const vertices = new Float32Array([
    // 身体三角形
    0, 0, 30,      // 头部
    0, 4, -20,     // 背部
    0, -4, -20,   // 腹部
    
    // 左翅膀三角形
    0, 0, -15,
    -20, 0, 0,
    0, 0, 15,
    
    // 右翅膀三角形
    0, 0, 15,
    20, 0, 0,
    0, 0, -15,
  ])
  
  // 定义索引（指定哪些顶点组成三角形）
  const indices = new Uint16Array([
    0, 1, 2,  // 身体
    3, 4, 5,  // 左翅膀
    6, 7, 8,  // 右翅膀
  ])
  
  geometry.setAttribute('position', new THREE.BufferAttribute(vertices, 3))
  geometry.setIndex(new THREE.BufferAttribute(indices, 1))
  
  // 缩小尺寸
  geometry.scale(0.2, 0.2, 0.2)
  
  return geometry
}, [])
```

### 解释
- 使用多个三角形组成更复杂的形状
- `setIndex`：定义三角形的顶点顺序
- `scale`：缩小几何体到合适尺寸

### 测试
应该看到一只更真实的鸟（有身体和翅膀）。

---

## 步骤 4：创建多只鸟（CPU 版本）

### 目标
使用 `InstancedMesh` 高效渲染多只鸟。

### 代码

```tsx
import { useRef, useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'

const BIRDS = 50  // 鸟的数量

function FlockingBirds() {
  const meshRef = useRef<THREE.InstancedMesh>(null)
  
  // 创建鸟的几何体（同步骤 3）
  const birdGeometry = useMemo(() => {
    // ... 之前的代码 ...
  }, [])
  
  // 创建材质
  const material = useMemo(() => {
    return new THREE.MeshBasicMaterial({ color: 0xff6600 })
  }, [])
  
  // 初始化鸟的位置
  useEffect(() => {
    if (!meshRef.current) return
    
    const matrix = new THREE.Matrix4()
    
    for (let i = 0; i < BIRDS; i++) {
      // 随机位置
      const x = (Math.random() - 0.5) * 200
      const y = (Math.random() - 0.5) * 200
      const z = (Math.random() - 0.5) * 200
      
      // 设置矩阵（位置）
      matrix.setPosition(x, y, z)
      meshRef.current.setMatrixAt(i, matrix)
    }
    
    meshRef.current.instanceMatrix.needsUpdate = true
  }, [])

  return (
    <Canvas camera={{ position: [0, 0, 350] }}>
      <color attach="background" args={[0xffffff]} />
      
      {/* 使用 InstancedMesh 渲染多只鸟 */}
      <instancedMesh
        ref={meshRef}
        args={[birdGeometry, material, BIRDS]}
      />
    </Canvas>
  )
}

export default FlockingBirds
```

### 解释
- `InstancedMesh`：高效渲染多个相同几何体
- `setMatrixAt`：设置每只鸟的位置
- `instanceMatrix.needsUpdate`：标记需要更新 GPU 缓冲区

### 测试
应该看到 50 只橙色鸟随机分布在场景中。

---

## 步骤 5：实现基础动画

### 目标
让鸟在空间中移动。

### 代码

```tsx
// 存储每只鸟的数据
interface Bird {
  position: THREE.Vector3
  velocity: THREE.Vector3
}

function FlockingBirds() {
  const meshRef = useRef<THREE.InstancedMesh>(null)
  const birdsRef = useRef<Bird[]>([])
  
  // 初始化鸟的数据
  useEffect(() => {
    birdsRef.current = Array.from({ length: BIRDS }, () => ({
      position: new THREE.Vector3(
        (Math.random() - 0.5) * 200,
        (Math.random() - 0.5) * 200,
        (Math.random() - 0.5) * 200
      ),
      velocity: new THREE.Vector3(
        (Math.random() - 0.5) * 2,
        (Math.random() - 0.5) * 2,
        (Math.random() - 0.5) * 2
      ),
    }))
  }, [])
  
  // 动画循环
  useFrame((state, delta) => {
    if (!meshRef.current) return
    
    const matrix = new THREE.Matrix4()
    
    birdsRef.current.forEach((bird, i) => {
      // 更新位置：position = position + velocity * delta
      bird.position.add(bird.velocity.clone().multiplyScalar(delta * 10))
      
      // 边界检测：如果超出范围，反转速度
      if (Math.abs(bird.position.x) > 100) bird.velocity.x *= -1
      if (Math.abs(bird.position.y) > 100) bird.velocity.y *= -1
      if (Math.abs(bird.position.z) > 100) bird.velocity.z *= -1
      
      // 更新矩阵
      matrix.setPosition(bird.position)
      meshRef.current!.setMatrixAt(i, matrix)
    })
    
    meshRef.current.instanceMatrix.needsUpdate = true
  })

  return (
    // ... 之前的代码 ...
  )
}
```

### 解释
- `useFrame`：每帧调用，`delta` 是时间间隔
- `bird.position.add`：更新位置
- 边界检测：防止鸟飞出场景

### 测试
应该看到鸟在空间中移动，碰到边界会反弹。

---

## 步骤 6：实现 Boids 算法

### 目标
实现群体行为（分离、对齐、凝聚）。

### 代码

```tsx
const SEPARATION_DISTANCE = 20.0  // 分离距离
const ALIGNMENT_DISTANCE = 40.0   // 对齐距离
const COHESION_DISTANCE = 40.0    // 凝聚距离
const SPEED_LIMIT = 5.0           // 速度限制

useFrame((state, delta) => {
  if (!meshRef.current) return
  
  const matrix = new THREE.Matrix4()
  
  birdsRef.current.forEach((bird, i) => {
    let velocity = bird.velocity.clone()
    
    // 1. 分离：远离邻近个体
    const separation = new THREE.Vector3()
    let separationCount = 0
    
    // 2. 对齐：与邻近个体保持相同方向
    const alignment = new THREE.Vector3()
    let alignmentCount = 0
    
    // 3. 凝聚：向邻近个体中心移动
    const cohesion = new THREE.Vector3()
    let cohesionCount = 0
    
    // 遍历所有其他鸟
    birdsRef.current.forEach((other, j) => {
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
      velocity.add(alignment.divideScalar(alignmentCount).normalize())
    }
    if (cohesionCount > 0) {
      const center = cohesion.divideScalar(cohesionCount)
      velocity.add(center.sub(bird.position).normalize())
    }
    
    // 速度限制
    if (velocity.length() > SPEED_LIMIT) {
      velocity.normalize().multiplyScalar(SPEED_LIMIT)
    }
    
    // 更新速度和位置
    bird.velocity.copy(velocity)
    bird.position.add(velocity.clone().multiplyScalar(delta * 10))
    
    // 更新矩阵
    matrix.setPosition(bird.position)
    meshRef.current!.setMatrixAt(i, matrix)
  })
  
  meshRef.current.instanceMatrix.needsUpdate = true
})
```

### 解释
- **分离**：计算远离邻近个体的方向
- **对齐**：计算邻近个体的平均速度方向
- **凝聚**：计算邻近个体的中心位置
- 三个规则组合产生自然的群体行为

### 测试
应该看到鸟群形成自然的群体行为（聚集、分离、转向）。

---

## 步骤 7：添加鼠标交互

### 目标
让鼠标作为捕食者，影响鸟群。

### 代码

```tsx
const [mouse, setMouse] = useState({ x: 0, y: 0 })
const PREDATOR_RADIUS = 150.0  // 捕食者影响半径

// 处理鼠标移动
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

// 在 useFrame 中添加捕食者行为
useFrame((state, delta) => {
  // ... 之前的代码 ...
  
  birdsRef.current.forEach((bird, i) => {
    let velocity = bird.velocity.clone()
    
    // 计算捕食者位置（鼠标位置）
    const predator = new THREE.Vector3(
      0.5 * mouse.x * 200 / (window.innerWidth / 2),
      -0.5 * mouse.y * 200 / (window.innerHeight / 2),
      0
    )
    
    // 逃离捕食者
    const dirToPredator = predator.clone().sub(bird.position)
    dirToPredator.z = 0
    const distToPredator = dirToPredator.length()
    
    if (distToPredator < PREDATOR_RADIUS) {
      const f = (1 - distToPredator / PREDATOR_RADIUS) * delta * 50
      velocity.add(dirToPredator.normalize().multiplyScalar(f))
    }
    
    // ... 继续 Boids 算法 ...
  })
})
```

### 解释
- 监听鼠标移动事件
- 将鼠标位置转换为 3D 空间中的捕食者位置
- 鸟检测到捕食者时加速逃离

### 测试
移动鼠标，鸟群应该会避开鼠标位置。

---

## 步骤 8：优化为 GPU 版本（高级）

### 目标
使用 GPU 计算提高性能（适合大量鸟）。

### 说明
GPU 版本使用 `GPUComputationRenderer` 在 GPU 上并行计算，性能更好但更复杂。

**建议**：
- 如果鸟的数量 < 100，CPU 版本足够
- 如果鸟的数量 > 500，考虑 GPU 版本
- 初学者先掌握 CPU 版本，再学习 GPU 版本

### 关键概念
1. **纹理存储**：将位置和速度存储在纹理中
2. **计算着色器**：在 GPU 上更新位置和速度
3. **渲染着色器**：从纹理读取数据渲染鸟

详细实现请参考 `FlockingBirds.tsx` 中的 GPU 版本代码。

---

## 🎉 完成！

现在你已经实现了完整的鸟群模拟效果！

### 下一步学习方向
1. **优化性能**：使用 GPU 计算
2. **改进视觉效果**：添加翅膀扇动动画
3. **添加更多行为**：障碍物、食物等
4. **调整参数**：实验不同的距离和速度参数

### 常见问题

**Q: 鸟不移动？**
- 检查 `useFrame` 是否被调用
- 检查 `instanceMatrix.needsUpdate` 是否设置为 `true`

**Q: 性能问题？**
- 减少鸟的数量
- 使用 `InstancedMesh` 而不是多个 `Mesh`
- 考虑使用 GPU 版本

**Q: 鸟的行为不自然？**
- 调整分离、对齐、凝聚的距离参数
- 调整速度限制
- 检查边界检测逻辑

---

## 📝 完整代码示例

查看 `src/components/FlockingBirds.tsx` 获取完整实现。

祝你学习愉快！🚀
