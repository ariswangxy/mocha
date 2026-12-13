/* global __dirname, Buffer -- Node scripts */
// Builds kitten/scene.rml: the room's painted kitten, rigged in Rive.
// Artboard units are 2x the room drawing's kitten units (A = 2k - (40, 120)), the scale the art was
// exported at, so every image draws at 1:1.
//
// Meshes are generated from each part's alpha: rows perpendicular to the part's axis (its bone
// chain), extents from the painted pixels in each row's slab, weights blended across each joint.
//
// Rive's docs ask for RML to be edited by hand rather than regenerated, because a regenerating
// script drops the ids and edits the Rive Editor writes back. That's fine for this prototype; once
// the kitten is opened in the Editor, stop running this and edit the file (or the Editor) instead.
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const OUT = process.argv[2] ?? path.join(__dirname, '..', 'kitten'); // the Rive project folder
const meta = JSON.parse(fs.readFileSync(path.join(__dirname, 'parts.json'))).parts;

/** The alpha channel of one of the project's PNGs (8-bit RGBA, not interlaced, as the export writes). */
function alpha(part) {
  const buf = fs.readFileSync(path.join(OUT, 'art', `${part}.png`));
  let w = 0, h = 0;
  const idat = [];
  for (let o = 8; o < buf.length;) {
    const n = buf.readUInt32BE(o), type = buf.toString('ascii', o + 4, o + 8), data = buf.subarray(o + 8, o + 8 + n);
    if (type === 'IHDR') {
      w = data.readUInt32BE(0); h = data.readUInt32BE(4);
      if (data[8] !== 8 || data[9] !== 6 || data[12] !== 0) throw new Error(`${part}.png: expected 8-bit RGBA, not interlaced`);
    } else if (type === 'IDAT') idat.push(data);
    o += 12 + n;
  }
  const raw = zlib.inflateSync(Buffer.concat(idat)), stride = w * 4, px = Buffer.alloc(stride * h);
  for (let y = 0; y < h; y++) {
    const ft = raw[y * (stride + 1)], row = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    for (let x = 0; x < stride; x++) {
      const a = x >= 4 ? px[y * stride + x - 4] : 0, b = y ? px[(y - 1) * stride + x] : 0, c = x >= 4 && y ? px[(y - 1) * stride + x - 4] : 0;
      const pr = () => { const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c); return pa <= pb && pa <= pc ? a : pb <= pc ? b : c; };
      px[y * stride + x] = (row[x] + [0, a, b, (a + b) >> 1, ft === 4 ? pr() : 0][ft]) & 255;
    }
  }
  const out = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) out[i] = px[i * 4 + 3];
  return { w, h, a: out };
}

const A = (kx, ky) => [2 * kx - 40, 2 * ky - 120];
const f = (v) => (Math.abs(v) < 1e-9 ? '0' : (+v.toFixed(4)).toString());
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
const len = (v) => Math.hypot(v[0], v[1]);
const ang = (v) => Math.atan2(v[1], v[0]);
const rot = (v, r) => [v[0] * Math.cos(r) - v[1] * Math.sin(r), v[0] * Math.sin(r) + v[1] * Math.cos(r)];

let nid = 10;
const ids = {};
const id = (name) => (ids[name] ??= `0:${nid++}`);

// ---------- bones (world rest pose) ----------
const bez = (p0, p1, p2, p3, t) => {
  const u = 1 - t;
  return [0, 1].map((i) => u * u * u * p0[i] + 3 * u * u * t * p1[i] + 3 * u * t * t * p2[i] + t * t * t * p3[i]);
};
// The tail's centreline, from the room's path: M240 214 C210 196 196 164 206 134 C214 110 240 104 250 122.
// The bones run along the long part and the start of the hook; the rest of the hook rides the last bone.
const tailAxis = [];
for (let i = 0; i <= 24; i++) tailAxis.push(A(...bez([240, 214], [210, 196], [196, 164], [206, 134], i / 24)));
for (let i = 1; i <= 8; i++) tailAxis.push(A(...bez([206, 134], [214, 110], [240, 104], [250, 122], (i / 8) * 0.42)));
const polyLen = (pts) => pts.slice(1).reduce((s, p, i) => s + len(sub(p, pts[i])), 0);
const atLen = (pts, d) => {
  for (let i = 1; i < pts.length; i++) {
    const l = len(sub(pts[i], pts[i - 1]));
    if (d <= l) return [pts[i - 1][0] + ((pts[i][0] - pts[i - 1][0]) * d) / l, pts[i - 1][1] + ((pts[i][1] - pts[i - 1][1]) * d) / l];
    d -= l;
  }
  return pts[pts.length - 1];
};
const TL = polyLen(tailAxis);
const tailPts = [0, 1, 2, 3, 4].map((i) => atLen(tailAxis, (TL * i) / 4));

