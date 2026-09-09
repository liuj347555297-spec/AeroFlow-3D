import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { bodyColors } from "../data/colors.js";
import { readModelFile } from "./modelFile.js";
import { disposeObject } from "./dispose.js";
import { createRoadTire, setTireContact } from "./RoadTire.js";
import { roadTire, vehicleGeometry } from "../data/tires.js";
import { tireDimensions, DISPLAY_TIME_SCALE } from "../physics/vehicle.js";

const wheelPositions = [
  [vehicleGeometry.frontX, 0, vehicleGeometry.trackZ],
  [vehicleGeometry.rearX, 0, vehicleGeometry.trackZ],
  [vehicleGeometry.frontX, 0, -vehicleGeometry.trackZ],
  [vehicleGeometry.rearX, 0, -vehicleGeometry.trackZ],
];

export class ModelManager {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.carBodyParts = [];
    this.wheelGroups = [];
    this.bodyMaterial = null;
    this.glassMaterial = null;
    this.bounds = new THREE.Box3();
    this.wheelId = "aero";
    this.loader = new GLTFLoader();
    this.loadVersion = 0;
    this.decoderReady = null;
    this.customPivot = null;
    this.isCustomModel = false;
    this.wheelAngle = 0;
  }

  init() {
    this.scene.add(this.group);
    this.createCar();
    this.setBodyColor("pearl");
    this.setWheel("aero");
    this.bounds.setFromObject(this.group);
  }

  createCar() {
    this.clearGroup();
    this.isCustomModel = false;

    this.bodyMaterial = new THREE.MeshPhysicalMaterial({
      color: 0xf4f7f8,
      metalness: 0.2,
      roughness: 0.26,
      clearcoat: 0.9,
      clearcoatRoughness: 0.18,
    });

    const darkMaterial = new THREE.MeshStandardMaterial({
      color: 0x101318,
      metalness: 0.25,
      roughness: 0.45,
    });

    this.glassMaterial = new THREE.MeshPhysicalMaterial({
      color: 0x203638,
      metalness: 0.05,
      roughness: 0.12,
      transmission: 0,
      transparent: false,
      clearcoat: 0.8,
    });

    const cabinMaterial = new THREE.MeshStandardMaterial({
      color: 0x171d24,
      metalness: 0.2,
      roughness: 0.3,
    });

    const body = this.loft(
      [
        [-2.65, 0.44, 0.73, 0.7],
        [-2.4, 0.36, 0.85, 0.84],
        [-1.7, 0.38, 1.02, 0.96],
        [-1.05, 0.4, 1.08, 0.96],
        [0.65, 0.4, 1.08, 0.96],
        [1.5, 0.4, 1.02, 0.94],
        [2.3, 0.4, 0.92, 0.88],
        [2.62, 0.48, 0.78, 0.76],
      ],
      this.bodyMaterial,
    );
    this.group.add(body);
    this.carBodyParts.push(body);
    const cabin = this.loft(
      [
        [-1.15, 1.0, 1.07, 0.8],
        [-0.62, 1.05, 1.58, 0.79],
        [-0.32, 1.06, 1.67, 0.77],
        [0.5, 1.06, 1.65, 0.77],
        [0.85, 1.04, 1.48, 0.79],
        [1.45, 1.0, 1.04, 0.81],
      ],
      this.glassMaterial,
    );
    this.group.add(cabin);
    const roof = this.roundedBox(0.98, 0.055, 1.09, 0.025, cabinMaterial);
    roof.position.set(0.07, 1.665, 0);
    this.group.add(roof);
    for (const side of [-1, 1]) {
      const pillar = new THREE.Mesh(
        new THREE.BoxGeometry(0.085, 0.46, 0.045),
        darkMaterial,
      );
      pillar.position.set(0.12, 1.31, side * 0.75);
      pillar.rotation.x = side * -0.17;
      this.group.add(pillar);
    }

    const splitter = this.roundedBox(4.72, 0.1, 1.98, 0.07, darkMaterial);
    splitter.position.set(0.04, 0.32, 0);
    this.group.add(splitter);

    this.addLights();
    this.addWheelWells(darkMaterial);
  }

  loft(sections, material) {
    const positions = [],
      indices = [];
    const ring = [
      [0, -0.82],
      [0.1, -1],
      [0.7, -1],
      [0.94, -0.9],
      [1, -0.7],
      [1, 0.7],
      [0.94, 0.9],
      [0.7, 1],
      [0.1, 1],
      [0, 0.82],
    ];
    for (const [x, bottom, top, width] of sections) {
      for (const [y, z] of ring)
        positions.push(x, bottom + (top - bottom) * y, width * z);
    }
    const n = ring.length;
    for (let s = 0; s < sections.length - 1; s++)
      for (let r = 0; r < n; r++) {
        const a = s * n + r,
          b = s * n + ((r + 1) % n),
          c = a + n,
          d = b + n;
        indices.push(a, b, c, b, d, c);
      }
    for (let r = 1; r < n - 1; r++) {
      indices.push(0, r + 1, r);
      const end = (sections.length - 1) * n;
      indices.push(end, end + r, end + r + 1);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute(
      "position",
      new THREE.Float32BufferAttribute(positions, 3),
    );
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }

  roundedBox(width, height, depth, radius, material) {
    radius = Math.min(radius, width / 2, height / 2);
    const shape = new THREE.Shape();
    const x = -width / 2;
    const y = -height / 2;
    shape.moveTo(x + radius, y);
    shape.lineTo(x + width - radius, y);
    shape.quadraticCurveTo(x + width, y, x + width, y + radius);
    shape.lineTo(x + width, y + height - radius);
    shape.quadraticCurveTo(
      x + width,
      y + height,
      x + width - radius,
      y + height,
    );
    shape.lineTo(x + radius, y + height);
    shape.quadraticCurveTo(x, y + height, x, y + height - radius);
    shape.lineTo(x, y + radius);
    shape.quadraticCurveTo(x, y, x + radius, y);

    const geometry = new THREE.ExtrudeGeometry(shape, {
      depth,
      bevelEnabled: true,
      bevelSegments: 5,
      bevelSize: radius * 0.5,
      bevelThickness: radius * 0.5,
      steps: 1,
    });
    geometry.center();
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }

  addLights() {
    const headMaterial = new THREE.MeshStandardMaterial({
      color: 0xbfeaff,
      emissive: 0x80dfff,
      emissiveIntensity: 1.8,
      roughness: 0.18,
    });
    const rearMaterial = new THREE.MeshStandardMaterial({
      color: 0xff365f,
      emissive: 0xff1749,
      emissiveIntensity: 1.9,
      roughness: 0.2,
    });

    const headGeometry = new THREE.BoxGeometry(0.08, 0.14, 0.54);
    [-0.52, 0.52].forEach((z) => {
      const light = new THREE.Mesh(headGeometry, headMaterial);
      light.position.set(-2.58, 0.78, z);
      this.group.add(light);
    });

    const rearGeometry = new THREE.BoxGeometry(0.08, 0.12, 0.48);
    [-0.54, 0.54].forEach((z) => {
      const light = new THREE.Mesh(rearGeometry, rearMaterial);
      light.position.set(2.54, 0.78, z);
      this.group.add(light);
    });
  }

  addWheelWells(material) {
    const radius = tireDimensions().radiusM * vehicleGeometry.unitsPerMeter;
    const archGeometry = new THREE.TorusGeometry(
      radius + 0.023,
      0.024,
      8,
      48,
      Math.PI,
    );
    wheelPositions.forEach(([x, y, z]) => {
      const arch = new THREE.Mesh(archGeometry, material);
      arch.position.set(x, radius, z);
      arch.rotation.set(0, 0, 0);
      arch.scale.set(1.03, 1, 0.72);
      this.group.add(arch);
    });
  }

  setBodyColor(id) {
    if (!this.bodyMaterial) {
      return;
    }

    const selected =
      bodyColors.find((color) => color.id === id) ?? bodyColors[0];
    this.bodyMaterial.color.set(selected.color);
    this.bodyMaterial.metalness = selected.metalness;
    this.bodyMaterial.roughness = selected.roughness;
  }

  setWheel(id) {
    if (this.isCustomModel) {
      this.wheelId = id;
      return;
    }

    this.wheelId = id;
    this.wheelGroups.forEach((wheel) => {
      disposeObject(wheel);
      wheel.removeFromParent();
    });
    this.wheelGroups = [];

    wheelPositions.forEach(([x, y, z]) => {
      const wheel = this.createWheel(id, z < 0);
      wheel.position.set(x, wheel.userData.road.radiusUnits, z);
      this.group.add(wheel);
      this.wheelGroups.push(wheel);
    });
  }

  createWheel(type, mirrored) {
    const wheel = new THREE.Group();
    const road = createRoadTire();
    wheel.add(road.tire);
    wheel.userData.road = road;
    wheel.userData.mirrored = mirrored;
    const rotor = new THREE.Group();
    rotor.userData.excludeFromFlow = true;
    rotor.rotation.y = mirrored ? Math.PI : 0;
    rotor.scale.setScalar(road.rimUnits / 0.34);
    wheel.add(rotor);
    wheel.userData.rotor = rotor;
    const rimMaterial = new THREE.MeshStandardMaterial({
      color: type === "mesh" ? 0xd8dde4 : 0xb9c1ca,
      metalness: 0.82,
      roughness: 0.2,
    });
    const accentMaterial = new THREE.MeshStandardMaterial({
      color:
        type === "aero" ? 0x5ac8ff : type === "turbine" ? 0xffc267 : 0x97ffcf,
      emissive:
        type === "aero" ? 0x104b68 : type === "turbine" ? 0x533210 : 0x164c36,
      emissiveIntensity: 0.35,
      metalness: 0.45,
      roughness: 0.2,
    });

    const hub = new THREE.Mesh(
      new THREE.CylinderGeometry(0.27, 0.27, 0.13, 64),
      rimMaterial,
    );
    hub.rotation.x = Math.PI / 2;
    hub.castShadow = true;
    rotor.add(hub);

    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.09, 0.11, 0.15, 32),
      accentMaterial,
    );
    cap.rotation.x = Math.PI / 2;
    cap.position.z = 0.11;
    cap.castShadow = true;
    rotor.add(cap);

    if (type === "aero") {
      this.addAeroSpokes(rotor, rimMaterial, accentMaterial);
    } else if (type === "turbine") {
      this.addTurbineSpokes(rotor, rimMaterial, accentMaterial);
    } else {
      this.addMeshSpokes(rotor, rimMaterial, accentMaterial);
    }

    return wheel;
  }

  addAeroSpokes(wheel, rimMaterial, accentMaterial) {
    for (let i = 0; i < 6; i += 1) {
      const spoke = new THREE.Mesh(
        new THREE.BoxGeometry(0.105, 0.32, 0.06),
        rimMaterial,
      );
      const angle = (Math.PI * 2 * i) / 6;
      spoke.position.set(-Math.sin(angle) * 0.18, Math.cos(angle) * 0.18, 0.1);
      spoke.rotation.z = angle;
      wheel.add(spoke);
    }

    const disc = new THREE.Mesh(
      new THREE.CylinderGeometry(0.31, 0.31, 0.035, 64),
      accentMaterial,
    );
    disc.rotation.x = Math.PI / 2;
    disc.position.z = 0.08;
    wheel.add(disc);
  }

  addTurbineSpokes(wheel, rimMaterial, accentMaterial) {
    for (let i = 0; i < 10; i += 1) {
      const blade = new THREE.Mesh(
        new THREE.BoxGeometry(0.065, 0.32, 0.055),
        i % 2 ? rimMaterial : accentMaterial,
      );
      const angle = (Math.PI * 2 * i) / 10;
      blade.position.set(-Math.sin(angle) * 0.18, Math.cos(angle) * 0.18, 0.1);
      blade.rotation.z = angle + 0.3;
      wheel.add(blade);
    }
  }

  addMeshSpokes(wheel, rimMaterial, accentMaterial) {
    for (let i = 0; i < 12; i += 1) {
      const spoke = new THREE.Mesh(
        new THREE.BoxGeometry(0.035, 0.34, 0.05),
        i % 3 ? rimMaterial : accentMaterial,
      );
      const angle = (Math.PI * 2 * i) / 12;
      spoke.position.set(-Math.sin(angle) * 0.17, Math.cos(angle) * 0.17, 0.1);
      spoke.rotation.z = angle;
      wheel.add(spoke);
    }
  }

  update(delta, state) {
    if (!state || state.paused || this.isCustomModel) return;
    this.wheelGroups.forEach((wheel) => {
      const road = wheel.userData.road;
      const radiusM =
        road.uniforms.loadedRadius.value / vehicleGeometry.unitsPerMeter;
      const angle =
        ((wheel.userData.angle ?? 0) +
          ((Math.min(delta, 0.05) * state.windSpeed) / radiusM) *
            DISPLAY_TIME_SCALE) %
        (Math.PI * 2);
      wheel.userData.angle = angle;
      road.uniforms.roadAngle.value = angle;
      wheel.userData.rotor.rotation.z =
        angle * (wheel.userData.mirrored ? -1 : 1);
    });
    this.wheelAngle = this.wheelGroups[0]?.userData.angle ?? 0;
  }

  setContactLoads(loads, visible) {
    this.wheelGroups.forEach((wheel, i) => {
      const road = wheel.userData.road;
      setTireContact(road, loads.patches[i]);
      wheel.position.y = road.radiusUnits - road.deflectionUnits;
      road.uniforms.contactVisible.value = visible ? 1 : 0;
    });
  }

  async prepareDecoders() {
    if (!this.decoderReady)
      this.decoderReady = (async () => {
        const { MeshoptDecoder } = await import(
          "three/examples/jsm/libs/meshopt_decoder.module.js"
        );
        this.loader.setMeshoptDecoder(MeshoptDecoder);
        const { DRACOLoader } = await import(
          "three/examples/jsm/loaders/DRACOLoader.js"
        );
        this.dracoLoader = new DRACOLoader().setDecoderPath(
          `${import.meta.env?.BASE_URL ?? "/"}decoders/draco/`,
        );
        this.loader.setDRACOLoader(this.dracoLoader);
      })().catch((error) => {
        this.decoderReady = null;
        throw error;
      });
    await this.decoderReady;
  }

  async loadGLBFile(file) {
    const version = ++this.loadVersion;
    let pivot;
    try {
      const data = await readModelFile(file);
      if (version !== this.loadVersion) return null;
      await this.prepareDecoders();
      if (version !== this.loadVersion) return null;
      const gltf = await this.loader.parseAsync(data, "");
      try {
        pivot = this.prepareUploadedModel(gltf.scene);
      } catch (error) {
        disposeObject(gltf.scene);
        throw error;
      }
      const summary = this.getModelSummary(file, pivot);
      if (!summary.meshCount || !summary.triangleCount)
        throw new Error("model.empty");
      if (summary.triangleCount > 1000000) throw new Error("model.tooComplex");
      if (version !== this.loadVersion) {
        disposeObject(pivot);
        return null;
      }
      this.clearGroup();
      this.group.add(pivot);
      this.customPivot = pivot;
      this.isCustomModel = true;
      this.bodyMaterial = null;
      this.glassMaterial = null;
      this.bounds.setFromObject(this.group);
      return summary;
    } catch (error) {
      if (pivot) disposeObject(pivot);
      if (version !== this.loadVersion) return null;
      throw error;
    }
  }

  resetDefaultModel(bodyColor = "pearl", wheelId = "aero") {
    this.loadVersion++;
    this.customPivot = null;
    this.createCar();
    this.setBodyColor(bodyColor);
    this.setWheel(wheelId);
    this.bounds.setFromObject(this.group);
  }

  prepareUploadedModel(model) {
    const pivot = new THREE.Group();
    pivot.add(model);
    model.traverse((child) => {
      if (child.isMesh) {
        child.castShadow = true;
        child.receiveShadow = true;
      }
    });
    const size = new THREE.Box3()
      .setFromObject(pivot)
      .getSize(new THREE.Vector3());
    if (size.z > size.x) pivot.rotation.y = Math.PI / 2;
    this.normalizeModel(pivot);
    return pivot;
  }

  normalizeModel(pivot) {
    pivot.position.set(0, 0, 0);
    pivot.scale.setScalar(1);
    pivot.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(pivot);
    const size = box.getSize(new THREE.Vector3());
    const longest = Math.max(size.x, size.y, size.z);
    if (!Number.isFinite(longest) || longest < 1e-8)
      throw new Error("model.empty");
    // Preserve authored root transforms by applying normalization to a wrapper.
    const scale = Math.min(
      4.65 / longest,
      2.7 / Math.max(size.y, 1e-8),
      4.5 / Math.max(size.z, 1e-8),
    );
    pivot.scale.setScalar(scale);
    box.setFromObject(pivot);
    const center = box.getCenter(new THREE.Vector3());
    pivot.position.set(-center.x, 0.02 - box.min.y, -center.z);
    pivot.updateMatrixWorld(true);
  }

  rotateModel(axis) {
    if (!this.customPivot) return;
    this.customPivot.rotateOnWorldAxis(
      new THREE.Vector3(axis === "x" ? 1 : 0, axis === "y" ? 1 : 0, 0),
      Math.PI / 2,
    );
    this.normalizeModel(this.customPivot);
    this.bounds.setFromObject(this.group);
  }

  getModelSummary(file, model) {
    let meshCount = 0,
      triangleCount = 0;
    model.traverse((child) => {
      if (!child.isMesh || !child.geometry?.attributes.position) return;
      meshCount++;
      triangleCount +=
        ((child.geometry.index?.count ??
          child.geometry.attributes.position.count) /
          3) *
        (child.isInstancedMesh ? child.count : 1);
    });
    return {
      name: file.name,
      sizeMb: file.size / 1024 / 1024,
      meshCount,
      triangleCount: Math.round(triangleCount),
    };
  }

  clearGroup() {
    disposeObject(this.group);
    this.group.clear();
    this.carBodyParts = [];
    this.wheelGroups = [];
  }

  dispose() {
    this.loadVersion++;
    this.clearGroup();
    this.group.removeFromParent();
    this.dracoLoader?.dispose();
  }
}
