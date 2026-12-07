import * as THREE from "three";
import { raDecToEqj, type Vec3 } from "../astro/coords";

/** Galactic north pole and galactic center as J2000 unit vectors. */
export function galacticAxes(): { pole: Vec3; center: Vec3 } {
  return { pole: raDecToEqj(192.85948 / 15, 27.12825), center: raDecToEqj(266.405 / 15, -28.936) };
}

const VERT = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const FRAG = /* glsl */ `
  precision highp float;
  varying vec3 vDir;
  uniform vec3 uPole;
  uniform vec3 uCenter;
  uniform float uFade;

  float hash(vec3 p) {
    p = fract(p * 0.3183099 + 0.1);
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }
  float noise(vec3 x) {
    vec3 i = floor(x), f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
      mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y),
      f.z);
  }
  float fbm(vec3 p) {
    float v = 0.0, a = 0.5;
    for (int i = 0; i < 5; i++) { v += a * noise(p); p *= 2.03; a *= 0.5; }
    return v;
  }

  void main() {
    vec3 d = normalize(vDir);
    float b = asin(clamp(dot(d, uPole), -1.0, 1.0));      // galactic latitude
    vec3 east = cross(uPole, uCenter);
    float l = atan(dot(d, east), dot(d, uCenter));         // galactic longitude, 0 at the center

    float cloud = fbm(d * 7.0);
    float fine = fbm(d * 22.0);
    // Band thickens and brightens toward the galactic center.
    float core = exp(-l * l / 0.9);
    float width = mix(0.13, 0.22, core);
    float band = exp(-(b * b) / (width * width));
    // Dark dust lane along the plane, patchy by noise.
    float rift = smoothstep(0.0, 0.07, abs(b + (cloud - 0.5) * 0.06)) * 0.55 + 0.45;
    float glow = band * (0.35 + 0.9 * cloud) * (0.55 + 0.45 * fine) * rift;
    glow *= 0.55 + 0.9 * core;

    vec3 cool = vec3(0.55, 0.65, 0.95);
    vec3 warm = vec3(1.0, 0.85, 0.65);
    vec3 col = mix(cool, warm, core * 0.7) * glow * 0.26;
    gl_FragColor = vec4(col * uFade, 1.0);
  }
`;

export function makeMilkyWay(): THREE.Mesh {
  const { pole, center } = galacticAxes();
  const mat = new THREE.ShaderMaterial({
    vertexShader: VERT,
    fragmentShader: FRAG,
    uniforms: {
      uPole: { value: new THREE.Vector3(...pole) },
      uCenter: { value: new THREE.Vector3(...center) },
      uFade: { value: 1 },
    },
    side: THREE.BackSide,
    transparent: true,
    depthWrite: false,
    depthTest: false,
    blending: THREE.AdditiveBlending,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1.0, 48, 32), mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = -1;
  return mesh;
}
