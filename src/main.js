// F2L trainer: player, case navigation and the chart of all 41 cases.
// self-hosted font (no requests to Google); unicode-range makes browsers fetch only latin + latin-ext
import '@fontsource/rubik/400.css';
import '@fontsource/rubik/500.css';
import '@fontsource/rubik/600.css';
import '@fontsource/rubik/700.css';
import './style.css';
import * as C from './cube/core.js';
import * as I from './cube/f2l.js';
import CASES from './data/cases.js';
import SETUPS from './data/setups.json';
import { FACE_HEX, LL_HEX, esc } from './colors.js';
import { thumbSVG } from './thumb.js';
import { createCubeView } from './scene.js';

const $ = s => document.querySelector(s);
const wait = ms => new Promise(r => setTimeout(r, ms));
const plural = I.plural;
const pluralCase = n => n === 1 ? 'przypadek' : (n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20)) ? 'przypadki' : 'przypadków';

const ALL = Object.keys(CASES).map(Number).sort((a, b) => a - b);

const DESC = {
  R: ['prawa ściana', 'w górę', 'w dół'], L: ['lewa ściana', 'w dół', 'w górę'],
  U: ['górna ściana', 'w lewo', 'w prawo'], D: ['dolna ściana', 'w prawo', 'w lewo'],
  F: ['przednia ściana', 'zgodnie z ruchem wskazówek zegara', 'przeciwnie do ruchu wskazówek zegara'],
  B: ['tylna ściana', 'górą w lewo', 'górą w prawo'],
  M: ['środkowa warstwa M', 'w dół', 'w górę'], E: ['środkowa warstwa E', 'w prawo', 'w lewo'],
  S: ['środkowa warstwa S', 'zgodnie z ruchem wskazówek zegara', 'przeciwnie do ruchu wskazówek zegara'],
  r: ['dwie prawe warstwy', 'w górę', 'w dół'], l: ['dwie lewe warstwy', 'w dół', 'w górę'],
  u: ['dwie górne warstwy', 'w lewo', 'w prawo'], d: ['dwie dolne warstwy', 'w prawo', 'w lewo'],
  f: ['dwie przednie warstwy', 'zgodnie z ruchem wskazówek zegara', 'przeciwnie do ruchu wskazówek zegara'],
  b: ['dwie tylne warstwy', 'górą w lewo', 'górą w prawo'],
  x: ['cała kostka', 'przodem w górę', 'przodem w dół'],
  y: ['cała kostka', 'w lewo: prawa ściana przechodzi na przód', 'w prawo: lewa ściana przechodzi na przód'],
  z: ['cała kostka', 'w prawo, jak F', "w lewo, jak F'"]
};
const describe = t => { const d = DESC[t.base]; return Math.abs(t.q) === 2 ? d[0] + ' o 180°' : d[0] + ' ' + (t.q > 0 ? d[1] : d[2]); };

// ---------- state ----------
const P = { n: 0, a: 1, toks: [], setup: [], N: 0, starts: new Set(), pos: 0, animIdx: -1, back: false, playing: false, stopAt: null, speed: 1, loop: false, quiz: false, focus: true, filter: 'all' };
let gen = 0, arrowKey = '';
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage unavailable: keep in memory */ } }
};
const savedKnown = store.get('f2l-gan-known', []);
const known = new Set((Array.isArray(savedKnown) ? savedKnown : []).map(Number).filter(n => ALL.includes(n)));

// ---------- 3D view ----------
const stage = $('#stage');
const probe = document.createElement('span');
probe.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden;color:var(--pink)';
document.body.appendChild(probe);
let view = null;
try {
  view = createCubeView({ canvas: $('#cv'), stage, accent: () => getComputedStyle(probe).color });
} catch (err) {
  view = null;
}
const busy = () => !!(view && view.busy);
const dur = t => reduced ? 0 : 520 * (Math.abs(t.q) === 2 ? 1.45 : 1) * (C.MOVES[t.base].l.length === 3 ? 1.15 : 1) / P.speed;
const turn = t => view ? view.turn(t, dur(t)) : Promise.resolve();

