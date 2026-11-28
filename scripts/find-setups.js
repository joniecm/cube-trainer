// Recompute src/data/setups.json: the shortest setup (face turns) from solved F2L to every case.
// Usage: npm run setups
import { writeFileSync } from 'node:fs';
import CASES from '../src/data/cases.js';
import * as I from '../src/cube/f2l.js';
import { createSolver, findSetup } from './solver.js';

const t0 = Date.now();
const solver = createSolver();
console.log(`pattern databases ready in ${Date.now() - t0} ms`);
const out = {};
for (const n of Object.keys(CASES)) {
  const r = findSetup(solver, I.stateOf(CASES[n][0]));
  out[n] = r.text;
  console.log(`${n.padStart(2)}  ${String(r.depth).padStart(2)} moves  ${r.text}  (${r.count} optimal)`);
}
writeFileSync(new URL('../src/data/setups.json', import.meta.url), JSON.stringify(out, null, 2) + '\n');
console.log(`written src/data/setups.json in ${Date.now() - t0} ms`);
