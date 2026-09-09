import { Box3, BufferAttribute, BufferGeometry, Vector3 } from "three";
import { MeshBVH } from "three-mesh-bvh";
import { DOMAIN, cellIndex } from "./domain.js";

export function voxelize(positions, index, domain = DOMAIN) {
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(positions, 3));
  if (index) geometry.setIndex(new BufferAttribute(index, 1));
  const bvh = new MeshBVH(geometry, { maxLeafTris: 12 });
  geometry.computeBoundingBox();
  const bounds = geometry.boundingBox;
  const { nx, ny, nz, h, min } = domain;
  const solid = new Uint8Array(nx * ny * nz);
  const cell = new Box3(new Vector3(), new Vector3());
  const lo = min.map((v, a) =>
    Math.max(0, Math.floor((bounds.min.getComponent(a) - v) / h)),
  );
  const hi = [nx, ny, nz].map((n, a) =>
    Math.min(n - 1, Math.floor((bounds.max.getComponent(a) - min[a]) / h)),
  );
  for (let z = lo[2]; z <= hi[2]; z++)
    for (let y = lo[1]; y <= hi[1]; y++)
      for (let x = lo[0]; x <= hi[0]; x++) {
        cell.min.set(min[0] + x * h, min[1] + y * h, min[2] + z * h);
        cell.max.copy(cell.min).addScalar(h);
        if (
          bvh.shapecast({
            intersectsBounds: (box) => box.intersectsBox(cell),
            intersectsTriangle: (tri) => cell.intersectsTriangle(tri),
          })
        ) {
          solid[cellIndex(x, y, z, domain)] = 1;
        }
      }
  geometry.dispose();
  // Flood only exterior air. Shells and enclosed cavities form the solid union.
  const exterior = new Uint8Array(solid.length);
  const queue = new Int32Array(solid.length);
  let head = 0,
    tail = 0;
  const enqueue = (i) => {
    if (!solid[i] && !exterior[i]) {
      exterior[i] = 1;
      queue[tail++] = i;
    }
  };
  for (let z = 0; z < nz; z++)
    for (let y = 0; y < ny; y++)
      for (let x = 0; x < nx; x++) {
        if (
          x === 0 ||
          y === 0 ||
          z === 0 ||
          x === nx - 1 ||
          y === ny - 1 ||
          z === nz - 1
        )
          enqueue(cellIndex(x, y, z, domain));
      }
  while (head < tail) {
    const i = queue[head++],
      x = i % nx,
      y = Math.floor(i / nx) % ny,
      z = Math.floor(i / (nx * ny));
    if (x > 0) enqueue(i - 1);
    if (x < nx - 1) enqueue(i + 1);
    if (y > 0) enqueue(i - nx);
    if (y < ny - 1) enqueue(i + nx);
    if (z > 0) enqueue(i - nx * ny);
    if (z < nz - 1) enqueue(i + nx * ny);
  }
  for (let i = 0; i < solid.length; i++) if (!exterior[i]) solid[i] = 1;
  return solid;
}

export function solvePotential(solid, domain = DOMAIN, maxIterations = 700) {
  const { nx, ny, nz, h, min } = domain;
  const phi = new Float64Array(solid.length);
  const stride = nx * ny;
  const offsets = [-1, 1, -nx, nx, -stride, stride];
  const active = [];
  const neighbors = [];
  for (let z = 0; z < nz; z++)
    for (let y = 0; y < ny; y++)
      for (let x = 0; x < nx; x++) {
        const i = cellIndex(x, y, z, domain);
        phi[i] = min[0] + (x + 0.5) * h;
        if (
          solid[i] ||
          x === 0 ||
          x === nx - 1 ||
          z === 0 ||
          z === nz - 1 ||
          y === ny - 1
        )
          continue;
        active.push(i);
        offsets.forEach((offset, a) =>
          neighbors.push(
            (a === 2 && y === 0) || solid[i + offset] ? -1 : i + offset,
          ),
        );
      }
  const cells = Int32Array.from(active),
    links = Int32Array.from(neighbors);
  let residual = Infinity,
    iteration = 0;
  for (; iteration < maxIterations; iteration++) {
    residual = 0;
    for (let j = 0; j < cells.length; j++) {
      const i = cells[j];
      let sum = 0,
        count = 0;
      for (let a = 0; a < 6; a++) {
        const neighbor = links[j * 6 + a];
        if (neighbor >= 0) {
          sum += phi[neighbor];
          count++;
        }
      }
      if (!count) continue;
      const change = sum / count - phi[i];
      phi[i] += 1.7 * change;
      residual = Math.max(residual, Math.abs(change));
    }
    if (residual < 1e-5) break;
  }
  const velocity = new Float32Array(solid.length * 3);
  for (let z = 0; z < nz; z++)
    for (let y = 0; y < ny; y++)
      for (let x = 0; x < nx; x++) {
        const i = cellIndex(x, y, z, domain);
        if (solid[i]) continue;
        for (let a = 0; a < 3; a++) {
          const coord = [x, y, z][a],
            limit = [nx, ny, nz][a],
            offset = [1, nx, stride][a];
          const lowerSolid = coord > 0 && solid[i - offset];
          const upperSolid = coord < limit - 1 && solid[i + offset];
          const lower =
            coord === 0
              ? phi[i] - (a === 0 ? h : 0)
              : lowerSolid
                ? phi[i]
                : phi[i - offset];
          const upper =
            coord === limit - 1
              ? phi[i] + (a === 0 ? h : 0)
              : upperSolid
                ? phi[i]
                : phi[i + offset];
          let v = (upper - lower) / (2 * h);
          if (
            (lowerSolid && v < 0) ||
            (upperSolid && v > 0) ||
            (a === 1 && y === 0 && v < 0)
          )
            v = 0;
          velocity[i * 3 + a] = v;
        }
      }
  let maxSpeed = 1;
  for (let i = 0; i < solid.length; i++)
    maxSpeed = Math.max(
      maxSpeed,
      Math.hypot(velocity[i * 3], velocity[i * 3 + 1], velocity[i * 3 + 2]),
    );
  return {
    domain,
    solid,
    velocity,
    maxSpeed,
    residual,
    iterations: Math.min(iteration + 1, maxIterations),
  };
}