// ---------- per-case content, computed from the cube model ----------
const KEYS = I.buildKeys(CASES), INFO = {};
const CHIP = { D: FACE_HEX.D, F: FACE_HEX.F, R: FACE_HEX.R, LL: LL_HEX, P: `linear-gradient(90deg,${FACE_HEX.F} 50%,${FACE_HEX.R} 50%)` };
function info(n) {
  if (INFO[n]) return INFO[n];
  const algs = CASES[n], state = I.stateOf(algs[0]), cc = I.canon(state), g = I.group(cc), nm = I.name(cc);
  const setup = SETUPS[n], sLen = C.parseAlg(setup).length;
  return (INFO[n] = {
    state, group: g, name: nm, rec: I.recognition(cc), tip: I.TIPS[g], setup, sLen,
    thumb: thumbSVG(state, `Przypadek ${n}: ${nm.corner}, ${nm.edge}`),
    tabs: [{ kind: 'setup', label: 'Przygotuj układ', alg: setup, note: `${sLen} ${plural(sLen)} · najkrótsza droga`,
      end: `Pozycja treningowa gotowa: tak wygląda przypadek ${n}. Teraz go rozwiąż.`, course: I.setupCourse(n, setup, KEYS) }]
      .concat(algs.map((a, k) => ({ kind: 'alg', label: k ? 'Rozwiąż: alternatywa' : 'Rozwiąż: z tabeli', alg: a, note: I.algNote(a), end: I.endText(a), course: I.course(n, a, KEYS) })))
  });
}

// ---------- UI ----------
const tl = $('#tl'), tabs = $('#tabs'), phList = $('#phases'), ro = $('#readout'), grid = $('#grid');
const ICON_PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.2v13.6L19 12z"/></svg>';
const ICON_PAUSE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 5h3.8v14H6.5zm7.2 0h3.8v14h-3.8z"/></svg>';
const ICON_OK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>';

function renderHeader() {
  const inf = info(P.n);
  $('#caseNo').textContent = `Przypadek ${P.n} z ${ALL.length}`;
  $('#title').innerHTML = `${esc(inf.name.corner)} <span>${esc(inf.name.edge)}</span>`;
  $('#tip').textContent = inf.tip;
  $('#known').setAttribute('aria-pressed', String(known.has(P.n)));
}
function renderRecognition() {
  const inf = info(P.n);
  $('#thumb').innerHTML = inf.thumb;
  $('#recList').innerHTML = inf.rec.map(b => `<li><i class="chip" style="--c:${CHIP[b.chip]}"></i><span>${b.html}</span></li>`).join('');
  $('#setupLine').innerHTML = `Ułóż go na swojej kostce: trzymaj biały na dole i niebieski z przodu, a z ułożonych dwóch warstw wykonaj <code>${esc(inf.setup.replace(/[()]/g, ''))}</code> (${inf.sLen} ${plural(inf.sLen)}, najkrócej jak się da). <button class="linkbtn" id="openSetup" type="button">Zobacz animację</button>`;
}
function renderTabs() {
  tabs.setAttribute('role', 'tablist'); tabs.setAttribute('aria-label', 'Przygotowanie i algorytmy');
  tabs.innerHTML = info(P.n).tabs.map((T, k) => `<button class="tab" type="button" role="tab" aria-selected="${k === P.a}" data-k="${k}"><b>${esc(T.label)}</b><span>${esc(T.note)}</span></button>`).join('');
}
function renderTokens() {
  const groups = [];
  P.toks.forEach((t, i) => { (groups[t.g] = groups[t.g] || []).push(i); });
  tl.innerHTML = groups.filter(Boolean).map(ix => `<span class="grp">${ix.map(i => `<button class="tk" type="button" data-i="${i}"></button>`).join('')}</span>`).join('');
}
function renderCourse() {
  const A = info(P.n).tabs[P.a], spoil = A.kind === 'setup' ? '' : ' class="spoil"';
  phList.innerHTML = A.course.map((r, k) => {
    let text = esc(r.text);
    if (r.link) text = text.replace(`przypadek ${r.link}`, `<button class="clink" type="button" data-n="${r.link}">przypadek ${r.link}</button>`);
    const idx = [];
    for (let i = r.from; i < r.to; i++) idx.push(i);
    return `<li class="phase" data-k="${k}"><span class="mini">${idx.map(i => `<i data-i="${i}"></i>`).join('')}</span><button class="pbtn" type="button" data-k="${k}">Odtwórz</button><p${spoil}>${text}</p></li>`;
  }).join('');
}
const algHTML = a => (a.match(/\([^)]*\)\d*|\S+/g) || []).map(x => `<span class="nw">${esc(x)}</span>`).join(' ');
function caseItem(n) {
  const inf = info(n), k = known.has(n);
  return `<button class="ci" type="button" data-n="${n}" aria-current="${n === P.n}" aria-label="Przypadek ${n}: ${esc(inf.name.corner)}, ${esc(inf.name.edge)}${k ? ', opanowany' : ''}">${inf.thumb}<span><b>${n}</b><small class="spoil">${algHTML(CASES[n][0])}</small></span>${k ? `<i class="ok" aria-hidden="true">${ICON_OK}</i>` : ''}</button>`;
}
function renderGrid() {
  const f = P.filter;
  let html = '';
  I.GROUPS.forEach((title, gi) => {
    const ns = ALL.filter(n => info(n).group === gi && (f === 'all' || (f === 'known') === known.has(n)));
    if (!ns.length) return;
    html += `<h3 class="cg-title">${esc(title)} <span>${ns.length} ${pluralCase(ns.length)}</span></h3><div class="cg">${ns.map(caseItem).join('')}</div>`;
  });
  grid.innerHTML = html || `<p class="empty">${f === 'known' ? 'Nie oznaczyłeś jeszcze żadnego przypadku jako opanowanego. Użyj przycisku „Znam ten przypadek” przy tytule.' : 'Wszystkie przypadki są oznaczone jako opanowane.'}</p>`;
  $('#progress').textContent = `Opanowane: ${known.size} z ${ALL.length}. Kliknij przypadek, aby go odtworzyć.`;
  $('#filter').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.f === f)));
}
function markGrid() { grid.querySelectorAll('.ci').forEach(b => b.setAttribute('aria-current', String(+b.dataset.n === P.n))); }

