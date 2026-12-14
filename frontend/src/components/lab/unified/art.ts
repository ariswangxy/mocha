/**
 * EXPERIMENT (kitten lab, unified engine): the room's own paintings as bitmaps.
 *
 * Each piece is cut from the SVG the page already renders (the kitten, the toys, the box's front),
 * with the backdrop's filters, and drawn once into a canvas at `scale` pixels per unit. Nothing is
 * downloaded and nothing is redrawn through the filters again, so the gouache costs its paint once.
 *
 * Her painting is cut along its own seams: torso, the haunches (her thighs), the folded toes, the
 * ears (fur behind the face, the pink inside them over it, as painted). The few pieces it never
 * shows (shins, hocks, back paws) are painted here the way her forelegs are: her fur colours
 * through kt-fur, a drybrush highlight on the near side, kt-pencil toe lines.
 */
import { LEGS } from '@/components/landing/roomArt.web';
import { HIND, THIGH_DRAWN, type Bone, type CatArt, type Sprite } from './cat';

const NS = 'http://www.w3.org/2000/svg';
const FUR = '#2A1C17';
const FUR_FAR = '#1C130F';
const FUR_LIGHT = '#56423A';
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
/** A group with only some of its children (by index), its own filter and paint kept. */
const keep = (g: Element, ...idx: number[]) => {
  const c = g.cloneNode(false) as Element;
  c.removeAttribute('class');
  idx.forEach((i) => g.children[i] && c.appendChild(g.children[i].cloneNode(true)));
  return c.outerHTML;
};
/** One subpath (by index) of a group's path, with the group's stroke and filter. */
const subpath = (g: Element, pathIdx: number, sub: number) => {
  const c = g.cloneNode(false) as Element;
  const p = g.children[pathIdx].cloneNode(true) as Element;
  const parts = (p.getAttribute('d') ?? '').split(/(?=M)/);
  p.setAttribute('d', parts[sub] ?? '');
  c.appendChild(p);
  return c.outerHTML;
};

/** The shin, knee to hock along +x: round at the knee, the calf full behind it (+y), slim at the hock. */
function shin(l: number, r0: number, r1: number, color: string, light: boolean) {
  const calf = r0 * 1.25;
  const d = `M0 ${-r0}C${l * 0.45} ${-r0 * 0.8} ${l * 0.8} ${-r1 * 1.1} ${l} ${-r1}C${l + r1 * 1.3} ${-r1} ${l + r1 * 1.3} ${r1} ${l} ${r1}C${l * 0.72} ${r1 * 1.3} ${l * 0.45} ${calf} ${l * 0.22} ${calf}C${-r0 * 0.3} ${calf * 0.95} ${-r0 * 1.05} ${r0 * 0.6} ${-r0} ${-r0 * 0.1}C${-r0 * 0.95} ${-r0 * 0.7} ${-r0 * 0.5} ${-r0} 0 ${-r0}Z`;
  const hi = light ? `<path filter="url(#kt-drybrush)" fill="none" stroke="${HIGHLIGHT}" stroke-width="4" stroke-linecap="round" opacity="0.5" d="M${l * 0.12} ${calf * 0.6}C${l * 0.3} ${calf * 0.75} ${l * 0.55} ${calf * 0.55} ${l * 0.78} ${r1 * 0.9}"/>` : '';
  return `<g filter="url(#kt-fur)" fill="${color}"><path d="${d}"/></g>${hi}`;
}
/** The hock, along +x to the heel of the paw: slender, with the point of the heel behind (+y). */
function hock(l: number, r: number, color: string) {
  const d = `M0 ${-r}L${l} ${-r * 0.9}C${l + r * 1.2} ${-r * 0.9} ${l + r * 1.2} ${r * 0.9} ${l} ${r * 0.9}L${r} ${r}C${r * 0.3} ${r * 1.9} ${-r * 1.2} ${r * 1.7} ${-r * 1.1} ${r * 0.3}C${-r * 1.1} ${-r * 0.6} ${-r * 0.6} ${-r} 0 ${-r}Z`;
  return `<g filter="url(#kt-fur)" fill="${color}"><path d="${d}"/></g>`;
}
/** A back paw, level, standing on the origin: a soft oval, three toes at the front, pencil toe lines. */
function backPaw(r: number, color: string, near: boolean) {
  const toe = (x: number, y: number, s: number) => `<circle cx="${(x * r).toFixed(1)}" cy="${(y * r).toFixed(1)}" r="${(s * r).toFixed(1)}"/>`;
  const lines = near
    ? `<path filter="url(#kt-pencil)" fill="none" stroke="${FUR_LIGHT}" stroke-width="1.4" stroke-linecap="round" opacity="0.9" d="M${0.15 * r} ${-0.3 * r}C${0.4 * r} ${-0.05 * r} ${0.8 * r} 0 ${1.15 * r} ${-0.2 * r}M${0.55 * r} ${-0.95 * r}C${0.75 * r} ${-0.75 * r} ${0.95 * r} ${-0.7 * r} ${1.1 * r} ${-0.8 * r}"/>`
    : '';
  return `<g filter="url(#kt-fur)" fill="${color}"><ellipse cx="0" cy="${-0.62 * r}" rx="${1.1 * r}" ry="${0.66 * r}"/>${toe(0.88, -0.98, 0.4)}${toe(1.12, -0.52, 0.4)}${toe(0.95, -0.1, 0.36)}</g>${lines}`;
}

