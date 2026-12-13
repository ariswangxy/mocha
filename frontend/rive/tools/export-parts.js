/* global __dirname, Buffer -- Node scripts */
// Renders each painted part of the room's kitten (with its gouache filters) to a transparent PNG
// at 2x kitten units, cropped to its paint, and records where each crop sits in parts.json.
// Needs the web app running (npm run web) and Playwright: node export-parts.js [url]
const { chromium } = require(process.env.PLAYWRIGHT ?? 'playwright');
const fs = require('fs');
const path = require('path');
const URL = process.argv[2] ?? 'http://localhost:8081/';
const OUT = path.join(__dirname, '..', 'kitten', 'art');
const VB = { x: 20, y: 60, w: 700, h: 420 }; const S = 2;
/**
 * Her forelegs' joints, in kitten units: shoulder, elbow, wrist, toe tip. Repainted at a kitten's
 * proportions (the room's leg is a long stretched reach) and drawn straight, pointing where the
 * room's leg reaches, so the rig can fold them.
 */
const along = (p, deg, l) => [+(p[0] + Math.cos((deg * Math.PI) / 180) * l).toFixed(1), +(p[1] + Math.sin((deg * Math.PI) / 180) * l).toFixed(1)];
const LEG = (() => {
  const S = [446, 326], E = along(S, 27, 44), W = along(E, 29, 46), T = along(W, 20, 30);
  const fS = [430, 316], fE = along(fS, 27, 42), fW = along(fE, 29, 44), fT = along(fW, 22, 26);
  return { near: { S, E, W, T }, far: { S: fS, E: fE, W: fW, T: fT } };
})();

/**
 * Her forelegs as pieces so they can fold: upper arm, forearm and paw, each with a round end so a
 * bent joint stays round. Same paint as the room: fur through kt-fur, a dry-brush highlight along
 * the top, rose pads in gouache.
 */
function forelegs() {
  const fur = '#2A1C17', far = '#1C130F', hi = '#7A665C', pad = '#C98676';
  const seg = (a, b, w, color, light) => {
    const d = [b[0] - a[0], b[1] - a[1]], l = Math.hypot(...d), u = [d[0] / l, d[1] / l], n = [u[1], -u[0]];
    const at = (p, along, up) => `${(p[0] + u[0] * along + n[0] * up).toFixed(1)} ${(p[1] + u[1] * along + n[1] * up).toFixed(1)}`;
    // filled, not stroked: a filter's region is the shape's bounding box, which leaves out a stroke's
    // width, so a stroked segment comes out with its round ends sliced off
    const r = w / 2, c = (p) => `<circle cx="${p[0]}" cy="${p[1]}" r="${r}"/>`;
    const stroke = `<g filter="url(#kt-fur)" fill="${color}">${c(a)}${c(b)}<path d="M${at(a, 0, r)}L${at(b, 0, r)}L${at(b, 0, -r)}L${at(a, 0, -r)}Z"/></g>`;
    const brush = light ? `<path filter="url(#kt-drybrush)" fill="none" stroke="${hi}" stroke-width="4" stroke-linecap="round" opacity="0.55" d="M${at(a, w * 0.25, w * 0.27)}L${at(b, -w * 0.2, w * 0.24)}"/>` : '';
    return stroke + brush;
  };
  const { S, E, W } = LEG.near, { S: fS, E: fE, W: fW } = LEG.far;
  // the paw as the room paints it (an oval, three toes, rose pads), moved onto this wrist
  const P = along(W, 20, 15), toe = (dx, dy, r) => `<circle cx="${(P[0] + dx).toFixed(1)}" cy="${(P[1] + dy).toFixed(1)}" r="${r}"/>`;
  const fP = along(fW, 22, 13);
  const pawFur = `<g filter="url(#kt-fur)" fill="${fur}"><circle cx="${W[0]}" cy="${W[1]}" r="12"/><ellipse cx="${P[0]}" cy="${P[1]}" rx="16" ry="11" transform="rotate(20 ${P[0]} ${P[1]})"/>${toe(12, -6, 5.5)}${toe(15, 3, 5.5)}${toe(11, 11, 5)}</g>`;
  return {
    nearUpper: seg(S, E, 31, fur, true),
    nearFore: seg(E, W, 25, fur, true),
    nearPaw: pawFur
      + `<g filter="url(#kt-gouache)" fill="${pad}" opacity="0.85"><ellipse cx="${P[0] + 1}" cy="${P[1] + 4}" rx="5.5" ry="4" transform="rotate(20 ${P[0] + 1} ${P[1] + 4})"/>${toe(11, -4, 2.2)}${toe(14, 3, 2.2)}${toe(10, 9, 2)}</g>`,
    // the same paw from above, no pads: what shows once it's folded back under her to sleep
    nearPawTop: pawFur,
    farUpper: seg(fS, fE, 25, far, false),
    farFore: seg(fE, fW, 21, far, false),
    farPaw: `<g filter="url(#kt-fur)" fill="${far}"><circle cx="${fW[0]}" cy="${fW[1]}" r="10"/><ellipse cx="${fP[0]}" cy="${fP[1]}" rx="13" ry="8.5" transform="rotate(22 ${fP[0]} ${fP[1]})"/></g>`,
  };
}

/**
 * Her underside asleep, as a loaf: back feet and forelegs tucked away, a plump rounded belly
 * resting on the cushion and a soft bulge under her chin where the folded paws are. Drawn into the
 * body, under the head, in kitten units.
 */
