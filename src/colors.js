// Sticker colours (sRGB) shared by the 3D view and the chart-style thumbnails.
// Standard scheme as on the GAN chart: white cross on D, yellow U, blue front, red right.
export const FACE_HEX = { U: '#ffd500', D: '#f6f6f2', F: '#1656d8', B: '#0f9f49', R: '#d92a26', L: '#ff7b00' };
export const LL_HEX = '#afb5be'; // last layer is grey: it does not matter in F2L
export const DIM_HEX = '#c6cad0'; // other F2L pieces fade towards this while the pair is highlighted
export const BODY_HEX = '#15171b';

// Mix two sRGB hex colours (mixing happens in sRGB, like the original single-file page).
export function mixHex(a, b, t) {
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const x = rgb(a), y = rgb(b);
  return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('');
}

export const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