/** Her pieces, cut from the kitten SVG on the page (`still`, hidden in this engine). */
export async function catArt(still: SVGSVGElement, defs: string, scale: number): Promise<CatArt> {
  const q = (s: string) => still.querySelector(s) as Element;
  const m = measurer(defs);
  const body = q('.k-body');
  const [farFur, fur, dry, pencil] = Array.from(body.children);
  const headEl = q('.k-head');
  const [headFur, earPink, earHair] = Array.from(headEl.children);
  const head = headEl.cloneNode(true) as Element;
  head.removeAttribute('transform');
  head.querySelectorAll('.k-eyes, .k-happy, .k-sleep').forEach((n) => n.remove());
  head.children[0].children[1].remove();
  head.children[0].children[0].remove();
  head.children[2].remove();
  head.children[1].remove();
  const parts: Record<string, string> = {
    torso: keep(fur, 0, 2) + keep(dry, 0) + keep(pencil, 2),
    loaf: shown(q('.k-loaf')),
    tail: without(q('.k-tail')),
    head: head.outerHTML,
    earBack: keep(headFur, 0),
    earFront: keep(headFur, 1),
    earBackIn: keep(earPink, 0) + keep(earHair, 0),
    earFrontIn: keep(earPink, 1) + keep(earHair, 1),
    eyes: without(q('.k-eyes'), '.k-pupils'),
    pupils: html(q('.k-pupils')),
    happy: shown(q('.k-happy')),
    sleep: shown(q('.k-sleep')),
    pads: shown(q('.k-pads')),
    nearThigh: keep(fur, 1) + keep(dry, 1),
    farThigh: keep(farFur, 0) + keep(pencil, 1),
    nearToes: subpath(pencil, 0, 0),
    farToes: subpath(pencil, 0, 1),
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
    parts[`${side}Shin`] = shin(h.lens[1], h.widths[0] / 2, h.widths[1] / 2, color, side === 'near');
    parts[`${side}Hock`] = hock(h.lens[2], h.widths[2] / 2, color);
    parts[`${side}Paw`] = backPaw(h.paw, color, side === 'near');
  }
  const boxes = Object.fromEntries(Object.entries(parts).map(([k, v]) => [k, m.box(v)]));
  m.done();
  const sprites = Object.fromEntries(await Promise.all(Object.entries(parts).map(async ([k, v]) => [k, await paint(defs, v, boxes[k], scale)] as const)));
  // the inner ear is painted over the face; it moves with its ear, so it's drawn with it, on top
  const ear = (fur: Sprite, inner: Sprite): Sprite => {
    const x = Math.min(fur.x, inner.x);
    const y = Math.min(fur.y, inner.y);
    const w = Math.max(fur.x + fur.w, inner.x + inner.w) - x;
    const h = Math.max(fur.y + fur.h, inner.y + inner.h) - y;
    const k = (fur.img as HTMLCanvasElement).width / fur.w;
    const c = document.createElement('canvas');
    c.width = Math.ceil(w * k);
    c.height = Math.ceil(h * k);
    const g = c.getContext('2d')!;
    g.setTransform(k, 0, 0, k, -x * k, -y * k);
    g.drawImage(fur.img, fur.x, fur.y, fur.w, fur.h);
    g.drawImage(inner.img, inner.x, inner.y, inner.w, inner.h);
    return { img: c, x, y, w, h };
  };
  const fore = (side: 'near' | 'far') => {
    const g = LEGS[side];
    return [
      { sprite: sprites[`${side}Fore0`], pivot: g.S, angle0: g.drawn[0] },
      { sprite: sprites[`${side}Fore1`], pivot: g.E, angle0: g.drawn[1] },
      { sprite: sprites[`${side}Fore2`], pivot: g.W, angle0: g.drawn[2] },
    ] as [Bone, Bone, Bone];
  };
  const hind = (side: 'near' | 'far') => ({
    thigh: { sprite: sprites[`${side}Thigh`], pivot: HIND[side].hip, angle0: THIGH_DRAWN[side] },
    shin: { sprite: sprites[`${side}Shin`], pivot: [0, 0] as [number, number], angle0: 0 },
    hock: { sprite: sprites[`${side}Hock`], pivot: [0, 0] as [number, number], angle0: 0 },
    paw: sprites[`${side}Paw`],
    toes: sprites[`${side}Toes`],
  });
  return {
    torso: sprites.torso,
    loaf: sprites.loaf,
    tail: sprites.tail,
    head: sprites.head,
    ears: { back: ear(sprites.earBack, sprites.earBackIn), front: ear(sprites.earFront, sprites.earFrontIn) },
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
