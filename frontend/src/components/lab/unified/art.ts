/**
 * EXPERIMENT (kitten lab, unified engine): the room's own paintings as bitmaps.
 *
 * Each piece is cut from the SVG the page already renders (the kitten, the toys, the box's front),
 * with the backdrop's filters, and drawn once into a canvas at `scale` pixels per unit. Nothing is
 * downloaded and nothing is redrawn through the filters again, so the gouache costs its paint once.
 */
import { LEGS } from '@/components/landing/roomArt.web';
import { HIND, type Bone, type CatArt, type Sprite } from './cat';

const NS = 'http://www.w3.org/2000/svg';
const FUR = '#2A1C17';
const FUR_FAR = '#1C130F';
const HIGHLIGHT = '#7A665C';

type Box = { x: number; y: number; w: number; h: number };

/** Measures markup (in the given defs' world) by rendering it, unseen. */
function measurer(defs: string) {
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('style', 'position:absolute;left:-10000px;top:0;width:10px;height:10px;visibility:hidden;overflow:visible');
  svg.innerHTML = defs;
  document.body.appendChild(svg);
  return {
    box(markup: string): Box {
      const g = document.createElementNS(NS, 'g');
      g.innerHTML = markup;
      svg.appendChild(g);
      const b = g.getBBox();
      g.remove();
      return { x: b.x, y: b.y, w: b.width, h: b.height };
    },
    done: () => svg.remove(),
  };
}

