// F2L (front-right slot) analysis on top of the cube model: names, recognition,
// the course of an algorithm and of a setup.
import * as C from './core.js';

const eq = C.eq, K = [1, -1, 1], E = [1, 0, 1];
const isPairHome = h => eq(h, K) || eq(h, E);
const find = (cube, h) => cube.find(p => eq(p.home, h));
const solvedPiece = p => eq(p.pos, p.home) && eq(p.ori[0], [1, 0, 0]) && eq(p.ori[1], [0, 1, 0]);
const canon = cube => C.applyAll(C.clone(cube), C.normalizer(cube));
const isCtr = h => Math.abs(h[0]) + Math.abs(h[1]) + Math.abs(h[2]) === 1; // a centre turning in place looks the same
const f2lIntact = cc => cc.every(p => p.home[1] > 0 || isPairHome(p.home) || isCtr(p.home) || solvedPiece(p));
const pairSolved = cc => solvedPiece(find(cc, K)) && solvedPiece(find(cc, E));
const key = cc => { const k = find(cc, K), e = find(cc, E); return [k.pos, ...k.ori, e.pos, ...e.ori].map(v => v.join(',')).join('|'); };
const DIRN = v => ({ '0,1,0': 'U', '0,-1,0': 'D', '1,0,0': 'R', '-1,0,0': 'L', '0,0,1': 'F', '0,0,-1': 'B' })[v.join(',')];
function pairDesc(cc) {
  const k = find(cc, K), e = find(cc, E);
  return { kPos: k.pos, white: DIRN(k.ori[1].map(x => -x)), ePos: e.pos, eBlue: DIRN(e.ori[2]) };
}
// corner and edge stuck together with matching colours on both shared faces
function connected(cc) {
  const k = find(cc, K), e = find(cc, E), axes = [0, 1, 2].filter(a => e.pos[a] !== 0);
  if (!axes.every(a => e.pos[a] === k.pos[a])) return false;
  return axes.every(a => {
    const n = [0, 0, 0]; n[a] = k.pos[a];
    const sk = C.sticker(cc, k.pos, n), se = C.sticker(cc, e.pos, n);
    return sk && se && sk.face === se.face;
  });
}
const LOC = { '1,0,1': 'z przodu po prawej', '-1,0,1': 'z przodu po lewej', '1,0,-1': 'z tyłu po prawej', '-1,0,-1': 'z tyłu po lewej' };
function slotLoc(cube) { // where the target slot physically is, while yellow stays on top
  const c = h => find(cube, h).pos;
  if (!eq(c([0, 1, 0]), [0, 1, 0])) return null;
  return LOC[[0, 1, 2].map(i => c([1, 0, 0])[i] + c([0, 0, 1])[i]).join(',')] || null;
}
const U_EDGE = { '0,1,1': 'z przodu', '-1,1,0': 'po lewej', '0,1,-1': 'z tyłu', '1,1,0': 'po prawej' };
const DIR_PL = { U: 'do góry', D: 'na dół', F: 'do przodu', B: 'do tyłu', L: 'w lewo', R: 'w prawo' };
const plural = n => n === 1 ? 'ruch' : (n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20)) ? 'ruchy' : 'ruchów';

const stateOf = alg => C.applyAll(C.solved(), C.setupFor(C.parseAlg(alg)));

