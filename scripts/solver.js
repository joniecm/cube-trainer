// Optimal setup search: shortest face-turn sequence (half-turn metric: U2 is one move) that takes
// a cube with solved F2L to a given F2L case. IDA* over the 12 F2L pieces (4 cross edges, 4 E-layer
// edges, 4 D corners) with pattern databases; the last layer is ignored, as in F2L practice.
import * as C from '../src/cube/core.js';
import * as I from '../src/cube/f2l.js';

const { eq } = C;
const PRI = [1, 2, 0]; // reference sticker axis priority: y, then z, then x
const FACES = ['U', 'D', 'R', 'L', 'F', 'B'];
const AXIS = { U: 1, D: 1, R: 0, L: 0, F: 2, B: 2 };
const ORDER = { U: 0, D: 1, R: 2, L: 3, F: 4, B: 5 };
export const MOVES = FACES.flatMap(f => [1, 2, -1].map(q => ({ base: f, q })));
// piece order: cross DF DR DB DL, E-layer FR FL BR BL, corners DFR DFL DBR DBL
const HOMES = [[0, -1, 1], [1, -1, 0], [0, -1, -1], [-1, -1, 0], [1, 0, 1], [-1, 0, 1], [1, 0, -1], [-1, 0, -1], [1, -1, 1], [-1, -1, 1], [1, -1, -1], [-1, -1, -1]];
const PDB_SETS = [[0, 1, 2, 3, 4], [0, 1, 2, 3, 8], [4, 5, 6, 7], [8, 9, 10, 11], [4, 8, 5, 9], [6, 10, 7, 11], [0, 1, 4, 8], [2, 3, 6, 10]];
const COST = { R: 1, U: 1, F: 1.3, L: 1.4, D: 1.6, B: 1.8 };

export function createSolver() {
  const pos = [];
  for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) pos.push([x, y, z]);
  const nz = p => p.filter(Boolean).length;
  const dirsOf = p => PRI.filter(a => p[a]).map(a => { const v = [0, 0, 0]; v[a] = p[a]; return v; });
  const k2 = (p, n) => p.join(',') + '|' + n.join(',');
  // a piece state = (position, direction of its reference sticker): 24 states for edges, 24 for corners
  const ES = [], CS = [];
  pos.filter(p => nz(p) === 2).forEach(p => dirsOf(p).forEach(n => ES.push([p, n])));
  pos.filter(p => nz(p) === 3).forEach(p => dirsOf(p).forEach(n => CS.push([p, n])));
  const EI = new Map(ES.map((s, i) => [k2(s[0], s[1]), i])), CI = new Map(CS.map((s, i) => [k2(s[0], s[1]), i]));
  const table = (S, IDX) => MOVES.map(m => {
    const M = C.MOVES[m.base], qt = M.s * m.q;
    return Uint8Array.from(S.map(([p, n]) => (M.l.includes(p[M.a]) ? IDX.get(k2(C.rot(p, M.a, qt), C.rot(n, M.a, qt))) : IDX.get(k2(p, n)))));
  });
  const ET = table(ES, EI), CT = table(CS, CI);
  const TBL = HOMES.map((h, i) => (i < 8 ? ET : CT));
  const refDir = h => { const a = PRI.find(a => h[a]); const v = [0, 0, 0]; v[a] = h[a]; return v; };
  const SOLVED = HOMES.map((h, i) => (i < 8 ? EI : CI).get(k2(h, refDir(h))));

  const encode = cube => HOMES.map((h, i) => {
    const p = cube.find(q => eq(q.home, h)), a = PRI.find(a => h[a]);
    return (i < 8 ? EI : CI).get(k2(p.pos, p.ori[a].map(v => v * h[a])));
  });

  // breadth-first pattern databases: exact distance to solved for a subset of pieces
  const pdbs = PDB_SETS.map(pieces => {
    const k = pieces.length, pdb = new Uint8Array(24 ** k).fill(255), tb = pieces.map(i => TBL[i]), st = new Array(k);
    let frontier = [pieces.reduce((a, i) => a * 24 + SOLVED[i], 0)], d = 0;
    pdb[frontier[0]] = 0;
    while (frontier.length) {
      const next = [];
      for (const code of frontier) {
        let c = code;
        for (let j = k - 1; j >= 0; j--) { st[j] = c % 24; c = (c - st[j]) / 24; }
        for (let m = 0; m < MOVES.length; m++) {
          let nc = 0;
          for (let j = 0; j < k; j++) nc = nc * 24 + tb[j][m][st[j]];
          if (pdb[nc] === 255) { pdb[nc] = d + 1; next.push(nc); }
        }
      }
      frontier = next; d++;
    }
    return { pieces, pdb };
  });
  const heur = st => {
    let h = 0;
    for (const { pieces, pdb } of pdbs) {
      let c = 0;
      for (const i of pieces) c = c * 24 + st[i];
      if (pdb[c] > h) h = pdb[c];
    }
    return h;
  };

  /** All optimal solutions (up to maxSol) that bring the 12 F2L pieces home. */
  function solve(start, maxSol = 400, maxDepth = 16) {
    for (let bound = heur(start); bound <= maxDepth; bound++) {
      const sols = [], path = [];
      const dfs = (st, g, last) => {
        const h = heur(st);
        if (g + h > bound) return;
        if (h === 0) { sols.push(path.slice()); return; }
        for (let m = 0; m < MOVES.length && sols.length < maxSol; m++) {
          if (last >= 0) {
            const lf = MOVES[last].base, f = MOVES[m].base;
            if (lf === f || (AXIS[lf] === AXIS[f] && ORDER[f] < ORDER[lf])) continue;
          }
          path.push(m);
          dfs(st.map((v, i) => TBL[i][m][v]), g + 1, m);
          path.pop();
        }
      };
      dfs(start, 0, -1);
      if (sols.length) return { depth: bound, sols };
    }
    return null;
  }
  return { encode, solve };
}

// lower is more comfortable: R and U first, then F, L, D, B
export const score = toks => toks.reduce((s, t) => s + COST[t.base] + (Math.abs(t.q) === 2 ? 0.15 : 0), 0) + 0.4 * (new Set(toks.map(t => t.base)).size - 2);

/** Group a setup into chunks that end where the cross and the other three slots are intact again. */
export function chunk(toks) {
  const cube = C.solved(), parts = [];
  let cur = [];
  toks.forEach(t => {
    C.apply(cube, t); cur.push(t);
    if (I.f2lIntact(cube)) { parts.push(cur); cur = []; }
  });
  if (cur.length) parts.push(cur);
  return parts.map(p => (p.length > 1 ? '(' + p.map(C.tokText).join(' ') + ')' : C.tokText(p[0]))).join(' ');
}

/** Shortest, most comfortable setup from solved F2L to the given case state. */
export function findSetup(solver, caseCube) {
  const r = solver.solve(solver.encode(caseCube));
  const setups = r.sols.map(s => s.slice().reverse().map(m => ({ base: MOVES[m].base, q: -MOVES[m].q })));
  setups.sort((a, b) => score(a) - score(b));
  return { depth: r.depth, count: setups.length, toks: setups[0], text: chunk(setups[0]) };
}
