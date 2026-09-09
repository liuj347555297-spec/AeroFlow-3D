export const DOMAIN = Object.freeze({
  min: [-5.6, 0, -3],
  nx: 84,
  ny: 24,
  nz: 40,
  h: 0.15,
});
export const inletX = DOMAIN.min[0] + DOMAIN.h;
export const outletX = DOMAIN.min[0] + (DOMAIN.nx - 1) * DOMAIN.h;
export const cellIndex = (x, y, z, d = DOMAIN) => x + d.nx * (y + d.ny * z);

export function cellAt(x, y, z, d = DOMAIN) {
  const ix = Math.floor((x - d.min[0]) / d.h);
  const iy = Math.floor((y - d.min[1]) / d.h);
  const iz = Math.floor((z - d.min[2]) / d.h);
  if (ix < 0 || iy < 0 || iz < 0 || ix >= d.nx || iy >= d.ny || iz >= d.nz)
    return -1;
  return cellIndex(ix, iy, iz, d);
}

export function sampleVelocity(field, x, y, z, target) {
  const d = field.domain;
  const gx = (x - d.min[0]) / d.h - 0.5;
  const gy = (y - d.min[1]) / d.h - 0.5;
  const gz = (z - d.min[2]) / d.h - 0.5;
  const ix = Math.floor(gx),
    iy = Math.floor(gy),
    iz = Math.floor(gz);
  target.set(0, 0, 0);
  let weight = 0;
  for (let dz = 0; dz < 2; dz++)
    for (let dy = 0; dy < 2; dy++)
      for (let dx = 0; dx < 2; dx++) {
        const cx = ix + dx,
          cy = iy + dy,
          cz = iz + dz;
        if (
          cx < 0 ||
          cy < 0 ||
          cz < 0 ||
          cx >= d.nx ||
          cy >= d.ny ||
          cz >= d.nz
        )
          continue;
        const i = cellIndex(cx, cy, cz, d);
        if (field.solid[i]) continue;
        const w =
          (dx ? gx - ix : 1 - gx + ix) *
          (dy ? gy - iy : 1 - gy + iy) *
          (dz ? gz - iz : 1 - gz + iz);
        target.x += field.velocity[i * 3] * w;
        target.y += field.velocity[i * 3 + 1] * w;
        target.z += field.velocity[i * 3 + 2] * w;
        weight += w;
      }
  if (weight > 1e-8) target.multiplyScalar(1 / weight);
  return target;
}

// A supercover traversal checks every crossed voxel, including edge/corner ties.
// Scalar state avoids allocating arrays and callbacks for every particle substep.
function occupied(field, x, y, z) {
  const d = field.domain;
  return (
    x >= 0 &&
    y >= 0 &&
    z >= 0 &&
    x < d.nx &&
    y < d.ny &&
    z < d.nz &&
    field.solid[x + d.nx * (y + d.ny * z)] !== 0
  );
}

export function segmentIsClear(field, a, b) {
  const d = field.domain;
  let x = Math.floor((a.x - d.min[0]) / d.h);
  let y = Math.floor((a.y - d.min[1]) / d.h);
  let z = Math.floor((a.z - d.min[2]) / d.h);
  if (occupied(field, x, y, z)) return false;
  const endX = Math.floor((b.x - d.min[0]) / d.h);
  const endY = Math.floor((b.y - d.min[1]) / d.h);
  const endZ = Math.floor((b.z - d.min[2]) / d.h);
  if (x === endX && y === endY && z === endZ) return true;

  const dx = b.x - a.x,
    dy = b.y - a.y,
    dz = b.z - a.z;
  const sx = Math.sign(dx),
    sy = Math.sign(dy),
    sz = Math.sign(dz);
  const stepX = dx === 0 ? Infinity : d.h / Math.abs(dx);
  const stepY = dy === 0 ? Infinity : d.h / Math.abs(dy);
  const stepZ = dz === 0 ? Infinity : d.h / Math.abs(dz);
  let tx =
    dx === 0 ? Infinity : (d.min[0] + (x + (dx > 0 ? 1 : 0)) * d.h - a.x) / dx;
  let ty =
    dy === 0 ? Infinity : (d.min[1] + (y + (dy > 0 ? 1 : 0)) * d.h - a.y) / dy;
  let tz =
    dz === 0 ? Infinity : (d.min[2] + (z + (dz > 0 ? 1 : 0)) * d.h - a.z) / dz;
  for (let iteration = 0; iteration < d.nx + d.ny + d.nz; iteration++) {
    const t = Math.min(tx, ty, tz);
    if (t > 1) return true;
    const mask =
      (tx <= t + 1e-9 ? 1 : 0) |
      (ty <= t + 1e-9 ? 2 : 0) |
      (tz <= t + 1e-9 ? 4 : 0);
    for (let crossed = mask; crossed; crossed = (crossed - 1) & mask) {
      if (
        occupied(
          field,
          x + (crossed & 1 ? sx : 0),
          y + (crossed & 2 ? sy : 0),
          z + (crossed & 4 ? sz : 0),
        )
      )
        return false;
    }
    if (mask & 1) {
      x += sx;
      tx += stepX;
    }
    if (mask & 2) {
      y += sy;
      ty += stepY;
    }
    if (mask & 4) {
      z += sz;
      tz += stepZ;
    }
    if (x === endX && y === endY && z === endZ) return true;
  }
  return false;
}
