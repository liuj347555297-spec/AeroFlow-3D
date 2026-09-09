import { Matrix4, Vector3 } from "three";

export function extractGeometry(root) {
  root.updateMatrixWorld(true);
  const entries = [];
  let count = 0;
  root.traverseVisible((mesh) => {
    if (!mesh.isMesh || !mesh.geometry?.attributes.position) return;
    for (let node = mesh; node; node = node.parent)
      if (node.userData.excludeFromFlow) return;
    const geometry = mesh.userData.flowGeometry ?? mesh.geometry;
    const total = geometry.index?.count ?? geometry.attributes.position.count;
    const start = geometry.drawRange.start;
    const end = Math.min(total, start + geometry.drawRange.count);
    const vertices = Math.floor((end - start) / 3) * 3;
    const instances = mesh.isInstancedMesh ? mesh.count : 1;
    count += vertices * instances;
    entries.push({ mesh, geometry, start, vertices, instances });
  });
  if (!count) throw new Error("model.empty");
  if (count > 3000000) throw new Error("model.tooComplex");
  const positions = new Float32Array(count * 3);
  const point = new Vector3(),
    instance = new Matrix4(),
    transform = new Matrix4();
  let offset = 0;
  for (const { mesh, geometry, start, vertices, instances } of entries) {
    for (let k = 0; k < instances; k++) {
      transform.copy(mesh.matrixWorld);
      if (mesh.isInstancedMesh) {
        mesh.getMatrixAt(k, instance);
        transform.multiply(instance);
      }
      for (let j = start; j < start + vertices; j++) {
        const i = geometry.index ? geometry.index.getX(j) : j;
        // Three's accessor includes the current morph and skinning pose.
        if (geometry === mesh.geometry) mesh.getVertexPosition(i, point);
        else point.fromBufferAttribute(geometry.attributes.position, i);
        point.applyMatrix4(transform);
        if (![point.x, point.y, point.z].every(Number.isFinite))
          throw new Error("model.invalidFile");
        point.toArray(positions, offset);
        offset += 3;
      }
    }
  }
  return positions;
}