function updateUI() {
  const A = info(P.n).tabs[P.a], N = P.N, pre = A.kind === 'setup' ? 'Przygotowanie · ' : '';
  // practice mode hides only the solution: the setup stays visible to build the position on a real cube
  const hide = P.quiz && A.kind !== 'setup';
  tl.querySelectorAll('.tk').forEach(b => {
    const i = +b.dataset.i, now = i === P.animIdx;
    const next = i === P.pos && P.animIdx < 0 && !P.playing;
    b.classList.toggle('now', now);
    b.classList.toggle('done', i < P.pos && !now);
    b.classList.toggle('next', next);
    const hid = hide && i >= P.pos && !now;
    b.textContent = hid ? '?' : P.toks[i].text;
    b.setAttribute('aria-label', `Ruch ${i + 1} z ${N}: ${hid ? 'ukryty' : P.toks[i].text}. Przejdź do stanu po tym ruchu.`);
  });
  phList.querySelectorAll('.mini i').forEach(el => { const i = +el.dataset.i; el.textContent = hide && i >= P.pos ? '?' : P.toks[i].text; });
  let lab, mv, ds, mode = '';
  if (P.animIdx >= 0) {
    const t = P.toks[P.animIdx], sh = P.back ? { base: t.base, q: -t.q } : t;
    lab = pre + (P.back ? `cofam ruch ${P.animIdx + 1} z ${N}` : `ruch ${P.animIdx + 1} z ${N}`);
    mv = P.back ? C.tokText(sh) : t.text; ds = describe(sh);
  } else if (P.pos >= N) {
    mode = 'is-done'; lab = pre + `koniec · ${N} ${plural(N)}`; mv = 'Gotowe'; ds = A.end;
  } else if (P.playing && P.pos > 0) {
    const t = P.toks[P.pos - 1];
    lab = pre + `ruch ${P.pos} z ${N}`; mv = t.text; ds = describe(t);
  } else {
    const t = P.toks[P.pos]; mode = 'is-next';
    lab = pre + `następny ruch · ${P.pos + 1} z ${N}`;
    if (hide) { mv = '?'; ds = 'Jaki to ruch? Powiedz go na głos, potem naciśnij →, aby sprawdzić.'; }
    else { mv = t.text; ds = describe(t); }
  }
  lab = lab.charAt(0).toUpperCase() + lab.slice(1);
  ro.className = 'readout ' + mode;
  $('#roL').textContent = lab; $('#roM').textContent = mv; $('#roD').textContent = ds;
  const ref = P.animIdx >= 0 ? P.animIdx : P.pos;
  phList.querySelectorAll('.phase').forEach(li => {
    const r = A.course[+li.dataset.k], cur = ref >= r.from && ref < r.to && ref < N;
    li.classList.toggle('cur', cur);
    li.classList.toggle('done', !cur && P.pos >= r.to);
  });
  const bp = $('#bPlay');
  bp.innerHTML = P.playing ? ICON_PAUSE : ICON_PLAY;
  bp.setAttribute('aria-label', P.playing ? 'Pauza' : (P.pos >= N ? 'Odtwórz od początku' : 'Odtwórz'));
  $('#bStart').disabled = $('#bBack').disabled = P.pos === 0 && P.animIdx < 0;
  $('#bFwd').disabled = $('#bEnd').disabled = P.pos >= N;
  document.body.classList.toggle('quiz', P.quiz);
  $('#courseH').textContent = A.kind === 'setup' ? 'Przebieg przygotowania' : 'Przebieg algorytmu';
  $('#goSolve').hidden = !(A.kind === 'setup' && P.pos >= N && P.animIdx < 0 && !P.playing);
  const showArrow = !!view && !P.playing && P.animIdx < 0 && P.pos < N && !hide;
  const key = `${P.n}:${P.a}:${P.pos}`;
  if (view) {
    if (showArrow && key !== arrowKey) { view.setArrow(P.toks[P.pos]); arrowKey = key; }
    view.showArrow(showArrow);
  }
}

