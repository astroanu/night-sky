import * as THREE from "three";
import { altAzToScene, applyMat3, eqjToSceneMatrix, sceneToAltAz } from "../astro/coords";
import { computeBodies, type BodyId, type BodyState } from "../astro/bodies";
import { skyColor, starVisibility } from "./skycolor";
import { cameraBasis, dragView, zoomView } from "./camera";
import { bvToRgb, magToSize } from "./color";
import { constellationSegments, parseStars, type RawConstellation, type RawStars } from "./catalog";
import { useSkyStore } from "@/store/sky";

const STAR_VERT = /* glsl */ `
  attribute float aSize;
  attribute vec3 aColor;
  uniform float uScale;
  varying vec3 vColor;
  void main() {
    vColor = aColor;
    gl_PointSize = aSize * uScale;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const STAR_FRAG = /* glsl */ `
  uniform float uFade;
  varying vec3 vColor;
  void main() {
    float d = length(gl_PointCoord - vec2(0.5)) * 2.0;
    if (d > 1.0) discard;
    float core = 1.0 - smoothstep(0.0, 0.55, d);
    float halo = pow(1.0 - d, 2.5) * 0.45;
    gl_FragColor = vec4(vColor * (core + halo) * uFade, 1.0);
  }
`;

function makeLabel(text: string): THREE.Sprite {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const ctx = c.getContext("2d")!;
  ctx.font = "bold 40px sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#9fc79f";
  ctx.fillText(text, 32, 34);
  const mat = new THREE.SpriteMaterial({
    map: new THREE.CanvasTexture(c),
    sizeAttenuation: false,
    depthTest: false,
    transparent: true,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.setScalar(0.05);
  sprite.renderOrder = 10;
  return sprite;
}

const DISC_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv * 2.0 - 1.0;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

// uMode 0 = Sun, 1 = Moon. uDisc is the disc radius as a fraction of the quad half-size.
const DISC_FRAG = /* glsl */ `
  uniform float uMode;
  uniform float uDisc;
  uniform vec2 uLight;
  uniform float uPhase;
  uniform float uFade;
  varying vec2 vUv;
  void main() {
    float r = length(vUv);
    if (r > 1.0) discard;
    if (uMode < 0.5) {
      float glow = pow(max(0.0, 1.0 - r), 2.0) * 0.8 * uFade;
      float disc = 1.0 - smoothstep(uDisc * 0.92, uDisc, r);
      vec3 c = vec3(1.0, 0.93, 0.7) * glow + vec3(1.0, 0.98, 0.9) * disc;
      gl_FragColor = vec4(c, 1.0);
    } else {
      float x = r / uDisc;
      float edge = 1.0 - smoothstep(0.94, 1.0, x);
      vec3 n = vec3(vUv / uDisc, sqrt(max(0.0, 1.0 - x * x)));
      vec3 L = vec3(uLight * sin(uPhase), cos(uPhase));
      float lit = smoothstep(-0.03, 0.06, dot(n, L));
      vec3 surface = mix(vec3(0.035, 0.04, 0.055), vec3(0.93, 0.91, 0.84), lit);
      float halo = pow(max(0.0, 1.0 - r), 3.0) * 0.25 * (0.5 + 0.5 * cos(uPhase));
      gl_FragColor = vec4(surface * edge + vec3(0.8, 0.85, 1.0) * halo * (1.0 - edge), 1.0);
    }
  }