function group(cc) { // 0: corner in slot, 1: white up, 2: white front, 3: white right
  const d = pairDesc(cc);
  return eq(d.kPos, K) ? 0 : ({ U: 1, F: 2, R: 3 })[d.white];
}
function name(cc) {
  const d = pairDesc(cc);
  const corner = eq(d.kPos, K)
    ? (d.white === 'D' ? 'Narożnik poprawnie w slocie' : 'Narożnik w slocie, biała ' + (d.white === 'F' ? 'z przodu' : 'z prawej'))
    : ({ U: 'Biała naklejka na górze', F: 'Biała naklejka z przodu', R: 'Biała naklejka z prawej' })[d.white];
  const edge = eq(d.ePos, E)
    ? (d.eBlue === 'F' ? 'krawędź w slocie' : 'krawędź odwrócona w slocie')
    : `krawędź ${U_EDGE[d.ePos.join(',')]}, ${d.eBlue === 'U' ? 'niebieska' : 'czerwona'} na górze`;
  return { corner, edge };
}
function recognition(cc) {
  const d = pairDesc(cc), inK = eq(d.kPos, K), inE = eq(d.ePos, E), b = [];
  b.push({ chip: 'D', html: inK
    ? (d.white === 'D' ? 'Narożnik siedzi w slocie poprawnie, <b>białą naklejką na dół</b>.' : `Narożnik siedzi w slocie, ale <b>białą naklejką ${DIR_PL[d.white]}</b>.`)
    : `Narożnik stoi nad swoim slotem (góra, przód, prawo), <b>białą naklejką ${DIR_PL[d.white]}</b>.` });
  if (inE) b.push(d.eBlue === 'F'
    ? { chip: 'F', html: 'Krawędź siedzi w slocie poprawnie: <b>niebieska z przodu</b>, czerwona z prawej.' }
    : { chip: 'R', html: 'Krawędź siedzi w slocie odwrócona: <b>czerwona z przodu</b>, niebieska z prawej.' });
  else {
    const top = d.eBlue === 'U' ? 'F' : 'R';
    b.push({ chip: top, html: `Krawędź leży w górnej warstwie ${U_EDGE[d.ePos.join(',')]}, <b>${top === 'F' ? 'niebieską' : 'czerwoną'} naklejką do góry</b>.` });
  }
  if (connected(cc)) b.push({ chip: 'P', html: 'Narożnik i krawędź <b>już tworzą parę</b>: pasują do siebie kolorami, tylko stoją w złym miejscu.' });
  let s;
  if (!inK && !inE) s = 'Slot przód-prawo jest pusty: widać w nim szare elementy ostatniej warstwy.';
  else if (inK && !inE) s = 'W slocie siedzi sam narożnik; na miejscu krawędzi widać szary element ostatniej warstwy.';
  else if (!inK && inE) s = 'W slocie siedzi sama krawędź; na miejscu narożnika widać szary element ostatniej warstwy.';
  else { const w = []; if (d.white !== 'D') w.push('narożnik jest obrócony'); if (d.eBlue !== 'F') w.push('krawędź jest odwrócona'); s = 'Oba elementy są w slocie, ale ' + w.join(', a ') + '.'; }
  b.push({ chip: 'LL', html: s });
  return b;
}
const TIPS = [
  'Narożnik siedzi już w slocie, ale coś się nie zgadza: biała naklejka patrzy w bok albo krawędź jest odwrócona lub leży na górze. Algorytm z tabeli wyjmuje go na chwilę ze slotu i wstawia z powrotem razem z krawędzią.',
  'Biała naklejka patrzy w górę, więc narożnika nie da się od razu połączyć z krawędzią leżącą w górnej warstwie.',
  'Biała naklejka patrzy w bok, więc narożnik da się połączyć z krawędzią z górnej warstwy bez obracania go.',
  'Biała naklejka patrzy w bok, więc narożnik da się połączyć z krawędzią z górnej warstwy bez obracania go.'
];
const GROUPS = ['Narożnik w slocie', 'Biała naklejka na górze', 'Biała naklejka z przodu', 'Biała naklejka z prawej'];