/** Paints markup into a bitmap: `box` (padded for the filters' reach) at `scale` px per unit. */
async function paint(defs: string, markup: string, box: Box, scale: number): Promise<Sprite> {
  const pad = Math.max(box.w, box.h) * 0.14 + 6;
  const b = { x: box.x - pad, y: box.y - pad, w: box.w + pad * 2, h: box.h + pad * 2 };
  const W = Math.ceil(b.w * scale);
  const H = Math.ceil(b.h * scale);
  const src = `<svg xmlns="${NS}" width="${W}" height="${H}" viewBox="${b.x} ${b.y} ${b.w} ${b.h}">${defs}${markup}</svg>`;
  const img = new Image();
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(src)}`;
  await img.decode();
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  c.getContext('2d')!.drawImage(img, 0, 0, W, H);
  return { img: c, x: b.x, y: b.y, w: b.w, h: b.h };
}

const html = (el: Element | null | undefined) => (el ? el.outerHTML : '');
const without = (el: Element, ...sel: string[]) => {
  const c = el.cloneNode(true) as Element;
  c.removeAttribute('transform');
  c.removeAttribute('opacity');
  sel.forEach((s) => c.querySelectorAll(s).forEach((n) => n.remove()));
  return c.outerHTML;
};
const shown = (el: Element | null) => {
  if (!el) return '';
  const c = el.cloneNode(true) as Element;
  c.removeAttribute('opacity');
  return c.outerHTML;
};

/** A capsule through kt-fur, along +x from the origin: one hind-leg bone, painted like a foreleg's. */
function capsule(l: number, w0: number, w1: number, color: string, light: boolean, paw?: number) {
  const r0 = w0 / 2;
  const r1 = w1 / 2;
  const toe = paw
    ? `<ellipse cx="${l + paw * 0.35}" cy="${-1}" rx="${paw}" ry="${paw * 0.62}"/><circle cx="${l + paw * 1.05}" cy="${-paw * 0.25}" r="${paw * 0.38}"/><circle cx="${l + paw * 1.1}" cy="${paw * 0.32}" r="${paw * 0.36}"/>`
    : '';
  const hi = light ? `<path filter="url(#kt-drybrush)" fill="none" stroke="${HIGHLIGHT}" stroke-width="4" stroke-linecap="round" opacity="0.5" d="M${r0 * 0.6} ${-r0 * 0.55}L${l - r1 * 0.6} ${-r1 * 0.5}"/>` : '';
  return `<g filter="url(#kt-fur)" fill="${color}"><circle cx="0" cy="0" r="${r0}"/><circle cx="${l}" cy="0" r="${r1}"/><path d="M0 ${-r0}L${l} ${-r1}L${l} ${r1}L0 ${r0}Z"/>${toe}</g>${hi}`;
}

/** Her pieces, cut from the kitten SVG on the page (`still`, hidden in this engine). */
export async function catArt(still: SVGSVGElement, defs: string, scale: number): Promise<CatArt> {
  const q = (s: string) => still.querySelector(s) as Element;
  const m = measurer(defs);
  const parts: Record<string, string> = {
    body: without(q('.k-body'), '.k-loaf'),
    loaf: shown(q('.k-loaf')),
    tail: without(q('.k-tail')),
    head: without(q('.k-head'), '.k-eyes', '.k-happy', '.k-sleep'),
    eyes: without(q('.k-eyes'), '.k-pupils'),
    pupils: html(q('.k-pupils')),
    happy: shown(q('.k-happy')),
    sleep: shown(q('.k-sleep')),
    pads: shown(q('.k-pads')),
  };
  // Foreleg bones in the pose they're painted in (the fold is a transform on the group around them).
  const seg = (side: 'near' | 'far', which: 0 | 1 | 2) => {
    const root = q(`.k-${side}`);
    const g = which === 0 ? root.children[0] : which === 1 ? q(`.k-${side}-fore`).children[0] : q(`.k-${side}-paw`).children[0];
    const c = g.cloneNode(true) as Element;
    c.querySelectorAll('.k-pads').forEach((n) => n.remove());
    return c.innerHTML;
  };
  for (const side of ['near', 'far'] as const) for (const i of [0, 1, 2] as const) parts[`${side}Fore${i}`] = seg(side, i);
  for (const side of ['near', 'far'] as const) {
    const h = HIND[side];
    const color = side === 'near' ? FUR : FUR_FAR;
    const light = side === 'near';
    parts[`${side}Hind0`] = capsule(h.lens[0], h.widths[0], h.widths[1] + 2, color, light);
    parts[`${side}Hind1`] = capsule(h.lens[1], h.widths[1], h.widths[2], color, light);
    parts[`${side}Hind2`] = capsule(h.lens[2], h.widths[2], h.widths[2] - 2, color, false, side === 'near' ? 11 : 9);
  }
  const boxes = Object.fromEntries(Object.entries(parts).map(([k, v]) => [k, m.box(v)]));
  m.done();
  const sprites = Object.fromEntries(await Promise.all(Object.entries(parts).map(async ([k, v]) => [k, await paint(defs, v, boxes[k], scale)] as const)));
  const fore = (side: 'near' | 'far') => {
    const g = LEGS[side];
    return [
      { sprite: sprites[`${side}Fore0`], pivot: g.S, angle0: g.drawn[0] },
      { sprite: sprites[`${side}Fore1`], pivot: g.E, angle0: g.drawn[1] },
      { sprite: sprites[`${side}Fore2`], pivot: g.W, angle0: g.drawn[2] },
    ] as [Bone, Bone, Bone];
  };
  const hind = (side: 'near' | 'far') =>
    [0, 1, 2].map((i) => ({ sprite: sprites[`${side}Hind${i}`], pivot: [0, 0], angle0: 0 })) as [Bone, Bone, Bone];
  return {
    body: sprites.body,
    loaf: sprites.loaf,
    tail: sprites.tail,
    head: sprites.head,
    eyes: sprites.eyes,
    pupils: sprites.pupils,
    happy: sprites.happy,
    sleep: sprites.sleep,
    pads: sprites.pads,
    fore: { near: fore('near'), far: fore('far') },
    hind: { near: hind('near'), far: hind('far') },
  };
}

/** A toy (or the box's front) from its layer's SVG, in that SVG's own units; `skip` leaves pieces out. */
export async function layerArt(svg: SVGSVGElement, defs: string, scale: number, pick?: string, skip?: string): Promise<{ sprite: Sprite; vb: Box }> {
  const [x, y, w, h] = (svg.getAttribute('viewBox') ?? '0 0 1 1').split(/\s+/).map(Number);
  let markup: string;
  if (pick) markup = html(svg.querySelector(pick));
  else {
    const c = svg.cloneNode(true) as Element;
    if (skip) c.querySelectorAll(skip).forEach((n) => n.remove());
    markup = c.innerHTML;
  }
  const m = measurer(defs);
  const box = m.box(markup);
  m.done();
  return { sprite: await paint(defs, markup, box, scale), vb: { x, y, w, h } };
}
