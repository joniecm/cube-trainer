// Chart-style picture of a case: top, front and right faces in an oblique view, like the GAN chart.
import { sticker } from './cube/core.js';
import { FACE_HEX, LL_HEX, BODY_HEX, esc } from './colors.js';

export function thumbSVG(cube, label) {
  const s = 90, d = s * 0.42, dx = d * 0.82, dy = -d * 0.62, ox = 3, oy = 3 - dy;
  const col = (pos, n) => {
    const st = sticker(cube, pos, n);
    return !st ? BODY_HEX : st.home[1] === 1 ? LL_HEX : FACE_HEX[st.face];
  };
  const pt = p => p.map(x => x.toFixed(1)).join(',');
  let out = `<polygon points="${pt([ox, oy])} ${pt([ox + s, oy])} ${pt([ox + s + dx, oy + dy])} ${pt([ox + dx, oy + dy])}" fill="${BODY_HEX}"/>`
    + `<rect x="${ox}" y="${oy}" width="${s}" height="${s}" fill="${BODY_HEX}"/>`
    + `<polygon points="${pt([ox + s, oy])} ${pt([ox + s + dx, oy + dy])} ${pt([ox + s + dx, oy + s + dy])} ${pt([ox + s, oy + s])}" fill="${BODY_HEX}"/>`;
  const quad = (O, A, B, c, r, fill) => {
    const g = 0.07, at = (u, v) => [O[0] + A[0] * u + B[0] * v, O[1] + A[1] * u + B[1] * v];
    const u0 = (c + g) / 3, u1 = (c + 1 - g) / 3, v0 = (r + g) / 3, v1 = (r + 1 - g) / 3;
    out += `<polygon points="${pt(at(u0, v0))} ${pt(at(u1, v0))} ${pt(at(u1, v1))} ${pt(at(u0, v1))}" fill="${fill}"/>`;
  };
  for (let c = 0; c < 3; c++) for (let r = 0; r < 3; r++) {
    quad([ox, oy], [s, 0], [0, s], c, r, col([c - 1, 1 - r, 1], [0, 0, 1]));
    quad([ox + dx, oy + dy], [s, 0], [-dx, -dy], c, r, col([c - 1, 1, r - 1], [0, 1, 0]));
    quad([ox + s, oy], [dx, dy], [0, s], c, r, col([1, 1 - r, 1 - c], [1, 0, 0]));
  }
  return `<svg viewBox="0 0 ${(ox * 2 + s + dx).toFixed(0)} ${(oy + s + 3).toFixed(0)}" role="img" aria-label="${esc(label)}">${out}</svg>`;
}
