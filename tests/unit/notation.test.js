import { describe, it, expect } from 'vitest';
import * as C from '../../src/cube/core.js';
import * as I from '../../src/cube/f2l.js';
import CASES from '../../src/data/cases.js';

const same = (a, b) => a.every(p => {
  const q = b.find(x => C.eq(x.home, p.home));
  return C.eq(p.pos, q.pos) && p.ori.every((v, i) => C.eq(v, q.ori[i]));
});
const sameIgnoringCentres = (a, b) => a.every(p => {
  if (Math.abs(p.home[0]) + Math.abs(p.home[1]) + Math.abs(p.home[2]) === 1) return true;
  const q = b.find(x => C.eq(x.home, p.home));
  return C.eq(p.pos, q.pos) && p.ori.every((v, i) => C.eq(v, q.ori[i]));
});

describe('notation parser', () => {
  it('keeps the chart groups and the original spelling of every move', () => {
    const t = C.parseAlg("y' (R U' U') (R'2 U') (R2 U' R')");
    expect(t.map(x => x.text)).toEqual(["y'", 'R', "U'", "U'", "R'2", "U'", 'R2', "U'", "R'"]);
    expect(t.map(x => x.g)).toEqual([0, 1, 1, 1, 2, 2, 3, 3, 3]);
    expect(t.find(x => x.text === "R'2").q).toBe(-2);
  });

  it('repeats a group written as (…)2', () => {
    const t = C.parseAlg("(R U R' U')2 (R U R')");
    expect(t.map(x => x.text).join(' ')).toBe("R U R' U' R U R' U' R U R'");
    expect(new Set(t.map(x => x.g)).size).toBe(3);
  });

  it('puts every cube rotation in a group of its own', () => {
    const t = C.parseAlg("y F R U2 R' F'");
    expect(t.map(x => x.g)).toEqual([0, 1, 1, 1, 1, 1]);
  });

  it('reads wide moves, slices and the Rw spelling', () => {
    expect(C.parseAlg("(l U) (r U' r' U') l'").map(x => x.base).join('')).toBe('lUrUrUl');
    expect(C.parseAlg('Rw M E S').map(x => x.base)).toEqual(['r', 'M', 'E', 'S']);
  });

  it('rejects unknown moves', () => {
    expect(() => C.parseAlg('R Q')).toThrow();
  });
});

describe('cube model', () => {
  it('four quarter turns of any move give the starting cube back', () => {
    for (const base of Object.keys(C.MOVES)) {
      const c = C.applyAll(C.solved(), C.parseAlg(`${base} ${base} ${base} ${base}`));
      expect(same(c, C.solved()), base).toBe(true);
    }
  });

  it('a sequence followed by its inverse gives the starting cube back', () => {
    for (const algs of Object.values(CASES)) for (const a of algs) {
      const t = C.parseAlg(a);
      expect(same(C.applyAll(C.applyAll(C.solved(), t), C.invert(t)), C.solved()), a).toBe(true);
    }
  });

  it('R moves the front-right column up and U moves the front row left', () => {
    const r = C.applyAll(C.solved(), C.parseAlg('R'));
    expect(C.sticker(r, [1, 1, 1], [0, 1, 0]).face).toBe('F');
    const u = C.applyAll(C.solved(), C.parseAlg('U'));
    expect(C.sticker(u, [-1, 1, 1], [0, 0, 1]).face).toBe('R');
  });

  it('derotate keeps the effect of every chart algorithm without rotations or wide moves', () => {
    for (const algs of Object.values(CASES)) for (const a of algs) {
      const t = C.parseAlg(a), d = C.simplify(C.derotate(t));
      expect(d.every(x => 'URFDLB'.includes(x.base)), a).toBe(true);
      expect(sameIgnoringCentres(I.canon(C.applyAll(C.solved(), t)), C.applyAll(C.solved(), d)), a).toBe(true);
    }
  });

  it('simplify merges turns of the same face', () => {
    expect(C.simplify(C.parseAlg("U' U' R R' F F2")).map(C.tokText).join(' ')).toBe("U2 F'");
  });
});
