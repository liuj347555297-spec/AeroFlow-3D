import * as THREE from "three";
import { CameraManager } from "./CameraManager.js";
import { LightManager } from "./LightManager.js";
import { ModelManager } from "./ModelManager.js";
import { WindTunnel } from "./WindTunnel.js";

export class SceneManager {
  constructor(container) {
    this.container = container;
    this.scene = new THREE.Scene();
    this.clock = new THREE.Clock();
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.cameraManager = new CameraManager(this.renderer);
    this.lightManager = new LightManager(this.scene);
    this.modelManager = new ModelManager(this.scene);
    this.windTunnel = new WindTunnel(this.scene);
    this.frameId = null;
    this.boundResize = () => this.resize();
  }

  init(initialState) {
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.8));
    this.renderer.setSize(this.container.clientWidth, this.container.clientHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.container.appendChild(this.renderer.domElement);

    this.scene.fog = new THREE.Fog(0x081018, 7, 15);
    this.createEnvironment();
    this.cameraManager.init();
    this.lightManager.init();
    this.modelManager.init();
    this.windTunnel.init();
    this.applyState(initialState);
    this.resize();
    window.addEventListener("resize", this.boundResize);
  }

  createEnvironment() {
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(14, 8),
      new THREE.MeshStandardMaterial({
        color: 0x121820,
        metalness: 0.15,
        roughness: 0.56,
      }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = 0;
    floor.receiveShadow = true;
    this.scene.add(floor);

    const grid = new THREE.GridHelper(12, 24, 0x2e596b, 0x1d3340);
    grid.position.y = 0.012;
    grid.material.transparent = true;
    grid.material.opacity = 0.28;
    this.scene.add(grid);

    const tunnel = new THREE.Mesh(
      new THREE.BoxGeometry(11.4, 3.0, 4.9),
      new THREE.MeshBasicMaterial({
        color: 0x1f7892,
        transparent: true,
        opacity: 0.035,
        wireframe: true,
      }),
    );
    tunnel.position.set(0.68, 1.48, 0);
    this.scene.add(tunnel);

    const backdrop = new THREE.Mesh(
      new THREE.PlaneGeometry(14, 7),
      new THREE.MeshBasicMaterial({
        color: 0x07121b,
        transparent: true,
        opacity: 0.92,
      }),
    );
    backdrop.position.set(2.5, 3.4, -4.05);
    this.scene.add(backdrop);
  }

  applyState(state) {
    this.windTunnel.setEnabled(state.windEnabled);
    this.windTunnel.setSpeed(state.windSpeed);
    this.cameraManager.setAutoRotate(state.autoRotate);
    this.cameraManager.goTo(state.viewpoint);
    this.modelManager.setBodyColor(state.bodyColor);
    this.modelManager.setWheel(state.wheelId);
  }

  updateState(patch) {
    if ("windEnabled" in patch) this.windTunnel.setEnabled(patch.windEnabled);
    if ("windSpeed" in patch) this.windTunnel.setSpeed(patch.windSpeed);
    if ("autoRotate" in patch) this.cameraManager.setAutoRotate(patch.autoRotate);
    if ("viewpoint" in patch) this.cameraManager.goTo(patch.viewpoint);
    if ("bodyColor" in patch) this.modelManager.setBodyColor(patch.bodyColor);
    if ("wheelId" in patch) this.modelManager.setWheel(patch.wheelId);
  }

  loadGLBFile(file) {
    return this.modelManager.loadGLBFile(file);
  }

  resetDefaultModel(bodyColor, wheelId) {
    this.modelManager.resetDefaultModel(bodyColor, wheelId);
  }

  start() {
    const tick = () => {
      const delta = Math.min(this.clock.getDelta(), 0.04);
      const elapsed = this.clock.elapsedTime;
      this.cameraManager.update(delta);
      this.modelManager.update(delta);
      this.windTunnel.update(delta, elapsed);
      this.renderer.render(this.scene, this.cameraManager.camera);
      this.frameId = window.requestAnimationFrame(tick);
    };
    tick();
  }

  resize() {
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    this.renderer.setSize(width, height);
    this.cameraManager.setAspect(width / height);
  }

  dispose() {
    window.removeEventListener("resize", this.boundResize);
    if (this.frameId) {
      window.cancelAnimationFrame(this.frameId);
    }
  }
}
