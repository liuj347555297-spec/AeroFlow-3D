import test from "node:test";
import assert from "node:assert/strict";
import { Scene } from "three";
import {
  tireDimensions,
  contactPatch,
  patchPressure,
  vehicleLoads,
  dynamicPressure,
  GRAVITY,
  DISPLAY_TIME_SCALE,
} from "../src/physics/vehicle.js";
import { roadTire, vehicleGeometry } from "../src/data/tires.js";
import { surfacePressure } from "../src/scene/flow/surfacePressure.js";
import { cellIndex } from "../src/scene/flow/domain.js";
import { ModelManager } from "../src/scene/ModelManager.js";
import { extractGeometry } from "../src/scene/flow/extractGeometry.js";
import { RoadEffects } from "../src/scene/RoadEffects.js";

const state = {
  vehicleMass: 1800,
  frontWeight: 50,
  tirePressure: 250,
  windSpeed: 30,
  aeroCoupling: false,
  paused: false,
  contactVisible: true,
  forceVisible: true,
};
test("published tire dimensions convert into a nominal 668.7 mm tire", () => {
  const d = tireDimensions();
  assert.ok(Math.abs(d.radiusM * 2000 - 668.7) < 1e-8);
  assert.equal(d.sidewallM, 0.10575);
  assert.equal(roadTire.ratedLoadKg, 750);
});

test("wheel reactions sum to weight, and mass/pressure change the footprint consistently", () => {
  const loads = vehicleLoads(state);
  assert.ok(Math.abs(loads.totalNormal - state.vehicleMass * GRAVITY) < 1e-8);
  const p = loads.patches[0],
    heavier = contactPatch(p.normalN * 2, 250),
    inflated = contactPatch(p.normalN, 350);
  assert.equal(heavier.areaM2, p.areaM2 * 2);
  assert.ok(inflated.areaM2 < p.areaM2);
  assert.ok(inflated.peakKpa > p.peakKpa);
  assert.equal(contactPatch(0, 250).areaM2, 0);
  assert.throws(() => contactPatch(100, 0));
});

test("the contact pressure map integrates to its stated normal load", () => {
  const p = contactPatch(4200, 270);
  const samples = 240;
  let sum = 0;
  for (let x = 0; x < samples; x++)
    for (let z = 0; z < samples; z++) {
      sum +=
        (patchPressure(
          p,
          ((x + 0.5) / samples - 0.5) * p.lengthM,
          ((z + 0.5) / samples - 0.5) * p.widthM,
        ) *
          p.lengthM *
          p.widthM) /
        samples ** 2;
    }
  assert.ok(Math.abs(sum - p.normalN) / p.normalN < 0.001);
});

test("aerodynamic load coupling preserves vertical and pitch equilibrium", () => {
  const surface = { force: [0.2, -2, 0], momentZ: 0.3 };
  const coupled = vehicleLoads({ ...state, aeroCoupling: true }, surface);
  assert.ok(
    Math.abs(coupled.totalNormal - (coupled.weight - coupled.force[1])) < 1e-8,
  );
  const moment =
    (vehicleGeometry.frontX / vehicleGeometry.unitsPerMeter) *
      coupled.frontDelta +
    (vehicleGeometry.rearX / vehicleGeometry.unitsPerMeter) * coupled.rearDelta;
  assert.ok(Math.abs(moment + coupled.momentZ) < 1e-8);
  const faster = vehicleLoads({ ...state, windSpeed: 60 }, surface);
  assert.equal(faster.force[1], coupled.force[1] * 4);
  assert.deepEqual(
    vehicleLoads({ ...state, windSpeed: 0 }, surface).force.map((x) =>
      Math.abs(x),
    ),
    [0, 0, 0],
  );
  assert.equal(
    vehicleLoads({ ...state, vehicleMass: 3000, frontWeight: 65 }).exceedsRated,
    true,
  );
});

test("uniform pressure cancels on a closed body; low roof pressure produces lift", () => {
  const domain = { min: [0, 0, 0], nx: 5, ny: 5, nz: 5, h: 1 };
  const solid = new Uint8Array(125);
  solid[cellIndex(2, 2, 2, domain)] = 1;
  const velocity = new Float32Array(375);
  let result = surfacePressure({ domain, solid, velocity });
  assert.deepEqual(result.force, [0, 0, 0]);
  assert.ok(result.traction[cellIndex(2, 3, 2, domain) * 3 + 1] < 0);
  velocity[cellIndex(2, 3, 2, domain) * 3] = 2;
  result = surfacePressure({ domain, solid, velocity });
  assert.ok(result.force[1] > 0);
  assert.ok(result.traction[cellIndex(2, 3, 2, domain) * 3 + 1] > 0);
});

test("rolling tires and road agree in speed and direction; all motion pauses", () => {
  const model = new ModelManager(new Scene());
  model.init();
  model.setContactLoads(vehicleLoads(state), true);
  const road = new RoadEffects(new Scene());
  const before = extractGeometry(model.group);
  const dt = 0.02;
  model.update(dt, state);
  road.update(dt, state);
  const first = model.wheelGroups[0];
  const arcLength =
    first.userData.angle * first.userData.road.uniforms.loadedRadius.value;
  assert.ok(Math.abs(arcLength - road.travel) < 1e-8);
  assert.ok(arcLength > 0);
  const after = extractGeometry(model.group);
  assert.deepEqual(after, before);
  const angle = model.wheelAngle,
    travel = road.travel;
  model.update(dt, { ...state, paused: true });
  road.update(dt, { ...state, paused: true });
  assert.equal(model.wheelAngle, angle);
  assert.equal(road.travel, travel);
  model.update(dt, { ...state, windSpeed: 0 });
  assert.equal(model.wheelAngle, angle);
  model.dispose();
  road.dispose();
});