const W = {
  hips: A(268, 262), back: A(356, 268), neck: A(446, 300), headBase: A(458, 280), crown: A(472, 250),
  shoulder: A(440, 328), elbow: A(500, 358), wrist: A(553, 388), toes: A(586, 398),
};
// chains: [name, start, end]
const chains = {
  spine: [['Hips', W.hips, W.back], ['Chest', W.back, W.neck], ['Neck', W.neck, W.headBase], ['Head', W.headBase, W.crown]],
  leg: [['Upper', W.shoulder, W.elbow], ['Fore', W.elbow, W.wrist], ['Paw', W.wrist, W.toes]],
  tail: [0, 1, 2, 3].map((i) => [`Tail${i + 1}`, tailPts[i], tailPts[i + 1]]),
};
const bone = {};
for (const ch of Object.values(chains)) for (const [n, s, e] of ch) bone[n] = { start: s, end: e, rot: ang(sub(e, s)), len: len(sub(e, s)) };

// ---------- meshes ----------
const varuint = (n) => { const b = []; do { let x = n & 0x7f; n >>>= 7; if (n) x |= 0x80; b.push(x); } while (n); return b; };
const project = (axis, p) => {
  // nearest point on the polyline: [param, signed lateral]; the ends extend along their segments
  let best = null, acc = 0;
  for (let i = 1; i < axis.length; i++) {
    const a = axis[i - 1], d = sub(axis[i], a), l = len(d), u = [d[0] / l, d[1] / l];
    const v = sub(p, a);
    let t = v[0] * u[0] + v[1] * u[1];
    if (i > 1) t = Math.max(0, t);
    if (i < axis.length - 1) t = Math.min(l, t);
    const q = [a[0] + u[0] * t, a[1] + u[1] * t];
    const dist = len(sub(p, q));
    const side = u[0] * v[1] - u[1] * v[0];
    if (!best || dist < best.dist) best = { dist, param: acc + t, lat: side >= 0 ? dist : -dist };
    acc += l;
  }
  return best;
};
const frameAt = (axis, param) => {
  // point and unit tangent at a param (extended past both ends)
  let acc = 0;
  for (let i = 1; i < axis.length; i++) {
    const a = axis[i - 1], d = sub(axis[i], a), l = len(d), u = [d[0] / l, d[1] / l];
    if (param <= acc + l || i === axis.length - 1) {
      const t = i === 1 ? Math.min(param - acc, l) : param - acc;
      return { p: [a[0] + u[0] * t, a[1] + u[1] * t], u };
    }
    acc += l;
  }
};

