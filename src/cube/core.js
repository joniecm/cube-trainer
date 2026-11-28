// Logical Rubik's cube model + move notation parser (no rendering).
// Axes: x = R(+)/L(-), y = U(+)/D(-), z = F(+)/B(-).

// a = axis, l = layers turned, s = quarter turns about +axis for the plain (clockwise) move
const MOVES = {
  R: { a: 0, l: [1], s: -1 }, L: { a: 0, l: [-1], s: 1 },
  U: { a: 1, l: [1], s: -1 }, D: { a: 1, l: [-1], s: 1 },
  F: { a: 2, l: [1], s: -1 }, B: { a: 2, l: [-1], s: 1 },
  M: { a: 0, l: [0], s: 1 }, E: { a: 1, l: [0], s: 1 }, S: { a: 2, l: [0], s: -1 },
  r: { a: 0, l: [0, 1], s: -1 }, l: { a: 0, l: [-1, 0], s: 1 },
  u: { a: 1, l: [0, 1], s: -1 }, d: { a: 1, l: [-1, 0], s: 1 },
  f: { a: 2, l: [0, 1], s: -1 }, b: { a: 2, l: [-1, 0], s: 1 },
  x: { a: 0, l: [-1, 0, 1], s: -1 }, y: { a: 1, l: [-1, 0, 1], s: -1 }, z: { a: 2, l: [-1, 0, 1], s: -1 }
};
const FACES = ['L', 'R', 'D', 'U', 'B', 'F']; // index = axis*2 + (sign>0)
const faceOf = (a, s) => FACES[a * 2 + (s > 0 ? 1 : 0)];

function rot(v, a, q) {
  q = ((q % 4) + 4) % 4;
  let [x, y, z] = v;
  for (let i = 0; i < q; i++) {
    if (a === 0) [y, z] = [-z, y];
    else if (a === 1) [x, z] = [z, -x];
    else [x, y] = [-y, x];
  }
  return [x, y, z];
}

