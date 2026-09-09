import { voxelize, solvePotential } from "./buildField.js";
import { surfacePressure } from "./surfacePressure.js";

self.onmessage = ({ data }) => {
  try {
    const started = performance.now();
    const solid = voxelize(data.positions, data.index);
    const field = solvePotential(solid);
    field.surface = surfacePressure(field);
    field.durationMs = performance.now() - started;
    self.postMessage({ field }, [
      field.solid.buffer,
      field.velocity.buffer,
      field.surface.traction.buffer,
    ]);
  } catch (error) {
    self.postMessage({ error: error.message });
  }
};