function setPos(k) {
  if (view) {
    view.reset();
    P.setup.forEach(view.turnInstant);
    for (let i = 0; i < k; i++) view.turnInstant(P.toks[i]);
  }
  P.pos = k; P.animIdx = -1; P.back = false;
  updateUI();
}
function loadAlg(k) {
  gen++; P.playing = false; P.stopAt = null;
  P.a = k;
  const A = info(P.n).tabs[k];
  P.toks = C.parseAlg(A.alg); P.setup = A.kind === 'setup' ? [] : C.setupFor(P.toks); P.N = P.toks.length;
  P.starts = new Set(A.course.map(r => r.to));
  arrowKey = '';
  renderTabs(); renderTokens(); renderCourse();
  setPos(0);
}
function loadCase(n, opt) {
  n = Number(n);
  if (!ALL.includes(n)) return;
  const o = opt || {};
  if (n !== P.n) {
    P.n = n;
    renderHeader(); renderRecognition();
    loadAlg(1);
    markGrid();
    store.set('f2l-gan-last', n);
  }
  const h = '#przypadek-' + n;
  if (location.hash !== h) {
    if (o.replace) { try { history.replaceState(null, '', h); } catch (e) { location.hash = h; } } else location.hash = h;
  }
  if (o.scroll) $('#top').scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
}
const caseFromHash = () => { const m = /^#przypadek-(\d{1,2})$/.exec(location.hash); return m && ALL.includes(+m[1]) ? +m[1] : null; };
function randomCase() {
  let pool = ALL.filter(n => !known.has(n));
  if (!pool.length) pool = ALL.slice();
  if (pool.length > 1) pool = pool.filter(n => n !== P.n);
  loadCase(pool[Math.floor(Math.random() * pool.length)]);
}
const stepCase = d => loadCase(((P.n - 1 + d + ALL.length) % ALL.length) + 1);

async function step(dir) {
  if (P.playing) { pause(); return; }
  if (busy()) return;
  if (dir > 0) {
    if (P.pos >= P.N) return;
    const t = P.toks[P.pos]; P.animIdx = P.pos; P.back = false; P.pos++; updateUI();
    await turn(t);
  } else {
    if (P.pos <= 0) return;
    P.pos--; const t = P.toks[P.pos]; P.animIdx = P.pos; P.back = true; updateUI();
    await turn({ base: t.base, q: -t.q });
  }
  P.animIdx = -1; P.back = false; updateUI();
}
async function play() {
  if (P.playing || busy()) return;
  const my = ++gen; P.playing = true;
  if (P.pos >= P.N) { setPos(0); await wait(450); if (my !== gen) return; }
  updateUI();
  while (my === gen) {
    if (P.pos >= P.N) {
      if (!P.loop) break;
      await wait(1400); if (my !== gen) return;
      setPos(0); await wait(900); if (my !== gen) return;
      continue;
    }
    const t = P.toks[P.pos]; P.animIdx = P.pos; P.back = false; P.pos++; updateUI();
    await turn(t);
    P.animIdx = -1;
    if (my !== gen) { updateUI(); return; }
    if (P.stopAt != null && P.pos >= P.stopAt) break;
    updateUI();
    const brk = P.pos < P.N && (P.toks[P.pos].g !== t.g || P.starts.has(P.pos));
    await wait((brk ? 320 : 90) / P.speed);
  }
  if (my === gen) { P.playing = false; P.stopAt = null; updateUI(); }
}
function pause() { gen++; P.playing = false; P.stopAt = null; updateUI(); }
function jump(k) { pause(); setPos(Math.max(0, Math.min(P.N, k))); }

// ---------- events ----------
$('#bPlay').addEventListener('click', () => { P.playing ? pause() : play(); });
$('#bFwd').addEventListener('click', () => step(1));
$('#bBack').addEventListener('click', () => step(-1));
$('#bStart').addEventListener('click', () => jump(0));
$('#bEnd').addEventListener('click', () => jump(P.N));
tl.addEventListener('click', e => {
  const b = e.target.closest('.tk'); if (!b) return;
  const i = +b.dataset.i;
  if (i === P.pos && !P.playing && !busy()) step(1); else jump(i + 1);
});
tabs.addEventListener('click', e => { const b = e.target.closest('.tab'); if (b && +b.dataset.k !== P.a) loadAlg(+b.dataset.k); });
phList.addEventListener('click', e => {
  const l = e.target.closest('.clink');
  if (l) { loadCase(+l.dataset.n, { scroll: true }); return; }
  const b = e.target.closest('.pbtn'); if (!b) return;
  const r = info(P.n).tabs[P.a].course[+b.dataset.k];
  pause(); setPos(r.from); P.stopAt = r.to; play();
});
grid.addEventListener('click', e => { const b = e.target.closest('.ci'); if (b) loadCase(+b.dataset.n, { scroll: true }); });
$('#goSolve').addEventListener('click', () => loadAlg(1));
$('#setupLine').addEventListener('click', e => {
  if (!e.target.closest('#openSetup')) return;
  loadAlg(0);
  $('.stagebox').scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'center' });
});
$('#filter').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { P.filter = b.dataset.f; renderGrid(); } });
$('#prevCase').addEventListener('click', () => stepCase(-1));
$('#nextCase').addEventListener('click', () => stepCase(1));
$('#randCase').addEventListener('click', randomCase);
$('#toList').addEventListener('click', () => $('#cases').scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' }));
$('#known').addEventListener('click', () => {
  if (known.has(P.n)) known.delete(P.n); else known.add(P.n);
  store.set('f2l-gan-known', [...known].sort((a, b) => a - b));
  renderHeader(); renderGrid();
});
$('#speed').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  P.speed = +b.dataset.s;
  $('#speed').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
});
$('#optFocus').addEventListener('change', e => { P.focus = e.target.checked; if (view) view.paint(P.focus); });
$('#optLoop').addEventListener('change', e => { P.loop = e.target.checked; });
$('#optQuiz').addEventListener('change', e => { P.quiz = e.target.checked; updateUI(); });
document.addEventListener('keydown', e => {
  const tg = e.target;
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (tg.closest && tg.closest('input,textarea,select')) return;
  const k = e.key;
  if (k === ' ') { if (tg.closest && tg.closest('button')) return; e.preventDefault(); P.playing ? pause() : play(); }
  else if (k === 'ArrowRight') { e.preventDefault(); step(1); }
  else if (k === 'ArrowLeft') { e.preventDefault(); step(-1); }
  else if (k === 'Home') { e.preventDefault(); jump(0); }
  else if (k === 'End') { e.preventDefault(); jump(P.N); }
  else if (k === 'n' || k === 'N') stepCase(1);
  else if (k === 'p' || k === 'P') stepCase(-1);
  else if (k === 'l' || k === 'L') randomCase();
});
window.addEventListener('hashchange', () => { const n = caseFromHash(); if (n) loadCase(n); });
$('#viewBtn').addEventListener('click', () => { if (view) view.resetView(); });
new MutationObserver(() => { if (view) view.themeChanged(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { if (view) view.themeChanged(); });

// ---------- start ----------
$('#speed').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', String(x.dataset.s === '1')));
if (!view) stage.insertAdjacentHTML('beforeend', '<p class="err">Nie udało się uruchomić widoku 3D w tej przeglądarce. Ruchy i opisy poniżej nadal działają.</p>');
if (view) view.paint(P.focus);
renderGrid();
{
  const last = +store.get('f2l-gan-last', 0);
  loadCase(caseFromHash() || (ALL.includes(last) ? last : 1), { replace: true });
}
// ?debug exposes the player to the end-to-end tests
if (/[?&]debug/.test(location.search)) {
  window.__f2l = {
    P, C, I, CASES, SETUPS, setPos, play, step, loadAlg, loadCase, info,
    get anim() { return busy(); },
    // pieces whose 3D position or orientation differs from the logical model at the current step
    mismatches() {
      if (!view) return -1;
      const L = C.applyAll(C.solved(), P.setup.concat(P.toks.slice(0, P.pos)));
      return view.snapshot().filter(s => {
        const l = L.find(q => C.eq(q.home, s.home));
        return !C.eq(s.pos, l.pos) || s.cols.some((c, i) => !C.eq(c, l.ori[i]));
      }).length;
    }
  };
}
