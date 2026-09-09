const MAX_BYTES = 80 * 1024 * 1024;

export async function readModelFile(file) {
  const extension = file.name.split(".").pop()?.toLowerCase();
  if (!["glb", "gltf"].includes(extension))
    throw new Error("model.invalidFormat");
  if (file.size > MAX_BYTES) throw new Error("model.tooLarge");
  const buffer = await file.arrayBuffer();
  let json;
  if (extension === "glb") {
    if (buffer.byteLength < 20) throw new Error("model.invalidFile");
    const view = new DataView(buffer);
    if (
      view.getUint32(0, true) !== 0x46546c67 ||
      view.getUint32(4, true) !== 2 ||
      view.getUint32(8, true) !== buffer.byteLength
    )
      throw new Error("model.invalidFile");
    const length = view.getUint32(12, true);
    if (
      view.getUint32(16, true) !== 0x4e4f534a ||
      20 + length > buffer.byteLength
    )
      throw new Error("model.invalidFile");
    json = JSON.parse(new TextDecoder().decode(buffer.slice(20, 20 + length)));
  } else {
    json = JSON.parse(new TextDecoder().decode(buffer));
  }
  if (json.asset?.version !== "2.0") throw new Error("model.invalidFile");
  // Local uploads must be self-contained; do not fetch URLs embedded in model files.
  for (const resource of [...(json.buffers ?? []), ...(json.images ?? [])]) {
    if (resource.uri && !resource.uri.startsWith("data:"))
      throw new Error("model.externalResources");
  }
  if (json.extensionsRequired?.includes("KHR_texture_basisu"))
    throw new Error("model.unsupportedTexture");
  return extension === "glb" ? buffer : JSON.stringify(json);
}
