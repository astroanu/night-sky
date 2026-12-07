import * as THREE from "three";
import { altAzToScene, applyMat3, eqjToSceneMatrix, sceneToAltAz } from "../astro/coords";
import { computeBodies, type BodyId, type BodyState } from "../astro/bodies";
import { skyColor, starVisibility } from "./skycolor";
import { cameraBasis, centerView, dragView, zoomView, type View } from "./camera";
import { bvToRgb, magToSize } from "./color";
import { messierColor, parseMessier, type Messier, type RawMessier } from "./messier";
import { selectLabels, type LabelCandidate } from "./labels";
import { pickObject, type Pickable } from "./pick";
import type { ObjectRef } from "./describe";
import { constellationSegments, parseStars, type Star, type RawConstellation, type RawStars } from "./catalog";
import { makeMilkyWay } from "./milkyway";
import { LAYER_KEYS, type LayerKey } from "@/lib/persist";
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

const DSO_FRAG = /* glsl */ `
  uniform float uFade;
  varying vec3 vColor;
  void main() {
    float d = length(gl_PointCoord - vec2(0.5)) * 2.0;
    if (d > 1.0) discard;
    float ring = smoothstep(0.8, 0.84, d) * (1.0 - smoothstep(0.88, 0.92, d));
    float fill = (1.0 - d) * 0.1;
    gl_FragColor = vec4(vColor * (ring * 0.4 + fill) * uFade, 1.0);
  }
`;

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
  uniform float uTime;
  varying vec2 vUv;
  void main() {
    float r = length(vUv);
    if (r > 1.0) discard;
    if (uMode > 1.5) {
      // Thin green crosshair: four arms that breathe in and out while the reticle slowly turns.
      float a = uTime * 0.7;
      vec2 q = mat2(cos(a), -sin(a), sin(a), cos(a)) * vUv;
      float inner = 0.42 + 0.06 * sin(uTime * 3.0);
      float len = 0.34;
      float w = 0.02;
      float armX = (1.0 - smoothstep(w, w * 1.8, abs(q.y))) * step(inner, abs(q.x)) * (1.0 - step(inner + len, abs(q.x)));
      float armY = (1.0 - smoothstep(w, w * 1.8, abs(q.x))) * step(inner, abs(q.y)) * (1.0 - step(inner + len, abs(q.y)));
      float pulse = 0.75 + 0.25 * sin(uTime * 3.0);
      gl_FragColor = vec4(vec3(0.25, 1.0, 0.4) * max(armX, armY) * pulse, 1.0);
    } else if (uMode < 0.5) {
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
      uTime: { value: 0 },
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
  messier: RawMessier[];
}

export async function loadSkyData(): Promise<SkyData> {
  const [stars, constellations, messier] = await Promise.all([
    fetch("/data/stars.json").then((r) => r.json()),
    fetch("/data/constellations.json").then((r) => r.json()),
    fetch("/data/messier.json").then((r) => r.json()),
  ]);
  return { stars, constellations, messier };
}

/** Tileable grass: noisy green base with blade strokes, drawn once on a canvas. */
function makeGrassTexture(): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d")!;
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  g.fillStyle = "#2f5a26";
  g.fillRect(0, 0, size, size);
  for (let i = 0; i < 5000; i++) {
    const x = rnd() * size;
    const y = rnd() * size;
    const len = 4 + rnd() * 10;
    const lean = (rnd() - 0.5) * 5;
    g.strokeStyle = `hsl(${85 + rnd() * 45}, ${45 + rnd() * 25}%, ${16 + rnd() * 26}%)`;
    g.lineWidth = 1 + rnd();
    // Draw each blade at its wrapped copies so the tile has no seams.
    for (const dx of [-size, 0, size]) {
      for (const dy of [-size, 0, size]) {
        g.beginPath();
        g.moveTo(x + dx, y + dy);
        g.lineTo(x + dx + lean, y + dy - len);
        g.stroke();
      }
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** Owns the three.js scene and render loop. React never touches the scene. */
export class SkyEngine {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(60, 1, 0.01, 10);
  private sky = new THREE.Group();
  private lines: THREE.LineSegments;
  private ground!: THREE.Mesh;
  private groundMaterial!: THREE.MeshBasicMaterial;
  /** Current visibility 0..1 of each layer, eased toward its toggle. */
  private fade = Object.fromEntries(LAYER_KEYS.map((k) => [k, 1])) as Record<LayerKey, number>;
  private milkyWay = makeMilkyWay();
  private planetPoints!: THREE.Points;
  private starMaterial: THREE.ShaderMaterial;
  private planetMaterial: THREE.ShaderMaterial;
  private planetGeo: THREE.BufferGeometry;
  private sunDisc = makeDisc(0);
  private moonDisc = makeDisc(1);
  private ring = makeDisc(2);
  private stars: Star[] = [];
  private namedStars: Star[] = [];
  private labelLayer: HTMLDivElement;
  private labelEls = new Map<string, HTMLDivElement>();
  private starVis = 1;
  private messier: Messier[] = [];
  private dsoPoints: THREE.Points;
  private dsoMaterial: THREE.ShaderMaterial;
  private lastMatrix: ReturnType<typeof eqjToSceneMatrix> | null = null;
  private discPx = { Sun: 12, Moon: 11 };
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
    this.stars = stars;
    this.namedStars = stars.filter((x) => x.name);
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

    // Messier objects
    this.messier = parseMessier(data.messier);
    const dpos = new Float32Array(this.messier.length * 3);
    const dcol = new Float32Array(this.messier.length * 3);
    const dsize = new Float32Array(this.messier.length);
    this.messier.forEach((m, i) => {
      dpos.set(m.eqj, i * 3);
      dcol.set(messierColor(m.type), i * 3);
      dsize[i] = 12;
    });
    const dsoGeo = new THREE.BufferGeometry();
    dsoGeo.setAttribute("position", new THREE.BufferAttribute(dpos, 3));
    dsoGeo.setAttribute("aColor", new THREE.BufferAttribute(dcol, 3));
    dsoGeo.setAttribute("aSize", new THREE.BufferAttribute(dsize, 1));
    this.dsoMaterial = new THREE.ShaderMaterial({
      vertexShader: STAR_VERT,
      fragmentShader: DSO_FRAG,
      uniforms: { uScale: { value: 1 }, uFade: { value: 1 } },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.dsoPoints = new THREE.Points(dsoGeo, this.dsoMaterial);
    this.dsoPoints.frustumCulled = false;
    this.sky.add(this.dsoPoints);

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
    this.planetPoints = planets;
    this.sky.add(planets);
    this.sky.add(this.milkyWay);

    this.scene.add(this.sunDisc, this.moonDisc, this.ring);
    this.ring.visible = false;

    this.labelLayer = document.createElement("div");
    Object.assign(this.labelLayer.style, {
      position: "absolute",
      inset: "0",
      pointerEvents: "none",
      overflow: "hidden",
    });
    this.labelLayer.dataset.testid = "sky-labels";
    canvas.parentElement?.appendChild(this.labelLayer);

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
    const grass = makeGrassTexture();
    grass.repeat.set(32, 6);
    this.groundMaterial = new THREE.MeshBasicMaterial({
      map: grass,
      side: THREE.BackSide,
      transparent: true,
      depthWrite: false,
    });
    this.ground = new THREE.Mesh(
      new THREE.SphereGeometry(0.9, 64, 16, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2),
      this.groundMaterial,
    );
    // After stars, planets and discs (<= 5) so it covers them, before labels (10).
    this.ground.renderOrder = 8;
    this.scene.add(this.ground);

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
    const { clock, location } = useSkyStore.getState();

    const m = eqjToSceneMatrix(new Date(clock.simMs), location.lat, location.lon);
    this.sky.matrix.set(m[0], m[1], m[2], 0, m[3], m[4], m[5], 0, m[6], m[7], m[8], 0, 0, 0, 0, 1);
    this.sky.matrixWorldNeedsUpdate = true;
    const st0 = useSkyStore.getState();
    const k = Math.min(1, dt / 180);
    for (const key of LAYER_KEYS) {
      const target = st0[key] ? 1 : 0;
      const f = this.fade[key] + (target - this.fade[key]) * k;
      this.fade[key] = Math.abs(target - f) < 0.005 ? target : f;
    }
    this.lines.visible = this.fade.showConstellations > 0;
    this.dsoPoints.visible = this.fade.showMessier > 0;
    this.planetPoints.visible = this.fade.showPlanets > 0;
    this.milkyWay.visible = this.fade.showMilkyWay > 0;
    this.ground.visible = this.fade.showGround > 0;
    this.groundMaterial.opacity = this.fade.showGround;
    this.lastMatrix = m;

    const req = useSkyStore.getState().centerRequest;
    if (req) {
      const hit = this.direction(req, m);
      if (hit) {
        const st = useSkyStore.getState();
        st.setView(centerView(st.view, hit.dir));
      }
      useSkyStore.getState().requestCenter(null);
    }
    const view = useSkyStore.getState().view;

    const { forward, right, up } = cameraBasis(view);
    this.camera.up.set(up[0], up[1], up[2]);
    this.camera.lookAt(forward[0], forward[1], forward[2]);
    if (this.camera.fov !== view.fov) {
      this.camera.fov = view.fov;
      this.camera.updateProjectionMatrix();
    }
    this.updateBodies(clock.simMs, location, m, view.fov, right, up);
    this.updateRing(m, view.fov);
    this.updateLabels(m, view);
    const scale = this.renderer.getPixelRatio() * Math.min(2.5, Math.sqrt(60 / view.fov));
    this.starMaterial.uniforms.uScale.value = scale;
    this.planetMaterial.uniforms.uScale.value = scale;
    this.dsoMaterial.uniforms.uScale.value = scale;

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

    // Daylight off keeps the sky at night; the blend fades between the two.
    const day = this.fade.showDaylight;
    const night = skyColor(-30);
    const real = skyColor(sunAlt);
    const bg = [0, 1, 2].map((i) => night[i] + (real[i] - night[i]) * day);
    this.renderer.setClearColor(new THREE.Color().setRGB(bg[0], bg[1], bg[2], THREE.SRGBColorSpace));
    const vis = 1 - day * (1 - starVisibility(sunAlt));
    this.starVis = vis;
    const planetVis = 1 - day * (1 - starVisibility(sunAlt + 6));
    this.starMaterial.uniforms.uFade.value = vis;
    this.planetMaterial.uniforms.uFade.value = planetVis * this.fade.showPlanets;
    this.dsoMaterial.uniforms.uFade.value = vis * this.fade.showMessier;
    (this.milkyWay.material as THREE.ShaderMaterial).uniforms.uFade.value = vis * vis * this.fade.showMilkyWay;
    (this.lines.material as THREE.LineBasicMaterial).opacity = 0.55 * vis * this.fade.showConstellations;
    // Grass is lit by the sky: nearly black at night, full color by day.
    this.groundMaterial.color.setScalar(0.1 + 0.9 * (1 - vis));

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
    this.discPx.Sun = Math.max(sun.angularRadius / degPerPx, 12);
    this.discPx.Moon = Math.max(moon.angularRadius / degPerPx, 11);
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

  private updateLabels(m: NonNullable<typeof this.lastMatrix>, view: View) {
    const showMessier = this.fade.showMessier > 0;
    const items: LabelCandidate[] = [];
    if (this.starVis > 0.3) {
      for (const s of this.namedStars) {
        items.push({ key: `star-${s.id}`, text: s.name, dir: applyMat3(m, s.eqj), mag: s.mag });
      }
      if (showMessier) {
        for (const d of this.messier) {
          if (d.commonName) {
            items.push({ key: `dso-${d.id}`, text: d.commonName, dir: applyMat3(m, d.eqj), mag: d.mag - 1.5 });
          }
        }
      }
    }
    for (const b of this.bodies) {
      if (b.id !== "Sun" && b.id !== "Moon" && this.fade.showPlanets === 0) continue;
      const major = b.id !== "Uranus" && b.id !== "Neptune";
      items.push({ key: `body-${b.id}`, text: b.id, dir: applyMat3(m, b.eqj), mag: Math.min(b.mag, 0), always: major });
    }
    const placed = selectLabels(items, view, this.width, this.height);
    const used = new Set<string>();
    for (const l of placed) {
      used.add(l.key);
      let el = this.labelEls.get(l.key);
      if (!el) {
        el = document.createElement("div");
        Object.assign(el.style, {
          position: "absolute",
          left: "0",
          top: "0",
          font: "12px/14px system-ui, sans-serif",
          color: "rgba(235,240,255,0.8)",
          textShadow: "0 0 3px #000, 0 0 6px #000",
          whiteSpace: "nowrap",
        });
        el.dataset.testid = "sky-label";
        el.textContent = l.text;
        this.labelLayer.appendChild(el);
        this.labelEls.set(l.key, el);
      }
      el.style.display = "block";
      const planet = l.key.startsWith("body-") && l.key !== "body-Sun" && l.key !== "body-Moon";
      el.style.opacity = String(l.key.startsWith("dso-") ? this.fade.showMessier : planet ? this.fade.showPlanets : 1);
      el.style.transform = `translate(${l.x.toFixed(1)}px, ${l.y.toFixed(1)}px)`;
    }
    for (const [key, el] of this.labelEls) if (!used.has(key)) el.style.display = "none";
  }

  private direction(ref: ObjectRef, m: NonNullable<typeof this.lastMatrix>): { dir: [number, number, number]; px: number } | null {
    if (ref.kind === "star") {
      const star = this.stars.find((s) => s.id === ref.id);
      return star ? { dir: applyMat3(m, star.eqj), px: 10 } : null;
    }
    if (ref.kind === "dso") {
      const d = this.messier.find((x) => x.id === ref.id);
      return d ? { dir: applyMat3(m, d.eqj), px: 12 } : null;
    }
    const b = this.bodies.find((x) => x.id === ref.id);
    if (!b) return null;
    const px = ref.id === "Sun" ? this.discPx.Sun * 1.4 : ref.id === "Moon" ? this.discPx.Moon * 1.4 : 11;
    return { dir: applyMat3(m, b.eqj), px: Math.max(px, 11) };
  }

  private updateRing(m: NonNullable<typeof this.lastMatrix>, fov: number) {
    const sel = useSkyStore.getState().selected;
    const hit = sel ? this.direction(sel, m) : null;
    this.ring.visible = !!hit;
    if (!hit) return;
    const degPerPx = fov / this.height;
    const dist = 0.95;
    const radAng = (hit.px * degPerPx * Math.PI) / 180;
    this.ring.position.set(hit.dir[0] * dist, hit.dir[1] * dist, hit.dir[2] * dist);
    this.ring.quaternion.copy(this.camera.quaternion);
    const quad = 2 * dist * Math.tan(radAng) * 2.2;
    this.ring.scale.set(quad, quad, 1);
    (this.ring.material as THREE.ShaderMaterial).uniforms.uTime.value = performance.now() / 1000;
  }

  /** Object under a tap at CSS pixel (x, y) relative to the canvas, or null. */
  private pickAt(x: number, y: number, touch: boolean): ObjectRef | null {
    const m = this.lastMatrix;
    if (!m) return null;
    const { view } = useSkyStore.getState();
    const items: Pickable<ObjectRef>[] = this.stars.map((s) => ({
      ref: { kind: "star", id: s.id },
      dir: applyMat3(m, s.eqj),
      mag: s.mag,
    }));
    if (useSkyStore.getState().showMessier) {
      for (const d of this.messier) {
        items.push({ ref: { kind: "dso", id: d.id }, dir: applyMat3(m, d.eqj), mag: d.mag, extraRadius: 2 });
      }
    }
    for (const b of this.bodies) {
      if (b.id !== "Sun" && b.id !== "Moon" && !useSkyStore.getState().showPlanets) continue;
      items.push({
        ref: { kind: "body", id: b.id },
        dir: applyMat3(m, b.eqj),
        mag: Math.min(b.mag, 0),
        extraRadius: b.id === "Sun" ? this.discPx.Sun : b.id === "Moon" ? this.discPx.Moon : 4,
      });
    }
    const hit = pickObject(items, view, this.width, this.height, x, y, touch ? 20 : 10);
    // Objects below the horizon are hidden by the ground, so do not pick them.
    if (hit) {
      const d = this.direction(hit, m);
      if (d && d.dir[1] < 0 && useSkyStore.getState().showGround) return null;
    }
    return hit;
  }

  /** Zoom, easing the selected object toward the screen center if there is one. */
  private zoomBy(factor: number) {
    const st = useSkyStore.getState();
    let view = zoomView(st.view, factor);
    const hit = st.selected && this.lastMatrix ? this.direction(st.selected, this.lastMatrix) : null;
    if (hit) view = centerView(view, hit.dir, 0.35);
    st.setView(view);
  }

  private bindControls() {
    const el = this.canvas;
    const pointers = new Map<number, { x: number; y: number }>();
    let pinchDist = 0;
    let tap: { x: number; y: number; t: number; ok: boolean } | null = null;

    const onDown = (e: PointerEvent) => {
      el.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointers.size === 1) tap = { x: e.clientX, y: e.clientY, t: performance.now(), ok: true };
      if (pointers.size === 2) {
        pinchDist = this.pinchDistance(pointers);
        if (tap) tap.ok = false;
      }
    };
    const onMove = (e: PointerEvent) => {
      const prev = pointers.get(e.pointerId);
      if (!prev) return;
      const st = useSkyStore.getState();
      if (tap && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) > 6) tap.ok = false;
      if (pointers.size === 1) {
        st.setView(dragView(st.view, e.clientX - prev.x, e.clientY - prev.y, this.height));
      }
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointers.size === 2) {
        const d = this.pinchDistance(pointers);
        if (pinchDist > 0) this.zoomBy(d / pinchDist);
        pinchDist = d;
      }
    };
    const onUp = (e: PointerEvent) => {
      const wasSingle = pointers.size === 1;
      pointers.delete(e.pointerId);
      pinchDist = 0;
      if (e.type === "pointerup" && wasSingle && tap?.ok && performance.now() - tap.t < 500) {
        const r = el.getBoundingClientRect();
        const hit = this.pickAt(e.clientX - r.left, e.clientY - r.top, e.pointerType !== "mouse");
        useSkyStore.getState().setSelected(hit);
      }
      if (pointers.size === 0) tap = null;
    };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      this.zoomBy(Math.exp(-e.deltaY * 0.0015));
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
    this.labelLayer.remove();
    this.renderer.dispose();
  }
}