function stripMesh(part, axis, rowParams, K, joints, boneNames, pad = 3) {
  const m = meta[part], al = alpha(part);
  const pix = [];
  for (let y = 0; y < al.h; y += 2) for (let x = 0; x < al.w; x += 2) if (al.a[y * al.w + x] > 26) {
    const P = [m.x0 + x + 0.5, m.y0 + y + 0.5];
    pix.push(project(axis, P));
  }
  const tMin = Math.min(...pix.map((p) => p.param)) - pad, tMax = Math.max(...pix.map((p) => p.param)) + pad;
  const params = [tMin, ...rowParams.filter((t) => t > tMin + 6 && t < tMax - 6), tMax];
  const rows = params.map((t, i) => {
    const lo = i === 0 ? -Infinity : (params[i - 1] + t) / 2, hi = i === params.length - 1 ? Infinity : (t + params[i + 1]) / 2;
    const slab = pix.filter((p) => p.param >= lo && p.param <= hi);
    let l = Math.min(...slab.map((p) => p.lat)), r = Math.max(...slab.map((p) => p.lat));
    if (!isFinite(l)) { l = -4; r = 4; }
    return { t, l: l - pad, r: r + pad };
  });
  // smooth the extents a little so neighbouring rows don't zigzag
  const verts = [];
  rows.forEach((row, i) => {
    const { p, u } = frameAt(axis, row.t);
    const n = [-u[1], u[0]];
    for (let j = 0; j < K; j++) {
      const s = row.l + ((row.r - row.l) * j) / (K - 1);
      let P = [p[0] + n[0] * s, p[1] + n[1] * s];
      P = [Math.min(m.x0 + m.w, Math.max(m.x0, P[0])), Math.min(m.y0 + m.h, Math.max(m.y0, P[1]))];
      verts.push({ P, i, j, t: row.t });
    }
  });
  const N = rows.length, at = (i, j) => i * K + j;
  const tris = [];
  for (let i = 0; i < N - 1; i++) for (let j = 0; j < K - 1; j++) {
    const a = at(i, j), b = at(i, j + 1), c = at(i + 1, j + 1), d = at(i + 1, j);
    if ((i + j) % 2) tris.push([a, b, c], [a, c, d]); else tris.push([a, b, d], [b, c, d]);
  }
  // contour first: row 0, the far edge, the last row back, the near edge back; then the interior
  const order = [];
  for (let j = 0; j < K; j++) order.push(at(0, j));
  for (let i = 1; i < N; i++) order.push(at(i, K - 1));
  for (let j = K - 2; j >= 0; j--) order.push(at(N - 1, j));
  for (let i = N - 2; i >= 1; i--) order.push(at(i, 0));
  const contour = order.length;
  for (let i = 1; i < N - 1; i++) for (let j = 1; j < K - 1; j++) order.push(at(i, j));
  const remap = new Map(order.map((v, k) => [v, k]));
  // weights: each joint blends its two bones across its width
  const weight = (t) => {
    let b = 0;
    while (b < joints.length && t > joints[b].at) b++;
    const near = joints.reduce((best, jt, k) => (Math.abs(t - jt.at) < Math.abs(t - (best?.at ?? Infinity)) ? { ...jt, k } : best), null);
    if (near && Math.abs(t - near.at) < near.w / 2) {
      const x = (t - near.at) / near.w + 0.5, s = x * x * (3 - 2 * x); // 0 → parent, 1 → child
      const v1 = Math.round(255 * s), v0 = 255 - v1;
      const inf = [[near.k, v0], [near.k + 1, v1]].filter(([, v]) => v >= 3);
      const tot = inf.reduce((q, [, v]) => q + v, 0);
      inf[inf.length - 1][1] += 255 - tot;
      return inf;
    }
    return [[b, 255]];
  };
  const pack = (inf) => ({
    indices: inf.reduce((q, [k], s) => q | ((k + 1) << (8 * s)), 0) >>> 0,
    values: inf.reduce((q, [, v], s) => q | (v << (8 * s)), 0) >>> 0,
  });
  const vxml = order.map((vi, k) => {
    const v = verts[vi];
    const { indices, values } = pack(weight(v.t));
    const tag = k < contour ? 'ContourMeshVertex' : 'MeshVertex';
    return `            <${tag} x="${f(v.P[0] - m.cx)}" y="${f(v.P[1] - m.cy)}" u="${f((v.P[0] - m.x0) / m.w)}" v="${f((v.P[1] - m.y0) / m.h)}"><Weight values="${values}" indices="${indices}"/></${tag}>`;
  });
  const bytes = tris.flat().map((v) => remap.get(v)).flatMap(varuint);
  return { vxml, tri: Buffer.from(bytes).toString('base64'), count: verts.length, tris: tris.length, boneNames };
}

const tendon = (n) => {
  const b = bone[n], c = Math.cos(b.rot), s = Math.sin(b.rot);
  return `            <Tendon boneId="${id(n)}" xx="${f(c)}" xy="${f(s)}" yx="${f(-s)}" yy="${f(c)}" tx="${f(b.start[0])}" ty="${f(b.start[1])}" name="${n}"/>`;
};
const imageWithMesh = (part, mesh) => {
  const m = meta[part];
  return `    <Image x="${f(m.cx)}" y="${f(m.cy)}" assetId="${id('asset:' + part)}" name="${part}" id="${id('img:' + part)}">
        <Mesh triangleIndexBytes="${mesh.tri}" name="${part} mesh">
${mesh.vxml.join('\n')}
          <Skin tx="${f(m.cx)}" ty="${f(m.cy)}" name="Skin">
${mesh.boneNames.map(tendon).join('\n')}
          </Skin>
        </Mesh>
    </Image>`;
};

const cum = (pts) => pts.slice(1).reduce((a, p, i) => [...a, a[a.length - 1] + len(sub(p, pts[i]))], [0]);
// tail
const tailJ = cum(tailPts);
const tailRows = []; for (let t = 0; t <= TL; t += TL / 20) tailRows.push(t);
const tailMesh = stripMesh('tail', tailAxis, tailRows, 3, [1, 2, 3].map((k) => ({ at: tailJ[k], w: 64 })), ['Tail1', 'Tail2', 'Tail3', 'Tail4']);
// body: hips and chest only; past the neck it is all chest
const spineAxis = [W.hips, W.back, W.neck];
const spineJ = cum(spineAxis);
const bodyRows = []; for (let t = -80; t <= spineJ[2] + 260; t += 40) bodyRows.push(t);
const bodyMesh = stripMesh('body', spineAxis, bodyRows, 4, [{ at: spineJ[1], w: 150 }], ['Hips', 'Chest']);
// foreleg
const legAxis = [W.shoulder, W.elbow, W.wrist, W.toes];
const legJ = cum(legAxis);
const legRows = [0, 30, legJ[1] - 22, legJ[1], legJ[1] + 22, legJ[1] + 60, legJ[2] - 30, legJ[2] - 12, legJ[2], legJ[2] + 12, legJ[2] + 40];
const legMesh = stripMesh('paw', legAxis, legRows, 3, [{ at: legJ[1], w: 60 }, { at: legJ[2], w: 46 }], ['Upper', 'Fore', 'Paw']);
// head: rigid, one quad on its own bone
const hm = meta.head;
const headMesh = {
  vxml: [[0, 0], [1, 0], [1, 1], [0, 1]].map(([u, v]) => `            <ContourMeshVertex x="${f((u - 0.5) * hm.w)}" y="${f((v - 0.5) * hm.h)}" u="${u}" v="${v}"><Weight values="255" indices="1"/></ContourMeshVertex>`),
  tri: Buffer.from([0, 1, 2, 0, 2, 3]).toString('base64'), boneNames: ['Head'],
};

