import { cellIndex } from "./domain.js";

// Outward normals belong to the body. Pressure traction on it is -deltaP * n.
export function surfacePressure(field) {
  const { domain: d, solid, velocity } = field;
  const offsets = [
    [-1, 0, 0],
    [1, 0, 0],
    [0, -1, 0],
    [0, 1, 0],
    [0, 0, -1],
    [0, 0, 1],
  ];
  const force = [0, 0, 0];
  let momentZ = 0,
    area = 0;
  const traction = new Float32Array(solid.length * 3);
  const counts = new Uint8Array(solid.length);
  for (let z = 0; z < d.nz; z++)
    for (let y = 0; y < d.ny; y++)
      for (let x = 0; x < d.nx; x++) {
        if (!solid[cellIndex(x, y, z, d)]) continue;
        for (const n of offsets) {
          const ax = x + n[0],
            ay = y + n[1],
            az = z + n[2];
          if (
            ax < 0 ||
            ay < 0 ||
            az < 0 ||
            ax >= d.nx ||
            ay >= d.ny ||
            az >= d.nz
          )
            continue;
          const i = cellIndex(ax, ay, az, d);
          if (solid[i]) continue;
          const cp =
            1 -
            velocity[i * 3] ** 2 -
            velocity[i * 3 + 1] ** 2 -
            velocity[i * 3 + 2] ** 2;
          const fx = -cp * n[0] * d.h ** 2,
            fy = -cp * n[1] * d.h ** 2;
          const px = d.min[0] + (x + 0.5 + n[0] / 2) * d.h;
          const py = d.min[1] + (y + 0.5 + n[1] / 2) * d.h;
          force[0] += fx;
          force[1] += fy;
          force[2] += -cp * n[2] * d.h ** 2;
          momentZ += px * fy - py * fx;
          area += d.h ** 2;
          for (let a = 0; a < 3; a++) traction[i * 3 + a] += -cp * n[a];
          counts[i]++;
        }
      }
  // Propagate the nearest surface indication through four air-cell layers only.
  const distance = new Int8Array(solid.length).fill(-1);
  const queue = new Int32Array(solid.length);
  let head = 0,
    tail = 0;
  for (let i = 0; i < solid.length; i++)
    if (counts[i]) {
      distance[i] = 0;
      queue[tail++] = i;
      for (let a = 0; a < 3; a++) traction[i * 3 + a] /= counts[i];
    }
  while (head < tail) {
    const i = queue[head++];
    if (distance[i] >= 3) continue;
    const x = i % d.nx,
      y = Math.floor(i / d.nx) % d.ny,
      z = Math.floor(i / (d.nx * d.ny));
    for (const o of offsets) {
      const ax = x + o[0],
        ay = y + o[1],
        az = z + o[2];
      if (ax < 0 || ay < 0 || az < 0 || ax >= d.nx || ay >= d.ny || az >= d.nz)
        continue;
      const j = cellIndex(ax, ay, az, d);
      if (solid[j] || distance[j] >= 0) continue;
      distance[j] = distance[i] + 1;
      queue[tail++] = j;
      for (let a = 0; a < 3; a++)
        traction[j * 3 + a] = traction[i * 3 + a] * 0.65;
    }
  }
  return { force, momentZ, area, traction };
}