// Parse notation like "y' (R U' U') (R'2 U') (R U R' U')2". Tokens outside
// parentheses that follow each other share one group.
function parseAlg(str) {
  const s = str.replace(/[’′`´]/g, "'").trim();
  const out = [];
  let g = -1, inParen = false, looseOpen = false, groupStart = 0, i = 0;
  const newGroup = () => { g++; };
  while (i < s.length) {
    const c = s[i];
    if (c === ' ' || c === '\t' || c === '\n') { i++; continue; }
    if (c === '(') { newGroup(); inParen = true; looseOpen = false; groupStart = out.length; i++; continue; }
    if (c === ')') {
      inParen = false; i++;
      let num = '';
      while (i < s.length && /[0-9]/.test(s[i])) num += s[i++];
      const n = num ? parseInt(num, 10) : 1;
      const body = out.slice(groupStart);
      for (let k = 1; k < n; k++) { newGroup(); body.forEach(t => out.push({ ...t, g })); }
      continue;
    }
    let base = c;
    if (!(base in MOVES)) throw new Error('Nieznany ruch "' + c + '" w: ' + str);
    const st = i;
    i++;
    if (s[i] === 'w' && /[RLUDFB]/.test(base)) { base = base.toLowerCase(); i++; }
    let prime = false, dbl = false;
    while (i < s.length && (s[i] === "'" || s[i] === '2')) { if (s[i] === "'") prime = true; else dbl = true; i++; }
    const isRot = 'xyz'.includes(base);
    if (isRot && !inParen) { newGroup(); looseOpen = false; }
    else if (!inParen && !looseOpen) { newGroup(); looseOpen = true; }
    const q = (dbl ? 2 : 1) * (prime ? -1 : 1);
    out.push({ base, q, g, text: s.slice(st, i) });
  }
  // re-number groups densely
  const map = new Map();
  out.forEach(t => { if (!map.has(t.g)) map.set(t.g, map.size); t.g = map.get(t.g); });
  return out;
}

const invert = toks => toks.slice().reverse().map(t => ({ ...t, q: -t.q }));
const tokText = t => t.base + (Math.abs(t.q) === 2 ? '2' : t.q < 0 ? "'" : '');

function solved() {
  const c = [];
  for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) {
    if (!x && !y && !z) continue;
    c.push({ home: [x, y, z], pos: [x, y, z], ori: [[1, 0, 0], [0, 1, 0], [0, 0, 1]] });
  }
  return c;
}
const clone = cube => cube.map(p => ({ home: p.home, pos: p.pos.slice(), ori: p.ori.map(v => v.slice()) }));

function turn(cube, a, layers, qt) {
  for (const p of cube) if (layers.includes(p.pos[a])) {
    p.pos = rot(p.pos, a, qt);
    p.ori = p.ori.map(v => rot(v, a, qt));
  }
}
function apply(cube, tok) { const m = MOVES[tok.base]; turn(cube, m.a, m.l, m.s * tok.q); return cube; }
function applyAll(cube, toks) { toks.forEach(t => apply(cube, t)); return cube; }

const eq = (u, v) => u[0] === v[0] && u[1] === v[1] && u[2] === v[2];
const at = (cube, pos) => cube.find(p => eq(p.pos, pos));

// Colour letter (home face) of the sticker that faces world normal n on the piece at pos.
function sticker(cube, pos, n) {
  const p = at(cube, pos);
  for (let i = 0; i < 3; i++) {
    const d = p.ori[i][0] * n[0] + p.ori[i][1] * n[1] + p.ori[i][2] * n[2];
    if (d) return p.home[i] === d ? { face: faceOf(i, d), home: p.home } : null;
  }
  return null;
}

// Whole-cube rotation tokens that bring U and F centres home.
function normalizer(cube) {
  const uc = cube.find(p => eq(p.home, [0, 1, 0])).pos, fc = cube.find(p => eq(p.home, [0, 0, 1])).pos;
  for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) for (let c = 0; c < 4; c++) {
    const f = v => rot(rot(rot(v, 0, -a), 1, -b), 2, -c);
    if (eq(f(uc), [0, 1, 0]) && eq(f(fc), [0, 0, 1])) {
      const t = [];
      if (a) t.push({ base: 'x', q: a === 3 ? -1 : a, g: -1 });
      if (b) t.push({ base: 'y', q: b === 3 ? -1 : b, g: -1 });
      if (c) t.push({ base: 'z', q: c === 3 ? -1 : c, g: -1 });
      return t;
    }
  }
  throw new Error('normalizer failed');
}

// Tokens that turn a solved cube into the case the algorithm solves, held in standard
// orientation. If the algorithm rotates the cube (y', d'...), the solved end state is held
// rotated, so the net rotation goes first: setup = rho + inverse(alg).
function setupFor(toks) {
  const rho = invert(normalizer(applyAll(solved(), toks)));
  return rho.concat(invert(toks));
}

function solvedPieces(cube) { return cube.filter(p => eq(p.pos, p.home) && eq(p.ori[0], [1, 0, 0]) && eq(p.ori[1], [0, 1, 0])); }

// Rewrite a sequence so it has no rotations, wide or slice moves: same effect on the
// pieces, expressed in the frame the cube started in.
const VEC = { U: [0, 1, 0], D: [0, -1, 0], R: [1, 0, 0], L: [-1, 0, 0], F: [0, 0, 1], B: [0, 0, -1] };
const nameOf = v => Object.keys(VEC).find(k => eq(VEC[k], v));
function derotate(toks) {
  let o = { U: 'U', D: 'D', R: 'R', L: 'L', F: 'F', B: 'B' };
  const spin = (a, qt) => { const n = {}; for (const p in o) n[nameOf(rot(VEC[p], a, qt))] = o[p]; o = n; };
  const out = [], face = (p, q) => out.push({ base: o[p], q, g: 0 });
  const WIDE = { r: ['L', 0, -1], l: ['R', 0, 1], u: ['D', 1, -1], d: ['U', 1, 1], f: ['B', 2, -1], b: ['F', 2, 1] };
  for (const t of toks) {
    const b = t.base, q = t.q;
    if ('URFDLB'.includes(b)) face(b, q);
    else if ('xyz'.includes(b)) spin(MOVES[b].a, MOVES[b].s * q);
    else if (WIDE[b]) { const [f, a, k] = WIDE[b]; face(f, q); spin(a, k * q); }
    else if (b === 'M') { face('R', q); face('L', -q); spin(0, q); }
    else if (b === 'E') { face('U', q); face('D', -q); spin(1, q); }
    else if (b === 'S') { face('F', -q); face('B', q); spin(2, -q); }
  }
  return out;
}
function simplify(toks) {
  const out = [];
  for (const t of toks) {
    const last = out[out.length - 1];
    if (last && last.base === t.base) {
      const q = ((last.q + t.q) % 4 + 4) % 4; out.pop();
      if (q) out.push({ base: t.base, q: q === 3 ? -1 : q, g: 0 });
    } else out.push({ base: t.base, q: t.q, g: 0 });
  }
  return out;
}

export { MOVES, FACES, faceOf, rot, parseAlg, invert, tokText, solved, clone, turn, apply, applyAll, at, sticker, normalizer, setupFor, solvedPieces, eq, derotate, simplify };
