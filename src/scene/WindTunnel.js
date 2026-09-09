import * as THREE from "three";
import {
  DOMAIN,
  inletX,
  outletX,
  cellAt,
  sampleVelocity,
  segmentIsClear,
} from "./flow/domain.js";
import { disposeObject } from "./dispose.js";
import { dynamicPressure, DISPLAY_TIME_SCALE } from "../physics/vehicle.js";
import { vehicleGeometry } from "../data/tires.js";

const clamp = THREE.MathUtils.clamp;
const cold = new THREE.Color("#4b9eff");
const middle = new THREE.Color("#86e7c9");
const hot = new THREE.Color("#ef614e");
const neutral = new THREE.Color("#dbe5e7");
const pressureCold = new THREE.Color("#2478ff");
const pressureZero = new THREE.Color("#14cbbb");
const pressureHot = new THREE.Color("#ff4328");

export class WindTunnel {
  constructor(scene) {
    this.scene = scene;
    this.count = window.matchMedia("(max-width: 720px)").matches ? 4000 : 8000;
    this.enabled = true;
    this.paused = false;
    this.speed = 30;
    this.colorMode = "speed";
    this.field = null;
    this.group = new THREE.Group();
    this.a = new THREE.Vector3();
    this.b = new THREE.Vector3();
    this.velocity = new THREE.Vector3();
    this.midpoint = new THREE.Vector3();
    this.color = new THREE.Color();
    this.time = 0;
    this.blockedSteps = 0;
  }

