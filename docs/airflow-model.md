# 风洞烟线模型说明

本项目的风洞效果是教学型可视化，不是 CFD 求解结果。它的目标是用稳定、可读的烟线表达汽车外流的基本趋势，并为后续展示轮毂/轮拱附近风道变化留下结构。

## 调研结论

- 流线不能穿过实体表面。NASA 对 streamlines 的说明中提到，物体表面本身可以视为流线，流体不会跨过该表面。因此车身、车窗、轮胎区域都应该作为不可穿透轮廓处理。
- 靠近车身表面的空气会形成边界层。边界层内流速受黏性影响降低，外层烟线会沿车身外形被排开；所以可视化不应让大量烟线贴在车门中部或直接穿过车身。
- 风洞烟线在稳定流动中可近似理解为流线。更合理的做法是从入口布置种子线，让它们按外形包络和局部扰动连续变形，而不是手动画几条任意曲线。
- 汽车底盘、轮胎和轮拱对气动阻力有重要影响。Audi 技术资料提到，底盘、车轮和轮拱周围可能贡献 40-50% 的气动阻力，因此后续轮毂风道展示应重点保留低位、侧面和轮毂附近的烟线。

## 当前实现

[WindTunnel.js](../src/scene/WindTunnel.js) 使用近似速度场生成烟线：

- 左侧发射器持续释放密集粒子，粒子随风速从左向右移动。
- 车身、座舱和轮胎使用简化碰撞体近似为不可穿透实体，粒子进入碰撞体时会被投影到外部。
- 每帧构建低成本密度网格，让粒子从高密度区域向低密度区域扩散，近似表达粒子间软碰撞和烟流扩散。
- 粒子接近车身和轮胎时计算局部载荷：前部/轮胎附近压力、车身上方诱导下压力、表面附近切向速度对应的摩擦强度。
- 蓝青色表示顺流，红橙色表示尾流、高压力、局部下压力或高摩擦区域。该颜色不是精确压力云图，只是用于提示高负载位置。
- 车尾区域加入轻微扩散和红橙尾流，用于表达分离后的扰动区。

## 参考资料

- NASA Glenn Research Center: Definition of Streamlines  
  https://www1.grc.nasa.gov/beginners-guide-to-aeronautics/definition-of-streamlines/
- NASA Glenn Research Center: Boundary Layer  
  https://www1.grc.nasa.gov/beginners-guide-to-aeronautics/boundary-layer/
- Virginia Tech AOE: Smoke Flow Visualization  
  https://www.aoe.vt.edu/instruction/aoe3054/expt1.html
- Audi Technology Portal: Underbody Aerodynamics  
  https://www.audi-technology-portal.de/en/body/aerodynamics-aeroacoustics/underbody
