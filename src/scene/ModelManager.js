import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { bodyColors } from "../data/colors.js";

const wheelPositions = [
  [-1.48, 0.45, 0.92],
  [1.46, 0.45, 0.92],
  [-1.48, 0.45, -0.92],
  [1.46, 0.45, -0.92],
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
    this.objectUrl = null;
    this.isCustomModel = false;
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
      color: 0x132436,
      metalness: 0.05,
      roughness: 0.12,
      transmission: 0.2,
      transparent: true,
      opacity: 0.72,
      clearcoat: 0.8,
    });

    const cabinMaterial = new THREE.MeshStandardMaterial({
      color: 0x171d24,
      metalness: 0.2,
      roughness: 0.3,
    });

    const lower = this.roundedBox(4.5, 0.72, 1.82, 0.22, this.bodyMaterial);
    lower.position.set(0, 0.72, 0);
    lower.scale.x = 1;
    this.group.add(lower);
    this.carBodyParts.push(lower);

    const nose = this.roundedBox(1.28, 0.54, 1.62, 0.2, this.bodyMaterial);
    nose.position.set(-1.97, 0.64, 0);
    nose.rotation.z = -0.04;
    this.group.add(nose);
    this.carBodyParts.push(nose);

    const tail = this.roundedBox(1.18, 0.62, 1.72, 0.18, this.bodyMaterial);
    tail.position.set(1.94, 0.72, 0);
    tail.rotation.z = 0.035;
    this.group.add(tail);
    this.carBodyParts.push(tail);

    const cabin = this.roundedBox(2.0, 0.72, 1.34, 0.2, this.glassMaterial);
    cabin.position.set(-0.1, 1.27, 0);
    cabin.scale.set(1, 1, 1);
    cabin.rotation.z = -0.015;
    this.group.add(cabin);

    const roof = this.roundedBox(1.38, 0.22, 1.06, 0.14, cabinMaterial);
    roof.position.set(0.15, 1.68, 0);
    this.group.add(roof);

    const belt = this.roundedBox(4.75, 0.12, 1.9, 0.08, darkMaterial);
    belt.position.set(0.05, 0.98, 0);
    this.group.add(belt);

    const splitter = this.roundedBox(4.72, 0.1, 1.98, 0.07, darkMaterial);
    splitter.position.set(0.04, 0.32, 0);
    this.group.add(splitter);

    this.addLights();
    this.addWheelWells(darkMaterial);
  }

  roundedBox(width, height, depth, radius, material) {
    const shape = new THREE.Shape();
    const x = -width / 2;
    const y = -height / 2;
    shape.moveTo(x + radius, y);
    shape.lineTo(x + width - radius, y);
    shape.quadraticCurveTo(x + width, y, x + width, y + radius);
    shape.lineTo(x + width, y + height - radius);
    shape.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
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
    const archGeometry = new THREE.TorusGeometry(0.48, 0.07, 12, 48, Math.PI);
    wheelPositions.forEach(([x, y, z]) => {
      const arch = new THREE.Mesh(archGeometry, material);
      arch.position.set(x, y + 0.12, z);
      arch.rotation.set(Math.PI / 2, 0, z > 0 ? 0 : Math.PI);
      arch.scale.set(1.12, 1, 0.72);
      this.group.add(arch);
    });
  }

  setBodyColor(id) {
    if (!this.bodyMaterial) {
      return;
    }

    const selected = bodyColors.find((color) => color.id === id) ?? bodyColors[0];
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
    this.wheelGroups.forEach((wheel) => wheel.removeFromParent());
    this.wheelGroups = [];

    wheelPositions.forEach(([x, y, z]) => {
      const wheel = this.createWheel(id, z < 0);
      wheel.position.set(x, y, z);
      this.group.add(wheel);
      this.wheelGroups.push(wheel);
    });
  }

  createWheel(type, mirrored) {
    const wheel = new THREE.Group();
    const tireMaterial = new THREE.MeshStandardMaterial({
      color: 0x080a0d,
      metalness: 0.05,
      roughness: 0.72,
    });
    const rimMaterial = new THREE.MeshStandardMaterial({
      color: type === "mesh" ? 0xd8dde4 : 0xb9c1ca,
      metalness: 0.82,
      roughness: 0.2,
    });
    const accentMaterial = new THREE.MeshStandardMaterial({
      color: type === "aero" ? 0x5ac8ff : type === "turbine" ? 0xffc267 : 0x97ffcf,
      emissive: type === "aero" ? 0x104b68 : type === "turbine" ? 0x533210 : 0x164c36,
      emissiveIntensity: 0.35,
      metalness: 0.45,
      roughness: 0.2,
    });

    const tire = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.15, 22, 72), tireMaterial);
    tire.rotation.y = Math.PI / 2;
    tire.castShadow = true;
    tire.receiveShadow = true;
    wheel.add(tire);

    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.13, 64), rimMaterial);
    hub.rotation.z = Math.PI / 2;
    hub.castShadow = true;
    wheel.add(hub);

    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.15, 32), accentMaterial);
    cap.rotation.z = Math.PI / 2;
    cap.castShadow = true;
    wheel.add(cap);

    if (type === "aero") {
      this.addAeroSpokes(wheel, rimMaterial, accentMaterial);
    } else if (type === "turbine") {
      this.addTurbineSpokes(wheel, rimMaterial, accentMaterial);
    } else {
      this.addMeshSpokes(wheel, rimMaterial, accentMaterial);
    }

    wheel.rotation.y = mirrored ? Math.PI : 0;
    return wheel;
  }

  addAeroSpokes(wheel, rimMaterial, accentMaterial) {
    for (let i = 0; i < 6; i += 1) {
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.12, 0.34), rimMaterial);
      spoke.position.z = 0.16;
      spoke.rotation.x = (Math.PI * 2 * i) / 6;
      spoke.position.y = Math.sin(spoke.rotation.x) * 0.08;
      spoke.position.x = Math.cos(spoke.rotation.x) * 0.08;
      wheel.add(spoke);
    }

    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.31, 0.035, 64), accentMaterial);
    disc.rotation.z = Math.PI / 2;
    disc.position.z = 0.012;
    wheel.add(disc);
  }

  addTurbineSpokes(wheel, rimMaterial, accentMaterial) {
    for (let i = 0; i < 10; i += 1) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.12, 0.34), i % 2 ? rimMaterial : accentMaterial);
      blade.position.set(0, 0, 0.06);
      blade.rotation.x = (Math.PI * 2 * i) / 10;
      blade.rotation.y = 0.42;
      blade.translateY(0.16);
      wheel.add(blade);
    }
  }

  addMeshSpokes(wheel, rimMaterial, accentMaterial) {
    for (let i = 0; i < 12; i += 1) {
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.105, 0.34), i % 3 ? rimMaterial : accentMaterial);
      spoke.rotation.x = (Math.PI * 2 * i) / 12;
      spoke.position.y = Math.sin(spoke.rotation.x) * 0.13;
      spoke.position.x = Math.cos(spoke.rotation.x) * 0.13;
      wheel.add(spoke);
    }
  }

  update(delta) {
    this.wheelGroups.forEach((wheel) => {
      wheel.rotation.z -= delta * 0.55;
    });
  }

  async loadGLBFile(file) {
    const extension = file.name.split(".").pop()?.toLowerCase();
    if (extension !== "glb" && extension !== "gltf") {
      throw new Error("model.invalidFormat");
    }

    if (file.size > 80 * 1024 * 1024) {
      throw new Error("model.tooLarge");
    }

    const url = URL.createObjectURL(file);

    try {
      const gltf = await this.loader.loadAsync(url);
      this.clearGroup();
      this.releaseObjectUrl();
      this.objectUrl = url;
      this.isCustomModel = true;
      this.bodyMaterial = null;
      this.glassMaterial = null;
      this.carBodyParts = [];
      this.wheelGroups = [];

      const model = gltf.scene;
      this.prepareUploadedModel(model);
      this.group.add(model);
      this.bounds.setFromObject(this.group);

      return this.getModelSummary(file, model);
    } catch (error) {
      URL.revokeObjectURL(url);
      throw error;
    }
  }

  resetDefaultModel(bodyColor = "pearl", wheelId = "aero") {
    this.releaseObjectUrl();
    this.createCar();
    this.setBodyColor(bodyColor);
    this.setWheel(wheelId);
    this.bounds.setFromObject(this.group);
  }

  prepareUploadedModel(model) {
    model.traverse((child) => {
      if (!child.isMesh) {
        return;
      }

      child.castShadow = true;
      child.receiveShadow = true;
      if (child.material) {
        const materials = Array.isArray(child.material) ? child.material : [child.material];
        materials.forEach((material) => {
          material.side = THREE.DoubleSide;
          material.needsUpdate = true;
        });
      }
    });

    const box = new THREE.Box3().setFromObject(model);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    const maxAxis = Math.max(size.x, size.y, size.z);
    const scale = maxAxis > 0 ? 4.65 / maxAxis : 1;

    model.position.sub(center);
    model.scale.setScalar(scale);

    const normalizedBox = new THREE.Box3().setFromObject(model);
    const normalizedCenter = normalizedBox.getCenter(new THREE.Vector3());
    const normalizedSize = normalizedBox.getSize(new THREE.Vector3());
    model.position.sub(normalizedCenter);
    model.position.y += normalizedSize.y / 2 + 0.02;
  }

  getModelSummary(file, model) {
    let meshCount = 0;
    let triangleCount = 0;

    model.traverse((child) => {
      if (!child.isMesh || !child.geometry) {
        return;
      }

      meshCount += 1;
      const geometry = child.geometry;
      triangleCount += geometry.index ? geometry.index.count / 3 : geometry.attributes.position.count / 3;
    });

    return {
      name: file.name,
      sizeMb: file.size / 1024 / 1024,
      meshCount,
      triangleCount: Math.round(triangleCount),
    };
  }

  clearGroup() {
    while (this.group.children.length > 0) {
      const child = this.group.children[0];
      this.disposeObject(child);
      this.group.remove(child);
    }

    this.carBodyParts = [];
    this.wheelGroups = [];
  }

  disposeObject(object) {
    object.traverse((child) => {
      if (child.geometry) {
        child.geometry.dispose();
      }

      if (child.material) {
        const materials = Array.isArray(child.material) ? child.material : [child.material];
        materials.forEach((material) => material.dispose());
      }
    });
  }

  releaseObjectUrl() {
    if (this.objectUrl) {
      URL.revokeObjectURL(this.objectUrl);
      this.objectUrl = null;
    }
  }
}
