import { readFileSync } from 'node:fs';
import opentype from 'opentype.js';

const loadFont = (style) => {
  const file = readFileSync(new URL(`../assets/fonts/GoogleSansFlex-${style}.ttf`, import.meta.url));
  return opentype.parse(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength));
};
const FONTS = { display: loadFont('Display'), title: loadFont('Title'), body: loadFont('Body') };

const round = (n) => Math.round(n * 10) / 10;

export const textWidth = (value, size, style = 'body') => FONTS[style].getAdvanceWidth(value, size);

/** Text as outlines: GitHub serves README images without web fonts. */
export function text(value, { x, y, size, fill, style = 'body', anchor = 'start' }) {
  const width = textWidth(value, size, style);
  const left = anchor === 'middle' ? x - width / 2 : anchor === 'end' ? x - width : x;
  return `<path fill="${fill}" d="${FONTS[style].getPath(value, left, y, size).toPathData(1)}"/>`;
}

/** Drops characters the bundled fonts cannot draw, such as emoji in a pull request title. */
export const drawable = (value) =>
  [...value].filter((c) => FONTS.body.charToGlyphIndex(c) !== 0).join('').replace(/\s+/g, ' ').trim();

export function wrap(value, size, maxWidth, style = 'body') {
  const lines = [];
  for (const word of value.split(/\s+/)) {
    const candidate = lines.length ? `${lines.at(-1)} ${word}` : word;
    if (lines.length && textWidth(candidate, size, style) <= maxWidth) lines[lines.length - 1] = candidate;
    else lines.push(word);
  }
  return lines;
}

/** Wraps to at most `limit` lines and ends a cut text with an ellipsis. */
export function clamp(value, size, maxWidth, limit, style = 'body') {
  const lines = wrap(value, size, maxWidth, style);
  const kept = lines.slice(0, limit).map((line) => fit(line, size, maxWidth, style));
  if (lines.length > limit && !kept[limit - 1].endsWith('…')) kept[limit - 1] = fit(`${kept[limit - 1]}…`, size, maxWidth, style);
  return kept;
}

function fit(line, size, maxWidth, style) {
  if (textWidth(line, size, style) <= maxWidth) return line;
  let cut = line.replace(/…$/, '');
  while (cut && textWidth(`${cut}…`, size, style) > maxWidth) cut = cut.slice(0, -1);
  return `${cut.trimEnd()}…`;
}

export function paragraph(value, { x, y, size, fill, width, lineHeight = 1.3, style = 'body' }) {
  return wrap(value, size, width, style)
    .map((line, i) => text(line, { x, y: y + i * size * lineHeight, size, fill, style }))
    .join('');
}

/**
 * The Material 3 Expressive "cookie": a circle with `sides` soft scallops,
 * drawn as a closed Catmull-Rom spline.
 */
export function cookie(cx, cy, radius, sides, depth = 0.05, rotation = -Math.PI / 2) {
  const count = sides * 8;
  const points = Array.from({ length: count }, (_, i) => {
    const angle = (i / count) * Math.PI * 2;
    const r = radius * (1 - depth + depth * Math.cos(angle * sides));
    return [cx + r * Math.cos(angle + rotation), cy + r * Math.sin(angle + rotation)];
  });
  const at = (i) => points[(i + count) % count];
  let d = `M${round(points[0][0])} ${round(points[0][1])}`;
  for (let i = 0; i < count; i++) {
    const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    d += `C${round(p1[0] + (p2[0] - p0[0]) / 6)} ${round(p1[1] + (p2[1] - p0[1]) / 6)} `
      + `${round(p2[0] - (p3[0] - p1[0]) / 6)} ${round(p2[1] - (p3[1] - p1[1]) / 6)} ${round(p2[0])} ${round(p2[1])}`;
  }
  return `${d}Z`;
}

/** Rectangle with one radius per corner: top left, top right, bottom right, bottom left. */
export function rect(x, y, width, height, radii) {
  const [tl, tr, br, bl] = Array.isArray(radii) ? radii : [radii, radii, radii, radii];
  return `M${x + tl} ${y}H${x + width - tr}a${tr} ${tr} 0 0 1 ${tr} ${tr}V${y + height - br}a${br} ${br} 0 0 1 ${-br} ${br}`
    + `H${x + bl}a${bl} ${bl} 0 0 1 ${-bl} ${-bl}V${y + tl}a${tl} ${tl} 0 0 1 ${tl} ${-tl}Z`;
}

export const escapeXml = (value) => value.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

// Entrances play once and end on the drawn state, so a viewer that ignores CSS
// still shows the finished card.
const MOTION = `<style>
@keyframes grow{from{transform:scale(0)}}
@keyframes turn{from{transform:rotate(-70deg) scale(.72)}}
.grow,.turn{transform-box:fill-box;animation:.75s cubic-bezier(.34,1.45,.5,1) backwards}
.grow{transform-origin:50% 100%;animation-name:grow}
.turn{transform-origin:50% 50%;animation-name:turn;animation-duration:1.1s}
@media (prefers-reduced-motion:reduce){.grow,.turn{animation:none}}
</style>`;

export function svg(width, height, label, body) {
  const name = escapeXml(label);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${name}">`
    + `<title>${name}</title>${body.includes('class="') ? MOTION : ''}${body}</svg>\n`;
}
