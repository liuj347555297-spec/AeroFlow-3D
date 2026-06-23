export const zhCN = {
  app: {
    sceneLabel: "AutoWind 3D风洞展示",
    demoName: "3D 风洞可视化 Demo",
    modeLabel: "页面模式",
    tabs: {
      showcase: "风洞",
      customize: "换装",
      learn: "科普",
    },
  },
  showcase: {
    eyebrow: "Wind Tunnel",
    title: "通用概念车空气流线展示",
    windToggle: "风洞",
    rotateToggle: "自动旋转",
    windSpeed: "风速",
    wakeMetric: "尾流扰动",
    currentWheel: "当前轮毂",
    wake: {
      strong: "强",
      light: "轻",
      medium: "中等",
    },
    hudOn: "蓝色顺流 / 红橙高负载与尾流",
    hudOff: "风洞已关闭",
  },
  customize: {
    eyebrow: "Customization",
    title: "轮毂与车色",
    uploadLabel: "自定义模型",
    uploadTitle: "上传 GLB 车模",
    uploadReason:
      "GLB 把网格、材质、贴图打包在一个二进制文件里，浏览器加载稳定，也更适合直接放进 Three.js 风洞场景。",
    chooseFile: "选择文件",
    resetModel: "恢复默认概念车",
    bodyColor: "车身颜色",
    wheelStyle: "轮毂样式",
    focusWheel: "查看轮毂",
    cooling: "散热",
    noise: "静音",
    efficiency: "效率",
  },
  upload: {
    idle: "拖入或选择 .glb 文件，模型会在本地浏览器中解析。",
    reset: "已恢复默认概念车。可继续上传 .glb 文件进行替换。",
    loading: (name) => `正在载入 ${name}...`,
    success: "模型已放入风洞并自动缩放到合适尺寸。",
    failure: "模型加载失败，请确认文件是有效的 GLB/GLTF。",
    detail: ({ sizeMb, meshCount, triangleCount }) =>
      `${sizeMb.toFixed(2)} MB / ${meshCount} 个网格 / ${triangleCount.toLocaleString("zh-CN")} 个三角面`,
  },
  errors: {
    "model.invalidFormat": "请上传 .glb 或 .gltf 格式的模型文件。",
    "model.tooLarge": "模型文件超过 80MB，请先压缩后再上传。",
  },
  learn: {
    eyebrow: "Knowledge",
    title: "空气动力学基础",
    compliance:
      "本项目为个人非商用 3D 技术 Demo，所有模型均为通用概念造型，不代表任何汽车品牌或真实车型。内容仅为空气动力学科普，不构成购买建议。",
  },
  colors: {
    pearl: "珍珠白",
    graphite: "石墨黑",
    silver: "流银灰",
    electric: "电光蓝",
  },
  viewpoints: {
    overview: "整车",
    front: "车头",
    side: "侧流",
    rear: "尾流",
    wheel: "轮毂",
  },
  wheels: {
    aero: {
      name: "低风阻",
      tone: "封闭面积更大，视觉上更强调顺滑气流与续航效率。",
    },
    turbine: {
      name: "涡扇",
      tone: "放射式叶片带来更强机械感，适合突出散热与运动姿态。",
    },
    mesh: {
      name: "多辐",
      tone: "细密辐条兼顾通透感和稳定视觉，是偏均衡的展示方案。",
    },
  },
  knowledge: {
    flowSeparation: {
      title: "气流分离",
      body: "车身表面的气流越连续，尾部低压区越小，视觉上可用更紧凑的蓝色流线表达顺畅绕流。",
    },
    rearTurbulence: {
      title: "尾部湍流",
      body: "车尾区域常见旋涡和乱流，本 Demo 使用红橙尾迹表达高扰动区域，不代表真实 CFD 结果。",
    },
    wheelImpact: {
      title: "轮毂影响",
      body: "更封闭的轮毂通常更利于降低局部扰动，更开放的轮毂则更直观地表达制动散热。",
    },
    tireBalance: {
      title: "轮胎取向",
      body: "静音、抓地、能耗、散热、耐磨之间常有取舍，科普展示应避免对具体品牌或真实车型下结论。",
    },
  },
};
