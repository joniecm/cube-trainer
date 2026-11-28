// The 3D cube: rounded cubies, layer turns, the next-move arrow, orbiting with the pointer.
// Rendering only. The player in main.js decides what to turn and when.
import * as THREE from 'three';
import { MOVES, FACES } from './cube/core.js';
import { FACE_HEX, LL_HEX, DIM_HEX, BODY_HEX, mixHex } from './colors.js';

const isLL = h => h[1] === 1;
const isPair = h => h[0] === 1 && h[2] === 1 && h[1] <= 0;
const isCtr = h => Math.abs(h[0]) + Math.abs(h[1]) + Math.abs(h[2]) === 1;
const ease = k => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
const PLANE = [[1, 2], [2, 0], [0, 1]]; // in-plane axes (p, q) with p x q = turning axis
const DEF = { th: 0.6, ph: 0.48 }; // camera like the chart pictures: from the front-right, above

function roundedBox(size, r, seg) {
  const g = new THREE.BoxGeometry(size, size, size, seg, seg, seg);
  const pos = g.attributes.position, nor = g.attributes.normal, h = size / 2 - r;
  const v = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    c.set(Math.max(-h, Math.min(h, v.x)), Math.max(-h, Math.min(h, v.y)), Math.max(-h, Math.min(h, v.z)));
    n.subVectors(v, c).normalize();
    v.copy(c).addScaledVector(n, r);
    pos.setXYZ(i, v.x, v.y, v.z);
    nor.setXYZ(i, n.x, n.y, n.z);
  }
  return g;
}
function rrect(w, r) {
  const s = new THREE.Shape(), h = w / 2;
  s.moveTo(-h + r, -h); s.lineTo(h - r, -h); s.quadraticCurveTo(h, -h, h, -h + r);
  s.lineTo(h, h - r); s.quadraticCurveTo(h, h, h - r, h); s.lineTo(-h + r, h);
  s.quadraticCurveTo(-h, h, -h, h - r); s.lineTo(-h, -h + r); s.quadraticCurveTo(-h, -h, -h + r, -h);
  return new THREE.ShapeGeometry(s, 6);
}
// point at polar angle t on a square of half-size H with rounded corners of radius rho
function rsq(t, H, rho) {
  const c = Math.cos(t), s = Math.sin(t), ac = Math.abs(c), as = Math.abs(s), k = H - rho;
  let r = H / Math.max(ac, as);
  if (r * Math.min(ac, as) > k) { const b = (ac + as) * k; r = b + Math.sqrt(Math.max(0, b * b - (2 * k * k - rho * rho))); }
  return [r * c, r * s];
}

/**
 * @param {{ canvas: HTMLCanvasElement, stage: HTMLElement, accent: () => string }} opts
 *   accent returns the CSS colour of the next-move arrow (re-read on theme changes).
 * Throws if WebGL is not available.
 */
