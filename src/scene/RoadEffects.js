import * as THREE from "three";
import { vehicleGeometry } from "../data/tires.js";
import { DISPLAY_TIME_SCALE } from "../physics/vehicle.js";
import { disposeObject } from "./dispose.js";

export class RoadEffects {
  constructor(scene) {
    this.group = new THREE.Group();
    scene.add(this.group);
    this.patches = [];
    this.travel = 0;
    this.roadUniforms = { travel: { value: 0 } };
    const roadMaterial = new THREE.MeshStandardMaterial({
      roughness: 0.94,
      metalness: 0,
    });
    roadMaterial.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, this.roadUniforms);
      shader.vertexShader =
        "varying vec3 roadPosition;\n" + shader.vertexShader;
      shader.vertexShader = shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nroadPosition = (modelMatrix * vec4(transformed, 1.0)).xyz;",
      );
      shader.fragmentShader =
        "uniform float travel; varying vec3 roadPosition;\n" +
        shader.fragmentShader;
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <color_fragment>",
        `#include <color_fragment>
          float along = roadPosition.x - travel;
          float grain = fract(sin(dot(floor(vec2(along, roadPosition.z) * 260.0), vec2(12.9898, 78.233))) * 43758.5453);
          vec3 color = mix(vec3(0.038, 0.045, 0.042), vec3(0.048, 0.055, 0.050), grain);
          float edge = 1.0 - smoothstep(0.01, 0.035, abs(abs(roadPosition.z) - 2.18));
          float dash = step(0.45, fract(along / 1.8));
          diffuseColor.rgb = mix(color, vec3(0.5, 0.53, 0.47), edge * dash);`,
      );
    };
    const road = new THREE.Mesh(new THREE.PlaneGeometry(16, 5), roadMaterial);
    road.receiveShadow = true;
    road.rotation.x = -Math.PI / 2;
    road.position.y = 0.0008;
    this.group.add(road);
    for (let i = 0; i < 4; i++) {
      const material = new THREE.ShaderMaterial({
        uniforms: { peakKpa: { value: 500 } },
        transparent: true,
        depthWrite: false,
        vertexShader: `varying vec2 patchUv; void main() { patchUv = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: `uniform float peakKpa; varying vec2 patchUv;
          void main() { float shape = 1.0 - dot(patchUv, patchUv); if (shape <= 0.0) discard;
            float p = clamp(peakKpa * shape / 800.0, 0.0, 1.0);
            vec3 color = mix(vec3(0.13,0.4,0.95), vec3(1.0,0.16,0.05), p);
            gl_FragColor = vec4(color, 0.95);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }`,
      });
      const patch = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), material);
      patch.rotation.x = -Math.PI / 2;
      patch.position.set(
        i % 2 === 0 ? vehicleGeometry.frontX : vehicleGeometry.rearX,
        0.0015,
        i < 2 ? vehicleGeometry.trackZ : -vehicleGeometry.trackZ,
      );
      this.patches.push(patch);
      this.group.add(patch);
    }
    this.liftArrow = new THREE.ArrowHelper(
      new THREE.Vector3(0, 1, 0),
      new THREE.Vector3(0, 1.9, 0),
      1,
      0x59aaff,
      0.16,
      0.09,
    );
    this.dragArrow = new THREE.ArrowHelper(
      new THREE.Vector3(1, 0, 0),
      new THREE.Vector3(0, 1.9, 0),
      1,
      0xf3bf65,
      0.16,
      0.09,
    );
    this.group.add(this.liftArrow, this.dragArrow);
  }

  updateLoads(loads, state, custom) {
    this.patches.forEach((mesh, i) => {
      const patch = loads.patches[i];
      mesh.visible = !custom && state.contactVisible && patch.normalN > 0;
      mesh.scale.set(
        patch.lengthM * vehicleGeometry.unitsPerMeter,
        patch.widthM * vehicleGeometry.unitsPerMeter,
        1,
      );
      mesh.material.uniforms.peakKpa.value = patch.peakKpa;
    });
    for (const [arrow, value, axis] of [
      [this.liftArrow, loads.force[1], "y"],
      [this.dragArrow, loads.force[0], "x"],
    ]) {
      arrow.visible =
        !custom &&
        loads.available &&
        state.forceVisible &&
        Math.abs(value) > 0.1;
      arrow.setDirection(
        new THREE.Vector3(
          axis === "x" ? Math.sign(value) : 0,
          axis === "y" ? Math.sign(value) : 0,
          0,
        ),
      );
      arrow.setLength(
        Math.max(0.2, Math.min(1.6, Math.sqrt(Math.abs(value)) / 25)),
        0.16,
        0.09,
      );
    }
    this.liftArrow.setColor(loads.force[1] < 0 ? 0xf56550 : 0x59aaff);
    this.liftArrow.position.set(0.1, loads.force[1] < 0 ? 2.7 : 1.3, 1.48);
    this.dragArrow.position.set(0.1, 2.4, 1.48);
  }

  update(delta, state) {
    if (state.paused) return;
    this.travel +=
      Math.min(delta, 0.05) *
      state.windSpeed *
      vehicleGeometry.unitsPerMeter *
      DISPLAY_TIME_SCALE;
    this.travel %= 900;
    this.roadUniforms.travel.value = this.travel;
  }

  dispose() {
    disposeObject(this.group);
    this.group.removeFromParent();
  }
}
