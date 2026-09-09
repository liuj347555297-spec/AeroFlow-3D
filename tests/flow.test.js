import test from "node:test";
import assert from "node:assert/strict";
import { BoxGeometry, Scene, Vector3 } from "three";
import { voxelize, solvePotential } from "../src/scene/flow/buildField.js";
import {
  DOMAIN,
  cellAt,
  cellIndex,
  sampleVelocity,
  segmentIsClear,
} from "../src/scene/flow/domain.js";
import { WindTunnel } from "../src/scene/WindTunnel.js";
import { vehicleGeometry } from "../src/data/tires.js";
import { DISPLAY_TIME_SCALE } from "../src/physics/vehicle.js";

globalThis.window = { matchMedia: () => ({ matches: false }) };

test("uniform-flow advection preserves elapsed time at 30 and 90 FPS", () => {
  const uniform = solvePotential(
    new Uint8Array(DOMAIN.nx * DOMAIN.ny * DOMAIN.nz),
  );
  const run = (fps) => {
    const tunnel = new WindTunnel(new Scene());
    tunnel.init();
    tunnel.setCount(2000);
    tunnel.setField(uniform);
    tunnel.setSpeed(60);
    tunnel.positions.set([-4.5, 2, 2], 0);
    for (let frame = 0; frame < fps; frame++) tunnel.update(1 / fps);
    const x = tunnel.positions[0];
    tunnel.dispose();
    return x;
  };
  const at30 = run(30),
    at90 = run(90);
  assert.ok(Math.abs(at30 - at90) < 1e-4);
  assert.ok(
    Math.abs(
      at30 - (-4.5 + 60 * vehicleGeometry.unitsPerMeter * DISPLAY_TIME_SCALE),
    ) < 1e-4,
  );
});
const domain = { min: [-3, 0, -2], nx: 30, ny: 16, nz: 20, h: 0.2 };
const box = new BoxGeometry(1.2, 1.2, 1.2).translate(0, 1.2, 0);
const solid = voxelize(box.attributes.position.array, box.index.array, domain);
const field = solvePotential(solid, domain);

test("empty domain preserves uniform flow and zero transverse velocity", () => {
  const empty = solvePotential(new Uint8Array(solid.length), domain);
  for (let i = 0; i < solid.length; i++) {
    assert.ok(Math.abs(empty.velocity[i * 3] - 1) < 1e-5);
    assert.ok(Math.abs(empty.velocity[i * 3 + 1]) < 1e-5);
    assert.ok(Math.abs(empty.velocity[i * 3 + 2]) < 1e-5);
  }
});

test("voxelization seals the solid but leaves exterior air and underbody gap", () => {
  assert.equal(solid[cellAt(0, 1.2, 0, domain)], 1);
  assert.equal(solid[cellAt(0, 0.1, 0, domain)], 0);
  assert.equal(solid[cellAt(-2, 1.2, 0, domain)], 0);
});

test("swept collision rejects paths crossing a thin obstacle and edge ties", () => {
  assert.equal(
    segmentIsClear(field, new Vector3(-2, 1.2, 0), new Vector3(2, 1.2, 0)),
    false,
  );
  assert.equal(
    segmentIsClear(field, new Vector3(-2, 2.8, 0), new Vector3(2, 2.8, 0)),
    true,
  );
  const cells = new Uint8Array(27);
  cells[cellIndex(1, 0, 0, { nx: 3, ny: 3 })] = 1;
  assert.equal(
    segmentIsClear(
      { domain: { min: [0, 0, 0], nx: 3, ny: 3, nz: 3, h: 1 }, solid: cells },
      new Vector3(0.5, 0.5, 0.5),
      new Vector3(1.5, 1.5, 0.5),
    ),
    false,
  );
});

test("scalar traversal checks every corner neighbor in both directions", () => {
  const d = { min: [0, 0, 0], nx: 3, ny: 3, nz: 3, h: 1 };
  const a = new Vector3(0.5, 0.5, 0.5),
    b = new Vector3(1.5, 1.5, 1.5);
  for (let mask = 1; mask < 8; mask++) {
    const cells = new Uint8Array(27);
    cells[cellIndex(mask & 1 ? 1 : 0, mask & 2 ? 1 : 0, mask & 4 ? 1 : 0, d)] =
      1;
    const f = { domain: d, solid: cells };
    assert.equal(segmentIsClear(f, a, b), false);
    assert.equal(segmentIsClear(f, b, a), false);
  }
});

test("prefilled particles receive field colors even when simulation is paused", () => {
  const uniform = solvePotential(
    new Uint8Array(DOMAIN.nx * DOMAIN.ny * DOMAIN.nz),
  );
  for (let i = 0; i < uniform.velocity.length; i += 3)
    uniform.velocity[i] = 1.2;
  const tunnel = new WindTunnel(new Scene());
  tunnel.init();
  tunnel.setPaused(true);
  tunnel.setColorMode("pressure");
  tunnel.setField(uniform);
  assert.ok(Math.abs(tunnel.ratios[0] - 1.2) < 1e-5);
  assert.ok(tunnel.colors[2] > tunnel.colors[0] + 0.25);
  tunnel.setSpeed(0);
  assert.ok(tunnel.colors[1] > tunnel.colors[0] + 0.25);
  tunnel.dispose();
});

test("potential converges, decelerates at the front, and diverts around an obstacle", () => {
  assert.ok(field.residual < 1e-4, `residual=${field.residual}`);
  const front = sampleVelocity(field, -1, 1.2, 0, new Vector3());
  const side = sampleVelocity(field, -0.9, 1.2, 0.9, new Vector3());
  assert.ok(front.x < 0.9, `front=${front.x}`);
  assert.ok(side.z > 0.01, `side=${side.z}`);
  assert.ok(field.velocity.every(Number.isFinite));
  for (let i = 0; i < solid.length; i++)
    if (solid[i]) assert.equal(field.velocity[i * 3], 0);
});

test("particles stay outside solids at high speed, pause exactly, and keep density independent", () => {
  const geometry = new BoxGeometry(3.8, 1.4, 1.6).translate(0, 0.9, 0);
  const flow = solvePotential(
    voxelize(geometry.attributes.position.array, geometry.index.array),
  );
  const tunnel = new WindTunnel(new Scene());
  tunnel.init();
  tunnel.setCount(2000);
  tunnel.setField(flow);
  tunnel.setSpeed(60);
  for (let frame = 0; frame < 180; frame++) {
    tunnel.update(1 / 30);
    for (let i = 0; i < tunnel.count; i++) {
      const offset = i * 3;
      const cell = cellAt(
        tunnel.positions[offset],
        tunnel.positions[offset + 1],
        tunnel.positions[offset + 2],
      );
      assert.ok(cell < 0 || !flow.solid[cell], `particle ${i} entered a solid`);
      assert.ok(Number.isFinite(tunnel.positions[offset]));
    }
  }
  tunnel.setPaused(true);
  const snapshot = tunnel.positions.slice();
  tunnel.update(1);
  assert.deepEqual(tunnel.positions, snapshot);
  tunnel.setCount(12000);
  assert.equal(tunnel.field, flow);
  assert.equal(tunnel.count, 12000);
  tunnel.dispose();
  geometry.dispose();
});