export function createCubeView({ canvas, stage, accent }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 100);
  const AXV = [new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1)];
  // Physically based light units (three r155+): the original intensities times PI give the same look.
  scene.add(new THREE.HemisphereLight(0xffffff, 0x4a4e56, 0.78 * Math.PI));
  const key = new THREE.DirectionalLight(0xffffff, 0.72 * Math.PI); key.position.set(5, 9, 7); scene.add(key);
  const fill = new THREE.DirectionalLight(0xffffff, 0.3 * Math.PI); fill.position.set(-7, 2, 4); scene.add(fill);
  const rim = new THREE.DirectionalLight(0xffffff, 0.18 * Math.PI); rim.position.set(0, -5, -6); scene.add(rim);

  // soft contact shadow under the cube
  const sc = document.createElement('canvas'); sc.width = sc.height = 128;
  const sg = sc.getContext('2d'), gr = sg.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(0,0,0,0.38)'); gr.addColorStop(0.55, 'rgba(0,0,0,0.12)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  sg.fillStyle = gr; sg.fillRect(0, 0, 128, 128);
  const shadowTex = new THREE.CanvasTexture(sc); shadowTex.colorSpace = THREE.SRGBColorSpace;
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(6.6, 6.6), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = -2.2; scene.add(shadow);

  const root = new THREE.Group(); scene.add(root);
  const pivot = new THREE.Group(); root.add(pivot);
  const bodyGeo = roundedBox(0.96, 0.075, 8);
  const bodyMat = new THREE.MeshStandardMaterial({ color: BODY_HEX, roughness: 0.5, metalness: 0.1 });
  const stGeo = rrect(0.8, 0.13), Z = new THREE.Vector3(0, 0, 1);
  const pieces = [];
  for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) {
    if (!x && !y && !z) continue;
    const o = new THREE.Group(); o.position.set(x, y, z); root.add(o);
    o.add(new THREE.Mesh(bodyGeo, bodyMat));
    const home = [x, y, z], st = [];
    home.forEach((v, a) => {
      if (!v) return;
      const n = AXV[a].clone().multiplyScalar(v);
      const mat = new THREE.MeshStandardMaterial({ roughness: 0.32, metalness: 0, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 });
      const m = new THREE.Mesh(stGeo, mat);
      m.quaternion.setFromUnitVectors(Z, n); m.position.copy(n).multiplyScalar(0.483);
      o.add(m); st.push({ mat, face: FACES[a * 2 + (v > 0 ? 1 : 0)] });
    });
    pieces.push({ o, home, st });
  }
  const arrowMat = new THREE.MeshStandardMaterial({ roughness: 0.45, metalness: 0, transparent: true, opacity: 0 });

  let dirty = true, dist = 12, anim = null, viewAnim = null, drag = null;
  let arrow = null, arrowTok = null, arrowAng = null, arrowRebuild = false, arrowShown = false;
  const view = { ...DEF };

  function paint(focus) {
    for (const p of pieces) for (const s of p.st) {
      let hex = isLL(p.home) ? LL_HEX : FACE_HEX[s.face];
      if (focus && !isLL(p.home) && !isPair(p.home) && !isCtr(p.home)) hex = mixHex(hex, DIM_HEX, 0.55);
      s.mat.color.set(hex);
      if (focus && isPair(p.home)) s.mat.emissive.copy(s.mat.color).multiplyScalar(0.16); else s.mat.emissive.setRGB(0, 0, 0);
    }
    dirty = true;
  }

  function fit() {
    const w = stage.clientWidth, h = stage.clientHeight || 1;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    const vf = camera.fov * Math.PI / 180, hf = 2 * Math.atan(Math.tan(vf / 2) * camera.aspect);
    dist = 3.05 / Math.sin(Math.min(vf, hf) / 2);
    // leave room for the move readout on the left when it sits on the stage
    if (w >= 600) camera.setViewOffset(w, h, -Math.round(w * 0.08), 0, w, h); else camera.clearViewOffset();
    camera.updateProjectionMatrix();
    placeCam();
  }
  function placeCam() {
    const cp = Math.cos(view.ph);
    camera.position.set(dist * cp * Math.sin(view.th), dist * Math.sin(view.ph), dist * cp * Math.cos(view.th));
    camera.lookAt(0, -0.1, 0);
    orientArrow();
    dirty = true;
  }

  // ---- turning layers ----
  const layerOf = m => pieces.filter(p => m.l.includes(Math.round(p.o.position.getComponent(m.a))));
  function snap(o) {
    o.position.set(Math.round(o.position.x), Math.round(o.position.y), Math.round(o.position.z));
    const mx = new THREE.Matrix4().makeRotationFromQuaternion(o.quaternion), e = mx.elements;
    [0, 1, 2, 4, 5, 6, 8, 9, 10].forEach(i => { e[i] = Math.round(e[i]); });
    o.quaternion.setFromRotationMatrix(mx);
  }
  function grab(ps) { pivot.quaternion.identity(); pivot.updateMatrixWorld(true); ps.forEach(p => pivot.attach(p.o)); }
  function release(ps) { pivot.updateMatrixWorld(true); ps.forEach(p => { root.attach(p.o); snap(p.o); }); pivot.quaternion.identity(); }
  function turnInstant(t) {
    const m = MOVES[t.base], ps = layerOf(m);
    grab(ps);
    pivot.quaternion.setFromAxisAngle(AXV[m.a], Math.PI / 2 * m.s * t.q);
    release(ps);
    dirty = true;
  }
  function turn(t, d) {
    if (!(d > 0)) { turnInstant(t); return Promise.resolve(); }
    return new Promise(res => {
      const m = MOVES[t.base], ps = layerOf(m);
      grab(ps);
      anim = { ps, axis: AXV[m.a], ang: Math.PI / 2 * m.s * t.q, t0: performance.now(), d, res };
    });
  }
  function cancel() {
    if (!anim) return;
    const a = anim; anim = null;
    a.ps.forEach(p => root.attach(p.o)); pivot.quaternion.identity();
    a.res();
  }

  // ---- next-move arrow: runs just above the stickers of the turning layer ----
  function buildArrow() {
    if (arrow) { root.remove(arrow); arrow.children.forEach(c => c.geometry.dispose()); arrow = null; }
    const t = arrowTok;
    if (!t) return;
    const m = MOVES[t.base], whole = m.l.length === 3, [pi, qi] = PLANE[m.a];
    const tc = Math.atan2(camera.position.getComponent(qi), camera.position.getComponent(pi));
    arrowAng = tc;
    const H = whole ? 1.8 : 1.68, rho = whole ? 0.55 : 0.45, span = Math.abs(t.q) === 2 ? 2.6 : 1.55, head = 0.44;
    const sgn = Math.sign(m.s * t.q), c0 = m.l.reduce((s, v) => s + v, 0) / m.l.length;
    const at = th => {
      const [x, y] = rsq(th, H, rho), v = new THREE.Vector3();
      v.setComponent(m.a, c0); v.setComponent(pi, x); v.setComponent(qi, y);
      return v;
    };
    const n = 80, th0 = tc - sgn * span / 2, pts = [];
    for (let i = 0; i <= n; i++) pts.push(at(th0 + sgn * span * i / n));
    const tip = pts[n];
    let j = n;
    while (j > 1 && pts[j].distanceTo(tip) < head) j--;
    const dir = tip.clone().sub(pts[j]).normalize();
    const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.slice(0, j + 1)), 120, 0.065, 10, false), arrowMat);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.19, head, 24), arrowMat);
    cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    cone.position.copy(pts[j]).addScaledVector(dir, head / 2);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.065, 12, 10), arrowMat); cap.position.copy(pts[0]);
    arrow = new THREE.Group(); arrow.add(tube, cone, cap);
    arrow.visible = arrowMat.opacity > 0.01;
    root.add(arrow);
    dirty = true;
  }
  function orientArrow() { // the camera moved: keep the arrow on the visible side of the layer
    if (!arrowTok || arrowAng === null) return;
    const [pi, qi] = PLANE[MOVES[arrowTok.base].a];
    const tc = Math.atan2(camera.position.getComponent(qi), camera.position.getComponent(pi));
    if (Math.abs(Math.atan2(Math.sin(tc - arrowAng), Math.cos(tc - arrowAng))) > 0.04) arrowRebuild = true;
  }
  function themeChanged() {
    arrowMat.color.set(accent());
    arrowMat.emissive.copy(arrowMat.color).multiplyScalar(0.4);
    dirty = true;
  }

  // ---- render loop: draws only when something changed ----
  function tick(now) {
    requestAnimationFrame(tick);
    if (anim) {
      const k = Math.min(1, (now - anim.t0) / anim.d);
      pivot.quaternion.setFromAxisAngle(anim.axis, anim.ang * ease(k));
      if (k >= 1) { const a = anim; anim = null; release(a.ps); a.res(); }
      dirty = true;
    }
    if (viewAnim) {
      const k = Math.min(1, (now - viewAnim.t0) / 450), e = ease(k);
      view.th = viewAnim.th + (DEF.th - viewAnim.th) * e;
      view.ph = viewAnim.ph + (DEF.ph - viewAnim.ph) * e;
      if (k >= 1) viewAnim = null;
      placeCam();
    }
    if (arrowRebuild) { arrowRebuild = false; buildArrow(); }
    const target = arrowShown ? 0.95 : 0;
    if (arrowMat.opacity !== target) {
      arrowMat.opacity += (target - arrowMat.opacity) * 0.2;
      if (Math.abs(arrowMat.opacity - target) < 0.01) arrowMat.opacity = target;
      dirty = true;
    }
    if (arrow) arrow.visible = arrowMat.opacity > 0.01;
    if (dirty) { renderer.render(scene, camera); dirty = false; }
  }

  // ---- orbit by dragging, double click restores the chart view ----
  function resetView() {
    let th = view.th;
    while (th - DEF.th > Math.PI) th -= 2 * Math.PI;
    while (DEF.th - th > Math.PI) th += 2 * Math.PI;
    viewAnim = { th, ph: view.ph, t0: performance.now() };
  }
  canvas.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY, id: e.pointerId }; viewAnim = null; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    view.th -= (e.clientX - drag.x) * 0.0085;
    view.ph = Math.max(-1.35, Math.min(1.35, view.ph + (e.clientY - drag.y) * 0.0085));
    drag.x = e.clientX; drag.y = e.clientY;
    placeCam();
  });
  const endDrag = e => { if (drag && e.pointerId === drag.id) drag = null; };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);
  canvas.addEventListener('dblclick', resetView);

  new ResizeObserver(fit).observe(stage);
  fit();
  themeChanged();
  requestAnimationFrame(tick);

  return {
    pieces,
    get busy() { return !!anim; },
    reset() {
      cancel();
      pieces.forEach(p => { p.o.position.set(p.home[0], p.home[1], p.home[2]); p.o.quaternion.identity(); });
      dirty = true;
    },
    turnInstant,
    /** animate one move over d milliseconds (d <= 0: instant) */
    turn,
    cancel,
    paint,
    /** set the move the arrow points at (fades in when shown) */
    setArrow(t) { arrowMat.opacity = 0; arrowTok = t; buildArrow(); },
    showArrow(v) { arrowShown = !!v; dirty = true; },
    resetView,
    themeChanged,
    /** positions and rotation matrices (columns) of all pieces, rounded, for tests */
    snapshot() {
      return pieces.map(p => {
        const e = new THREE.Matrix4().makeRotationFromQuaternion(p.o.quaternion).elements;
        return {
          home: p.home,
          pos: [p.o.position.x, p.o.position.y, p.o.position.z].map(Math.round),
          cols: [[e[0], e[1], e[2]], [e[4], e[5], e[6]], [e[8], e[9], e[10]]].map(c => c.map(Math.round))
        };
      });
    }
  };
}
