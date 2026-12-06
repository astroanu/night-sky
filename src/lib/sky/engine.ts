import * as THREE from "three";
import { altAzToScene, eqjToSceneMatrix } from "../astro/coords";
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
  varying vec3 vColor;
  void main() {
    float d = length(gl_PointCoord - vec2(0.5)) * 2.0;
    if (d > 1.0) discard;
    float core = 1.0 - smoothstep(0.0, 0.55, d);
    float halo = pow(1.0 - d, 2.5) * 0.45;
    gl_FragColor = vec4(vColor * (core + halo), 1.0);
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
      uniforms: { uScale: { value: 1 } },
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

    const { forward, up } = cameraBasis(view);
    this.camera.up.set(up[0], up[1], up[2]);
    this.camera.lookAt(forward[0], forward[1], forward[2]);
    if (this.camera.fov !== view.fov) {
      this.camera.fov = view.fov;
      this.camera.updateProjectionMatrix();
    }
    this.starMaterial.uniforms.uScale.value =
      this.renderer.getPixelRatio() * Math.min(2.5, Math.sqrt(60 / view.fov));

    this.renderer.render(this.scene, this.camera);
    this.raf = requestAnimationFrame(this.frame);
  };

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
