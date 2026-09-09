import { roadTire, vehicleGeometry } from "../data/tires.js";

export const GRAVITY = 9.80665;
export const AIR_DENSITY = 1.225;
export const DISPLAY_TIME_SCALE = 1 / 15;
export const dynamicPressure = (speed) => 0.5 * AIR_DENSITY * speed * speed;

export function tireDimensions(tire = roadTire) {
  const widthM = tire.widthMm / 1000;
  const sidewallM = (widthM * tire.aspectRatio) / 100;
  const rimRadiusM = (tire.rimInches * 0.0254) / 2;
  return { widthM, sidewallM, rimRadiusM, radiusM: rimRadiusM + sidewallM };
}

export function contactPatch(loadN, pressureKpa, tire = roadTire) {
  const normalN = Math.max(0, loadN);
  if (
    !Number.isFinite(normalN) ||
    !Number.isFinite(pressureKpa) ||
    pressureKpa <= 0
  )
    throw new Error("Invalid contact inputs");
  const { widthM, radiusM, sidewallM } = tireDimensions(tire);
  // Teaching diaphragm approximation; carcass stiffness and compound are unknown.
  const areaM2 = normalN / (pressureKpa * 1000);
  const width = widthM * 0.85;
  const length = (4 * areaM2) / (Math.PI * width);
  const deflectionM =
    radiusM - Math.sqrt(Math.max(0, radiusM ** 2 - (length / 2) ** 2));
  const valid = length < radiusM * 1.8 && deflectionM < sidewallM * 0.9;
  return {
    normalN,
    areaM2,
    widthM: width,
    lengthM: length,
    deflectionM,
    meanKpa: normalN ? pressureKpa : 0,
    peakKpa: normalN ? 2 * pressureKpa : 0,
    valid,
  };
}

export function patchPressure(patch, xM, zM) {
  if (!patch.normalN || !patch.areaM2) return 0;
  const radius2 =
    ((2 * xM) / patch.lengthM) ** 2 + ((2 * zM) / patch.widthM) ** 2;
  return patch.peakKpa * 1000 * Math.max(0, 1 - radius2);
}

export function vehicleLoads(
  state,
  surface = null,
  metersPerUnit = 1 / vehicleGeometry.unitsPerMeter,
) {
  const weight = state.vehicleMass * GRAVITY;
  const q = dynamicPressure(state.windSpeed);
  const available = Boolean(surface);
  const force = surface
    ? surface.force.map((value) => value * q * metersPerUnit ** 2)
    : [0, 0, 0];
  const momentZ = surface ? surface.momentZ * q * metersPerUnit ** 3 : 0;
  const frontX = vehicleGeometry.frontX * metersPerUnit;
  const rearX = vehicleGeometry.rearX * metersPerUnit;
  const frontDelta =
    state.aeroCoupling && available
      ? (momentZ - rearX * force[1]) / (rearX - frontX)
      : 0;
  const rearDelta =
    state.aeroCoupling && available ? -force[1] - frontDelta : 0;
  const frontN = (weight * state.frontWeight) / 100 + frontDelta;
  const rearN = weight * (1 - state.frontWeight / 100) + rearDelta;
  const loads = [frontN / 2, rearN / 2, frontN / 2, rearN / 2];
  const patches = loads.map((load) => contactPatch(load, state.tirePressure));
  return {
    weight,
    force,
    momentZ,
    available,
    frontDelta,
    rearDelta,
    patches,
    totalNormal: patches.reduce((sum, p) => sum + p.normalN, 0),
    lifted: loads.some((load) => load <= 0),
    exceedsRated: loads.some((load) => load > roadTire.ratedLoadKg * GRAVITY),
  };
}
