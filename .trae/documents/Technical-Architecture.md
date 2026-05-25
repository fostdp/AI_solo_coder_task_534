# 板块构造与地震带模拟 - 技术架构文档

## 1. 架构设计

```mermaid
graph TD
    subgraph "前端层"
        A["React 18 + TypeScript"] --> B["Canvas 2D渲染"]
        A --> C["Zustand 状态管理"]
        A --> D["Tailwind CSS 样式"]
        A --> E["React Router 路由"]
    end
    
    subgraph "后端层"
        F["Express.js 4"] --> G["RESTful API"]
        F --> H["SQLite 数据库"]
        F --> I["better-sqlite3 驱动"]
    end
    
    subgraph "数据层"
        J["板块配置表"]
        K["地震记录表"]
        L["应力历史表"]
    end
    
    B --> M["板块拖拽交互"]
    B --> N["应力可视化"]
    B --> O["地震动画"]
    G --> P["获取板块数据"]
    G --> Q["保存地震记录"]
    G --> R["获取统计数据"]
    H --> J
    H --> K
    H --> L
```

## 2. 技术描述

- **前端**: React@18 + TypeScript + Vite + TailwindCSS@3 + Zustand
- **后端**: Express@4 + TypeScript + better-sqlite3
- **数据库**: SQLite (本地文件存储)
- **初始化工具**: vite-init (react-express-ts模板)
- **包管理器**: npm

## 3. 项目结构

```
plate-tectonics-simulator/
├── src/                    # 前端源码
│   ├── components/         # 组件
│   │   ├── Canvas/         # Canvas绘图组件
│   │   ├── ControlPanel/   # 控制面板组件
│   │   └── DataPanel/      # 数据面板组件
│   ├── hooks/              # 自定义Hooks
│   ├── pages/              # 页面
│   ├── store/              # Zustand状态管理
│   ├── utils/              # 工具函数
│   └── types/              # 类型定义
├── api/                    # 后端源码
│   ├── controllers/        # 控制器
│   ├── models/             # 数据模型
│   ├── routes/             # 路由
│   ├── db/                 # 数据库初始化
│   └── index.ts            # 后端入口
├── shared/                 # 共享类型
├── migrations/             # 数据库迁移
├── public/                 # 静态资源
└── package.json
```

## 4. 路由定义

| 路由 | 用途 |
|------|------|
| / | 主模拟页面 |

## 5. API定义

### 5.1 板块配置API

```typescript
// GET /api/plates - 获取所有板块
interface Plate {
  id: number;
  name: string;
  nameCn: string;
  color: string;
  boundary: { x: number; y: number }[];
  position: { x: number; y: number };
  velocity: { x: number; y: number };
}

// Response: Plate[]
```

### 5.2 地震记录API

```typescript
// POST /api/earthquakes - 创建地震记录
interface EarthquakeRequest {
  latitude: number;
  longitude: number;
  magnitude: number;
  depth: number;
  stressAccumulated: number;
  plateId: number;
}

// GET /api/earthquakes - 获取地震记录
interface EarthquakeResponse {
  id: number;
  latitude: number;
  longitude: number;
  magnitude: number;
  depth: number;
  stressAccumulated: number;
  plateId: number;
  timestamp: string;
}

// Response: EarthquakeResponse[]
```

### 5.3 应力历史API

```typescript
// GET /api/stress-history - 获取应力历史
interface StressHistory {
  id: number;
  plateId: number;
  stressValue: number;
  timestamp: string;
}

// POST /api/stress-history - 记录应力数据
```

## 6. 服务器架构

```mermaid
graph LR
    A["客户端"] --> B["Express Server"]
    B --> C["Routes"]
    C --> D["Controllers"]
    D --> E["Models"]
    E --> F["SQLite DB"]
```

## 7. 数据模型

### 7.1 ER图