// ---------- the skeleton, nested, with local transforms ----------
const local = (parent, P, r) => {
  // a child of a bone: positions are in the parent bone's frame, origin at its start
  const pb = bone[parent];
  const d = rot(sub(P, pb.start), -pb.rot);
  return { x: d[0], y: d[1], r: r - pb.rot };
};
const B = bone;
const face = (P) => sub(P, B.Head.start); // the face node is the head's start, turned back to world axes
const em = meta.eyes, pm = meta.pupils;
const faceImg = (part, extra = '') => `${' '.repeat(22)}<Image x="${f(face([meta[part].cx, meta[part].cy])[0])}" y="${f(face([meta[part].cx, meta[part].cy])[1])}" assetId="${id('asset:' + part)}" ${extra}name="${part}" id="${id('img:' + part)}"/>`;
const legRoot = local('Chest', B.Upper.start, B.Upper.rot);
const tailRoot = local('Hips', B.Tail1.start, B.Tail1.rot);
const rest = {
  Hips: B.Hips.rot, Chest: B.Chest.rot - B.Hips.rot, Neck: B.Neck.rot - B.Chest.rot, Head: B.Head.rot - B.Neck.rot,
  Upper: legRoot.r, Fore: B.Fore.rot - B.Upper.rot, Paw: B.Paw.rot - B.Fore.rot,
  Tail1: tailRoot.r, Tail2: B.Tail2.rot - B.Tail1.rot, Tail3: B.Tail3.rot - B.Tail2.rot, Tail4: B.Tail4.rot - B.Tail3.rot,
};
const eyesAt = face([em.cx, em.cy]);
const skeleton = `    <RootBone x="${f(B.Hips.start[0])}" y="${f(B.Hips.start[1])}" rotation="${f(rest.Hips)}" length="${f(B.Hips.len)}" name="Hips" id="${id('Hips')}">
        <Bone length="${f(B.Chest.len)}" rotation="${f(rest.Chest)}" name="Chest" id="${id('Chest')}">
            <Bone length="${f(B.Neck.len)}" rotation="${f(rest.Neck)}" name="Neck" id="${id('Neck')}">
                <Bone length="${f(B.Head.len)}" rotation="${f(rest.Head)}" name="Head" id="${id('Head')}">
                    <Node rotation="${f(-B.Head.rot)}" name="Face" id="${id('Face')}">
                      <Node x="${f(eyesAt[0])}" y="${f(eyesAt[1])}" name="Eyes" id="${id('Eyes')}">
                        <Node x="${f(pm.cx - em.cx)}" y="${f(pm.cy - em.cy)}" name="Pupils" id="${id('Pupils')}">
                          <Image assetId="${id('asset:pupils')}" name="pupils" id="${id('img:pupils')}"/>
                        </Node>
                        <Image assetId="${id('asset:eyes')}" name="eyes" id="${id('img:eyes')}"/>
                      </Node>
${faceImg('happy', 'opacity="0" ')}
${faceImg('sleep', 'opacity="0" ')}
                      <Node name="Zs" opacity="0" id="${id('Zs')}">
${faceImg('z')}
                      </Node>
                    </Node>
                </Bone>
            </Bone>
            <RootBone x="${f(legRoot.x)}" y="${f(legRoot.y)}" rotation="${f(legRoot.r)}" length="${f(B.Upper.len)}" name="Upper" id="${id('Upper')}">
                <Bone length="${f(B.Fore.len)}" rotation="${f(rest.Fore)}" name="Fore" id="${id('Fore')}">
                    <IKConstraint targetId="${id('Reach')}" parentBoneCount="1" name="Reach IK"/>
                    <Bone length="${f(B.Paw.len)}" rotation="${f(rest.Paw)}" name="Paw" id="${id('Paw')}"/>
                </Bone>
            </RootBone>
        </Bone>
        <RootBone x="${f(tailRoot.x)}" y="${f(tailRoot.y)}" rotation="${f(tailRoot.r)}" length="${f(B.Tail1.len)}" name="Tail1" id="${id('Tail1')}">
            <Bone length="${f(B.Tail2.len)}" rotation="${f(rest.Tail2)}" name="Tail2" id="${id('Tail2')}">
                <Bone length="${f(B.Tail3.len)}" rotation="${f(rest.Tail3)}" name="Tail3" id="${id('Tail3')}">
                    <Bone length="${f(B.Tail4.len)}" rotation="${f(rest.Tail4)}" name="Tail4" id="${id('Tail4')}"/>
                </Bone>
            </Bone>
        </RootBone>
    </RootBone>`;

