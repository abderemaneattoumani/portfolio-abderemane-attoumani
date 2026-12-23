import * as THREE from 'three';
import * as S from './shaders.js';

const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ease = (t) => t * t * (3 - 2 * t);

const NET = [36, 6, -26];
const nx = (x, y, z) => [NET[0] + x, NET[1] + y, NET[2] + z];

/*
 * Le voyage. j = numéro de section + avancement dans la section.
 * 0 accueil, 1 profil, 2 stages, 3 idée, 4 horizon, 5 projets, 6 savoir-faire, 7 suite, 8 contact
 */
const BASE = { shift: [0, 0], ring: 0, net: 0, tunnel: 0, lattice: 0, neuron: 0, seal: 0, wave: 0, trail: 0, disc: 1, stars: 1, light: 0, dim: 0, alpha: 0.8, shade: 0 };
const KEYS = [
  { j: 0.0, pos: [0, 1.9, 19], tgt: [0, 0, 0], shift: [0.34, 0.12], ring: 1, trail: 0.5, alpha: 0.55, shade: 0.35 },
  { j: 0.85, pos: [-6, 3.4, 16], tgt: [0, 0, 0], shift: [0.3, 0.1], ring: 1, trail: 0.6, alpha: 0.6, shade: 0.3 },
  { j: 1.25, pos: [-15, 7.5, 13], tgt: [0, 0, 0], shift: [0.46, 0.1], ring: 1, trail: 0.7, alpha: 0.7, shade: 0.75 },
  { j: 1.8, pos: [-6, 10, 24], tgt: [4, 0, 0], shift: [0.5, 0.1], ring: 1, trail: 0.7, alpha: 0.7, shade: 0.75 },
  { j: 2.25, pos: nx(-7, 5, 25), tgt: NET, shift: [0.5, 0.02], net: 1, alpha: 0.95, shade: 0.92 },
  { j: 2.85, pos: nx(9, 1, 22), tgt: NET, shift: [0.5, 0.02], net: 1, alpha: 0.95, shade: 0.92 },
  { j: 3.1, pos: [3, 17, 10], tgt: [0, 0, 0], shift: [0.46, 0], ring: 1, trail: 0.9, alpha: 0.6, shade: 0.88 },
  { j: 3.8, pos: [0, 11, 11], tgt: [0, 0, 0], shift: [0.42, 0], ring: 1, trail: 0.9, alpha: 0.6, shade: 0.85 },
  { j: 4.15, pos: [0, 1.5, 11], tgt: [0, 0, 0], ring: 1, trail: 1, alpha: 0.7 },
  { j: 4.45, pos: [0, 0.5, 4.6], tgt: [0, 0, 0], ring: 1, trail: 1, alpha: 0.5 },
  { j: 4.6, pos: [0, 0.12, 1.7], tgt: [0, 0, 0], tunnel: 1, trail: 1, disc: 1, dim: 0.55, alpha: 1 },
  { j: 4.76, pos: [0, 0, 1.45], tgt: [0, 0, 0], tunnel: 1, trail: 1, disc: 0, stars: 0, dim: 1, alpha: 1 },
  { j: 4.88, pos: [0, 0, 1.4], tgt: [0, 0, 0], tunnel: 1, disc: 0, stars: 0, dim: 1, light: 1, alpha: 0 },
  { j: 5.0, pos: [0, 2, 34], tgt: [0, 0, 0], lattice: 1, light: 1, disc: 0, alpha: 0.2 },
  { j: 5.12, pos: [6, 5, 27], tgt: [0, 0, 0], lattice: 1, light: 1, disc: 0, alpha: 0.8, shift: [0.3, 0], shade: 0.45 },
  { j: 5.27, pos: [15, 7, 19], tgt: [0, 0, 0], lattice: 1, light: 1, disc: 0, alpha: 0.2 },
  { j: 5.5, pos: [19, 8, 15], tgt: [0, 0, 0], lattice: 1, light: 1, disc: 0, alpha: 0.2 },
  { j: 5.92, pos: [23, -5, -9], tgt: [0, 0, 0], lattice: 1, light: 1, disc: 0, alpha: 0.2 },
  { j: 6.3, pos: [7, 2, 23], tgt: [0, 0, 0], neuron: 1, light: 1, disc: 0, alpha: 0.85, shift: [0.46, 0], shade: 0.95 },
  { j: 6.97, pos: [-5, 3, 21], tgt: [0, 0, 0], neuron: 1, light: 1, disc: 0, alpha: 0.85, shift: [0.46, 0], shade: 0.95 },
  { j: 7.32, pos: [0, 1.6, 20], tgt: [0, 0.8, -10], wave: 1, light: 1, disc: 0, alpha: 0.95, shift: [0, -0.2] },
  { j: 8.0, pos: [0, 2.6, 17], tgt: [0, 0.4, -10], wave: 1, light: 1, disc: 0, alpha: 0.35, shift: [0, -0.42] },
  { j: 9.0, pos: [0, 3.2, 15], tgt: [0, 0, -10], wave: 1, light: 1, disc: 0, alpha: 0.4, shift: [0, -0.4] },
].map((k) => ({ ...BASE, ...k }));

