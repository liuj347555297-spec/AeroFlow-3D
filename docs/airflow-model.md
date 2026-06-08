# 风洞烟线模型说明

本项目的风洞效果是教学型可视化，不是 CFD 求解结果。它的目标是用稳定、可读的烟线表达汽车外流的基本趋势，并为后续展示轮毂/轮拱附近风道变化留下结构。

## 调研结论

- 流线不能穿过实体表面。NASA 对 streamlines 的说明中提到，物体表面本身可以视为流线，流体不会跨过该表面。因此车身、车窗、轮胎区域都应该作为不可穿透轮廓处理。
- 靠近车身表面的空气会形成边界层。边界层内流速受黏性影响降低，外层烟线会沿车身外形被排开；所以可视化不应让大量烟线贴在车门中部或直接穿过车身。
- 风洞烟线在稳定流动中可近似理解为流线。更合理的做法是从入口布置种子线，让它们按外形包络和局部扰动连续变形，而不是手动画几条任意曲线。
- 汽车底盘、轮胎和轮拱对气动阻力有重要影响。Audi 技术资料提到，底盘、车轮和轮拱周围可能贡献 40-50% 的气动阻力，因此后续轮毂风道展示应重点保留低位、侧面和轮毂附近的烟线。

## 当前实现

[WindTunnel.js](../src/scene/WindTunnel.js) 使用近似速度场生成烟线：

- 从入口侧布置多条细烟线，分为车顶、侧面、底部、轮毂附近几类。
- 使用车身侧视包络作为不可穿透区域。烟线接近车身时会被连续抬升到车顶上方，或压到底盘下方。
- 使用轮胎圆形排斥场，让轮毂附近烟线绕开轮胎，并在轮后形成更明显的局部尾迹。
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