// ---------- animation helpers ----------
const EASE = '<CubicEaseInterpolator x1="0.42" y1="0" x2="0.58" y2="1"/>';
const key = (frame, value, how = 'cubic') => how === 'cubic'
  ? `<KeyFrameDouble frame="${frame}" value="${f(value)}" interpolationType="cubic">${EASE}</KeyFrameDouble>`
  : `<KeyFrameDouble frame="${frame}" value="${f(value)}" interpolationType="${how}"/>`;
const track = (obj, prop, keys) => `        <KeyedObject objectId="${id(obj)}"><KeyedProperty property="${prop}">${keys.map(([fr, v, how]) => key(fr, v, how)).join('')}</KeyedProperty></KeyedObject>`;
// every mood timeline keys all of these, so a state never inherits a pose from the last one
const REST = {
  'Hips.rotation': rest.Hips, 'Hips.x': B.Hips.start[0], 'Chest.rotation': rest.Chest, 'Neck.rotation': rest.Neck,
  'Tail1.rotation': rest.Tail1, 'Tail2.rotation': rest.Tail2, 'Tail3.rotation': rest.Tail3, 'Tail4.rotation': rest.Tail4,
  'Paw.rotation': rest.Paw, 'Reach.x': B.Fore.end[0], 'Reach.y': B.Fore.end[1],
  'Eyes.opacity': 1, 'img:happy.opacity': 0, 'img:sleep.opacity': 0, 'Zs.opacity': 0, 'Zs.y': 0,
};
const mood = (name, duration, loop, tracks) => {
  const all = { ...Object.fromEntries(Object.entries(REST).map(([k, v]) => [k, [[0, v, 'hold']]])), ...tracks };
  return `    <LinearAnimation ${loop ? 'loopValue="loop" ' : ''}duration="${duration}" name="${name}" id="${id('anim:' + name)}">
${Object.entries(all).map(([k, keys]) => { const [o, p] = k.split('.'); return track(o, p, keys); }).join('\n')}
    </LinearAnimation>`;
};
const R = REST;
// a looping sine on one property: four eased keys a quarter period apart, phase in frames
const sine = (base, amp, period, phase) => {
  const pts = [];
  for (let q = -1; q <= 5; q++) {
    const fr = phase + (q * period) / 4;
    if (fr >= 0 && fr <= period) pts.push([Math.round(fr), base + amp * [0, 1, 0, -1][((q % 4) + 4) % 4]]);
  }
  const at = (fr) => base + amp * Math.sin((2 * Math.PI * (fr - phase)) / period);
  if (!pts.length || pts[0][0] !== 0) pts.unshift([0, at(0)]);
  if (pts[pts.length - 1][0] !== period) pts.push([period, at(period)]);
  return pts.map(([fr, v]) => [fr, v, 'cubic']);
};
const T = (n) => `Tail${n}.rotation`;

