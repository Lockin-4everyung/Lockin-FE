// Generates the adaptive icon, splash and notification PNGs from the N6 logo. Run: node scripts/icons.mjs
// assets/images/icon.png is the approved 1024 px export of the logo, copied as is.
import { Resvg } from '@resvg/resvg-js';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const out = join(dirname(fileURLToPath(import.meta.url)), '..', 'assets', 'images');
const gradient = '<linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1F74D6"/><stop offset="1" stop-color="#0A5FC2"/></linearGradient>';
// The two white blocks of N6, drawn on a 100-unit canvas.
const glyph = fill =>
  `<rect x="28" y="24" width="18" height="52" rx="9" fill="${fill}"/><rect x="52" y="58" width="20" height="18" rx="8" fill="${fill}"/>`;
const tile = `<rect width="100" height="100" rx="22.4" fill="url(#g)"/>${glyph('#fff')}`;

function svg(size, body) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}"><defs>${gradient}</defs>${body}</svg>`;
}

// Draws the 100-unit artwork centred on the canvas at the given scale.
function centred(size, scale, body) {
  const offset = size / 2 - 50 * scale;
  return `<g transform="translate(${offset} ${offset}) scale(${scale})">${body}</g>`;
}

function render(name, source, width) {
  const png = new Resvg(source, { fitTo: { mode: 'width', value: width } }).render().asPng();
  writeFileSync(join(out, name), png);
}

mkdirSync(out, { recursive: true });
// Adaptive icon layers on the 108dp canvas. At 0.72 the blocks keep their size relative to the 72dp
// visible area, and their corners stay about 25dp from the centre, inside the 33dp safe circle.
render('adaptive-background.png', svg(108, '<rect width="108" height="108" fill="url(#g)"/>'), 1024);
render('adaptive-foreground.png', svg(108, centred(108, 0.72, glyph('#fff'))), 1024);
render('adaptive-monochrome.png', svg(108, centred(108, 0.72, glyph('#000'))), 1024);
// Notification small icon: white silhouette on a 24dp grid with a 2dp margin.
render('notification-icon.png', svg(24, centred(24, 20 / 52, glyph('#fff'))), 96);
// Android 12+ masks the splash icon with a circle two thirds of its width, so the tile stays inside it.
render('splash-icon.png', svg(100, centred(100, 0.52, tile)), 1024);
