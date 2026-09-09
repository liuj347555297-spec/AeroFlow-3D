import * as THREE from "three";
import { tireDimensions } from "../physics/vehicle.js";
import { vehicleGeometry } from "../data/tires.js";

function treadTexture() {
  const width = 512,
    height = 128;
  const pixels = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const v = y / height;
      const groove = [0.19, 0.4, 0.61, 0.82].some(
        (center) => Math.abs(v - center) < 0.025,
      );
      const lateral = (x + Math.floor(y * 0.38)) % 24 < 2;
      const shade = groove || lateral ? 8 : 39 + ((x * 17 + y * 23) % 7);
      const i = (x + y * width) * 4;
      pixels[i] = pixels[i + 1] = pixels[i + 2] = shade;
      pixels[i + 3] = 255;
    }
  const texture = new THREE.DataTexture(pixels, width, height);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

export function createRoadTire() {
  const dimensions = tireDimensions();
  const scale = vehicleGeometry.unitsPerMeter;
  const r = dimensions.radiusM * scale,
    rim = dimensions.rimRadiusM * scale,
    w = dimensions.widthM * scale;
  const profile = [
    [rim, -w * 0.4],
    [rim + 0.012, -w * 0.48],
    [r - 0.027, -w * 0.5],
    [r - 0.006, -w * 0.42],
    [r, -w * 0.34],
    [r, w * 0.34],
    [r - 0.006, w * 0.42],
    [r - 0.027, w * 0.5],
    [rim + 0.012, w * 0.48],
    [rim, w * 0.4],
    [rim, -w * 0.4],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  const geometry = new THREE.LatheGeometry(profile, 96).rotateX(Math.PI / 2);
  const material = new THREE.MeshStandardMaterial({
    color: 0x333737,
    roughness: 0.9,
    metalness: 0,
  });
  const tire = new THREE.Mesh(geometry, material);
  tire.castShadow = true;
  tire.receiveShadow = true;
  const treadGeometry = new THREE.CylinderGeometry(
    r + 0.0005,
    r + 0.0005,
    w * 0.72,
    96,
    1,
    true,
  ).rotateX(Math.PI / 2);
  const treadMaterial = new THREE.MeshStandardMaterial({
    map: treadTexture(),
    roughness: 0.92,
    metalness: 0,
  });
  const tread = new THREE.Mesh(treadGeometry, treadMaterial);
  tread.castShadow = true;
  tread.receiveShadow = true;
  tire.add(tread);
  tread.userData.excludeFromFlow = true;
  const uniforms = {
    roadAngle: { value: 0 },
    loadedRadius: { value: r },
    contactVisible: { value: 1 },
    contactIntensity: { value: 0.5 },
  };
  const deform = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader =
      "uniform float roadAngle; uniform float loadedRadius; varying float contactHeight;\n" +
      shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace(
      "#include <beginnormal_vertex>",
      `#include <beginnormal_vertex>
      mat2 normalSpin = mat2(cos(roadAngle), sin(roadAngle), -sin(roadAngle), cos(roadAngle));
      objectNormal.xy = normalSpin * objectNormal.xy;`,
    );
    shader.vertexShader = shader.vertexShader.replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
      mat2 spin = mat2(cos(roadAngle), sin(roadAngle), -sin(roadAngle), cos(roadAngle));
      transformed.xy = spin * transformed.xy;
      transformed.y = max(transformed.y, -loadedRadius);
      contactHeight = transformed.y + loadedRadius;`,
    );
  };
  for (const mesh of [tire, tread]) {
    mesh.material.onBeforeCompile = (shader) => {
      deform(shader);
      shader.fragmentShader =
        "uniform float contactVisible; uniform float contactIntensity; varying float contactHeight;\n" +
        shader.fragmentShader;
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        float contactBand = 1.0 - smoothstep(0.0, 0.025, contactHeight);
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.13, 0.5, 0.92), vec3(1.0, 0.17, 0.07), contactIntensity), contactBand * contactVisible * 0.9);`,
      );
    };
    mesh.customDepthMaterial = new THREE.MeshDepthMaterial({
      depthPacking: THREE.RGBADepthPacking,
    });
    mesh.customDepthMaterial.onBeforeCompile = deform;
  }
  // The un-deformed solid wheel envelope contains every visual rotation phase.
  tire.userData.flowGeometry = new THREE.CylinderGeometry(r, r, w, 48).rotateX(
    Math.PI / 2,
  );
  return {
    tire,
    radiusUnits: r,
    rimUnits: rim,
    widthUnits: w,
    uniforms,
    deflectionUnits: 0,
  };
}

export function setTireContact(road, patch) {
  const deflection = Math.min(
    tireDimensions().sidewallM * vehicleGeometry.unitsPerMeter * 0.9,
    patch.deflectionM * vehicleGeometry.unitsPerMeter,
  );
  road.uniforms.loadedRadius.value = road.radiusUnits - deflection;
  road.uniforms.contactIntensity.value = Math.min(1, patch.peakKpa / 800);
  road.tire.userData.flowGeometry.translate(
    0,
    deflection - road.deflectionUnits,
    0,
  );
  road.deflectionUnits = deflection;
}