function sample(j) {
  let i = 0;
  while (i < KEYS.length - 2 && KEYS[i + 1].j < j) i++;
  const a = KEYS[i], b = KEYS[i + 1];
  const t = ease(clamp((j - a.j) / (b.j - a.j)));
  const o = {};
  for (const k in a) o[k] = Array.isArray(a[k]) ? a[k].map((v, n) => lerp(v, b[k][n], t)) : lerp(a[k], b[k], t);
  return o;
}

/* ---------- Formes ---------- */
function sphere(r) {
  const u = Math.random() * 2 - 1, a = Math.random() * Math.PI * 2, s = Math.sqrt(1 - u * u);
  return [Math.cos(a) * s * r, u * r, Math.sin(a) * s * r];
}
function buildNet() {
  const hubs = [0, 1, 2].map((k) => { const a = k * 2.0944 + 0.5; return [Math.cos(a) * 6.4, Math.sin(k * 2.1) * 1.2, Math.sin(a) * 6.4]; });
  const leaves = Array.from({ length: 30 }, (_, i) => {
    const h = hubs[i % 3], d = sphere(3.6 + Math.random() * 3.2);
    return { p: h.map((v, n) => v + d[n]), h };
  });
  const links = [];
  for (let i = 0; i < 3; i++) for (let k = 0; k < 5; k++) {
    const o = sphere(0.35); links.push([hubs[i].map((v, n) => v + o[n]), hubs[(i + 1) % 3].map((v, n) => v + o[n])]);
  }
  leaves.forEach((l) => links.push([l.h, l.p]));
  const point = () => {
    const q = Math.random();
    if (q < 0.62) { const h = hubs[(Math.random() * 3) | 0], d = sphere(1.7 + Math.random() * 0.12); return h.map((v, n) => v + d[n]); }
    if (q < 0.84) { const l = leaves[(Math.random() * 30) | 0].p, d = sphere(0.34); return l.map((v, n) => v + d[n]); }
    const [a, b] = links[(Math.random() * links.length) | 0], t = Math.random();
    return a.map((v, n) => lerp(v, b[n], t));
  };
  return { point, links };
}
/* Tesseract : 16 sommets à quatre coordonnées, 32 arêtes */
function buildLattice() {
  const V = Array.from({ length: 16 }, (_, i) => [1, 2, 4, 8].map((bit) => (i & bit ? 1 : -1))), E = [];
  for (let a = 0; a < 16; a++) for (let b = a + 1; b < 16; b++) if ([1, 2, 4, 8].includes(a ^ b)) E.push([V[a], V[b]]);
  return () => { const [a, b] = E[(Math.random() * E.length) | 0], t = Math.random(); return a.map((v, n) => lerp(v, b[n], t)); };
}
function buildNeurons() {
  const sizes = [5, 8, 8, 6, 3];
  const layers = sizes.map((n, l) => Array.from({ length: n }, (_, i) => [(l - 2) * 4.3, (i - (n - 1) / 2) * 1.95, Math.sin(i * 2.3 + l) * 1.6]));
  const links = [];
  for (let l = 0; l < 4; l++) for (const a of layers[l]) for (const b of layers[l + 1]) if (Math.random() < 0.55) links.push([a, b]);
  const all = layers.flat();
  const point = () => {
    if (Math.random() < 0.6) { const n = all[(Math.random() * all.length) | 0], d = sphere(0.42); return n.map((v, k) => v + d[k]); }
    const [a, b] = links[(Math.random() * links.length) | 0], t = Math.random();
    return a.map((v, n) => lerp(v, b[n], t));
  };
  return { point, links };
}

