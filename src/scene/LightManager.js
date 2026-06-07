import * as THREE from "three";

export class LightManager {
  constructor(scene) {
    this.scene = scene;
  }

  init() {
    const hemi = new THREE.HemisphereLight(0xddeeff, 0x18202b, 1.8);
    this.scene.add(hemi);

    const key = new THREE.DirectionalLight(0xffffff, 3.3);
    key.position.set(-4, 7, 4);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.camera.near = 1;
    key.shadow.camera.far = 18;
    key.shadow.camera.left = -6;
    key.shadow.camera.right = 6;
    key.shadow.camera.top = 6;
    key.shadow.camera.bottom = -6;
    this.scene.add(key);

    const rim = new THREE.DirectionalLight(0x67c8ff, 1.6);
    rim.position.set(5, 3, -4);
    this.scene.add(rim);

    const warm = new THREE.PointLight(0xffc66d, 28, 12, 2);
    warm.position.set(-3.8, 2.2, 3.2);
    this.scene.add(warm);
  }
}
