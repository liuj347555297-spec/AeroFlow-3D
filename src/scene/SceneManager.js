import * as THREE from "three";
import { CameraManager } from "./CameraManager.js";
import { LightManager } from "./LightManager.js";
import { ModelManager } from "./ModelManager.js";
import { WindTunnel } from "./WindTunnel.js";
import { extractGeometry } from "./flow/extractGeometry.js";
import { disposeObject } from "./dispose.js";
import { RoadEffects } from "./RoadEffects.js";
import { vehicleLoads } from "../physics/vehicle.js";

export class SceneManager {
  constructor(container, onStatus = () => {}, onLoads = () => {}) {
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
    this.onStatus = onStatus;
    this.onLoads = onLoads;
    this.worker = null;
    this.disposed = false;
  }

  init(initialState) {
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.8));
    this.renderer.setSize(
      this.container.clientWidth,
      this.container.clientHeight,
    );
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.container.appendChild(this.renderer.domElement);

    this.scene.background = new THREE.Color(0x151918);
    this.scene.fog = new THREE.Fog(0x151918, 14, 30);
    this.createEnvironment();
    this.roadEffects = new RoadEffects(this.scene);
    this.cameraManager.init();
    this.lightManager.init();
    this.modelManager.init();
    this.windTunnel.init();
    this.applyState(initialState);
    this.resize();
    window.addEventListener("resize", this.boundResize);
    this.resizeObserver = new ResizeObserver(this.boundResize);
    this.resizeObserver.observe(this.container);
    this.rebuildField();
  }

  createEnvironment() {
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(14, 8),
      new THREE.MeshStandardMaterial({
        color: 0x202623,
        metalness: 0.15,
        roughness: 0.56,
      }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = 0;
    floor.receiveShadow = true;
    this.scene.add(floor);

    const grid = new THREE.GridHelper(12, 24, 0x2e596b, 0x1d3340);
    grid.position.y = 0.0003;
    grid.material.transparent = true;
    grid.material.opacity = 0.28;
    this.scene.add(grid);
  }

  applyState(state) {
    this.state = { ...state };
    this.windTunnel.setEnabled(state.windEnabled);
    this.windTunnel.setSpeed(state.windSpeed);
    this.windTunnel.setPaused(state.paused);
    this.windTunnel.setColorMode(state.colorMode);
    this.windTunnel.setCount(state.particleCount);
    this.cameraManager.setAutoRotate(state.autoRotate);
    this.cameraManager.goTo(state.viewpoint);
    this.modelManager.setBodyColor(state.bodyColor);
    this.modelManager.setWheel(state.wheelId);
    this.refreshLoads();
  }

  updateState(patch) {
    this.state = { ...this.state, ...patch };
    if ("windEnabled" in patch) this.windTunnel.setEnabled(patch.windEnabled);
    if ("windSpeed" in patch) this.windTunnel.setSpeed(patch.windSpeed);
    if ("autoRotate" in patch)
      this.cameraManager.setAutoRotate(patch.autoRotate);
    if ("viewpoint" in patch) this.cameraManager.goTo(patch.viewpoint);
    if ("bodyColor" in patch) this.modelManager.setBodyColor(patch.bodyColor);
    if ("wheelId" in patch) {
      this.modelManager.setWheel(patch.wheelId);
      this.rebuildField();
    }
    if ("particleCount" in patch) this.windTunnel.setCount(patch.particleCount);
    if ("paused" in patch) this.windTunnel.setPaused(patch.paused);
    if ("colorMode" in patch) this.windTunnel.setColorMode(patch.colorMode);
    this.refreshLoads();
  }

  refreshLoads() {
    if (!this.state || !this.roadEffects) return;
    const custom = this.modelManager.isCustomModel;
    this.loads = vehicleLoads(
      this.state,
      custom ? null : this.windTunnel.field?.surface,
    );
    if (!custom)
      this.modelManager.setContactLoads(this.loads, this.state.contactVisible);
    this.roadEffects.updateLoads(this.loads, this.state, custom);
    this.onLoads(this.loads, custom);
  }

  async loadGLBFile(file) {
    const summary = await this.modelManager.loadGLBFile(file);
    if (summary) this.rebuildField();
    return summary;
  }

  resetDefaultModel(bodyColor, wheelId) {
    this.modelManager.resetDefaultModel(bodyColor, wheelId);
    this.rebuildField();
  }

  rotateModel(axis) {
    this.modelManager.rotateModel(axis);
    this.rebuildField();
  }

  rebuildField() {
    this.worker?.terminate();
    this.worker = null;
    this.windTunnel.setField(null);
    this.refreshLoads();
    this.onStatus("building");
    try {
      this.modelManager.group.updateMatrixWorld(true);
      const positions = extractGeometry(this.modelManager.group);
      const worker = new Worker(
        new URL("./flow/field.worker.js", import.meta.url),
        { type: "module" },
      );
      this.worker = worker;
      const fail = (error) => {
        if (this.worker !== worker || this.disposed) return;
        console.error("[AutoWind] Field generation failed", error);
        this.onStatus("error");
        worker.terminate();
        this.worker = null;
      };
      worker.onmessage = ({ data }) => {
        if (this.worker !== worker || this.disposed) return;
        if (data.error) {
          fail(data.error);
          return;
        }
        this.windTunnel.setField(data.field);
        this.refreshLoads();
        this.onStatus("ready", data.field);
        if (import.meta.env.DEV)
          console.debug("[AutoWind] Field ready", {
            iterations: data.field.iterations,
            residual: data.field.residual,
            durationMs: data.field.durationMs,
          });
        worker.terminate();
        this.worker = null;
      };
      worker.onerror = fail;
      worker.postMessage({ positions }, [positions.buffer]);
    } catch (error) {
      console.error("[AutoWind] Model geometry failed", error);
      this.onStatus("error");
    }
  }

  start() {
    if (this.frameId !== null) return;
    const tick = () => {
      const delta = Math.min(this.clock.getDelta(), 0.05);
      if (document.hidden) {
        this.frameId = window.requestAnimationFrame(tick);
        return;
      }
      const elapsed = this.clock.elapsedTime;
      this.cameraManager.update(delta);
      this.modelManager.update(delta, this.state);
      this.roadEffects.update(delta, this.state);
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
    this.disposed = true;
    this.worker?.terminate();
    this.resizeObserver?.disconnect();
    window.removeEventListener("resize", this.boundResize);
    if (this.frameId) {
      window.cancelAnimationFrame(this.frameId);
    }
    this.windTunnel.dispose();
    this.modelManager.dispose();
    this.roadEffects?.dispose();
    this.cameraManager.controls.dispose();
    disposeObject(this.scene);
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