const LOAF = '<g filter="url(#kt-fur)" fill="#2A1C17"><path d="M238 252C234 284 244 304 266 312C300 318 340 322 378 330C416 338 450 348 482 350C506 351 522 342 520 328C518 314 506 306 490 302L300 286Z"/></g>'
  + '<g filter="url(#kt-drybrush)" fill="none" stroke="#7A665C" stroke-linecap="round" opacity="0.45"><path stroke-width="4" d="M470 336C484 340 498 340 508 334"/></g>'
  + '<g filter="url(#kt-pencil)" fill="none" stroke="#56423A" stroke-width="1.4" stroke-linecap="round" opacity="0.9"><path d="M452 342C468 348 492 350 510 342"/><path d="M262 304C272 310 286 312 298 313"/></g>';

(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
  await p.goto(URL); await p.waitForSelector('.room-kitten svg'); await p.waitForTimeout(1500);
  const src = await p.evaluate(() => {
    const bd = document.querySelector('.room-backdrop');
    const defs = [...bd.querySelectorAll('filter, clipPath')].map((e) => e.outerHTML).join('');
    const kit = document.querySelector('.room-kitten svg').cloneNode(true);
    kit.querySelectorAll('[style]').forEach((e) => e.removeAttribute('style'));
    kit.querySelectorAll('[transform]').forEach((e) => { if (!e.getAttribute('transform').startsWith('rotate(')) e.removeAttribute('transform'); });
    const cushion = [...bd.querySelectorAll('g[transform]')].find((g) => g.getAttribute('transform').includes('621.45'));
    const mouse = document.querySelectorAll('.room-toy svg')[1];
    return { defs, kit: kit.innerHTML, cushion: cushion ? cushion.innerHTML : '', mouse: mouse.innerHTML, mouseVb: mouse.getAttribute('viewBox') };
  });
  // the part to show, and what inside the kitten to hide for it
  const parts = {
    tail: { show: '.k-tail' },
    // her far foreleg is painted into the body; it is drawn again below as its own pieces
    body: { show: '.k-body', hide: [':scope > g:first-of-type > path:nth-of-type(2)', ':scope > g:first-of-type > ellipse'] },
    // the same body asleep (without the back feet's toe lines, which the loaf covers)
    bodyLoaf: { show: '.k-body', hide: [':scope > g:first-of-type > path:nth-of-type(2)', ':scope > g:first-of-type > ellipse', ':scope > g:nth-of-type(4) > path:first-child'], add: LOAF },
    head: { show: '.k-head', hide: ['.k-eyes', '.k-happy', '.k-sleep'] },
    eyes: { show: '.k-eyes', hide: ['.k-pupils'] }, pupils: { show: '.k-pupils' },
    happy: { show: '.k-happy' }, sleep: { show: '.k-sleep' }, z: { show: '.k-z' },
  };
  const meta = {};
  const page = await b.newPage({ viewport: { width: VB.w * S, height: VB.h * S } });
  const shot = async (name, inner) => {
    await page.setContent(`<html><body style="margin:0;background:transparent"><svg xmlns="http://www.w3.org/2000/svg" width="${VB.w * S}" height="${VB.h * S}" viewBox="${VB.x} ${VB.y} ${VB.w} ${VB.h}" overflow="hidden"><defs>${src.defs}</defs>${inner}</svg></body></html>`);
    await page.waitForTimeout(150);
    const buf = await page.screenshot({ omitBackground: true });
    const r = await page.evaluate(async (b64) => {
      const img = new Image(); img.src = 'data:image/png;base64,' + b64; await img.decode();
      const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const g = c.getContext('2d'); g.drawImage(img, 0, 0);
      const d = g.getImageData(0, 0, c.width, c.height).data; let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
      for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3] > 3) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      x0 = Math.max(0, x0 - 2); y0 = Math.max(0, y0 - 2); x1 = Math.min(c.width - 1, x1 + 2); y1 = Math.min(c.height - 1, y1 + 2);
      const w = x1 - x0 + 1, h = y1 - y0 + 1; const o = document.createElement('canvas'); o.width = w; o.height = h; o.getContext('2d').drawImage(c, x0, y0, w, h, 0, 0, w, h);
      return { x0, y0, w, h, png: o.toDataURL('image/png').split(',')[1] };
    }, buf.toString('base64'));
    fs.writeFileSync(`${OUT}/${name}.png`, Buffer.from(r.png, 'base64'));
    meta[name] = { x0: r.x0, y0: r.y0, w: r.w, h: r.h, cx: r.x0 + r.w / 2, cy: r.y0 + r.h / 2 };
    console.log(name, meta[name]);
  };
  for (const [name, { show, hide = [], add = '' }] of Object.entries(parts)) {
    const inner = await p.evaluate(({ kit, show, hide, add }) => {
      const g = document.createElementNS('http://www.w3.org/2000/svg', 'g'); g.innerHTML = kit;
      const target = g.querySelector(show); hide.forEach((h) => target.querySelectorAll(h).forEach((e) => e.remove()));
      target.insertAdjacentHTML('beforeend', add);
      target.removeAttribute('opacity'); target.querySelectorAll('.k-eyes,.k-happy,.k-sleep,.k-z').forEach((e) => e.removeAttribute('opacity'));
      return target.outerHTML;
    }, { kit: src.kit, show, hide, add });
    await shot(name, inner);
  }
  for (const [name, inner] of Object.entries(forelegs())) await shot(name, inner);
  await shot('cushion', src.cushion);
  // the toy mouse, placed where it sits by her paw (its home rect in kitten units: 560,400 136x58)
  await shot('mouse', `<svg x="560" y="400" width="136" height="58" viewBox="${src.mouseVb}" overflow="visible">${src.mouse}</svg>`);
  fs.writeFileSync(path.join(__dirname, 'parts.json'), JSON.stringify({ vb: VB, scale: S, legs: LEG, parts: meta }, null, 1));
  await b.close();
})();
