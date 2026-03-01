# 🚀 快速开始指南

## 第一步：查看教程

打开 `TUTORIAL.md` 文件，按照步骤 1-8 逐步学习。

## 第二步：运行简化版本

如果你想直接看到效果，可以运行简化版本：

### 方法 1：修改 App.tsx

在 `src/App.tsx` 中，将：
```tsx
import FlockingBirds from './components/FlockingBirds'
```

改为：
```tsx
import FlockingBirdsSimple from './components/FlockingBirdsSimple'
```

然后将：
```tsx
{demo === 'flocking' && <FlockingBirds />}
```

改为：
```tsx
{demo === 'flocking' && <FlockingBirdsSimple />}
```

### 方法 2：创建测试页面

创建一个新文件 `src/TestFlocking.tsx`：

```tsx
import { Canvas } from '@react-three/fiber'
import FlockingBirdsSimple from './components/FlockingBirdsSimple'

function TestFlocking() {
  return (
    <div style={{ width: '100vw', height: '100vh' }}>
      <Canvas camera={{ position: [0, 0, 350] }}>
        <FlockingBirdsSimple />
      </Canvas>
    </div>
  )
}

export default TestFlocking
```

然后在 `App.tsx` 中导入并使用它。

## 第三步：理解代码结构

### 简化版本的核心部分：

1. **数据结构**（第 20-23 行）
   ```tsx
   interface Bird {
     position: THREE.Vector3  // 位置
     velocity: THREE.Vector3  // 速度
   }
   ```

2. **初始化鸟的数据**（第 50-70 行）
   - 创建多只鸟
   - 随机位置和速度
   - 设置初始矩阵

3. **动画循环**（第 85-180 行）
   - 逃离捕食者
   - Boids 算法（分离、对齐、凝聚）
   - 速度限制
   - 边界检测
   - 更新位置

## 第四步：调整参数

在 `FlockingBirdsSimple.tsx` 的顶部，你可以调整这些参数：

```tsx
const BIRDS = 50           // 鸟的数量（试试改成 100）
const BOUNDS = 200         // 边界范围（试试改成 300）
const SEPARATION_DISTANCE = 20.0   // 分离距离（试试改成 30）
const ALIGNMENT_DISTANCE = 40.0    // 对齐距离
const COHESION_DISTANCE = 40.0     // 凝聚距离
const SPEED_LIMIT = 5.0            // 最大速度（试试改成 10）
```

## 第五步：实验和修改

### 实验 1：改变鸟的形状

找到第 30-40 行，修改顶点坐标：
```tsx
const vertices = new Float32Array([
  0, 0, 30,      // 头部
  0, 4, -20,     // 背部
  0, -4, -20,   // 腹部
])
```

试试改成：
```tsx
const vertices = new Float32Array([
  0, 0, 50,      // 更长的头部
  0, 8, -30,     // 更高的背部
  0, -8, -30,   // 更低的腹部
])
```

### 实验 2：改变颜色

找到第 44 行：
```tsx
const material = new THREE.MeshBasicMaterial({ color: 0xff6600 })
```

试试其他颜色：
- `0xff0000` - 红色
- `0x00ff00` - 绿色
- `0x0000ff` - 蓝色
- `0xffff00` - 黄色

### 实验 3：添加更多行为

在 `useFrame` 中，你可以添加：
- 向中心吸引
- 障碍物避让
- 食物追逐

## 常见问题

### Q: 鸟不移动？
检查：
1. `useFrame` 是否被调用
2. `instanceMatrix.needsUpdate` 是否设置为 `true`
3. `delta` 值是否正常（应该 > 0）

### Q: 性能问题？
1. 减少 `BIRDS` 数量
2. 检查是否有无限循环
3. 使用浏览器性能分析工具

### Q: 鸟的行为不自然？
1. 调整 `SEPARATION_DISTANCE`、`ALIGNMENT_DISTANCE`、`COHESION_DISTANCE`
2. 调整 `SPEED_LIMIT`
3. 检查边界检测逻辑

## 下一步

1. ✅ 理解简化版本的代码
2. ✅ 尝试修改参数
3. ✅ 阅读 `TUTORIAL.md` 了解详细步骤
4. ✅ 查看完整版本 `FlockingBirds.tsx` 学习 GPU 优化

祝你学习愉快！🎉
