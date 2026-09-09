import { chromium } from "playwright";
import { PNG } from "pngjs";
import { mkdir, writeFile } from "node:fs/promises";
import assert from "node:assert/strict";
import path from "node:path";
import { BoxGeometry } from "three";

const url = process.env.APP_URL || "http://127.0.0.1:5123";
const output = path.resolve("output/browser");
await mkdir(output, { recursive: true });
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || "chrome",
  headless: true,
  args: [
    "--disable-background-timer-throttling",
    "--disable-renderer-backgrounding",
    "--disable-backgrounding-occluded-windows",
  ],
});
const errors = [];
const report = [];

function assertNonblank(buffer, label) {
  const png = PNG.sync.read(buffer);
  let bright = 0,
    colored = 0;
  for (let i = 0; i < png.data.length; i += 4) {
    const [r, g, b] = png.data.subarray(i, i + 3);
    if (Math.max(r, g, b) > 110) bright++;
    if (Math.max(r, g, b) - Math.min(r, g, b) > 25) colored++;
  }
  assert.ok(bright > 500 && colored > 200, `${label} canvas appears blank`);
  return { bright, colored };
}

try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
  });
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error" && !message.text().includes("Upload failed"))
      errors.push(message.text());
  });
  await page.goto(url);
  await page.waitForFunction(
    () => window.__AUTOWIND__?.fieldStatus === "ready",
  );
  assert.equal(
    await page.locator("[data-action='force-visible']").isChecked(),
    false,
  );
  assert.equal(
    await page.evaluate(
      () => window.__AUTOWIND__.sceneManager.roadEffects.liftArrow.visible,
    ),
    false,
  );
  await page.locator("[data-action='force-visible']").check();
  assert.equal(
    await page.evaluate(
      () => window.__AUTOWIND__.sceneManager.roadEffects.liftArrow.visible,
    ),
    true,
  );
  await page.locator("[data-action='force-visible']").uncheck();
  const firstCanvas = await page.locator("[data-scene] canvas").screenshot();
  const desktopPixels = assertNonblank(firstCanvas, "desktop");
  await page.screenshot({ path: path.join(output, "desktop.png") });
  const sample = () =>
    page.evaluate(() =>
      Array.from(
        window.__AUTOWIND__.sceneManager.windTunnel.positions.slice(0, 900),
      ),
    );
  const before = await sample();
  await page.waitForFunction((previous) => {
    const current = window.__AUTOWIND__.sceneManager.windTunnel.positions;
    return previous.some((value, i) => Math.abs(value - current[i]) > 0.01);
  }, before);
  assert.notDeepEqual(
    await page.locator("[data-scene] canvas").screenshot(),
    firstCanvas,
    "rendered frame did not change",
  );
  await page.locator("[data-action='pause']").click();
  const paused = await sample();
  await page.evaluate(() => {
    for (let i = 0; i < 10; i++)
      window.__AUTOWIND__.sceneManager.windTunnel.update(1 / 60);
  });
  assert.deepEqual(await sample(), paused);
  const withWind = PNG.sync.read(
    await page.locator("[data-scene] canvas").screenshot(),
  );
  await page.locator("[data-action='wind-toggle']").uncheck();
  const withoutWind = PNG.sync.read(
    await page.locator("[data-scene] canvas").screenshot(),
  );
  let coloredParticlePixels = 0;
  for (let i = 0; i < withWind.data.length; i += 4) {
    const [r, g, b] = withWind.data.subarray(i, i + 3);
    const delta =
      Math.abs(r - withoutWind.data[i]) +
      Math.abs(g - withoutWind.data[i + 1]) +
      Math.abs(b - withoutWind.data[i + 2]);
    if (delta > 40 && Math.max(r, g, b) - Math.min(r, g, b) > 40)
      coloredParticlePixels++;
  }
  assert.ok(
    coloredParticlePixels > 300,
    `particle color pixels=${coloredParticlePixels}`,
  );
  await page.locator("[data-action='wind-toggle']").check();
  await page.locator("[data-color-mode='pressure']").click();
  assert.match(await page.locator("[data-legend-title]").textContent(), /Cp/);
  await page.locator("[data-action='pause']").click();
  await page.locator("[data-action='density']").fill("18000");
  await page.waitForFunction(
    () => window.__AUTOWIND__.sceneManager.windTunnel.count === 18000,
  );
  await page.locator("[data-action='wind-speed']").fill("60");
  assert.match(
    await page.locator("[data-dynamic-pressure]").textContent(),
    /2205.0/,
  );
  const safety = await page.evaluate(async () => {
    const { cellAt } = await import("/src/scene/flow/domain.js");
    const w = window.__AUTOWIND__.sceneManager.windTunnel;
    for (let frame = 0; frame < 60; frame++) w.update(1 / 30);
    let inside = 0,
      downstream = 0;
    for (let i = 0; i < w.count; i++) {
      const k = i * 3,
        c = cellAt(w.positions[k], w.positions[k + 1], w.positions[k + 2]);
      if (c >= 0 && w.field.solid[c]) inside++;
      if (w.positions[k] > 4.8) downstream++;
    }
    return { inside, downstream };
  });
  assert.equal(safety.inside, 0);
  assert.ok(safety.downstream > 0);
  for (const mode of ["vertical", "axial", "pressure"]) {
    await page.locator(`[data-color-mode='${mode}']`).click();
    assert.equal(
      await page.locator("[data-legend]").getAttribute("data-mode"),
      mode,
    );
  }
  await page.locator("[data-mode='tires']").click();
  await page.waitForFunction(
    () => !window.__AUTOWIND__.sceneManager.cameraManager.isTransitioning,
  );
  await page.locator("[data-action='pause']").click();
  const motion = await page.evaluate(() => {
    const s = window.__AUTOWIND__.sceneManager;
    const previous = [s.modelManager.wheelAngle, s.roadEffects.travel];
    s.modelManager.update(0.04, s.state);
    s.roadEffects.update(0.04, s.state);
    return {
      previous,
      current: [s.modelManager.wheelAngle, s.roadEffects.travel],
    };
  });
  assert.deepEqual(motion.previous, motion.current);
  const footprint = await page.evaluate(
    () => window.__AUTOWIND__.loads.patches[0].areaM2,
  );
  await page.locator("[data-action='vehicle-mass']").fill("2400");
  assert.ok(
    (await page.evaluate(() => window.__AUTOWIND__.loads.patches[0].areaM2)) >
      footprint,
  );
  const heavier = await page.evaluate(
    () => window.__AUTOWIND__.loads.patches[0].areaM2,
  );
  await page.locator("[data-action='tire-pressure']").fill("350");
  assert.ok(
    (await page.evaluate(() => window.__AUTOWIND__.loads.patches[0].areaM2)) <
      heavier,
  );
  await page.locator("[data-action='front-weight']").fill("60");
  assert.ok(
    await page.evaluate(
      () =>
        window.__AUTOWIND__.loads.patches[0].normalN >
        window.__AUTOWIND__.loads.patches[1].normalN,
    ),
  );
  await page.locator("[data-action='aero-coupling']").check();
  assert.ok(
    await page.evaluate(() => {
      const l = window.__AUTOWIND__.loads;
      return Math.abs(l.totalNormal - l.weight + l.force[1]) < 1e-6;
    }),
  );
  await page.locator("[data-contact-grid]").scrollIntoViewIfNeeded();
  await page.screenshot({ path: path.join(output, "tire-contact.png") });
  await page.locator("[data-action='pause']").click();
  await page.locator("[data-mode='showcase']").click();
  await page.locator("[data-action='wind-speed']").fill("0");
  assert.equal(
    await page.evaluate(() => Math.abs(window.__AUTOWIND__.loads.force[1])),
    0,
  );
  await page.locator("[data-action='wind-speed']").fill("30");
  await page.locator("[data-color-mode='vertical']").click();
  await page.screenshot({ path: path.join(output, "pressure-direction.png") });
  await page.locator("[data-mode='customize']").click();
  const input = page.locator("[data-action='model-upload']");
  await input.setInputFiles({
    name: "broken.glb",
    mimeType: "model/gltf-binary",
    buffer: Buffer.from("broken"),
  });
  await page.waitForSelector("[data-upload-status][data-status='error']");
  assert.equal(
    await page.evaluate(
      () => window.__AUTOWIND__.sceneManager.modelManager.isCustomModel,
    ),
    false,
  );

  // A small generated GLB fixture exercises the actual binary upload path.
  const fixture = (() => {
    const geometry = new BoxGeometry(1, 0.5, 3).toNonIndexed();
    const positions = geometry.attributes.position.array;
    const json = {
      asset: { version: "2.0" },
      scene: 0,
      scenes: [{ nodes: [0] }],
      nodes: [{ mesh: 0, translation: [3, -2, 5] }],
      meshes: [{ primitives: [{ attributes: { POSITION: 0 } }] }],
      buffers: [{ byteLength: positions.byteLength }],
      bufferViews: [{ buffer: 0, byteLength: positions.byteLength }],
      accessors: [
        {
          bufferView: 0,
          componentType: 5126,
          count: positions.length / 3,
          type: "VEC3",
          min: [-0.5, -0.25, -1.5],
          max: [0.5, 0.25, 1.5],
        },
      ],
    };
    return { json, positions: Array.from(positions) };
  })();
  const jsonBytes = Buffer.from(JSON.stringify(fixture.json));
  const padded = Buffer.alloc(Math.ceil(jsonBytes.length / 4) * 4, 0x20);
  jsonBytes.copy(padded);
  const bin = Buffer.from(new Float32Array(fixture.positions).buffer);
  const header = Buffer.alloc(20);
  header.writeUInt32LE(0x46546c67, 0);
  header.writeUInt32LE(2, 4);
  header.writeUInt32LE(28 + padded.length + bin.length, 8);
  header.writeUInt32LE(padded.length, 12);
  header.writeUInt32LE(0x4e4f534a, 16);
  const binHeader = Buffer.alloc(8);
  binHeader.writeUInt32LE(bin.length, 0);
  binHeader.writeUInt32LE(0x004e4942, 4);
  await input.setInputFiles({
    name: "fixture.glb",
    mimeType: "model/gltf-binary",
    buffer: Buffer.concat([header, padded, binHeader, bin]),
  });
  await page.waitForSelector("[data-upload-status][data-status='success']");
  await page.waitForFunction(() => window.__AUTOWIND__.fieldStatus === "ready");
  assert.equal(await page.locator("[data-color='pearl']").isDisabled(), true);
  await page.locator("[data-mode='tires']").click();
  assert.equal(
    await page.locator("[data-action='tire-pressure']").isDisabled(),
    true,
  );
  assert.equal(await page.locator("[data-contact-grid]").isVisible(), false);
  await page.locator("[data-mode='customize']").click();
  await page.locator("[data-action='yaw-model']").click();
  await page.waitForFunction(() => window.__AUTOWIND__.fieldStatus === "ready");
  await page.screenshot({ path: path.join(output, "uploaded.png") });
  await page.locator("[data-action='reset-model']").click();
  await page.waitForFunction(() => window.__AUTOWIND__.fieldStatus === "ready");
  for (const wheel of ["mesh", "turbine", "aero"]) {
    await page.locator(`[data-wheel='${wheel}']`).click();
    await page.waitForFunction(
      () => window.__AUTOWIND__.fieldStatus === "ready",
    );
  }
  await page.screenshot({ path: path.join(output, "model.png") });
  await page.locator("[data-mode='learn']").click();
  await page.screenshot({ path: path.join(output, "learn.png") });
  report.push({
    desktopPixels,
    coloredParticlePixels,
    safety,
    uploads: "invalid + binary GLB + orientation + restore + wheels passed",
    driving:
      "rolling + pause + zero speed + mass + inflation + axle balance + pressure modes + optional aero coupling passed",
  });
  for (const viewport of [
    { width: 390, height: 844 },
    { width: 360, height: 640 },
  ]) {
    await page.setViewportSize(viewport);
    await page.reload();
    await page.waitForFunction(
      () => window.__AUTOWIND__?.fieldStatus === "ready",
    );
    const pixels = assertNonblank(
      await page.locator("[data-scene] canvas").screenshot(),
      "mobile",
    );
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > innerWidth + 1,
    );
    assert.equal(overflow, false);
    await page.locator("[data-view='side']").click();
    await page.waitForFunction(
      () => !window.__AUTOWIND__.sceneManager.cameraManager.isTransitioning,
    );
    await page.screenshot({
      path: path.join(output, `mobile-${viewport.width}.png`),
    });
    await page.locator("[data-mode='customize']").click();
    assert.equal(
      await page.locator("[data-action='choose-model']").isVisible(),
      true,
    );
    await page.locator("[data-mode='tires']").click();
    await page.waitForFunction(
      () => !window.__AUTOWIND__.sceneManager.cameraManager.isTransitioning,
    );
    await page.locator("[data-contact-grid]").scrollIntoViewIfNeeded();
    await page.screenshot({
      path: path.join(output, `mobile-contact-${viewport.width}.png`),
    });
    report.push({ viewport, pixels, overflow });
  }
  assert.deepEqual(errors, []);
  await writeFile(
    path.join(output, "report.json"),
    JSON.stringify(report, null, 2),
  );
  console.log(JSON.stringify(report, null, 2));
} finally {
  await browser.close();
}