/* Médaille des certifications : bord guilloché comme sur un diplôme, coche au centre, deux rubans.
   Quatrième valeur : 1 pour les grains orange (la coche et les cinq perles, une par certification). */
function buildSeal() {
  const TAU = Math.PI * 2, rnd = (a = 1) => (Math.random() - 0.5) * a, C = 1.6;
  const check = [[-1.75, 0.1], [-0.45, -1.3], [2.0, 1.55]];
  return () => {
    const q = Math.random(), a = Math.random() * TAU;
    if (q < 0.4) { const k = (Math.random() * 6) | 0, r = 4.75 + 0.62 * Math.cos(a * 14 + k * TAU / 6); return [Math.cos(a) * r, Math.sin(a) * r + C, 0.32 * Math.sin(a * 14 + k * TAU / 6) + rnd(0.05), 0]; }
    if (q < 0.56) { const r = [3.75, 3.55, 5.62][(Math.random() * 3) | 0]; return [Math.cos(a) * r, Math.sin(a) * r + C, rnd(0.12), 0]; }
    if (q < 0.6) { const r = Math.sqrt(Math.random()) * 3.5; return [Math.cos(a) * r, Math.sin(a) * r + C, 0.25 - r * r * 0.02, 0]; }
    if (q < 0.74) { const s = Math.random() < 0.36 ? 0 : 1, t = Math.random(), [p, n] = [check[s], check[s + 1]]; return [lerp(p[0], n[0], t) + rnd(0.34), lerp(p[1], n[1], t) + rnd(0.34) + C, 0.55 + rnd(0.4), 1]; }
    if (q < 0.82) { const i = (Math.random() * 5) | 0, b = Math.PI / 2 + i * TAU / 5, d = sphere(0.3); return [Math.cos(b) * 6.35 + d[0], Math.sin(b) * 6.35 + d[1] + C, d[2], 1]; }
    // Rubans : deux bandes qui ondulent, taillées en pointe.
    const side = Math.random() < 0.5 ? -1 : 1, t = Math.random(), edge = Math.random() < 0.45, w = edge ? Math.sign(rnd()) : rnd(2), len = 6.1 - (1 - Math.abs(w)) * 1.1;
    return [side * (1.55 + t * 1.75) + w * 0.85, C - 4.7 - t * len + side * w * 0.22, -0.5 + Math.sin(t * 5 + side) * 0.4, 0];
  };
}

