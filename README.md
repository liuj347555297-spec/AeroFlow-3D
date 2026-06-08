# AeroFlow 3D

> 汽车3D风洞可视化评测平台 - 纯 Web Three.js 技术演示

## 项目简介

AeroFlow 3D 是一个基于 Three.js 的汽车3D风洞可视化平台，可在浏览器中展示汽车模型、风洞粒子效果，并支持轮毂/轮胎切换展示。

## 功能特性

- 3D 汽车模型展示（360° 旋转、缩放）
- 风洞粒子流线可视化
- GLB/GLTF 本地模型上传，自动替换风洞中的车辆并按场景尺寸居中缩放
- 轮毂/轮胎 DIY 切换
- 汽车空气动力学原理科普

## 为什么推荐上传 GLB

GLB 是 glTF 的二进制打包格式，能把模型网格、材质、贴图和场景层级放进单个文件。对这个 Web 风洞 Demo 来说，它比散落的 OBJ/FBX/贴图文件更适合上传：用户只需要选择一个文件，浏览器可以直接交给 Three.js 的 GLTFLoader 解析，不需要额外处理材质路径丢失、贴图跨域或多文件拖拽的问题。GLB 也更容易做缓存、传输和大小控制，适合在前端快速预览改装车模型。

## 风洞烟线模型

风洞效果基于简化的汽车外流物理规则：烟线从入口种子点生成，车身和轮胎作为不可穿透轮廓处理，车顶、底盘、侧面、轮毂附近使用不同的近似流场。详细调研依据和实现假设见 [docs/airflow-model.md](docs/airflow-model.md)。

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