  init() {
    this.scene.add(this.group);
    const material = new THREE.ShaderMaterial({
      uniforms: { pointScale: { value: 22 } },
      vertexColors: true,
      toneMapped: false,
      transparent: true,
      depthTest: true,
      depthWrite: false,
      vertexShader: `
        attribute float opacity;
        uniform float pointScale;
        varying vec3 vColor;
        varying float vOpacity;
        void main() {
          vColor = color;
          vOpacity = opacity;
          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = clamp(pointScale / max(0.8, -mvPosition.z), 1.2, 3.2);
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: `
        varying vec3 vColor;
        varying float vOpacity;
        void main() {
          float radius = length(gl_PointCoord - vec2(0.5));
          float alpha = (1.0 - smoothstep(0.12, 0.5, radius)) * vOpacity;
          if (alpha < 0.01) discard;
          gl_FragColor = vec4(vColor, alpha);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    });
    this.points = new THREE.Points(new THREE.BufferGeometry(), material);
    this.points.frustumCulled = false;
    this.points.visible = false;
    this.group.add(this.points);
    this.setCount(this.count);
    this.createFrame();
  }

  createFrame() {
    const height = DOMAIN.ny * DOMAIN.h,
      width = DOMAIN.nz * DOMAIN.h;
    const box = new THREE.BoxGeometry(outletX - inletX, height, width);
    const frame = new THREE.LineSegments(
      new THREE.EdgesGeometry(box),
      new THREE.LineBasicMaterial({
        color: 0x809490,
        transparent: true,
        opacity: 0.12,
      }),
    );
    frame.position.set((inletX + outletX) / 2, height / 2, 0);
    this.group.add(frame);
    box.dispose();
    const emitter = new THREE.Mesh(
      new THREE.PlaneGeometry(width, height),
      new THREE.MeshBasicMaterial({
        color: 0x86e7c9,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.035,
        depthWrite: false,
      }),
    );
    emitter.rotation.y = Math.PI / 2;
    emitter.position.set(inletX, height / 2, 0);
    this.group.add(emitter);
  }

  setCount(value) {
    this.count = clamp(Math.round(value / 1000) * 1000, 2000, 24000);
    this.positions = new Float32Array(this.count * 3);
    this.colors = new Float32Array(this.count * 3);
    this.opacity = new Float32Array(this.count);
    this.ages = new Float32Array(this.count);
    this.stalled = new Float32Array(this.count);
    this.ratios = new Float32Array(this.count);
    this.points.geometry.dispose();
    this.points.geometry = new THREE.BufferGeometry();
    this.points.geometry.setAttribute(
      "position",
      new THREE.BufferAttribute(this.positions, 3).setUsage(
        THREE.DynamicDrawUsage,
      ),
    );
    this.points.geometry.setAttribute(
      "color",
      new THREE.BufferAttribute(this.colors, 3).setUsage(
        THREE.DynamicDrawUsage,
      ),
    );
    this.points.geometry.setAttribute(
      "opacity",
      new THREE.BufferAttribute(this.opacity, 1).setUsage(
        THREE.DynamicDrawUsage,
      ),
    );
    this.reset();
  }

  setField(field) {
    this.field = field;
    this.points.visible = Boolean(field);
    if (field) this.reset();
  }

  reset() {
    for (let i = 0; i < this.count; i++) this.resetParticle(i, true);
    this.syncBuffers();
  }

  resetParticle(index, prefill = false) {
    const i = index * 3;
    let x, y, z;
    for (let attempt = 0; attempt < 30; attempt++) {
      x = prefill ? inletX + Math.random() * (outletX - inletX) : inletX;
      y =
        index % 3 === 0
          ? 0.1 + Math.random() * 0.75
          : 0.18 + Math.random() * 2.8;
      z = (Math.random() - 0.5) * 5.3;
      const cell = this.field ? cellAt(x, y, z) : -1;
      if (!this.field || (cell >= 0 && !this.field.solid[cell])) break;
    }
    if (this.field && this.field.solid[cellAt(x, y, z)]) x = inletX;
    this.positions[i] = x;
    this.positions[i + 1] = y;
    this.positions[i + 2] = z;
    this.ages[index] = prefill ? 1 : 0;
    this.stalled[index] = 0;
    const ratio = this.field
      ? sampleVelocity(this.field, x, y, z, this.velocity).length()
      : 1;
    this.ratios[index] = ratio;
    this.opacity[index] = prefill ? 0.7 : 0;
    this.writeColor(index, ratio);
  }

  setEnabled(value) {
    this.enabled = value;
    this.group.visible = value;
  }
  setSpeed(value) {
    this.speed = clamp(value, 0, 60);
    if (this.points) this.setColorMode(this.colorMode);
  }
  setPaused(value) {
    this.paused = value;
  }
  setColorMode(value) {
    this.colorMode = value;
    for (let i = 0; i < this.count; i++) this.writeColor(i, this.ratios[i]);
    this.syncBuffers();
  }

  writeColor(index, ratio) {
    if (this.colorMode === "speed") {
      const t = clamp((this.speed ? ratio : 0) / 2, 0, 1);
      this.color
        .copy(t < 0.5 ? cold : middle)
        .lerp(t < 0.5 ? middle : hot, t < 0.5 ? t * 2 : (t - 0.5) * 2);
    } else {
      let coefficient = 1 - ratio * ratio;
      if (this.colorMode === "vertical" || this.colorMode === "axial") {
        const i = index * 3;
        const cell = this.field
          ? cellAt(
              this.positions[i],
              this.positions[i + 1],
              this.positions[i + 2],
              this.field.domain,
            )
          : -1;
        coefficient =
          cell >= 0
            ? (this.field.surface?.traction[
                cell * 3 + (this.colorMode === "vertical" ? 1 : 0)
              ] ?? 0)
            : 0;
        if (this.colorMode === "vertical") coefficient *= -1;
      }
      const scaled = clamp(
        (coefficient * dynamicPressure(this.speed)) / 500,
        -1,
        1,
      );
      const zero = this.colorMode === "pressure" ? pressureZero : neutral;
      this.color
        .copy(zero)
        .lerp(scaled < 0 ? pressureCold : pressureHot, Math.abs(scaled));
    }
    this.color.toArray(this.colors, index * 3);
  }

  update(delta) {
    if (!this.enabled || this.paused || !this.field || this.speed === 0) return;
    const dt = Math.min(delta, 0.05);
    this.time += dt;
    const duration =
      dt * this.speed * vehicleGeometry.unitsPerMeter * DISPLAY_TIME_SCALE;
    const { a, b, midpoint, velocity, field } = this;
    this.integrationSteps = 0;
    for (let index = 0; index < this.count; index++) {
      const i = index * 3;
      a.fromArray(this.positions, i);
      let remaining = duration;
      let traveled = 0;
      let respawned = false;
      while (remaining > 1e-9) {
        sampleVelocity(field, a.x, a.y, a.z, velocity);
        // Local CFL steps avoid advancing every particle at the field's maximum speed.
        const step = Math.min(
          remaining,
          (field.domain.h * 0.4) / Math.max(velocity.length(), 0.001),
        );
        midpoint.copy(a).addScaledVector(velocity, step * 0.5);
        sampleVelocity(field, midpoint.x, midpoint.y, midpoint.z, velocity);
        b.copy(a).addScaledVector(velocity, step);
        b.y = Math.max(0.04, b.y);
        this.integrationSteps++;
        let clear = segmentIsClear(field, a, b);
        if (!clear) {
          this.blockedSteps++;
          const bx = b.x,
            by = b.y,
            bz = b.z;
          for (let axis = 0; axis < 3; axis++) {
            b.set(bx, by, bz).setComponent(axis, a.getComponent(axis));
            if (segmentIsClear(field, a, b)) {
              clear = true;
              break;
            }
          }
        }
        if (clear) {
          traveled += a.distanceToSquared(b);
          a.copy(b);
        }
        if (
          a.x > outletX ||
          a.x < inletX - 0.1 ||
          a.y > 3.5 ||
          Math.abs(a.z) > 2.95
        ) {
          this.resetParticle(index);
          respawned = true;
          break;
        }
        remaining -= step;
        if (!clear) break;
      }
      if (respawned) continue;
      this.stalled[index] = traveled < 1e-9 ? this.stalled[index] + dt : 0;
      this.ages[index] += dt;
      if (this.stalled[index] > 3 || this.ages[index] > 60) {
        this.resetParticle(index);
        continue;
      }
      a.toArray(this.positions, i);
      // Colour, fading and GPU attributes need only one update per rendered frame.
      const ratio = sampleVelocity(field, a.x, a.y, a.z, velocity).length();
      const fadeOut =
        clamp((outletX - a.x) / 1.15, 0, 1) *
        clamp((2.95 - Math.abs(a.z)) / 0.3, 0, 1) *
        clamp((3.5 - a.y) / 0.3, 0, 1);
      this.opacity[index] =
        0.78 *
        fadeOut *
        clamp(this.ages[index] / 0.3, 0, 1) *
        (1 - clamp((this.stalled[index] - 1) / 2, 0, 1));
      this.ratios[index] = ratio;
      this.writeColor(index, ratio);
    }
    this.syncBuffers();
  }

  syncBuffers() {
    for (const attribute of Object.values(this.points.geometry.attributes))
      attribute.needsUpdate = true;
  }

  dispose() {
    disposeObject(this.group);
    this.group.removeFromParent();
    this.field = null;
  }
}
