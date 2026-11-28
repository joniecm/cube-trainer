import { describe, it, expect, beforeAll } from 'vitest';
import * as C from '../../src/cube/core.js';
import * as I from '../../src/cube/f2l.js';
import CASES from '../../src/data/cases.js';
import SETUPS from '../../src/data/setups.json';
import { createSolver } from '../../scripts/solver.js';

const keys = I.buildKeys(CASES);
const numbers = Object.keys(CASES).map(Number);

describe('setups: from solved F2L to the training position', () => {
  it('exist for all 41 cases', () => {
    expect(Object.keys(SETUPS).map(Number)).toEqual(numbers);
  });

  for (const n of numbers) {
    it(`case ${n}: the setup builds exactly this case, using face turns only`, () => {
      const toks = C.parseAlg(SETUPS[n]);
      expect(toks.every(t => 'URFDLB'.includes(t.base))).toBe(true);
      const cc = I.canon(C.applyAll(C.solved(), toks));
      expect(I.f2lIntact(cc)).toBe(true);
      expect(keys.get(I.key(cc))).toBe(n);
      // never longer than undoing the chart algorithm
      const viaChart = C.simplify(C.derotate(C.setupFor(C.parseAlg(CASES[n][0]))));
      expect(toks.length).toBeLessThanOrEqual(viaChart.length);
      const rows = I.setupCourse(n, SETUPS[n], keys);
      expect(rows[rows.length - 1].text).toBe(`Gotowe: to pozycja treningowa przypadku ${n}.`);
    });
  }

  describe('are the shortest possible', () => {
    let solver;
    beforeAll(() => { solver = createSolver(); });

    it('no shorter face-turn sequence exists for any case (exhaustive IDA* search)', () => {
      for (const n of numbers) {
        const r = solver.solve(solver.encode(I.stateOf(CASES[n][0])), 1);
        expect(r.depth, `case ${n}`).toBe(C.parseAlg(SETUPS[n]).length);
      }
    });
  });
});