export function createScene(canvas, { calm = false } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.autoClear = false;
  const small = Math.min(innerWidth, innerHeight) < 620;
  const N = small ? 11000 : 26000, T = small ? 1100 : 2600, SEG = 7;

  const quad = new THREE.PlaneGeometry(2, 2);
  const flat = new THREE.Camera();
  const target = (mip) => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, generateMipmaps: mip, minFilter: mip ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false });
  const holeRT = target(false); let past = target(true), present = target(true), fresh = true;
  const v3 = () => new THREE.Vector3();
  const holeU = { uPos: { value: v3() }, uRight: { value: v3() }, uUp: { value: v3() }, uFwd: { value: v3() }, uTan: { value: 1 }, uAspect: { value: 1 }, uTime: { value: 0 }, uDisc: { value: 1 }, uStars: { value: 1 }, uJit: { value: new THREE.Vector2() } };
  const smoothU = { uNow: { value: holeRT.texture }, uPast: { value: null }, uMix: { value: 1 } };
  const smoothMat = new THREE.ShaderMaterial({ vertexShader: S.quadVert, fragmentShader: S.smoothFrag, uniforms: smoothU, depthTest: false, depthWrite: false });
  const holeMat = new THREE.ShaderMaterial({ vertexShader: S.quadVert, fragmentShader: S.holeFrag.replace(/STEPS/g, small ? '95' : '130'), uniforms: holeU, depthTest: false, depthWrite: false });
  const compU = { uTex: { value: null }, uPx: { value: new THREE.Vector2() }, uLight: { value: 0 }, uGlow: { value: 1 }, uTime: { value: 0 }, uDim: { value: 0 }, uShade: { value: 0 } };
  const compMat = new THREE.ShaderMaterial({ vertexShader: S.quadVert, fragmentShader: S.composeFrag, uniforms: compU, depthTest: false, depthWrite: false });
  const holeScene = new THREE.Scene(), compScene = new THREE.Scene(), smoothScene = new THREE.Scene(), world = new THREE.Scene();
  const addQuad = (sc, m) => { const q = new THREE.Mesh(quad, m); q.frustumCulled = false; sc.add(q); };
  addQuad(holeScene, holeMat); addQuad(compScene, compMat); addQuad(smoothScene, smoothMat);

  const cam = new THREE.PerspectiveCamera(46, 1, 0.1, 400);
  const U = {
    uTime: { value: 0 }, uSpin: { value: 0 }, uTunnel: { value: 0 }, uShade: { value: 0 }, uCam: { value: v3() },
    wRing: { value: 1 }, wNet: { value: 0 }, wTunnel: { value: 0 }, wLattice: { value: 0 }, wNeuron: { value: 0 }, wSeal: { value: 0 }, wWave: { value: 0 },
    uSize: { value: small ? 2.1 : 2.3 }, uPxr: { value: 1 }, uAlpha: { value: 1 },
    uNetC: { value: new THREE.Vector3(...NET) }, uTunC: { value: v3() },
    uTurn4: { value: new THREE.Matrix4() }, uTurn: { value: new THREE.Matrix3() }, uTouch: { value: v3() }, uAspect: holeU.uAspect,
    uCool: { value: new THREE.Color(0.74, 0.83, 1.0) }, uWarm: { value: new THREE.Color(1.0, 0.72, 0.34) },
  };
  const mat = (vertexShader, fragmentShader, extra = {}) => new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms: { ...U, ...extra }, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending });

  const net = buildNet(), lattice = buildLattice(), neuro = buildNeurons();
  const seeds = new Float32Array(N * 4).map(Math.random);
  const fill = (f, n = 3) => { const a = new Float32Array(N * n); for (let i = 0; i < N; i++) a.set(f(), i * n); return a; };
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
  g.setAttribute('seed', new THREE.BufferAttribute(seeds, 4));
  g.setAttribute('aNet', new THREE.BufferAttribute(fill(net.point), 3));
  g.setAttribute('aLattice', new THREE.BufferAttribute(fill(lattice, 4), 4));
  g.setAttribute('aNeuron', new THREE.BufferAttribute(fill(neuro.point), 3));
  g.setAttribute('aSeal', new THREE.BufferAttribute(fill(buildSeal(), 4), 4));
  const grainMat = mat(S.grainVert, S.grainFrag);
  const grains = new THREE.Points(g, grainMat); grains.frustumCulled = false; world.add(grains);

  const ts = new Float32Array(T * SEG * 2 * 4), ta = new Float32Array(T * SEG * 2);
  for (let i = 0; i < T; i++) {
    const s = [Math.random(), Math.random(), Math.random(), Math.random()];
    for (let k = 0; k < SEG; k++) for (let e = 0; e < 2; e++) { const n = (i * SEG + k) * 2 + e; ts.set(s, n * 4); ta[n] = (k + e) / SEG; }
  }
  const tg = new THREE.BufferGeometry();
  tg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(T * SEG * 6), 3));
  tg.setAttribute('seed', new THREE.BufferAttribute(ts, 4));
  tg.setAttribute('along', new THREE.BufferAttribute(ta, 1));
  const trailU = { uLen: { value: 1 }, uAlpha: { value: 0 } };
  const trailMat = mat(S.trailVert, S.lineFrag, trailU);
  const trails = new THREE.LineSegments(tg, trailMat); trails.frustumCulled = false; world.add(trails);

  const mkLinks = (links, off, free) => {
    const p = [], al = [], sd = [];
    links.forEach(([a, b]) => { const r = Math.random(), D = 10; for (let k = 0; k < D; k++) for (const e of [k / D, (k + 1) / D]) { p.push(...a.map((v, n) => lerp(v, b[n], e))); al.push(e); sd.push(r); } });
    const lg = new THREE.BufferGeometry();
    lg.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    lg.setAttribute('along', new THREE.Float32BufferAttribute(al, 1));
    lg.setAttribute('aSeed', new THREE.Float32BufferAttribute(sd, 1));
    const m = mat(S.linkVert, S.lineFrag, { uAlpha: { value: 0 }, uOff: { value: new THREE.Vector3(...off) }, uFree: { value: free } });
    const l = new THREE.LineSegments(lg, m); l.frustumCulled = false; world.add(l); return l;
  };
  const netLinks = mkLinks(net.links, NET, 1), neuLinks = mkLinks(neuro.links, [0, 0, 0], 1);

  /* ---------- Taille et qualité adaptative ---------- */
  let W = 1, H = 1, q = small ? 0.65 : 0.8, slow = 0, fast = 0;
  function sizeHole() {
    const s = Math.min(q, 1600 / W);
    for (const r of [holeRT, past, present]) r.setSize(Math.max(64, Math.round(W * s)), Math.max(64, Math.round(H * s)));
    fresh = true;
    compU.uPx.value.set(1 / holeRT.width, 1 / holeRT.height);
  }
  function resize() {
    W = innerWidth; H = canvas.clientHeight || innerHeight;
    const pr = Math.min(devicePixelRatio || 1, small ? 1.75 : 1.5);
    renderer.setPixelRatio(pr); renderer.setSize(W, H, false);
    U.uPxr.value = pr; cam.aspect = W / H;
    holeU.uAspect.value = cam.aspect;
    sizeHole();
  }
  resize();

  const st = { j: 0, intro: 1, spin: 0, speed: 0, mx: 0, my: 0, light: 0, seal: 0 };
  let sealed = 0;
  let sx = 0, sy = 0, last = 0, tick = 0;
  const seen = v3(), aim = v3();

  /* ---------- Formes à manipuler ---------- */
  const hand = { dx: 0, dy: 0, vx: 0, vy: 0, held: false, x: 0, y: 0, touch: 0, total: 0 };
  const spin4 = new THREE.Matrix4(), turn3 = new THREE.Matrix4(), step4 = new THREE.Matrix4();
  // Rotation dans le plan (a, b) : en 4D on tourne dans un plan, pas autour d'un axe.
  const rot = (m, a, b, w) => { const e = step4.identity().elements, c = Math.cos(w), s = Math.sin(w); e[a * 5] = c; e[b * 5] = c; e[b * 4 + a] = -s; e[a * 4 + b] = s; m.premultiply(step4); };
  function handle(k, dt) {
    const cube = k.lattice > 0.5, net3 = k.neuron + k.seal > 0.5 || k.net > 0.5;
    if (k.lattice < 0.01) spin4.identity(); if (k.neuron + k.seal < 0.01 && k.net < 0.01) turn3.identity();
    let ax, ay;
    if (hand.held) { ax = hand.dx; ay = hand.dy; hand.vx = lerp(hand.vx, ax / Math.max(dt, 0.008), 0.35); hand.vy = lerp(hand.vy, ay / Math.max(dt, 0.008), 0.35); }
    else { hand.vx += hand.dx * 0.9; hand.vy += hand.dy * 0.9; const f = Math.exp(-dt * 1.9); ax = hand.vx * dt; ay = hand.vy * dt; hand.vx *= f; hand.vy *= f; }
    hand.dx = hand.dy = 0;
    const lim = (v) => clamp(v, -0.35, 0.35); ax = lim(ax); ay = lim(ay);
    if (cube) { rot(spin4, 0, 3, ax * 0.9 + (calm ? 0 : dt * 0.09)); rot(spin4, 1, 3, -ay * 0.6); rot(spin4, 2, 0, ax * 0.6); rot(spin4, 2, 1, ay * 0.6); }
    if (net3) { rot(turn3, 2, 0, ax); rot(turn3, 2, 1, ay); }
    if (cube || net3) hand.total += Math.abs(ax) + Math.abs(ay); else hand.vx = hand.vy = 0;
    hand.touch = lerp(hand.touch, 0, 1 - Math.exp(-dt * 1.4));
    U.uTurn4.value.copy(spin4); U.uTurn.value.setFromMatrix4(turn3);
    U.uTouch.value.set(hand.x, hand.y, (cube || net3 ? 1 : 0) * Math.min(hand.touch, 1) * 0.07);
  }
  const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };

  function render(now) {
    const raw = now - last; last = now;
    const dt = Math.min(raw, 60) / 1000;
    if (raw > 0 && raw < 400) {
      if (raw > 25) { slow++; fast = 0; } else { fast++; slow = Math.max(0, slow - 0.5); }
      // On ne descend sous 0,55 que si la machine peine vraiment (moins de 20 images par seconde).
      const floor = raw > 50 ? 0.34 : 0.55, top = small ? 0.65 : 0.8;
      if (slow > 40 && q > floor) { q = Math.max(floor, q * 0.88); slow = 0; sizeHole(); }
      if (fast > 420 && q < top) { q = Math.min(top, q * 1.1); fast = 0; sizeHole(); }
    }
    const k = sample(st.j);
    // Certifications ouvertes : les neurones se rassemblent en médaille.
    sealed = clamp(sealed + Math.sign(st.seal - sealed) * Math.min(Math.abs(st.seal - sealed), dt / 1.15));
    k.seal = k.neuron * ease(sealed); k.neuron -= k.seal;
    handle(k, dt);
    const portrait = W / H < 0.85;
    st.light = k.light;
    sx = lerp(sx, st.mx, 0.04); sy = lerp(sy, st.my, 0.04);

    // En portrait, le sujet remonte en haut de l'écran et la caméra recule.
    let shx = k.shift[0], shy = k.shift[1], back = 1;
    if (portrait) { shy = k.shift[0] * 1.15 + k.shift[1]; shx = 0; back = st.j < 4.2 || st.j > 5 ? 1.5 : 1; }
    back *= 1 + ease(st.intro) * 2.6;

    const c = cam.position.set(...k.pos), t = new THREE.Vector3(...k.tgt);
    c.sub(t).multiplyScalar(back).add(t);
    const right = v3().subVectors(t, c).normalize().cross(new THREE.Vector3(0, 1, 0)).normalize();
    const D = Math.min(c.distanceTo(t), 24);
    c.addScaledVector(right, sx * D * 0.055); c.y += sy * D * 0.04 + ease(st.intro) * 9;
    cam.up.set(0, 1, 0); cam.lookAt(t);
    cam.updateProjectionMatrix();
    cam.projectionMatrix.elements[8] = -shx; cam.projectionMatrix.elements[9] = -shy;
    cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
    cam.updateMatrixWorld();

    const move = calm ? 0.45 : 1;
    U.uTime.value += dt * move;
    st.spin += dt * st.speed * move; U.uSpin.value = st.spin;
    U.uTunnel.value += dt * (9 + st.speed * 9) * move;
    U.uCam.value.copy(c); U.uTunC.value.set(0, 0, c.z + 2);
    U.wRing.value = k.ring; U.wNet.value = k.net; U.wTunnel.value = k.tunnel; U.wLattice.value = k.lattice; U.wNeuron.value = k.neuron; U.wWave.value = k.wave; U.wSeal.value = k.seal;
    U.uAlpha.value = k.alpha * (portrait && k.light > 0.5 ? 0.5 : 1);
    const light = k.light > 0.5;
    const blend = light ? THREE.NormalBlending : THREE.AdditiveBlending;
    for (const m of [grainMat, trailMat, netLinks.material, neuLinks.material]) m.blending = blend;
    if (light) { U.uCool.value.setRGB(0.08, 0.12, 0.22); U.uWarm.value.setRGB(0.80, 0.40, 0.02); } else { U.uCool.value.setRGB(0.74, 0.83, 1.0); U.uWarm.value.setRGB(1.0, 0.72, 0.34); }
    trailU.uLen.value = 1.1 + Math.min(st.speed, 6) * 0.45;
    trailU.uAlpha.value = k.trail * 0.42; trails.visible = k.trail > 0.01;
    netLinks.material.uniforms.uAlpha.value = k.net ** 4 * 0.9; netLinks.visible = k.net > 0.3;
    neuLinks.material.uniforms.uAlpha.value = k.neuron ** 4 * (portrait ? 0.22 : 0.6); neuLinks.visible = k.neuron > 0.3;

    compU.uLight.value = k.light; compU.uDim.value = k.dim; compU.uTime.value = now / 1000 % 100;
    compU.uShade.value = portrait ? 0 : k.shade; U.uShade.value = compU.uShade.value * (1 - st.intro);
    if (k.light < 0.995 && k.dim < 0.995) {
      const e = cam.matrixWorld.elements;
      const R = holeU.uRight.value.set(e[0], e[1], e[2]), Up = holeU.uUp.value.set(e[4], e[5], e[6]);
      holeU.uTan.value = Math.tan(cam.fov * Math.PI / 360);
      // Décalage optique appliqué au rayon central
      const tan = holeU.uTan.value;
      holeU.uFwd.value.set(-e[8], -e[9], -e[10]).addScaledVector(R, -shx * tan * cam.aspect).addScaledVector(Up, -shy * tan);
      holeU.uPos.value.copy(c); holeU.uTime.value = U.uTime.value + st.spin * 0.6;
      holeU.uDisc.value = k.disc; holeU.uStars.value = k.stars;
      tick = tick % 16 + 1;
      holeU.uJit.value.set((halton(tick, 2) - 0.5) / holeRT.width, (halton(tick, 3) - 0.5) / holeRT.height);
      const going = (seen.distanceTo(c) / Math.max(1, c.length()) + aim.distanceTo(holeU.uFwd.value)) * 60;
      seen.copy(c); aim.copy(holeU.uFwd.value);
      smoothU.uMix.value = fresh ? 1 : clamp(0.13 + going * 1.6, 0.13, 0.75); fresh = false;
      smoothU.uPast.value = past.texture;
      renderer.setRenderTarget(holeRT); renderer.render(holeScene, flat);
      renderer.setRenderTarget(present); renderer.render(smoothScene, flat); renderer.setRenderTarget(null);
      compU.uTex.value = present.texture; [past, present] = [present, past];
    }
    renderer.render(compScene, flat);
    renderer.render(world, cam);
  }
  return { st, render, resize, get sealed() { return sealed; }, get quality() { return q; }, refresh() { fresh = true; },
    /* dx, dy : déplacement en fraction d'écran. x, y : position du pointeur de -1 à 1. */
    move(dx, dy, x, y) { hand.dx += dx * 4.2; hand.dy += dy * 4.2; hand.x = x; hand.y = y; hand.touch = Math.min(1, hand.touch + 0.12); },
    hold(v) { hand.held = v; if (v) hand.vx = hand.vy = 0; }, get turned() { return hand.total; } };
}