`;

const PLANET_COLORS: Partial<Record<BodyId, [number, number, number]>> = {
  Mercury: [0.8, 0.78, 0.74],
  Venus: [1.0, 0.97, 0.85],
  Mars: [1.0, 0.55, 0.38],
  Jupiter: [1.0, 0.92, 0.78],
  Saturn: [0.96, 0.87, 0.65],
  Uranus: [0.65, 0.92, 0.95],
  Neptune: [0.55, 0.65, 1.0],
};
const PLANET_IDS: BodyId[] = ["Mercury", "Venus", "Mars", "Jupiter", "Saturn", "Uranus", "Neptune"];

function makeDisc(mode: number): THREE.Mesh {
  const mat = new THREE.ShaderMaterial({
    vertexShader: DISC_VERT,
    fragmentShader: DISC_FRAG,
    uniforms: {
      uMode: { value: mode },
      uDisc: { value: 0.5 },
      uLight: { value: new THREE.Vector2(0, 1) },
      uPhase: { value: 0 },
      uFade: { value: 1 },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 5;
  return mesh;
}

export interface SkyData {
  stars: RawStars;
  constellations: RawConstellation[];
}

export async function loadSkyData(): Promise<SkyData> {
  const [stars, constellations] = await Promise.all([
    fetch("/data/stars.json").then((r) => r.json()),
    fetch("/data/constellations.json").then((r) => r.json()),
  ]);
  return { stars, constellations };
}

/** Owns the three.js scene and render loop. React never touches the scene. */
export class SkyEngine {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(60, 1, 0.01, 10);
  private sky = new THREE.Group();
  private lines: THREE.LineSegments;
  private starMaterial: THREE.ShaderMaterial;
  private planetMaterial: THREE.ShaderMaterial;
  private planetGeo: THREE.BufferGeometry;
  private sunDisc = makeDisc(0);
  private moonDisc = makeDisc(1);
  private bodies: BodyState[] = [];
  private bodiesAt = { ms: -Infinity, lat: 0, lon: 0 };
  private raf = 0;
  private last = performance.now();
  private disposers: Array<() => void> = [];
  private width = 1;
  private height = 1;

  constructor(private canvas: HTMLCanvasElement, data: SkyData) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.renderer.setClearColor(0x03050d);
    this.sky.matrixAutoUpdate = false;
    this.scene.add(this.sky);

    // Stars
    const stars = parseStars(data.stars);
    const pos = new Float32Array(stars.length * 3);
    const col = new Float32Array(stars.length * 3);
    const size = new Float32Array(stars.length);
    stars.forEach((s, i) => {
      pos.set(s.eqj, i * 3);
      col.set(bvToRgb(s.bv), i * 3);
      size[i] = magToSize(s.mag);
    });
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    starGeo.setAttribute("aColor", new THREE.BufferAttribute(col, 3));
    starGeo.setAttribute("aSize", new THREE.BufferAttribute(size, 1));
    this.starMaterial = new THREE.ShaderMaterial({
      vertexShader: STAR_VERT,
      fragmentShader: STAR_FRAG,
      uniforms: { uScale: { value: 1 }, uFade: { value: 1 } },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const points = new THREE.Points(starGeo, this.starMaterial);
    points.frustumCulled = false;
    this.sky.add(points);

    // Constellation lines
    const segs = constellationSegments(data.constellations);
    const linePos = new Float32Array(segs.length * 3);
    segs.forEach((v, i) => linePos.set(v, i * 3));
    const lineGeo = new THREE.BufferGeometry();
    lineGeo.setAttribute("position", new THREE.BufferAttribute(linePos, 3));
    this.lines = new THREE.LineSegments(
      lineGeo,
      new THREE.LineBasicMaterial({ color: 0x3b5b9a, transparent: true, opacity: 0.55 }),
    );
    this.lines.frustumCulled = false;
    this.sky.add(this.lines);

    // Planets: one Points object, positions and sizes refreshed as time moves.
    this.planetGeo = new THREE.BufferGeometry();
    this.planetGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(PLANET_IDS.length * 3), 3));
    this.planetGeo.setAttribute("aSize", new THREE.BufferAttribute(new Float32Array(PLANET_IDS.length), 1));
    const pcol = new Float32Array(PLANET_IDS.length * 3);
    PLANET_IDS.forEach((id, i) => pcol.set(PLANET_COLORS[id] ?? [1, 1, 1], i * 3));
    this.planetGeo.setAttribute("aColor", new THREE.BufferAttribute(pcol, 3));
    this.planetMaterial = this.starMaterial.clone();
    this.planetMaterial.uniforms = { uScale: { value: 1 }, uFade: { value: 1 } };
    const planets = new THREE.Points(this.planetGeo, this.planetMaterial);
    planets.frustumCulled = false;
    planets.renderOrder = 4;
    this.sky.add(planets);

    this.scene.add(this.sunDisc, this.moonDisc);

    this.addHorizon();
    this.bindControls();
    this.resize();
    const ro = new ResizeObserver(() => this.resize());
    ro.observe(canvas);
    this.disposers.push(() => ro.disconnect());
    this.raf = requestAnimationFrame(this.frame);
  }

  /** Ground, horizon line and N/E/S/W labels, fixed in the scene frame. */
  private addHorizon() {
    const ground = new THREE.Mesh(
      new THREE.SphereGeometry(0.9, 48, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0x07090f, side: THREE.BackSide }),
    );
    this.scene.add(ground);

    const ring: number[] = [];
    for (let i = 0; i <= 128; i++) {
      const a = (i / 128) * Math.PI * 2;
      ring.push(Math.sin(a) * 0.9, 0, -Math.cos(a) * 0.9);
    }
    const ringGeo = new THREE.BufferGeometry();
    ringGeo.setAttribute("position", new THREE.Float32BufferAttribute(ring, 3));
    this.scene.add(new THREE.Line(ringGeo, new THREE.LineBasicMaterial({ color: 0x4a6a4a })));

    const labels: Array<[string, number, number]> = [
      ["N", 0, 0],
      ["E", 90, 0],
      ["S", 180, 0],
      ["W", 270, 0],
    ];
    for (const [text, az] of labels) {
      const v = altAzToScene(3, az);
      const sprite = makeLabel(text);
      sprite.position.set(v[0] * 0.85, v[1] * 0.85, v[2] * 0.85);
      this.scene.add(sprite);
    }
  }

  private resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = Math.max(1, this.canvas.clientWidth);
    this.height = Math.max(1, this.canvas.clientHeight);
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(this.width, this.height, false);
    this.camera.aspect = this.width / this.height;
    this.camera.updateProjectionMatrix();
  }

  private frame = (now: number) => {
    const dt = Math.min(now - this.last, 250);
    this.last = now;
    const store = useSkyStore.getState();
    store.advance(dt);
    const { clock, view, location, showConstellations } = useSkyStore.getState();

    const m = eqjToSceneMatrix(new Date(clock.simMs), location.lat, location.lon);
    this.sky.matrix.set(m[0], m[1], m[2], 0, m[3], m[4], m[5], 0, m[6], m[7], m[8], 0, 0, 0, 0, 1);
    this.sky.matrixWorldNeedsUpdate = true;
    this.lines.visible = showConstellations;

    const { forward, right, up } = cameraBasis(view);
    this.camera.up.set(up[0], up[1], up[2]);
    this.camera.lookAt(forward[0], forward[1], forward[2]);
    if (this.camera.fov !== view.fov) {
      this.camera.fov = view.fov;
      this.camera.updateProjectionMatrix();
    }
    this.updateBodies(clock.simMs, location, m, view.fov, right, up);
    const scale = this.renderer.getPixelRatio() * Math.min(2.5, Math.sqrt(60 / view.fov));
    this.starMaterial.uniforms.uScale.value = scale;
    this.planetMaterial.uniforms.uScale.value = scale;

    this.renderer.render(this.scene, this.camera);
    this.raf = requestAnimationFrame(this.frame);
  };

  private updateBodies(
    simMs: number,
    loc: { lat: number; lon: number },
    m: ReturnType<typeof eqjToSceneMatrix>,
    fov: number,
    right: [number, number, number],
    up: [number, number, number],
  ) {
    // Recompute ephemerides when sim time moved 30 s or the location changed.
    const a = this.bodiesAt;
    if (Math.abs(simMs - a.ms) > 30_000 || a.lat !== loc.lat || a.lon !== loc.lon) {
      this.bodies = computeBodies(new Date(simMs), loc.lat, loc.lon);
      this.bodiesAt = { ms: simMs, lat: loc.lat, lon: loc.lon };
      const posAttr = this.planetGeo.getAttribute("position") as THREE.BufferAttribute;
      const sizeAttr = this.planetGeo.getAttribute("aSize") as THREE.BufferAttribute;
      PLANET_IDS.forEach((id, i) => {
        const b = this.bodies.find((x) => x.id === id)!;
        posAttr.setXYZ(i, b.eqj[0], b.eqj[1], b.eqj[2]);
        sizeAttr.setX(i, Math.min(16, Math.max(3, magToSize(b.mag))));
      });
      posAttr.needsUpdate = true;
      sizeAttr.needsUpdate = true;
    }

    const sun = this.bodies.find((b) => b.id === "Sun");
    const moon = this.bodies.find((b) => b.id === "Moon");
    if (!sun || !moon) return;
    const sunScene = applyMat3(m, sun.eqj);
    const moonScene = applyMat3(m, moon.eqj);
    const sunAlt = sceneToAltAz(sunScene).altitude;

    const bg = skyColor(sunAlt);
    this.renderer.setClearColor(new THREE.Color().setRGB(bg[0], bg[1], bg[2], THREE.SRGBColorSpace));
    const vis = starVisibility(sunAlt);
    const planetVis = starVisibility(sunAlt + 6);
    this.starMaterial.uniforms.uFade.value = vis;
    this.planetMaterial.uniforms.uFade.value = planetVis;
    (this.lines.material as THREE.LineBasicMaterial).opacity = 0.55 * vis;

    const degPerPx = fov / this.height;
    const place = (mesh: THREE.Mesh, v: [number, number, number], radiusDeg: number, minPx: number, quadScale: number) => {
      const radPx = Math.max(radiusDeg / degPerPx, minPx);
      const radAng = (radPx * degPerPx * Math.PI) / 180;
      const dist = 0.95;
      mesh.position.set(v[0] * dist, v[1] * dist, v[2] * dist);
      mesh.quaternion.copy(this.camera.quaternion);
      const quad = 2 * dist * Math.tan(radAng) * quadScale;
      mesh.scale.set(quad, quad, 1);
      (mesh.material as THREE.ShaderMaterial).uniforms.uDisc.value = 1 / quadScale;
    };
    place(this.sunDisc, sunScene, sun.angularRadius, 12, 5);
    place(this.moonDisc, moonScene, moon.angularRadius, 11, 2.2);

    const dotMS = sunScene[0] * moonScene[0] + sunScene[1] * moonScene[1] + sunScene[2] * moonScene[2];
    const t: [number, number, number] = [
      sunScene[0] - dotMS * moonScene[0],
      sunScene[1] - dotMS * moonScene[1],
      sunScene[2] - dotMS * moonScene[2],
    ];
    const tl = Math.hypot(...t) || 1;
    const lx = (t[0] * right[0] + t[1] * right[1] + t[2] * right[2]) / tl;
    const ly = (t[0] * up[0] + t[1] * up[1] + t[2] * up[2]) / tl;
    const mu = this.moonDisc.material as THREE.ShaderMaterial;
    mu.uniforms.uLight.value.set(lx, ly);
    mu.uniforms.uPhase.value = (moon.phaseAngle * Math.PI) / 180;
    (this.sunDisc.material as THREE.ShaderMaterial).uniforms.uFade.value = 1;
  }

  private bindControls() {
    const el = this.canvas;
    const pointers = new Map<number, { x: number; y: number }>();
    let pinchDist = 0;

    const onDown = (e: PointerEvent) => {
      el.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointers.size === 2) pinchDist = this.pinchDistance(pointers);
    };
    const onMove = (e: PointerEvent) => {
      const prev = pointers.get(e.pointerId);
      if (!prev) return;
      const st = useSkyStore.getState();
      if (pointers.size === 1) {
        st.setView(dragView(st.view, e.clientX - prev.x, e.clientY - prev.y, this.height));
      }
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointers.size === 2) {
        const d = this.pinchDistance(pointers);
        if (pinchDist > 0) st.setView(zoomView(st.view, d / pinchDist));
        pinchDist = d;
      }
    };
    const onUp = (e: PointerEvent) => {
      pointers.delete(e.pointerId);
      pinchDist = 0;
    };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const st = useSkyStore.getState();
      st.setView(zoomView(st.view, Math.exp(-e.deltaY * 0.0015)));
    };

    el.addEventListener("pointerdown", onDown);
    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerup", onUp);
    el.addEventListener("pointercancel", onUp);
    el.addEventListener("wheel", onWheel, { passive: false });
    this.disposers.push(() => {
      el.removeEventListener("pointerdown", onDown);
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerup", onUp);
      el.removeEventListener("pointercancel", onUp);
      el.removeEventListener("wheel", onWheel);
    });
  }

  private pinchDistance(pointers: Map<number, { x: number; y: number }>): number {
    const [a, b] = [...pointers.values()];
    return Math.hypot(a.x - b.x, a.y - b.y);
  }

  dispose() {
    cancelAnimationFrame(this.raf);
    this.disposers.forEach((d) => d());
    this.renderer.dispose();
  }
}
