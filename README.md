# AeroFlow 3D

> 汽车3D风洞可视化评测平台 - 纯 Web Three.js 技术演示

## 项目简介

AeroFlow 3D 是一个基于 Three.js 的汽车3D风洞可视化平台，可在浏览器中展示汽车模型、风洞粒子效果，并支持轮毂/轮胎切换展示。

## 功能特性

- 3D 汽车模型展示（360° 旋转、缩放）
- 风洞粒子流线可视化
- 轮毂/轮胎 DIY 切换
- 汽车空气动力学原理科普

## 技术栈

- Three.js r128+
- Vite
- 原生 JavaScript

## 预览截图

### 首页 - 3D汽车展示 + 风洞效果
![首页截图](screenshots/home.png)

### 轮毂切换页面
![轮毂切换](screenshots/wheels.png)

### 科普页面
![科普页面](screenshots/knowledge.png)

## 在线预览

访问：https://liuj347555297-spec.github.io/AeroFlow-3D/

## 本地运行

```bash
npm install
npm run dev
```

然后访问 http://localhost:5173/

## 项目结构

```
├── src/
│   ├── app/          # 应用控制器
│   ├── data/         # 数据配置
│   ├── scene/        # Three.js 场景管理
│   ├── main.js       # 入口文件
│   └── styles.css    # 样式文件
├── public/           # 静态资源
├── dist/             # 构建输出
└── index.html        # HTML入口
```

## License

MIT