const idle = mood('idle', 240, true, {
  [T(1)]: sine(R[T(1)], 0.05, 240, 0), [T(2)]: sine(R[T(2)], 0.07, 240, 18),
  [T(3)]: sine(R[T(3)], 0.1, 240, 36), [T(4)]: sine(R[T(4)], 0.14, 240, 54),
});
const happy = mood('pet', 96, false, {
  'Eyes.opacity': [[0, 1, 'hold'], [4, 0, 'hold'], [84, 1, 'hold']],
  'img:happy.opacity': [[0, 0, 'hold'], [4, 1, 'hold'], [84, 0, 'hold']],
  'Neck.rotation': [[0, R['Neck.rotation']], [18, R['Neck.rotation'] - 0.16], [70, R['Neck.rotation'] - 0.12], [96, R['Neck.rotation']]],
  'Chest.rotation': [[0, R['Chest.rotation']], [18, R['Chest.rotation'] - 0.04], [80, R['Chest.rotation'] - 0.03], [96, R['Chest.rotation']]],
  [T(1)]: [[0, R[T(1)]], [16, R[T(1)] + 0.32], [80, R[T(1)] + 0.3], [96, R[T(1)]]],
  [T(2)]: [[0, R[T(2)]], [16, R[T(2)] - 0.18], [80, R[T(2)] - 0.16], [96, R[T(2)]]],
  [T(3)]: [[0, R[T(3)]], [16, R[T(3)] - 0.12], [80, R[T(3)] - 0.1], [96, R[T(3)]]],
  [T(4)]: [[0, R[T(4)]], [16, R[T(4)] + 0.2], [28, R[T(4)] + 0.05], [40, R[T(4)] + 0.22], [52, R[T(4)] + 0.06], [64, R[T(4)] + 0.2], [96, R[T(4)]]],
});
const target = A(578, 412); // the toy mouse's back, reachable once she lunges
const W0 = B.Fore.end;
const pounce = mood('pounce', 96, false, {
  'Hips.rotation': [[0, R['Hips.rotation']], [14, R['Hips.rotation'] - 0.06], [26, R['Hips.rotation'] - 0.06], [36, R['Hips.rotation'] + 0.02], [70, R['Hips.rotation'] + 0.02], [96, R['Hips.rotation']]],
  'Hips.x': [[0, R['Hips.x']], [12, R['Hips.x'] - 5, 'linear'], [16, R['Hips.x'] + 5, 'linear'], [20, R['Hips.x'] - 5, 'linear'], [24, R['Hips.x'] + 5, 'linear'], [28, R['Hips.x'] - 4], [36, R['Hips.x'] + 46], [70, R['Hips.x'] + 42], [96, R['Hips.x']]],
  'Chest.rotation': [[0, R['Chest.rotation']], [14, R['Chest.rotation'] + 0.08], [26, R['Chest.rotation'] + 0.08], [34, R['Chest.rotation'] + 0.12], [70, R['Chest.rotation'] + 0.1], [96, R['Chest.rotation']]],
  'Neck.rotation': [[0, R['Neck.rotation']], [14, R['Neck.rotation'] + 0.12], [70, R['Neck.rotation'] + 0.12], [96, R['Neck.rotation']]],
  [T(1)]: [[0, R[T(1)]], [14, R[T(1)] - 0.35], [70, R[T(1)] - 0.3], [96, R[T(1)]]],
  [T(4)]: [[0, R[T(4)]], [10, R[T(4)] + 0.3, 'linear'], [14, R[T(4)] - 0.1, 'linear'], [18, R[T(4)] + 0.3, 'linear'], [22, R[T(4)] - 0.1], [96, R[T(4)]]],
  'Reach.x': [[0, W0[0]], [26, W0[0] - 10], [31, W0[0] + 60], [36, target[0]], [46, target[0] + 6], [56, target[0]], [70, target[0]], [96, W0[0]]],
  'Reach.y': [[0, W0[1]], [26, W0[1] + 4], [31, W0[1] - 70], [36, target[1]], [42, target[1] - 16], [48, target[1]], [54, target[1] - 12], [60, target[1]], [70, target[1]], [96, W0[1]]],
  'Paw.rotation': [[0, R['Paw.rotation']], [31, R['Paw.rotation'] - 0.18], [36, R['Paw.rotation'] + 0.12], [70, R['Paw.rotation'] + 0.1], [96, R['Paw.rotation']]],
});
const nap = mood('nap', 360, true, {
  'Eyes.opacity': [[0, 0, 'hold']], 'img:sleep.opacity': [[0, 1, 'hold']],
  'Neck.rotation': [[0, R['Neck.rotation'] + 0.26], [180, R['Neck.rotation'] + 0.3], [360, R['Neck.rotation'] + 0.26]],
  'Chest.rotation': [[0, R['Chest.rotation'] + 0.05], [180, R['Chest.rotation'] + 0.065], [360, R['Chest.rotation'] + 0.05]],
  [T(1)]: [[0, R[T(1)] - 0.7], [360, R[T(1)] - 0.7]], [T(2)]: [[0, R[T(2)] - 0.35], [360, R[T(2)] - 0.35]],
  [T(3)]: [[0, R[T(3)] - 0.2], [360, R[T(3)] - 0.2]], [T(4)]: sine(R[T(4)] - 0.1, 0.06, 360, 0),
  'Zs.opacity': [[0, 0], [80, 1], [220, 1], [300, 0], [360, 0]],
  'Zs.y': [[0, 14], [300, -24, 'linear'], [360, 14, 'hold']],
});
const blink = `    <LinearAnimation loopValue="loop" duration="300" name="blink" id="${id('anim:blink')}">
${track('Eyes', 'scaleY', [[0, 1, 'hold'], [262, 1, 'linear'], [268, 0.08, 'linear'], [276, 1, 'hold'], [300, 1, 'hold']])}
    </LinearAnimation>`;
