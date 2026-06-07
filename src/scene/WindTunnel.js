import * as THREE from "three";

const BLUE = new THREE.Color("#41bfff");
const CYAN = new THREE.Color("#78ffe2");
const RED = new THREE.Color("#ff416c");
const AMBER = new THREE.Color("#ffb35b");

export class WindTunnel {
  constructor(scene) {
    this.scene = scene;
    this.count = window.matchMedia("(max-width: 720px)").matches ? 520 : 920;
    this.enabled = true;
    this.speed = 1.15;
    this.geometry = new THREE.BufferGeometry();
    this.positions = new Float32Array(this.count * 3);
    this.colors = new Float32Array(this.count * 3);
    this.seeds = new Float32Array(this.count * 4);
    this.points = null;
    this.streamLines = new THREE.Group();
  }

  init() {
    for (let i = 0; i < this.count; i += 1) {
      this.resetParticle(i, Math.random());
      const color = i % 9 === 0 ? CYAN : BLUE;
      color.toArray(this.colors, i * 3);
    }

    this.geometry.setAttribute("position", new THREE.BufferAttribute(this.positions, 3));
    this.geometry.setAttribute("color", new THREE.BufferAttribute(this.colors, 3));

    const material = new THREE.PointsMaterial({
      size: window.matchMedia("(max-width: 720px)").matches ? 0.036 : 0.03,
      vertexColors: true,
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    this.points = new THREE.Points(this.geometry, material);
    this.points.frustumCulled = false;
    this.scene.add(this.points);
    this.createGuideLines();
  }

  createGuideLines() {
    const material = new THREE.LineBasicMaterial({
      color: 0x225772,
      transparent: true,
      opacity: 0.26,
    });

    for (let z = -1.8; z <= 1.8; z += 0.6) {
      const geometry = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(-4.7, 0.35, z),
        new THREE.Vector3(4.6, 0.35, z),
      ]);
      this.streamLines.add(new THREE.Line(geometry, material));
    }

    for (let y = 0.75; y <= 2.05; y += 0.42) {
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

  resetParticle(index, progress = 0) {
    const i = index * 3;
    const lane = index / this.count;
    const heightBand = Math.floor(lane * 7) / 7;
    const zBand = (index % 13) / 13;

    this.positions[i] = -4.7 + progress * 8.9;
    this.positions[i + 1] = 0.32 + heightBand * 1.85 + (Math.random() - 0.5) * 0.22;
    this.positions[i + 2] = -1.95 + zBand * 3.9 + (Math.random() - 0.5) * 0.32;

    this.seeds[index * 4] = Math.random() * Math.PI * 2;
    this.seeds[index * 4 + 1] = 0.4 + Math.random() * 1.4;
    this.seeds[index * 4 + 2] = Math.random() > 0.5 ? 1 : -1;
    this.seeds[index * 4 + 3] = Math.random();
  }

  setEnabled(enabled) {
    this.enabled = enabled;
    if (this.points) {
      this.points.visible = enabled;
    }
    this.streamLines.visible = enabled;
  }

  setSpeed(speed) {
    this.speed = speed;
  }

  update(delta, elapsed) {
    if (!this.enabled) {
      return;
    }

    for (let index = 0; index < this.count; index += 1) {
      const i = index * 3;
      const seed = this.seeds[index * 4];
      const spread = this.seeds[index * 4 + 1];
      const side = this.seeds[index * 4 + 2];
      const bias = this.seeds[index * 4 + 3];

      let x = this.positions[i];
      let y = this.positions[i + 1];
      let z = this.positions[i + 2];

      x += delta * (0.92 + this.speed * 1.18) * (0.8 + bias * 0.45);

      const nearCar = x > -2.2 && x < 2.35 && y > 0.35 && y < 1.82 && Math.abs(z) < 1.25;
      if (nearCar) {
        const centerForce = 1 - Math.min(1, Math.abs(x) / 2.35);
        const lift = 0.018 * centerForce * spread;
        const sidePush = 0.024 * centerForce * side * (1.25 - Math.min(1.25, Math.abs(z)));
        y += lift;
        z += sidePush;
      }

      const wake = x > 1.7;
      if (wake) {
        const wakeAge = Math.min(1, (x - 1.7) / 2.5);
        const swirl = Math.sin(elapsed * 5.5 + seed + x * 2.6) * wakeAge;
        y += swirl * 0.018 * spread;
        z += Math.cos(elapsed * 4.6 + seed) * 0.026 * wakeAge * side;
      } else {
        y += Math.sin(elapsed * 1.5 + seed + x) * 0.0035;
        z += Math.cos(elapsed * 1.3 + seed) * 0.003;
      }

      if (x > 4.7 || y > 2.55 || Math.abs(z) > 2.5) {
        this.resetParticle(index);
        x = this.positions[i];
        y = this.positions[i + 1];
        z = this.positions[i + 2];
      } else {
        this.positions[i] = x;
        this.positions[i + 1] = y;
        this.positions[i + 2] = z;
      }

      const color = wake ? RED.clone().lerp(AMBER, Math.sin(seed + elapsed * 2) * 0.5 + 0.5) : BLUE.clone().lerp(CYAN, Math.abs(z) / 2);
      color.toArray(this.colors, i);
    }

    this.geometry.attributes.position.needsUpdate = true;
    this.geometry.attributes.color.needsUpdate = true;
  }
}
