import * as THREE from "three";

const BLUE = new THREE.Color("#62dfff");
const CYAN = new THREE.Color("#9affed");
const RED = new THREE.Color("#ff416c");
const AMBER = new THREE.Color("#ffb35b");

const clamp = THREE.MathUtils.clamp;
const smoothstep = (edge0, edge1, value) => {
  const t = clamp((value - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
};

export class WindTunnel {
  constructor(scene) {
    this.scene = scene;
    this.count = window.matchMedia("(max-width: 720px)").matches ? 1300 : 2600;
    this.enabled = true;
    this.speed = 1.15;
    this.geometry = new THREE.BufferGeometry();
    this.positions = new Float32Array(this.count * 3);
    this.colors = new Float32Array(this.count * 3);
    this.sizes = new Float32Array(this.count);
    this.velocities = new Float32Array(this.count * 3);
    this.seeds = new Float32Array(this.count * 4);
    this.points = null;
    this.streamLines = new THREE.Group();
    this.emitter = new THREE.Group();
  }

  init() {
    for (let i = 0; i < this.count; i += 1) {
      this.resetParticle(i, Math.random());
    }

    this.geometry.setAttribute("position", new THREE.BufferAttribute(this.positions, 3));
    this.geometry.setAttribute("color", new THREE.BufferAttribute(this.colors, 3));
    this.geometry.setAttribute("size", new THREE.BufferAttribute(this.sizes, 1));

    const material = new THREE.ShaderMaterial({
      uniforms: {
        pointScale: { value: window.matchMedia("(max-width: 720px)").matches ? 19 : 24 },
        opacity: { value: 0.76 },
      },
      vertexColors: true,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthTest: true,
      depthWrite: true,
      vertexShader: `
        uniform float pointScale;
        attribute float size;
        varying vec3 vColor;

        void main() {
          vColor = color;
          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = size * pointScale / max(0.8, -mvPosition.z);
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: `
        uniform float opacity;
        varying vec3 vColor;

        void main() {
          vec2 uv = gl_PointCoord - vec2(0.5);
          float d = dot(uv, uv);
          float alpha = smoothstep(0.25, 0.02, d);
          gl_FragColor = vec4(vColor, alpha * opacity);
        }
      `,
    });

    this.points = new THREE.Points(this.geometry, material);
    this.points.frustumCulled = false;
    this.scene.add(this.points);
    this.createGuideLines();
    this.createEmitter();
  }

  createGuideLines() {
    const material = new THREE.LineBasicMaterial({
      color: 0x225772,
      transparent: true,
      opacity: 0.14,
    });

    for (let z = -1.8; z <= 1.8; z += 0.6) {
      const geometry = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(-4.7, 0.32, z),
        new THREE.Vector3(4.6, 0.32, z),
      ]);
      this.streamLines.add(new THREE.Line(geometry, material));
    }

    for (let y = 0.72; y <= 2.1; y += 0.42) {
      const geometry = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(-4.7, y, -1.9),
        new THREE.Vector3(4.6, y, -1.9),
        new THREE.Vector3(4.6, y, 1.9),
        new THREE.Vector3(-4.7, y, 1.9),
        new THREE.Vector3(-4.7, y, -1.9),
      ]);
      this.streamLines.add(new THREE.Line(geometry, material));
    }

    this.scene.add(this.streamLines);
  }

  createEmitter() {
    const material = new THREE.MeshBasicMaterial({
      color: 0x6ce8ff,
      transparent: true,
      opacity: 0.08,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(0.08, 3.5), material);
    panel.position.set(-4.82, 1.18, 0);
    panel.rotation.y = Math.PI / 2;
    this.emitter.add(panel);

    const ringMaterial = new THREE.LineBasicMaterial({
      color: 0x72e7ff,
      transparent: true,
      opacity: 0.18,
    });
    for (let y = 0.32; y <= 2.14; y += 0.42) {
      const geometry = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(-4.84, y, -1.78),
        new THREE.Vector3(-4.84, y, 1.78),
      ]);
      this.emitter.add(new THREE.Line(geometry, ringMaterial));
    }

    this.scene.add(this.emitter);
  }

  resetParticle(index, progress = 0) {
    const i = index * 3;
    const lane = index % 17;
    const lowBias = index % 5 === 0;
    const wheelBias = index % 7 === 0;

    this.positions[i] = -4.82 + progress * 9.35;
    this.positions[i + 1] = this.getEmitterY(lane, lowBias, wheelBias);
    this.positions[i + 2] = this.getEmitterZ(index, lane, wheelBias);

    this.velocities[i] = 1.25 + Math.random() * 0.55;
    this.velocities[i + 1] = (Math.random() - 0.5) * 0.045;
    this.velocities[i + 2] = (Math.random() - 0.5) * 0.06;

    this.seeds[index * 4] = Math.random() * Math.PI * 2;
    this.seeds[index * 4 + 1] = lowBias ? 1 : 0;
    this.seeds[index * 4 + 2] = wheelBias ? 1 : 0;
    this.seeds[index * 4 + 3] = Math.random();
    this.sizes[index] = lowBias || wheelBias ? 0.68 + Math.random() * 0.28 : 0.54 + Math.random() * 0.24;
    this.writeColor(index, this.positions[i], this.positions[i + 1], this.positions[i + 2]);
  }

  getEmitterY(lane, lowBias, wheelBias) {
    if (wheelBias) {
      return 0.35 + Math.random() * 0.58;
    }
    if (lowBias) {
      return 0.16 + Math.random() * 0.56;
    }
    return 0.42 + (lane / 16) * 1.78 + (Math.random() - 0.5) * 0.16;
  }

  getEmitterZ(index, lane, wheelBias) {
    if (wheelBias) {
      return (index % 2 === 0 ? -1 : 1) * (0.72 + Math.random() * 0.72);
    }
    return -1.82 + ((lane * 5) % 17) / 16 * 3.64 + (Math.random() - 0.5) * 0.18;
  }

  setEnabled(enabled) {
    this.enabled = enabled;
    if (this.points) {
      this.points.visible = enabled;
    }
    this.streamLines.visible = enabled;
    this.emitter.visible = enabled;
  }

  setSpeed(speed) {
    this.speed = speed;
  }

  update(delta, elapsed) {
    if (!this.enabled) {
      return;
    }

    const dt = Math.min(delta, 0.035);
    for (let index = 0; index < this.count; index += 1) {
      this.updateParticle(index, dt, elapsed);
    }

    this.geometry.attributes.position.needsUpdate = true;
    this.geometry.attributes.color.needsUpdate = true;
    this.geometry.attributes.size.needsUpdate = true;
  }

  updateParticle(index, delta, elapsed) {
    const i = index * 3;
    let x = this.positions[i];
    let y = this.positions[i + 1];
    let z = this.positions[i + 2];
    let vx = this.velocities[i];
    let vy = this.velocities[i + 1];
    let vz = this.velocities[i + 2];
    const seed = this.seeds[index * 4];
    const lowBias = this.seeds[index * 4 + 1];
    const wheelBias = this.seeds[index * 4 + 2];

    vx += (1.12 + this.speed * 0.58 - vx) * delta * 1.4;
    vy += Math.sin(elapsed * 1.6 + seed + x * 0.8) * delta * 0.045;
    vz += Math.cos(elapsed * 1.4 + seed + x * 0.9) * delta * 0.045;

    const repulsion = this.getRepulsion(x, y, z);
    vx += repulsion.x * delta;
    vy += repulsion.y * delta;
    vz += repulsion.z * delta;

    const wake = smoothstep(1.45, 3.8, x) * (1 - smoothstep(3.9, 4.7, x));
    if (wake > 0) {
      vy += Math.sin(elapsed * 4.1 + seed + x * 2.4) * wake * delta * 0.28;
      vz += Math.cos(elapsed * 3.7 + seed + x * 2.1) * wake * delta * 0.34;
      vx -= wake * delta * 0.16;
    }

    if (lowBias) {
      vy -= smoothstep(-2.5, -0.6, x) * (1 - smoothstep(1.6, 2.8, x)) * delta * 0.18;
    }
    if (wheelBias) {
      vz += Math.sin(elapsed * 4.2 + seed) * delta * 0.18;
    }

    x += vx * delta;
    y += vy * delta;
    z += vz * delta;

    const projected = this.projectOutOfSolids(x, y, z);
    x = projected.x;
    y = projected.y;
    z = projected.z;
    vx = projected.vx ?? vx;
    vy = projected.vy ?? vy;
    vz = projected.vz ?? vz;

    if (x > 4.72 || y < 0.04 || y > 2.62 || Math.abs(z) > 2.34) {
      this.resetParticle(index);
      return;
    }

    this.positions[i] = x;
    this.positions[i + 1] = y;
    this.positions[i + 2] = z;
    this.velocities[i] = clamp(vx, 0.45, 2.55);
    this.velocities[i + 1] = clamp(vy, -0.9, 0.9);
    this.velocities[i + 2] = clamp(vz, -1.25, 1.25);
    this.writeColor(index, x, y, z);
  }

  getRepulsion(x, y, z) {
    const force = new THREE.Vector3();
    this.addBoxRepulsion(force, x, y, z, { min: [-2.78, 0.2, -1.08], max: [2.76, 1.16, 1.08], strength: 6.1 });
    this.addBoxRepulsion(force, x, y, z, { min: [-1.18, 0.98, -0.84], max: [1.34, 1.92, 0.84], strength: 5.3 });

    [
      [-1.48, 0.45, 0.92],
      [1.46, 0.45, 0.92],
      [-1.48, 0.45, -0.92],
      [1.46, 0.45, -0.92],
    ].forEach(([cx, cy, cz]) => {
      this.addSphereRepulsion(force, x, y, z, cx, cy, cz, 0.56, 4.4);
    });

    return force;
  }

  addBoxRepulsion(force, x, y, z, box) {
    const [minX, minY, minZ] = box.min;
    const [maxX, maxY, maxZ] = box.max;
    const cx = clamp(x, minX, maxX);
    const cy = clamp(y, minY, maxY);
    const cz = clamp(z, minZ, maxZ);
    const dx = x - cx;
    const dy = y - cy;
    const dz = z - cz;
    const distance = Math.sqrt(dx * dx + dy * dy + dz * dz);
    const range = 0.44;

    if (distance > range) {
      return;
    }

    if (distance > 0.001) {
      const push = ((range - distance) / range) * box.strength;
      force.x += (dx / distance) * push * 0.28;
      force.y += (dy / distance) * push;
      force.z += (dz / distance) * push;
      return;
    }

    const exits = [
      { axis: "y", value: maxY - y, sign: 1 },
      { axis: "y", value: y - minY, sign: -1 },
      { axis: "z", value: maxZ - z, sign: 1 },
      { axis: "z", value: z - minZ, sign: -1 },
    ].sort((a, b) => a.value - b.value);
    force[exits[0].axis] += exits[0].sign * box.strength;
  }

  addSphereRepulsion(force, x, y, z, cx, cy, cz, radius, strength) {
    const dx = x - cx;
    const dy = y - cy;
    const dz = z - cz;
    const distance = Math.sqrt(dx * dx + dy * dy + dz * dz);
    const range = radius + 0.36;

    if (distance > range || distance < 0.001) {
      return;
    }

    const push = ((range - distance) / range) * strength;
    force.x += (dx / distance) * push * 0.36;
    force.y += (dy / distance) * push;
    force.z += (dz / distance) * push;
  }

  projectOutOfSolids(x, y, z) {
    let state = { x, y, z };
    state = this.projectOutOfBox(state, { min: [-2.78, 0.2, -1.08], max: [2.76, 1.16, 1.08] });
    state = this.projectOutOfBox(state, { min: [-1.18, 0.98, -0.84], max: [1.34, 1.92, 0.84] });

    [
      [-1.48, 0.45, 0.92],
      [1.46, 0.45, 0.92],
      [-1.48, 0.45, -0.92],
      [1.46, 0.45, -0.92],
    ].forEach(([cx, cy, cz]) => {
      state = this.projectOutOfSphere(state, cx, cy, cz, 0.55);
    });

    return state;
  }

  projectOutOfBox(state, box) {
    const { x, y, z } = state;
    const [minX, minY, minZ] = box.min;
    const [maxX, maxY, maxZ] = box.max;
    const inside = x > minX && x < maxX && y > minY && y < maxY && z > minZ && z < maxZ;
    if (!inside) {
      return state;
    }

    const candidates = [
      { axis: "y", value: maxY - y, position: maxY + 0.035, velocity: 0.28 },
      { axis: "y", value: y - minY, position: minY - 0.035, velocity: -0.22 },
      { axis: "z", value: maxZ - z, position: maxZ + 0.04, velocity: 0.34 },
      { axis: "z", value: z - minZ, position: minZ - 0.04, velocity: -0.34 },
    ].sort((a, b) => a.value - b.value);
    const exit = candidates[0];
    const next = { ...state };
    next[exit.axis] = exit.position;
    if (exit.axis === "y") next.vy = exit.velocity;
    if (exit.axis === "z") next.vz = exit.velocity;
    return next;
  }

  projectOutOfSphere(state, cx, cy, cz, radius) {
    const dx = state.x - cx;
    const dy = state.y - cy;
    const dz = state.z - cz;
    const distance = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (distance >= radius || distance < 0.001) {
      return state;
    }

    const scale = (radius + 0.035) / distance;
    return {
      ...state,
      x: cx + dx * scale,
      y: cy + dy * scale,
      z: cz + dz * scale,
      vy: dy > 0 ? 0.28 : -0.16,
      vz: dz > 0 ? 0.34 : -0.34,
    };
  }

  writeColor(index, x, y, z) {
    const colorIndex = index * 3;
    const wake = x > 1.55;
    const wheelWake = wake && y < 0.95 && Math.abs(z) > 0.58;
    const color = wake
      ? RED.clone().lerp(AMBER, wheelWake ? 0.42 : 0.24)
      : BLUE.clone().lerp(CYAN, 0.25 + Math.min(0.55, Math.abs(z) / 4));

    color.toArray(this.colors, colorIndex);
  }
}
