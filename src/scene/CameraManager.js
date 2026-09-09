import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { viewpoints } from "../data/viewpoints.js";

export class CameraManager {
  constructor(renderer) {
    this.renderer = renderer;
    this.camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
    this.controls = new OrbitControls(this.camera, renderer.domElement);
    this.currentTarget = new THREE.Vector3(0, 0.85, 0);
    this.targetPosition = new THREE.Vector3();
    this.targetLookAt = new THREE.Vector3();
    this.targetFov = 42;
    this.baseTargetFov = 42;
    this.aspect = 1;
    this.isTransitioning = false;
  }

  init() {
    this.camera.position.set(6.9, 3.55, 6.35);
    this.controls.target.copy(this.currentTarget);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.minDistance = 2.1;
    this.controls.maxDistance = 22;
    this.controls.maxPolarAngle = Math.PI * 0.48;
    this.controls.autoRotateSpeed = 0.8;
    this.controls.update();
    this.controls.addEventListener("start", () => {
      this.isTransitioning = false;
    });
  }

  setAspect(aspect) {
    this.aspect = aspect;
    this.camera.aspect = aspect;
    this.targetFov = this.getEffectiveFov(this.baseTargetFov);
    if (!this.isTransitioning) {
      this.camera.fov = this.targetFov;
    }
    this.camera.updateProjectionMatrix();
  }

  setAutoRotate(enabled) {
    this.controls.autoRotate = enabled;
  }

  goTo(id) {
    const view = viewpoints.find((item) => item.id === id) ?? viewpoints[0];
    this.targetPosition.fromArray(view.position);
    this.targetLookAt.fromArray(view.target);
    this.baseTargetFov = view.fov;
    this.targetFov = this.getEffectiveFov(view.fov);
    this.isTransitioning = true;
  }

  getEffectiveFov(fov) {
    const horizontalFit = Math.max(1, 1.65 / this.aspect);
    return Math.min(
      90,
      THREE.MathUtils.radToDeg(
        2 *
          Math.atan(
            Math.tan(THREE.MathUtils.degToRad(fov) / 2) * horizontalFit,
          ),
      ),
    );
  }

  update(delta) {
    if (this.isTransitioning) {
      const alpha = 1 - Math.pow(0.035, delta * 5.5);
      this.camera.position.lerp(this.targetPosition, alpha);
      this.controls.target.lerp(this.targetLookAt, alpha);
      this.camera.fov += (this.targetFov - this.camera.fov) * alpha;
      this.camera.updateProjectionMatrix();

      const close =
        this.camera.position.distanceTo(this.targetPosition) < 0.035 &&
        this.controls.target.distanceTo(this.targetLookAt) < 0.025 &&
        Math.abs(this.camera.fov - this.targetFov) < 0.1;
      if (close) {
        this.camera.position.copy(this.targetPosition);
        this.controls.target.copy(this.targetLookAt);
        this.camera.fov = this.targetFov;
        this.camera.updateProjectionMatrix();
        this.isTransitioning = false;
      }
    }

    this.controls.update();
  }
}