```mermaid
erDiagram
    PLATES {
        INTEGER id PK
        TEXT name
        TEXT name_cn
        TEXT color
        TEXT boundary
        REAL pos_x
        REAL pos_y
        REAL vel_x
        REAL vel_y
    }
    
    EARTHQUAKES {
        INTEGER id PK
        REAL latitude
        REAL longitude
        REAL magnitude
        REAL depth
        REAL stress_accumulated
        INTEGER plate_id FK
        DATETIME timestamp
    }
    
    STRESS_HISTORY {
        INTEGER id PK
        INTEGER plate_id FK
        REAL stress_value
        DATETIME timestamp
    }
    
    PLATES ||--o{ EARTHQUAKES : "causes"
    PLATES ||--o{ STRESS_HISTORY : "has"
```

### 7.2 DDL语句

```sql
-- 板块表
CREATE TABLE IF NOT EXISTS plates (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  name_cn TEXT NOT NULL,
  color TEXT NOT NULL,
  boundary TEXT NOT NULL,  -- JSON格式存储边界坐标
  pos_x REAL DEFAULT 0,
  pos_y REAL DEFAULT 0,
  vel_x REAL DEFAULT 0,
  vel_y REAL DEFAULT 0
);

-- 地震记录表
CREATE TABLE IF NOT EXISTS earthquakes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  latitude REAL NOT NULL,
  longitude REAL NOT NULL,
  magnitude REAL NOT NULL,
  depth REAL DEFAULT 10,
  stress_accumulated REAL NOT NULL,
  plate_id INTEGER,
  timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (plate_id) REFERENCES plates(id)
);

-- 应力历史表
CREATE TABLE IF NOT EXISTS stress_history (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  plate_id INTEGER,
  stress_value REAL NOT NULL,
  timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (plate_id) REFERENCES plates(id)
);

-- 初始化板块数据
INSERT INTO plates (name, name_cn, color, boundary, pos_x, pos_y, vel_x, vel_y) VALUES
('Pacific Plate', '太平洋板块', '#1e88e5', '[[...]]', 0, 0, 0.5, -0.2),
('North American Plate', '北美板块', '#43a047', '[[...]]', -200, -50, -0.3, 0.1),
('Eurasian Plate', '欧亚板块', '#f4511e', '[[...]]', 100, -100, 0.2, 0.15),
('African Plate', '非洲板块', '#ffb300', '[[...]]', 0, 100, 0.1, -0.3),
('South American Plate', '南美板块', '#8e24aa', '[[...]]', -250, 100, -0.4, -0.1),
('Australian Plate', '澳大利亚板块', '#00897b', '[[...]]', 200, 150, 0.6, 0.2),
('Antarctic Plate', '南极洲板块', '#546e7a', '[[...]]', 0, 250, 0, -0.5);
```

## 8. 核心算法

### 8.1 应力计算
```typescript
// 基于板块相对速度和距离计算应力
function calculateStress(plateA: Plate, plateB: Plate): number {
  const distance = Math.sqrt(
    Math.pow(plateA.position.x - plateB.position.x, 2) +
    Math.pow(plateA.position.y - plateB.position.y, 2)
  );
  const relativeVelocity = Math.sqrt(
    Math.pow(plateA.velocity.x - plateB.velocity.x, 2) +
    Math.pow(plateA.velocity.y - plateB.velocity.y, 2)
  );
  return (relativeVelocity * 10) / (distance + 1);
}
```

### 8.2 地震触发
```typescript
// 应力超过阈值时触发地震
function checkEarthquake(stress: number, threshold: number): boolean {
  return stress >= threshold;
}

// 根据应力计算震级
function calculateMagnitude(stress: number): number {
  const baseMagnitude = 2 + Math.random() * 2;
  return Math.min(9, baseMagnitude + (stress / 100));
}
```

## 9. 性能优化
- Canvas使用requestAnimationFrame进行高效渲染
- 事件防抖处理拖拽操作
- 状态分片更新，避免不必要的重渲染
- 数据库查询使用索引优化