function buildKeys(cases) {
  const m = new Map();
  for (const n of Object.keys(cases)) m.set(key(canon(stateOf(cases[n][0]))), +n);
  return m;
}
function setupText(alg) {
  return C.simplify(C.derotate(C.setupFor(C.parseAlg(alg)))).map(C.tokText).join(' ');
}
function algNote(alg) {
  const t = C.parseAlg(alg), n = t.length, rot = t.some(x => 'xyz'.includes(x.base)), wide = t.some(x => 'rludfbMES'.includes(x.base));
  return `${n} ${plural(n)}` + (rot ? ', z obrotem kostki' : '') + (wide ? ', z ruchem szerokim' : '') + (!rot && !wide ? ', bez obrotów' : '');
}
function endText(alg) {
  const toks = C.parseAlg(alg), loc = slotLoc(C.applyAll(stateOf(alg), toks));
  if (loc === LOC['1,0,1']) return 'Para siedzi w slocie przód-prawo. Krzyż i pozostałe sloty są nietknięte.';
  return `Para siedzi w slocie. Kostka jest obrócona, więc ten slot jest teraz ${loc || 'w innym miejscu'}. Krzyż i pozostałe sloty są nietknięte.`;
}
// One row per group of moves: what is true after it.
function course(n, alg, keys) {
  const toks = C.parseAlg(alg), cube = stateOf(alg), groups = [];
  toks.forEach((t, i) => { (groups[t.g] = groups[t.g] || []).push(i); });
  const vert = w => w === 'U' ? 'do góry' : w === 'D' ? 'na dół' : 'w bok';
  return groups.map(ix => {
    const before = C.clone(cube), ccB = canon(before);
    let during = false;
    ix.forEach((i, j) => { C.apply(cube, toks[i]); if (j < ix.length - 1 && connected(canon(cube))) during = true; });
    const cc = canon(cube), parts = [];
    let link = null;
    if (ix.every(i => 'xyz'.includes(toks[i].base))) {
      const loc = slotLoc(cube);
      parts.push('Obrót całej kostki.' + (loc ? ` Slot jest teraz ${loc}.` : ''));
    } else if (pairSolved(cc)) {
      parts.push(connected(ccB) ? 'Wstawia połączoną parę do slotu.' : during ? 'Łączy narożnik z krawędzią w parę i wstawia ją do slotu.' : 'Wstawia narożnik i krawędź do slotu.');
    } else {
      const m = f2lIntact(cc) ? keys.get(key(cc)) : undefined;
      if (m && m !== n) { link = m; parts.push(`Teraz masz przypadek ${m}` + (slotLoc(cube) === LOC['1,0,1'] ? '.' : ', tylko na obróconej kostce.')); }
      else if (connected(cc)) parts.push(connected(ccB) ? 'Przesuwa połączoną parę.' : 'Narożnik i krawędź są już połączone w parę.');
      else if (ix.every(i => toks[i].base === 'U')) parts.push('Obraca górną warstwę, żeby ustawić elementy.');
      else {
        const dB = pairDesc(ccB), dA = pairDesc(cc), out = [];
        if (eq(dB.kPos, K) && !eq(dA.kPos, K)) out.push('narożnik');
        if (eq(dB.ePos, E) && !eq(dA.ePos, E)) out.push('krawędź');
        if (out.length) parts.push(`Wyjmuje ${out.join(' i ')} ze slotu.`);
        if (vert(dB.white) !== vert(dA.white)) parts.push(`Biała naklejka narożnika patrzy teraz ${vert(dA.white)}.`);
        if (!parts.length) parts.push('Przestawia narożnik i krawędź względem siebie.');
      }
      const lb = slotLoc(before), la = slotLoc(cube);
      if (la && lb !== la) parts.push(`Slot jest teraz ${la}.`);
    }
    return { from: ix[0], to: ix[ix.length - 1] + 1, text: parts.join(' '), link };
  });
}
// Course of a setup sequence that starts from solved F2L and ends in case n.
function setupCourse(n, alg, keys) {
  const toks = C.parseAlg(alg), cube = C.solved(), groups = [];
  toks.forEach((t, i) => { (groups[t.g] = groups[t.g] || []).push(i); });
  const vert = w => w === 'U' ? 'do góry' : w === 'D' ? 'na dół' : 'w bok';
  const list = groups.filter(Boolean);
  return list.map((ix, gi) => {
    const ccB = canon(C.clone(cube));
    ix.forEach(i => C.apply(cube, toks[i]));
    const cc = canon(cube), parts = [];
    let link = null;
    const m = f2lIntact(cc) ? keys.get(key(cc)) : undefined;
    if (gi === list.length - 1) parts.push(m === n ? `Gotowe: to pozycja treningowa przypadku ${n}.` : 'Koniec przygotowania.');
    else if (m) { link = m; parts.push(`Po drodze: przypadek ${m}.`); }
    else if (connected(cc)) parts.push(connected(ccB) ? 'Przesuwa połączoną parę.' : 'Narożnik i krawędź są połączone w parę.');
    else if (ix.every(i => toks[i].base === 'U')) parts.push('Obraca górną warstwę.');
    else {
      const dB = pairDesc(ccB), dA = pairDesc(cc), out = [];
      if (eq(dB.kPos, K) && !eq(dA.kPos, K)) out.push('narożnik');
      if (eq(dB.ePos, E) && !eq(dA.ePos, E)) out.push('krawędź');
      if (out.length) parts.push(`Wyjmuje ${out.join(' i ')} ze slotu.`);
      if (vert(dB.white) !== vert(dA.white)) parts.push(`Biała naklejka narożnika patrzy teraz ${vert(dA.white)}.`);
      if (!parts.length) parts.push('Przestawia narożnik i krawędź względem siebie.');
    }
    return { from: ix[0], to: ix[ix.length - 1] + 1, text: parts.join(' '), link };
  });
}

export { setupCourse, canon, key, f2lIntact, pairDesc, connected, slotLoc, group, name, recognition, TIPS, GROUPS, buildKeys, setupText, algNote, endText, course, stateOf, plural };
