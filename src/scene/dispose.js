export function disposeObject(object) {
  const geometries = new Set(),
    materials = new Set(),
    textures = new Set();
  object.traverse((child) => {
    if (child.geometry) geometries.add(child.geometry);
    if (child.userData.flowGeometry)
      geometries.add(child.userData.flowGeometry);
    if (child.customDepthMaterial) materials.add(child.customDepthMaterial);
    for (const material of Array.isArray(child.material)
      ? child.material
      : child.material
        ? [child.material]
        : []) {
      materials.add(material);
      for (const value of Object.values(material))
        if (value?.isTexture) textures.add(value);
    }
  });
  textures.forEach((texture) => {
    texture.source?.data?.close?.();
    texture.dispose();
  });
  materials.forEach((material) => material.dispose());
  geometries.forEach((geometry) => geometry.dispose());
}
