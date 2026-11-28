import { describe, it, expect } from 'vitest';
import * as C from '../../src/cube/core.js';
import * as I from '../../src/cube/f2l.js';
import CASES from '../../src/data/cases.js';

const numbers = Object.keys(CASES).map(Number);
const keys = I.buildKeys(CASES);

describe('GAN chart transcription', () => {
  it('has all 41 cases, numbered 1–41', () => {
    expect(numbers).toEqual(Array.from({ length: 41 }, (_, i) => i + 1));
  });

  it('every case is a different F2L situation', () => {
    expect(keys.size).toBe(41);
  });

  it('follows the chart layout: corner in slot (1–11), then white up, front, right (10 each)', () => {
    const groups = numbers.map(n => I.group(I.canon(I.stateOf(CASES[n][0]))));
    expect(groups).toEqual([...Array(11).fill(0), ...Array(10).fill(1), ...Array(10).fill(2), ...Array(10).fill(3)]);
  });

  for (const n of numbers) {
    it(`case ${n}: every algorithm solves only the front-right pair`, () => {
      const ref = I.key(I.canon(I.stateOf(CASES[n][0])));
      for (const alg of CASES[n]) {
        const toks = C.parseAlg(alg);
        const start = I.stateOf(alg);
        // the case: cross and the other three slots solved, the pair not
        expect(I.f2lIntact(I.canon(start)), alg).toBe(true);
        expect(I.key(I.canon(start)), `${alg} is the same case as the first algorithm`).toBe(ref);
        // after the algorithm: the whole first two layers are solved
        const end = I.canon(C.applyAll(start, toks));
        const pair = end.filter(p => p.home[0] === 1 && p.home[2] === 1 && p.home[1] <= 0);
        expect(pair.every(p => C.eq(p.pos, p.home) && C.eq(p.ori[0], [1, 0, 0]) && C.eq(p.ori[1], [0, 1, 0])), alg).toBe(true);
        expect(I.f2lIntact(end), alg).toBe(true);
      }
    });
  }

  it('gives every case a name, recognition notes and a course that ends with the pair in the slot', () => {
    for (const n of numbers) {
      const cc = I.canon(I.stateOf(CASES[n][0]));
      expect(I.name(cc).corner.length).toBeGreaterThan(5);
      expect(I.recognition(cc).length).toBeGreaterThanOrEqual(3);
      for (const alg of CASES[n]) {
        const rows = I.course(n, alg, keys);
        expect(rows[rows.length - 1].text, `${n}: ${alg}`).toMatch(/do slotu/);
        expect(rows[rows.length - 1].to).toBe(C.parseAlg(alg).length);
      }
    }
  });
});
