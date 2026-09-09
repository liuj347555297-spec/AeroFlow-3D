# 模型与第三方资源

默认概念轿车与三类轮毂由本项目 Three.js 代码生成，不是特斯拉 Model 3 资产。

公路胎的 235/45 R18 98Y XL 参数参考米其林公开目录，来源保存在 `src/data/tires.js`。胎面和侧壁是本项目的通用造型，没有使用 Michelin 商标贴图、精确花纹或专有力学数据；参考参数不意味着米其林验证或背书该演示。

上传模型由使用者在本机选择，不会发送到远程服务。项目不会因文件可加载就认定其有再分发许可；如果将第三方模型作为站点资源发布，应保留该文件来源、作者和实际授权要求。

## 随站点发布的解码器

`public/decoders/draco/` 中的解码器从当前项目的 `three@0.165.0/examples/jsm/libs/draco/gltf/` 原样复制，用于 `KHR_draco_mesh_compression`，不依赖外部 CDN。

- [Google Draco](https://github.com/google/draco)：Apache-2.0。许可证副本位于 `public/decoders/draco/LICENSE`，来源为官方 1.5.7 仓库。
- [Three.js](https://github.com/mrdoob/three.js)：MIT，副本为 `public/decoders/draco/THREE-LICENSE`。
- Meshopt 解码器通过 Three.js 的对应模块按需加载；保留原模块的许可头。
- [three-mesh-bvh](https://github.com/gkjohnson/three-mesh-bvh)：MIT；[Lucide](https://lucide.dev)：ISC。依赖包中的许可证保留不变。

未下载、打包或改名分发任何此前推荐的外部 Model 3 模型。