const pr = B.Head.rot - B.Neck.rot; // Head's rest rotation
const pupilRest = [pm.cx - em.cx, pm.cy - em.cy];
const lookX = `    <LinearAnimation duration="60" name="lookX" id="${id('anim:lookX')}">
${track('Pupils', 'x', [[0, pupilRest[0] - 9, 'linear'], [30, pupilRest[0], 'linear'], [60, pupilRest[0] + 9, 'linear']])}
    </LinearAnimation>`;
const lookY = `    <LinearAnimation duration="60" name="lookY" id="${id('anim:lookY')}">
${track('Pupils', 'y', [[0, pupilRest[1] - 7, 'linear'], [30, pupilRest[1], 'linear'], [60, pupilRest[1] + 7, 'linear']])}
${track('Head', 'rotation', [[0, pr - 0.17, 'linear'], [30, pr, 'linear'], [60, pr + 0.17, 'linear']])}
    </LinearAnimation>`;

// ---------- state machine ----------
const vm = id('vm'), pPet = id('vm:pet'), pPounce = id('vm:pounce'), pAway = id('vm:away');
const trig = (p) => `<TransitionViewModelCondition><TransitionPropertyViewModelComparator><BindablePropertyTrigger><DataBindContext sourcePathIds="${vm}-${p}" propertyKey="686"/></BindablePropertyTrigger></TransitionPropertyViewModelComparator><TransitionValueTriggerComparator/></TransitionViewModelCondition>`;
const isAway = (v) => `<TransitionViewModelCondition><TransitionPropertyViewModelComparator><BindablePropertyBoolean><DataBindContext sourcePathIds="${vm}-${pAway}" propertyKey="634"/></BindablePropertyBoolean></TransitionPropertyViewModelComparator><TransitionValueBooleanComparator value="${v}"/></TransitionViewModelCondition>`;
const sIdle = id('s:idle'), sPet = id('s:pet'), sPounce = id('s:pounce'), sNap = id('s:nap'), sBlink = id('s:blink');
const fire = (p) => `<ListenerViewModelChange><BindablePropertyTrigger propertyValue="1"><DataBindContext sourcePathIds="${vm}-${p}" propertyKey="686" direction="true"/></BindablePropertyTrigger></ListenerViewModelChange>`;
const setAway = (v) => `<ListenerViewModelChange><BindablePropertyBoolean propertyValue="${v}"><DataBindContext sourcePathIds="${vm}-${pAway}" propertyKey="634" direction="true"/></BindablePropertyBoolean></ListenerViewModelChange>`;
const machine = `    <StateMachine name="Kitten" id="${id('sm')}">
        <StateMachineListenerSingle targetId="${id('Room')}" listenerTypeValue="move" name="Watch the pointer"><ListenerAlignTarget targetId="${id('Pointer')}"/></StateMachineListenerSingle>
        <StateMachineListenerSingle targetId="${id('Room')}" listenerTypeValue="enter" name="Someone's here">${setAway('false')}</StateMachineListenerSingle>
        <StateMachineListenerSingle targetId="${id('Room')}" listenerTypeValue="exit" name="Alone">${setAway('true')}</StateMachineListenerSingle>
        <StateMachineListenerSingle targetId="${id('PetZone')}" listenerTypeValue="click" name="Pet her">${fire(pPet)}</StateMachineListenerSingle>
        <StateMachineListenerSingle targetId="${id('MouseZone')}" listenerTypeValue="click" name="Nudge the mouse">${fire(pPounce)}</StateMachineListenerSingle>
        <StateMachineLayer name="Mood" id="${id('layer:mood')}">
            <AnyState x="160" y="-140"/>
            <ExitState x="760" y="-140"/>
            <EntryState x="0" y="0"><StateTransition stateToId="${sIdle}"/></EntryState>
            <AnimationState x="200" y="0" animationId="${id('anim:idle')}" id="${sIdle}">
                <StateTransition stateToId="${sPet}" duration="160">${trig(pPet)}</StateTransition>
                <StateTransition stateToId="${sPounce}" duration="120">${trig(pPounce)}</StateTransition>
                <StateTransition stateToId="${sNap}" duration="1400">${isAway('true')}</StateTransition>
            </AnimationState>
            <AnimationState x="440" y="-60" animationId="${id('anim:pet')}" reset="true" id="${sPet}">
                <StateTransition stateToId="${sIdle}" duration="260" enableExitTime="true" exitTimeIsPercetange="true" exitTime="100"/>
            </AnimationState>
            <AnimationState x="440" y="60" animationId="${id('anim:pounce')}" reset="true" id="${sPounce}">
                <StateTransition stateToId="${sIdle}" duration="260" enableExitTime="true" exitTimeIsPercetange="true" exitTime="100"/>
            </AnimationState>
            <AnimationState x="200" y="160" animationId="${id('anim:nap')}" id="${sNap}">
                <StateTransition stateToId="${sIdle}" duration="420" enableEarlyExit="true">${isAway('false')}</StateTransition>
                <StateTransition stateToId="${sPet}" duration="200">${trig(pPet)}</StateTransition>
            </AnimationState>
        </StateMachineLayer>
        <StateMachineLayer name="Blink" id="${id('layer:blink')}">
            <AnyState x="160" y="-140"/>
            <ExitState x="400" y="-140"/>
            <EntryState x="0" y="0"><StateTransition stateToId="${sBlink}"/></EntryState>
            <AnimationState x="200" y="0" animationId="${id('anim:blink')}" id="${sBlink}"/>
        </StateMachineLayer>
    </StateMachine>`;

