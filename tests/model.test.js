import test from "node:test";
import assert from "node:assert/strict";
import {
  Box3,
  BoxGeometry,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  Scene,
  Vector3,
} from "three";
import { extractGeometry } from "../src/scene/flow/extractGeometry.js";
import { readModelFile } from "../src/scene/modelFile.js";
import { ModelManager } from "../src/scene/ModelManager.js";

test("invalid and external-resource uploads fail before any network access", async () => {
  await assert.rejects(
    readModelFile(new File(["bad"], "car.glb")),
    /model.invalidFile/,
  );
  await assert.rejects(
    readModelFile(new File(["bad"], "car.obj")),
    /model.invalidFormat/,
  );
  await assert.rejects(
    readModelFile(
      new File(
        [
          JSON.stringify({
            asset: { version: "2.0" },
            images: [{ uri: "https://example.com/car.png" }],
          }),
        ],
        "car.gltf",
      ),
    ),
    /model.externalResources/,
  );
});

test("self-contained glTF is accepted and compressed texture errors are actionable", async () => {
  const json = {
    asset: { version: "2.0" },
    buffers: [{ uri: "data:application/octet-stream;base64,AA==" }],
  };
  assert.equal(
    typeof (await readModelFile(new File([JSON.stringify(json)], "car.gltf"))),
    "string",
  );
  json.extensionsRequired = ["KHR_texture_basisu"];
  await assert.rejects(
    readModelFile(new File([JSON.stringify(json)], "car.gltf")),
    /model.unsupportedTexture/,
  );
});

test("normalization preserves authored transforms, grounds and centers the model", () => {
  const model = new Group();
  model.position.set(12, -5, 9);
  model.scale.set(2, 3, 4);
  model.add(new Mesh(new BoxGeometry(1, 0.4, 3), new MeshBasicMaterial()));
  const originalPosition = model.position.clone(),
    originalScale = model.scale.clone();
  const manager = new ModelManager(new Scene());
  const pivot = manager.prepareUploadedModel(model);
  const bounds = new Box3().setFromObject(pivot),
    size = bounds.getSize(new Vector3()),
    center = bounds.getCenter(new Vector3());
  assert.ok(Math.abs(bounds.min.y - 0.02) < 1e-6);
  assert.ok(Math.abs(center.x) < 1e-6 && Math.abs(center.z) < 1e-6);
  assert.ok(size.x > size.z && Math.abs(size.x - 4.65) < 1e-6);
  assert.deepEqual(model.position, originalPosition);
  assert.deepEqual(model.scale, originalScale);
});

test("restoring the default invalidates an in-flight import", async () => {
  const manager = new ModelManager(new Scene());
  manager.init();
  let release;
  const file = {
    name: "car.gltf",
    size: 10,
    arrayBuffer: () =>
      new Promise((resolve) => {
        release = resolve;
      }),
  };
  const loading = manager.loadGLBFile(file);
  manager.resetDefaultModel();
  release(
    new TextEncoder().encode(
      JSON.stringify({
        asset: { version: "2.0" },
        scenes: [{ nodes: [] }],
        scene: 0,
      }),
    ).buffer,
  );
  assert.equal(await loading, null);
  assert.equal(manager.isCustomModel, false);
  manager.dispose();
});

test("wheel switching disposes removed resources and axes match the vehicle", () => {
  const manager = new ModelManager(new Scene());
  manager.init();
  let disposed = 0;
  manager.wheelGroups[0].children[0].geometry.addEventListener(
    "dispose",
    () => disposed++,
  );
  const size = new Box3()
    .setFromObject(manager.wheelGroups[0])
    .getSize(new Vector3());
  assert.ok(size.z < size.x / 2);
  manager.setWheel("mesh");
  assert.equal(disposed, 1);
  manager.dispose();
});

test("geometry extraction supports mixed indexing, instances and hidden meshes", () => {
  const group = new Group();
  group.add(new Mesh(new BoxGeometry(), new MeshBasicMaterial()));
  group.add(
    new Mesh(new BoxGeometry().toNonIndexed(), new MeshBasicMaterial()),
  );
  const instances = new InstancedMesh(
    new BoxGeometry(),
    new MeshBasicMaterial(),
    2,
  );
  instances.setMatrixAt(1, new Matrix4().makeTranslation(4, 0, 0));
  group.add(instances);
  const hidden = new Mesh(new BoxGeometry(), new MeshBasicMaterial());
  hidden.visible = false;
  group.add(hidden);
  const positions = extractGeometry(group);
  assert.equal(positions.length, 4 * 36 * 3);
  assert.equal(Math.max(...positions.filter((_, i) => i % 3 === 0)), 4.5);
});
