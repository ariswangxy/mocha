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
    tail: { show: '.k-tail' }, body: { show: '.k-body' }, paw: { show: '.k-paw' },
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
  for (const [name, { show, hide = [] }] of Object.entries(parts)) {
    const inner = await p.evaluate(({ kit, show, hide }) => {
      const g = document.createElementNS('http://www.w3.org/2000/svg', 'g'); g.innerHTML = kit;
      const target = g.querySelector(show); hide.forEach((h) => target.querySelectorAll(h).forEach((e) => e.remove()));
      target.removeAttribute('opacity'); target.querySelectorAll('.k-eyes,.k-happy,.k-sleep,.k-z').forEach((e) => e.removeAttribute('opacity'));
      return target.outerHTML;
    }, { kit: src.kit, show, hide });
    await shot(name, inner);
  }
  await shot('cushion', src.cushion);
  // the toy mouse, placed where it sits by her paw (its home rect in kitten units: 560,400 136x58)
  await shot('mouse', `<svg x="560" y="400" width="136" height="58" viewBox="${src.mouseVb}" overflow="visible">${src.mouse}</svg>`);
  fs.writeFileSync(path.join(__dirname, 'parts.json'), JSON.stringify({ vb: VB, scale: S, parts: meta }, null, 1));
  await b.close();
})();