// ---------- the scene ----------
const plain = (part) => `    <Image x="${f(meta[part].cx)}" y="${f(meta[part].cy)}" assetId="${id('asset:' + part)}" name="${part}" id="${id('img:' + part)}"/>`;
const rect = (name, x, y, w, h, color) => `    <Shape x="${f(x)}" y="${f(y)}" name="${name}" id="${id(name)}">
        <Rectangle width="${f(w)}" height="${f(h)}" originX="0" originY="0" name="Path"/>
        <Fill name="Fill"><SolidColor colorValue="${color}" name="Color"/></Fill>
    </Shape>`;
const WALL_Y = 529;
const mm = meta.mouse;
const scene = `<Rive version="1" kind="fragment">
<Artboard defaultStateMachineId="${id('sm')}" viewModelId="${vm}" viewModelInstanceId="${id('vmi')}" width="1400" height="840" styleId="${id('style')}" name="Kitten" id="${id('artboard')}">
    <LayoutComponentStyle name="Artboard Style" id="${id('style')}"/>
${machine}
    <Node x="${f(mm.cx - 20)}" y="${f(mm.cy - 10)}" name="Pointer" id="${id('Pointer')}"/>
    <Node x="${f(W0[0])}" y="${f(W0[1])}" name="Reach" id="${id('Reach')}"/>
    <Joystick posX="${f(B.Head.start[0])}" posY="${f(B.Head.start[1])}" width="1400" height="840" xId="${id('anim:lookX')}" yId="${id('anim:lookY')}" handleSourceId="${id('Pointer')}" name="Gaze"/>
${rect('PetZone', 420, 240, 640, 300, '00FFFFFF')}
${rect('MouseZone', mm.x0 - 10, mm.y0 - 10, mm.w + 20, mm.h + 20, '00FFFFFF')}
${skeleton}
${imageWithMesh('paw', legMesh)}
${imageWithMesh('head', headMesh)}
${imageWithMesh('body', bodyMesh)}
${imageWithMesh('tail', tailMesh)}
${plain('mouse')}
${plain('cushion')}
${rect('Floor', 0, WALL_Y, 1400, 840 - WALL_Y, 'FFF5E6CF')}
${rect('Room', 0, 0, 1400, 840, 'FFFFF9F0')}
${idle}
${happy}
${pounce}
${nap}
${blink}
${lookX}
${lookY}
</Artboard>
<ViewModel defaultInstanceId="${id('vmi')}" name="Kitten" id="${vm}">
    <ViewModelPropertyTrigger name="pet" id="${pPet}"/>
    <ViewModelPropertyTrigger name="pounce" id="${pPounce}"/>
    <ViewModelPropertyBoolean name="away" id="${pAway}"/>
    <ViewModelInstance exports="true" name="Default" id="${id('vmi')}">
        <ViewModelInstanceTrigger viewModelPropertyId="${pPet}"/>
        <ViewModelInstanceTrigger viewModelPropertyId="${pPounce}"/>
        <ViewModelInstanceBoolean propertyValue="false" viewModelPropertyId="${pAway}"/>
    </ViewModelInstance>
</ViewModel>
${['tail', 'body', 'paw', 'head', 'eyes', 'pupils', 'happy', 'sleep', 'z', 'mouse', 'cushion'].map((p) => `<ImageAsset file="art/${p}.png" name="${p}" id="${id('asset:' + p)}"/>`).join('\n')}
</Rive>
`;
fs.writeFileSync(path.join(OUT, 'scene.rml'), scene);
console.log(`tail ${tailMesh.count}v/${tailMesh.tris}t, body ${bodyMesh.count}v/${bodyMesh.tris}t, leg ${legMesh.count}v/${legMesh.tris}t`);
