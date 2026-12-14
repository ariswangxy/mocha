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

const W = { hips: A(268, 262), back: A(356, 268), neck: A(446, 300), headBase: A(458, 280), crown: A(472, 250) };
// The forelegs were painted straight out along these joints (see export-parts.js), which is the bind
// pose their pieces are skinned in. Her rest pose folds them: see LEG_REST.
const legs = JSON.parse(fs.readFileSync(path.join(__dirname, 'parts.json'))).legs;
const L = (side) => Object.fromEntries(Object.entries(legs[side]).map(([k, p]) => [k, A(...p)]));
const near = L('near'), far = L('far');
// chains: [name, start, end]
const chains = {
  spine: [['Hips', W.hips, W.back], ['Chest', W.back, W.neck], ['Neck', W.neck, W.headBase], ['Head', W.headBase, W.crown]],
  near: [['Upper', near.S, near.E], ['Fore', near.E, near.W], ['Paw', near.W, near.T]],
  far: [['FarUpper', far.S, far.E], ['FarFore', far.E, far.W], ['FarPaw', far.W, far.T]],
  tail: [0, 1, 2, 3].map((i) => [`Tail${i + 1}`, tailPts[i], tailPts[i + 1]]),
};
const bone = {};
for (const ch of Object.values(chains)) for (const [n, s, e] of ch) bone[n] = { start: s, end: e, rot: ang(sub(e, s)), len: len(sub(e, s)) };

// Her resting forelegs, as world angles: upper arms hang over the front of the bolster, forearms lie
// along it, paws folded in under her chin. Nothing reaches past her face until she means it to.
const deg = (d) => (d * Math.PI) / 180;
const LEG_REST = {
  Upper: deg(80), Fore: deg(-4), Paw: deg(12),
  FarUpper: deg(74), FarFore: deg(-6), FarPaw: deg(8),
};
// where the rest pose puts each leg bone's start and end (the shoulders don't move: Chest is at bind)
const restPts = {};
for (const ch of [chains.near, chains.far]) {
  let p = ch[0][1];
  for (const [n] of ch) { const e = [p[0] + bone[n].len * Math.cos(LEG_REST[n]), p[1] + bone[n].len * Math.sin(LEG_REST[n])]; restPts[n] = { start: p, end: e }; p = e; }
}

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
// the same body asleep, as a loaf (see export-parts.js), skinned the same way
const loafMesh = stripMesh('bodyLoaf', spineAxis, bodyRows, 4, [{ at: spineJ[1], w: 150 }], ['Hips', 'Chest']);
// rigid pieces: one quad, all on one bone (the head, and each foreleg piece, whose round ends overlap
// at the joints so a bend never opens a gap)
const quad = (part, boneName) => {
  const m = meta[part];
  return {
    vxml: [[0, 0], [1, 0], [1, 1], [0, 1]].map(([u, v]) => `            <ContourMeshVertex x="${f((u - 0.5) * m.w)}" y="${f((v - 0.5) * m.h)}" u="${u}" v="${v}"><Weight values="255" indices="1"/></ContourMeshVertex>`),
    tri: Buffer.from([0, 1, 2, 0, 2, 3]).toString('base64'), boneNames: [boneName],
  };
};
const headMesh = quad('head', 'Head');
const LEG_PARTS = { nearUpper: 'Upper', nearFore: 'Fore', nearPaw: 'Paw', nearPawTop: 'Paw', farUpper: 'FarUpper', farFore: 'FarFore', farPaw: 'FarPaw' };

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
const nearRoot = local('Chest', B.Upper.start, LEG_REST.Upper);
const farRoot = local('Chest', B.FarUpper.start, LEG_REST.FarUpper);
const tailRoot = local('Hips', B.Tail1.start, B.Tail1.rot);
const rest = {
  Hips: B.Hips.rot, Chest: B.Chest.rot - B.Hips.rot, Neck: B.Neck.rot - B.Chest.rot, Head: B.Head.rot - B.Neck.rot,
  Upper: nearRoot.r, Fore: LEG_REST.Fore - LEG_REST.Upper, Paw: LEG_REST.Paw - LEG_REST.Fore,
  FarUpper: farRoot.r, FarFore: LEG_REST.FarFore - LEG_REST.FarUpper, FarPaw: LEG_REST.FarPaw - LEG_REST.FarFore,
  Tail1: tailRoot.r, Tail2: B.Tail2.rot - B.Tail1.rot, Tail3: B.Tail3.rot - B.Tail2.rot, Tail4: B.Tail4.rot - B.Tail3.rot,
};
// A foreleg: FK at rest; its IK (off at rest) takes over only to reach for something.
const legChain = (root, [u, fo, pa], target, ik) => `            <RootBone x="${f(root.x)}" y="${f(root.y)}" rotation="${f(root.r)}" length="${f(B[u].len)}" name="${u}" id="${id(u)}">
                <Bone length="${f(B[fo].len)}" rotation="${f(rest[fo])}" name="${fo}" id="${id(fo)}">
                    <IKConstraint targetId="${id(target)}" parentBoneCount="1" strength="0" name="${ik}" id="${id(ik)}"/>
                    <Bone length="${f(B[pa].len)}" rotation="${f(rest[pa])}" name="${pa}" id="${id(pa)}"/>
                </Bone>
            </RootBone>`;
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
${legChain(nearRoot, ['Upper', 'Fore', 'Paw'], 'Reach', 'ReachIK')}
${legChain(farRoot, ['FarUpper', 'FarFore', 'FarPaw'], 'FarReach', 'FarReachIK')}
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

// Where each paw's IK target sits when nothing is reaching: on the resting wrist.
const MOUSE = [-120, -20]; // the toy sits a little nearer than in the room, inside a pounce's reach
const mm = { ...meta.mouse, x0: meta.mouse.x0 + MOUSE[0], y0: meta.mouse.y0 + MOUSE[1], cx: meta.mouse.cx + MOUSE[0], cy: meta.mouse.cy + MOUSE[1] };
const wristRest = restPts.Fore.end, farWristRest = restPts.FarFore.end;
// Every mood timeline keys all of these, so a state never inherits a pose from the last one. Moods
// give the rest as offsets from here; ABS props are given as plain values.
const REST = {
  'Hips.rotation': rest.Hips, 'Hips.x': B.Hips.start[0], 'Hips.y': B.Hips.start[1], 'Chest.rotation': rest.Chest, 'Neck.rotation': rest.Neck,
  'Tail1.rotation': rest.Tail1, 'Tail2.rotation': rest.Tail2, 'Tail3.rotation': rest.Tail3, 'Tail4.rotation': rest.Tail4,
  'Upper.rotation': rest.Upper, 'Fore.rotation': rest.Fore, 'Paw.rotation': rest.Paw,
  'FarUpper.rotation': rest.FarUpper, 'FarFore.rotation': rest.FarFore, 'FarPaw.rotation': rest.FarPaw,
  'Reach.x': wristRest[0], 'Reach.y': wristRest[1], 'FarReach.x': farWristRest[0], 'FarReach.y': farWristRest[1],
  'ReachIK.strength': 0, 'FarReachIK.strength': 0,
  'Eyes.opacity': 1, 'img:happy.opacity': 0, 'img:sleep.opacity': 0, 'Zs.opacity': 0, 'Zs.y': 0,
  'img:nearPaw.opacity': 1, 'img:nearPawTop.opacity': 0, 'img:body.opacity': 1, 'img:bodyLoaf.opacity': 0,
  'img:nearUpper.opacity': 1, 'img:nearFore.opacity': 1, 'img:farUpper.opacity': 1, 'img:farFore.opacity': 1, 'img:farPaw.opacity': 1,
  'img:tail.opacity': 1, 'Pupils.scaleX': 1, 'Pupils.scaleY': 1,
};
const ABS = new Set(['ReachIK.strength', 'FarReachIK.strength', 'Eyes.opacity', 'img:happy.opacity', 'img:sleep.opacity', 'Zs.opacity', 'Zs.y', 'img:nearPaw.opacity', 'img:nearPawTop.opacity', 'img:body.opacity', 'img:bodyLoaf.opacity', 'img:nearUpper.opacity', 'img:nearFore.opacity', 'img:farUpper.opacity', 'img:farFore.opacity', 'img:farPaw.opacity', 'img:tail.opacity', 'Pupils.scaleX', 'Pupils.scaleY']);
const mood = (name, duration, loop, tracks) => {
  const all = Object.fromEntries(Object.entries(REST).map(([k, v]) => [k, [[0, ABS.has(k) ? v : 0, 'hold']]]));
  for (const [k, keys] of Object.entries(tracks)) all[k] = keys;
  const abs = (k, keys) => (ABS.has(k) ? keys : keys.map(([fr, v, how]) => [fr, REST[k] + v, how]));
  return `    <LinearAnimation ${loop ? 'loopValue="loop" ' : ''}duration="${duration}" name="${name}" id="${id('anim:' + name)}">
${Object.entries(all).map(([k, keys]) => { const [o, p] = k.split('.'); return track(o, p, abs(k, keys)); }).join('\n')}
    </LinearAnimation>`;
};
// a sine on one property's offset, over a timeline of `dur` frames: eased keys every quarter period
const sine = (amp, period, phase = 0, dur = period, base = 0) => {
  const at = (fr) => base + amp * Math.sin((2 * Math.PI * (fr - phase)) / period);
  const frames = new Set([0, dur]);
  for (let q = -8; q <= (4 * dur) / period + 8; q++) { const fr = Math.round(phase + (q * period) / 4); if (fr > 0 && fr < dur) frames.add(fr); }
  return [...frames].sort((a, b) => a - b).map((fr) => [fr, at(fr), 'cubic']);
};
// one eased move out and back: [start, peak, hold until, back by]
const swell = (amp, a, b, c, d, dur) => [[0, 0], [a, 0], [b, amp], [c, amp], [d, 0], [dur, 0]].filter(([fr], i, arr) => i === 0 || fr > arr[i - 1][0]);
const T = (n) => `Tail${n}.rotation`;
// the tail's slow wave while she's settled: each bone a little later and wider than the one before
const tailWave = (dur, amp = 1) => ({
  [T(1)]: sine(0.05 * amp, dur, 0, dur), [T(2)]: sine(0.07 * amp, dur, 18, dur),
  [T(3)]: sine(0.1 * amp, dur, 36, dur), [T(4)]: sine(0.14 * amp, dur, 54, dur),
});
// a breath: the chest lifts and the neck takes it back, so the head barely moves
const breath = (dur, period = 150, amp = 0.014) => ({ 'Chest.rotation': sine(-amp, period, 0, dur), 'Neck.rotation': sine(amp * 0.85, period, 0, dur) });
// one knead: the paw lifts, curls, and presses down; `at` is when it starts
const knead = (at, upper, fore, paw) => ({
  [upper]: [[at, 0], [at + 10, -0.06], [at + 22, 0.04], [at + 32, 0]],
  [fore]: [[at, 0], [at + 10, -0.26], [at + 22, 0.05], [at + 32, 0]],
  [paw]: [[at, 0], [at + 10, 0.3], [at + 22, -0.08], [at + 32, 0]],
});
const kneads = (starts, side, dur) => {
  const [u, fo, pa] = side === 'near' ? ['Upper', 'Fore', 'Paw'] : ['FarUpper', 'FarFore', 'FarPaw'];
  const out = { [`${u}.rotation`]: [[0, 0]], [`${fo}.rotation`]: [[0, 0]], [`${pa}.rotation`]: [[0, 0]] };
  for (const at of starts) for (const [k, keys] of Object.entries(knead(at, `${u}.rotation`, `${fo}.rotation`, `${pa}.rotation`))) out[k].push(...keys.slice(at === 0 ? 1 : 0));
  for (const k of Object.keys(out)) out[k].push([dur, 0]);
  return out;
};
const happyEyes = (on, off) => ({ 'Eyes.opacity': [[0, 1, 'hold'], [on, 0, 'hold'], [off, 1, 'hold']], 'img:happy.opacity': [[0, 0, 'hold'], [on, 1, 'hold'], [off, 0, 'hold']] });

// ---------- her moods ----------
// settled: the default. She breathes, her tail sways, her paws stay folded.
const settle = mood('settle', 300, false, { ...breath(300), ...tailWave(300) });
// flick: the tip of her tail snaps twice, the rest of her doesn't notice
const flick = mood('flick', 90, false, {
  ...breath(90, 90, 0.01),
  [T(3)]: [[0, 0], [8, 0.16], [18, -0.06], [28, 0.12], [44, 0], [90, 0]],
  [T(4)]: [[0, 0], [7, 0.5, 'linear'], [15, -0.16, 'linear'], [24, 0.42], [36, -0.05], [56, 0], [90, 0]],
});
// tilt: a curious head tilt, held, then back
const tilt = mood('tilt', 150, false, {
  'Neck.rotation': [[0, 0], [14, 0], [30, 0.2], [96, 0.18], [124, 0], [150, 0]],
  'Chest.rotation': swell(-0.02, 10, 30, 96, 124, 150),
  [T(4)]: [[0, 0], [30, 0.18], [96, 0.12], [130, 0], [150, 0]],
});
// knead: content, alternating paws, eyes squeezed shut
const knead1 = mood('knead', 220, false, {
  ...kneads([16, 76, 136], 'near', 220), ...kneads([46, 106, 166], 'far', 220),
  ...happyEyes(22, 204),
  'Chest.rotation': [[0, 0], [26, -0.012], [56, 0.006], [86, -0.012], [116, 0.006], [146, -0.012], [176, 0.006], [220, 0]],
  ...tailWave(220, 0.6),
});
// tap: she lifts the near paw, considers the air in front of her, bats it twice, folds it away
const tap = mood('tap', 190, false, {
  'Neck.rotation': [[0, 0], [16, 0.1], [92, 0.1], [128, 0], [190, 0]],
  'Upper.rotation': [[0, 0], [18, 0], [40, -0.42], [54, -0.38], [60, -0.2, 'linear'], [68, -0.4], [74, -0.22, 'linear'], [84, -0.38], [100, -0.34], [136, 0], [190, 0]],
  'Fore.rotation': [[0, 0], [18, 0], [40, -0.56], [54, -0.5], [60, -0.14, 'linear'], [68, -0.52], [74, -0.16, 'linear'], [84, -0.5], [100, -0.44], [136, 0], [190, 0]],
  'Paw.rotation': [[0, 0], [18, 0], [40, 0.55], [54, 0.5], [60, 0.05, 'linear'], [68, 0.5], [74, 0.05, 'linear'], [84, 0.5], [100, 0.4], [136, 0], [190, 0]],
  'Chest.rotation': swell(-0.03, 18, 40, 100, 136, 190),
  [T(4)]: [[0, 0], [60, 0.2, 'linear'], [66, -0.1, 'linear'], [74, 0.2], [100, 0], [190, 0]],
});
// pet: eyes squeeze happy, chin lifts into the hand, tail goes up with a curl, paws knead
const pet = mood('pet', 150, false, {
  ...happyEyes(4, 136),
  'Neck.rotation': [[0, 0], [18, -0.16], [110, -0.12], [146, 0]],
  'Chest.rotation': [[0, 0], [18, -0.04], [120, -0.03], [146, 0]],
  ...kneads([30, 90], 'near', 150), ...kneads([60], 'far', 150),
  [T(1)]: [[0, 0], [16, 0.32], [120, 0.3], [146, 0]],
  [T(2)]: [[0, 0], [16, -0.18], [120, -0.16], [146, 0]],
  [T(3)]: [[0, 0], [16, -0.12], [120, -0.1], [146, 0]],
  [T(4)]: [[0, 0], [16, 0.2], [28, 0.05], [40, 0.22], [52, 0.06], [64, 0.2], [100, 0.08], [146, 0]],
});
// pounce: notice, crouch and wiggle, launch, both paws land on the mouse, pat-pat, fold back up
const target = [mm.x0 + 46, mm.y0 + 12]; // the mouse's back, where her near wrist lands
const farTarget = [target[0] - 34, target[1] - 6];
const LUNGE = 60;
const ikPath = (rest0, to, lead) => ({
  x: [[0, rest0[0]], [40 + lead, rest0[0], 'linear'], [44 + lead, (rest0[0] + to[0]) / 2 + 20], [50 + lead, to[0]], [82, to[0]], [108, rest0[0]], [132, rest0[0]]],
  y: [[0, rest0[1]], [40 + lead, rest0[1], 'linear'], [44 + lead, Math.min(rest0[1], to[1]) - 70], [50 + lead, to[1]], [58, to[1] - 18], [64, to[1]], [70, to[1] - 12], [76, to[1]], [82, to[1]], [108, rest0[1]], [132, rest0[1]]],
});
const nearPath = ikPath(wristRest, target, 0), farPath = ikPath(farWristRest, farTarget, 2);
const pounce = mood('pounce', 132, false, {
  'Neck.rotation': [[0, 0], [14, 0.14], [82, 0.12], [116, 0], [132, 0]],
  'Chest.rotation': [[0, 0], [14, 0.06], [38, 0.06], [48, 0.1], [82, 0.1], [116, 0], [132, 0]],
  'Hips.rotation': [[0, 0], [14, -0.06], [38, -0.06], [48, 0.02], [82, 0.02], [116, 0], [132, 0]],
  'Hips.x': [[0, 0], [16, 0], [20, -5, 'linear'], [24, 5, 'linear'], [28, -5, 'linear'], [32, 5, 'linear'], [36, -4], [40, -8], [48, LUNGE], [82, LUNGE - 4], [118, 0], [132, 0]],
  'Reach.x': nearPath.x.map(([fr, v, h]) => [fr, v - REST['Reach.x'], h]), 'Reach.y': nearPath.y.map(([fr, v, h]) => [fr, v - REST['Reach.y'], h]),
  'FarReach.x': farPath.x.map(([fr, v, h]) => [fr, v - REST['FarReach.x'], h]), 'FarReach.y': farPath.y.map(([fr, v, h]) => [fr, v - REST['FarReach.y'], h]),
  'ReachIK.strength': [[0, 0, 'hold'], [38, 0], [44, 1], [82, 1], [106, 0], [132, 0]],
  'FarReachIK.strength': [[0, 0, 'hold'], [40, 0], [46, 1], [82, 1], [106, 0], [132, 0]],
  'Paw.rotation': [[0, 0], [38, 0], [44, -0.25], [50, 0.15], [82, 0.1], [106, 0], [132, 0]],
  'FarPaw.rotation': [[0, 0], [40, 0], [46, -0.25], [52, 0.15], [82, 0.1], [106, 0], [132, 0]],
  'Upper.rotation': [[0, 0], [14, -0.08], [38, -0.1], [44, -0.1], [106, 0], [132, 0]],
  [T(1)]: [[0, 0], [14, -0.35], [82, -0.3], [118, 0], [132, 0]],
  [T(4)]: [[0, 0], [16, 0.3, 'linear'], [20, -0.1, 'linear'], [24, 0.3, 'linear'], [28, -0.1, 'linear'], [32, 0.3, 'linear'], [38, 0], [132, 0]],
});
const napPose = { neck: 0.26, t: [-0.45, -0.85, -0.95, -1.05] }; // tail lowered and draped over the bolster
// Her body is painted in a forward crouch, rump high and chest low; asleep that reads as sliding
// down the cushion. So she lies level: the whole of her tips back by LEVEL about the middle of her
// belly (rump down, chest up). Hips is the root, so that's its rotation plus the move that keeps
// the pivot still. `levelKeys` gives Hips' three tracks easing from one tip (0..1) to another.
const LEVEL = deg(-12), PIVOT = A(375, 330);
const tipAt = (k) => {
  const a = LEVEL * k, v = sub(PIVOT, B.Hips.start), r = rot(v, a);
  return { rotation: a, x: v[0] - r[0], y: v[1] - r[1] };
};
const levelKeys = (from, to, f0, f1, extra = {}) => Object.fromEntries(['rotation', 'x', 'y'].map((p) => [`Hips.${p}`, [
  [0, tipAt(from)[p]], ...(f0 > 0 ? [[f0, tipAt(from)[p]]] : []),
  ...[0.25, 0.5, 0.75].map((t) => [Math.round(f0 + (f1 - f0) * t), tipAt(from + (to - from) * (t * t * (3 - 2 * t)))[p], 'linear']),
  [f1, tipAt(to)[p]], ...(extra[p] ?? []),
]]));
// Asleep, her forelegs fold under her like a loaf: elbows forward under her chin, forearms back
// along her chest, paws tucked beneath it, toes pointing back. World angles, degrees.
const NAP_LEGS = { Upper: 22, Fore: 188, Paw: 168, FarUpper: 28, FarFore: 192, FarPaw: 172 };
// ...as offsets from the rest pose (each joint the short way round: the elbows close, not open)
const fold = {};
for (const ch of [['Upper', 'Fore', 'Paw'], ['FarUpper', 'FarFore', 'FarPaw']]) {
  const local = (w) => ch.map((n, i) => (i ? w[n] - w[ch[i - 1]] : w[n]));
  const nap0 = local(Object.fromEntries(ch.map((n) => [n, deg(NAP_LEGS[n])]))), rest0 = local(LEG_REST);
  ch.forEach((n, i) => { let d = nap0[i] - rest0[i]; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; fold[n] = d; });
}
const LEGS6 = ['Upper', 'Fore', 'Paw', 'FarUpper', 'FarFore', 'FarPaw'];
const folded = Object.fromEntries(LEGS6.map((n) => [`${n}.rotation`, [[0, fold[n]]]]));
// Folded back, the near paw would show its pads on top: the padless paw (beneath it) takes over.
// Then, tucked right under her, the legs go out of sight and her body becomes a loaf: the loaf
// switches on beneath the body, and the body fades off it (so nothing is ever see-through).
const op = (n) => `img:${n}.opacity`;
const NEAR_IMGS = ['nearUpper', 'nearFore'], FAR_IMGS = ['farUpper', 'farFore', 'farPaw'];
const gone = (keys) => (names) => Object.fromEntries(names.map((n) => [op(n), keys]));
const intoLoaf = {
  [op('nearPaw')]: [[0, 1, 'hold'], [140, 1], [166, 0]],
  [op('nearPawTop')]: [[0, 0, 'hold'], [140, 1, 'hold'], [186, 1], [214, 0]],
  ...gone([[0, 1, 'hold'], [186, 1], [214, 0]])(NEAR_IMGS),
  ...gone([[0, 1, 'hold'], [206, 1], [234, 0]])(FAR_IMGS),
  [op('bodyLoaf')]: [[0, 0, 'hold'], [176, 1, 'hold']],
  [op('body')]: [[0, 1, 'hold'], [176, 1], [214, 0]],
};
const loaf = {
  ...gone([[0, 0, 'hold']])(['nearPaw', 'nearPawTop', ...NEAR_IMGS, ...FAR_IMGS, 'body']),
  [op('bodyLoaf')]: [[0, 1, 'hold']],
};
// waking: the body comes back over the loaf, the legs reappear (still tucked), then stretch out
const outOfLoaf = {
  [op('body')]: [[0, 0], [22, 1]], [op('bodyLoaf')]: [[0, 1, 'hold'], [24, 0, 'hold']],
  ...gone([[0, 0], [20, 1]])(NEAR_IMGS), ...gone([[0, 0], [26, 1]])(FAR_IMGS),
  [op('nearPawTop')]: [[0, 0], [20, 1, 'hold'], [62, 0, 'hold']],
  [op('nearPaw')]: [[0, 0, 'hold'], [40, 0], [62, 1]],
};
// drowse: nobody's here; her head grows heavy, her tail curls round, her paws fold under her.
// Someone coming back wakes her.
const drowse = mood('drowse', 240, false, {
  ...breath(240, 160, 0.016),
  ...levelKeys(0, 1, 60, 220),
  'Neck.rotation': [[0, 0], [200, 0.16], [240, 0.18]],
  ...Object.fromEntries([1, 2, 3, 4].map((n) => [T(n), [[0, 0], [240, napPose.t[n - 1] * 0.7]]])),
  // the near paw first, then the far one
  ...Object.fromEntries(LEGS6.map((n, i) => [`${n}.rotation`, [[0, 0], [i < 3 ? 110 : 140, 0], [i < 3 ? 200 : 228, fold[n]], [240, fold[n]]]])),
  ...intoLoaf,
});
// nap: asleep, slow deep breaths, z's
const nap = mood('nap', 360, true, {
  'Eyes.opacity': [[0, 0, 'hold']], 'img:sleep.opacity': [[0, 1, 'hold']],
  'Chest.rotation': sine(-0.02, 180, 0, 360, 0.04),
  'Neck.rotation': sine(0.018, 180, 0, 360, napPose.neck),
  ...levelKeys(1, 1, 0, 360),
  ...folded, ...loaf,
  [T(1)]: [[0, napPose.t[0]]], [T(2)]: [[0, napPose.t[1]]], [T(3)]: [[0, napPose.t[2]]], [T(4)]: sine(0.06, 360, 0, 360, napPose.t[3]),
  'Zs.opacity': [[0, 0], [80, 1], [220, 1], [300, 0], [360, 0]],
  'Zs.y': [[0, 14], [300, -24, 'linear'], [360, 14, 'hold']],
});
// wake: someone's back. Eyes open, then the big front stretch: paws out, chest down, rump up.
const wake = mood('wake', 170, false, {
  'Eyes.opacity': [[0, 0, 'hold'], [34, 1, 'hold']], 'img:sleep.opacity': [[0, 1, 'hold'], [34, 0, 'hold']],
  'Neck.rotation': [[0, napPose.neck], [30, 0.1], [60, 0.14], [104, 0.12], [150, 0], [170, 0]],
  'Chest.rotation': [[0, 0.04], [30, 0], [64, 0.12], [104, 0.12], [150, 0], [170, 0]],
  // level again first, then the stretch tips her rump up
  ...levelKeys(1, 0, 0, 36, { rotation: [[64, -0.1], [104, -0.1], [150, 0], [170, 0]], x: [[170, 0]], y: [[170, 0]] }),
  // the paws come out from under her straight into the stretch
  'Upper.rotation': [[0, fold.Upper], [24, fold.Upper], [66, -0.62], [104, -0.6], [146, 0], [170, 0]],
  'Fore.rotation': [[0, fold.Fore], [24, fold.Fore], [66, 0.42], [104, 0.4], [146, 0], [170, 0]],
  'Paw.rotation': [[0, fold.Paw], [24, fold.Paw], [66, -0.3], [96, -0.36], [146, 0], [170, 0]],
  'FarUpper.rotation': [[0, fold.FarUpper], [30, fold.FarUpper], [70, -0.55], [104, -0.52], [148, 0], [170, 0]],
  'FarFore.rotation': [[0, fold.FarFore], [30, fold.FarFore], [70, 0.38], [104, 0.36], [148, 0], [170, 0]],
  'FarPaw.rotation': [[0, fold.FarPaw], [30, fold.FarPaw], [70, -0.26], [148, 0], [170, 0]],
  ...outOfLoaf,
  [T(1)]: [[0, napPose.t[0]], [40, -0.2], [70, 0.3], [110, 0.28], [150, 0], [170, 0]],
  [T(2)]: [[0, napPose.t[1]], [40, -0.1], [70, -0.1], [150, 0], [170, 0]],
  [T(3)]: [[0, napPose.t[2]], [40, 0], [70, -0.08], [150, 0], [170, 0]],
  [T(4)]: [[0, napPose.t[3]], [40, 0], [76, 0.25], [92, 0.05], [108, 0.22], [150, 0], [170, 0]],
});
// blinks, on their own layer: mostly single, now and then a double
const blink = `    <LinearAnimation duration="240" name="blink" id="${id('anim:blink')}">
${track('Eyes', 'scaleY', [[0, 1, 'hold'], [200, 1, 'linear'], [206, 0.08, 'linear'], [214, 1, 'hold'], [240, 1, 'hold']])}
    </LinearAnimation>`;
const blink2 = `    <LinearAnimation duration="240" name="blink2" id="${id('anim:blink2')}">
${track('Eyes', 'scaleY', [[0, 1, 'hold'], [150, 1, 'linear'], [156, 0.08, 'linear'], [163, 1, 'linear'], [172, 1, 'linear'], [178, 0.08, 'linear'], [186, 1, 'hold'], [240, 1, 'hold']])}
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
const fire = (p) => `<ListenerViewModelChange><BindablePropertyTrigger propertyValue="1"><DataBindContext sourcePathIds="${vm}-${p}" propertyKey="686" direction="true"/></BindablePropertyTrigger></ListenerViewModelChange>`;
const setAway = (v) => `<ListenerViewModelChange><BindablePropertyBoolean propertyValue="${v}"><DataBindContext sourcePathIds="${vm}-${pAway}" propertyKey="634" direction="true"/></BindablePropertyBoolean></ListenerViewModelChange>`;
const S = (n) => id('s:' + n);
const go = (to, ms, extra = '') => `                <StateTransition stateToId="${S(to)}" duration="${ms}"${extra}/>`;
const goIf = (to, ms, cond, extra = '') => `                <StateTransition stateToId="${S(to)}" duration="${ms}"${extra}>${cond}</StateTransition>`;
const atEnd = (to, ms, weight) => go(to, ms, ` enableExitTime="true" exitTimeIsPercetange="true" exitTime="100"${weight ? ` randomWeight="${weight}"` : ''}`);
// what can interrupt her whenever she's awake and settled
const interrupts = [goIf('pet', 160, trig(pPet)), goIf('pounce', 120, trig(pPounce)), goIf('drowse', 600, isAway('true'))];
const state = (n, anim, x, y, attrs, transitions) => `            <AnimationState x="${x}" y="${y}" animationId="${id('anim:' + anim)}"${attrs} id="${S(n)}">
${transitions.join('\n')}
            </AnimationState>`;
// From either settled state she picks at random what to do next: mostly stay settled.
const next = (self) => [atEnd(self === 'settleA' ? 'settleB' : 'settleA', 300, 5), atEnd('flick', 200, 2), atEnd('tilt', 300, 2), atEnd('tap', 300, 2), atEnd('knead', 300, 1)];
const machine = `    <StateMachine name="Kitten" id="${id('sm')}">
        <StateMachineListenerSingle targetId="${id('Room')}" listenerTypeValue="move" name="Watch the pointer"><ListenerAlignTarget targetId="${id('Pointer')}"/></StateMachineListenerSingle>
        <StateMachineListenerSingle targetId="${id('Room')}" listenerTypeValue="enter" name="Someone's here">${setAway('false')}</StateMachineListenerSingle>
        <StateMachineListenerSingle targetId="${id('Room')}" listenerTypeValue="exit" name="Alone">${setAway('true')}</StateMachineListenerSingle>
        <StateMachineListenerSingle targetId="${id('PetZone')}" listenerTypeValue="click" name="Pet her">${fire(pPet)}</StateMachineListenerSingle>
        <StateMachineListenerSingle targetId="${id('MouseZone')}" listenerTypeValue="click" name="Nudge the mouse">${fire(pPounce)}</StateMachineListenerSingle>
        <StateMachineLayer name="Mood" id="${id('layer:mood')}">
            <AnyState x="160" y="-200"/>
            <ExitState x="900" y="-200"/>
            <EntryState x="0" y="0"><StateTransition stateToId="${S('nap')}"/></EntryState>
${state('settleA', 'settle', 200, -60, ' random="true" reset="true"', [...interrupts, ...next('settleA')])}
${state('settleB', 'settle', 200, 60, ' random="true" reset="true"', [...interrupts, ...next('settleB')])}
${state('flick', 'flick', 480, -240, ' reset="true"', [...interrupts, atEnd('settleA', 200)])}
${state('tilt', 'tilt', 480, -120, ' reset="true"', [...interrupts, atEnd('settleA', 300)])}
${state('tap', 'tap', 480, 0, ' reset="true"', [...interrupts, atEnd('settleA', 300)])}
${state('knead', 'knead', 480, 120, ' reset="true"', [...interrupts, atEnd('settleA', 300)])}
${state('pet', 'pet', 760, -120, ' reset="true"', [goIf('pounce', 120, trig(pPounce)), atEnd('settleA', 260)])}
${state('pounce', 'pounce', 760, 40, ' reset="true"', [goIf('pet', 200, trig(pPet)), atEnd('settleA', 260)])}
${state('drowse', 'drowse', 200, 240, ' reset="true"', [goIf('settleA', 500, isAway('false'), ' enableEarlyExit="true"'), goIf('pet', 200, trig(pPet)), atEnd('nap', 900)])}
${state('nap', 'nap', 480, 300, '', [goIf('wake', 400, isAway('false'), ' enableEarlyExit="true"'), goIf('pet', 300, trig(pPet))])}
${state('wake', 'wake', 760, 300, ' reset="true"', [goIf('pet', 200, trig(pPet)), goIf('pounce', 160, trig(pPounce)), atEnd('settleA', 300)])}
        </StateMachineLayer>
        <StateMachineLayer name="Blink" id="${id('layer:blink')}">
            <AnyState x="160" y="-140"/>
            <ExitState x="600" y="-140"/>
            <EntryState x="0" y="0"><StateTransition stateToId="${S('blinkA')}"/></EntryState>
${state('blinkA', 'blink', 200, -60, ' random="true" reset="true"', [atEnd('blinkB', 0, 3), atEnd('blinkTwice', 0, 1)])}
${state('blinkB', 'blink', 200, 60, ' random="true" reset="true"', [atEnd('blinkA', 0, 3), atEnd('blinkTwice', 0, 1)])}
${state('blinkTwice', 'blink2', 440, 0, ' reset="true"', [atEnd('blinkA', 0)])}
        </StateMachineLayer>
    </StateMachine>`;

// ---------- the scene ----------
const plain = (part, at = meta[part]) => `    <Image x="${f(at.cx)}" y="${f(at.cy)}" assetId="${id('asset:' + part)}" name="${part}" id="${id('img:' + part)}"/>`;
const rect = (name, x, y, w, h, color) => `    <Shape x="${f(x)}" y="${f(y)}" name="${name}" id="${id(name)}">
        <Rectangle width="${f(w)}" height="${f(h)}" originX="0" originY="0" name="Path"/>
        <Fill name="Fill"><SolidColor colorValue="${color}" name="Color"/></Fill>
    </Shape>`;
const WALL_Y = 529;
const legImg = (part) => imageWithMesh(part, quad(part, LEG_PARTS[part]));
const ASSETS = ['tail', 'body', 'bodyLoaf', 'head', 'nearUpper', 'nearFore', 'nearPaw', 'nearPawTop', 'farUpper', 'farFore', 'farPaw', 'eyes', 'pupils', 'happy', 'sleep', 'z', 'mouse', 'cushion'];
const scene = `<Rive version="1" kind="fragment">
<Artboard defaultStateMachineId="${id('sm')}" viewModelId="${vm}" viewModelInstanceId="${id('vmi')}" width="1400" height="840" styleId="${id('style')}" name="Kitten" id="${id('artboard')}">
    <LayoutComponentStyle name="Artboard Style" id="${id('style')}"/>
${machine}
    <Node x="${f(mm.cx - 20)}" y="${f(mm.cy - 10)}" name="Pointer" id="${id('Pointer')}"/>
    <Node x="${f(wristRest[0])}" y="${f(wristRest[1])}" name="Reach" id="${id('Reach')}"/>
    <Node x="${f(farWristRest[0])}" y="${f(farWristRest[1])}" name="FarReach" id="${id('FarReach')}"/>
    <Joystick posX="${f(B.Head.start[0])}" posY="${f(B.Head.start[1])}" width="1400" height="840" xId="${id('anim:lookX')}" yId="${id('anim:lookY')}" handleSourceId="${id('Pointer')}" name="Gaze"/>
${rect('PetZone', 420, 240, 640, 300, '00FFFFFF')}
${rect('MouseZone', mm.x0 - 10, mm.y0 - 10, mm.w + 20, mm.h + 20, '00FFFFFF')}
${skeleton}
${legImg('nearPaw')}
${legImg('nearPawTop')}
${legImg('nearFore')}
${legImg('nearUpper')}
${imageWithMesh('head', headMesh)}
${imageWithMesh('body', bodyMesh)}
${imageWithMesh('bodyLoaf', loafMesh)}
${legImg('farPaw')}
${legImg('farFore')}
${legImg('farUpper')}
${imageWithMesh('tail', tailMesh)}
${plain('mouse', mm)}
${plain('cushion')}
${rect('Floor', 0, WALL_Y, 1400, 840 - WALL_Y, 'FFF5E6CF')}
${rect('Room', 0, 0, 1400, 840, 'FFFFF9F0')}
${[settle, flick, tilt, knead1, tap, pet, pounce, drowse, nap, wake, blink, blink2, lookX, lookY].join('\n')}
</Artboard>
<ViewModel defaultInstanceId="${id('vmi')}" name="Kitten" id="${vm}">
    <ViewModelPropertyTrigger name="pet" id="${pPet}"/>
    <ViewModelPropertyTrigger name="pounce" id="${pPounce}"/>
    <ViewModelPropertyBoolean name="away" id="${pAway}"/>
    <ViewModelInstance exports="true" name="Default" id="${id('vmi')}">
        <ViewModelInstanceTrigger viewModelPropertyId="${pPet}"/>
        <ViewModelInstanceTrigger viewModelPropertyId="${pPounce}"/>
        <ViewModelInstanceBoolean propertyValue="true" viewModelPropertyId="${pAway}"/>
    </ViewModelInstance>
</ViewModel>
${ASSETS.map((p) => `<ImageAsset file="art/${p}.png" name="${p}" id="${id('asset:' + p)}"/>`).join('\n')}
</Rive>
`;
fs.writeFileSync(path.join(OUT, 'scene.rml'), scene);

// ---------- the bare kitten, for the room's hybrid (../kitten-bare) ----------
// Only her: no room, no toys, no pointer listeners, on a transparent artboard cropped to the room's
// kitten layer (its viewBox, 40 88 656 376 in kitten units, is this box). The page tells her what's
// happening through the view model, and GSAP still moves the layer she's drawn in: leaps, which
// way she faces, squash and stretch. Everything her body does is here.
const BARE = { x: 40, y: 56, w: 1312, h: 752 };
const bvm = id('bvm');
const BOOLS = ['asleep', 'calm', 'stalk', 'airborne', 'boxed'], NUMS = ['lookX', 'lookY'], TRIGS = ['pet', 'happy', 'pat', 'startle', 'slowBlink'];
const P = Object.fromEntries([...BOOLS, ...NUMS, ...TRIGS].map((n) => [n, id('bvm:' + n)]));
const bTrig = (n) => `<TransitionViewModelCondition><TransitionPropertyViewModelComparator><BindablePropertyTrigger><DataBindContext sourcePathIds="${bvm}-${P[n]}" propertyKey="686"/></BindablePropertyTrigger></TransitionPropertyViewModelComparator><TransitionValueTriggerComparator/></TransitionViewModelCondition>`;
const bIs = (n, v) => `<TransitionViewModelCondition><TransitionPropertyViewModelComparator><BindablePropertyBoolean><DataBindContext sourcePathIds="${bvm}-${P[n]}" propertyKey="634"/></BindablePropertyBoolean></TransitionPropertyViewModelComparator><TransitionValueBooleanComparator value="${v}"/></TransitionViewModelCondition>`;

// Her forelegs as she paints them, straight out: the reach she lands on things with (offsets from rest).
const wrap = (d) => { while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };
const reach = {};
for (const ch of [['Upper', 'Fore', 'Paw'], ['FarUpper', 'FarFore', 'FarPaw']]) {
  const bind = ch.map((n, i) => (i ? B[n].rot - B[ch[i - 1]].rot : B[n].rot));
  const rest0 = ch.map((n, i) => (i ? LEG_REST[n] - LEG_REST[ch[i - 1]] : LEG_REST[n]));
  ch.forEach((n, i) => { reach[n] = wrap(bind[i] - rest0[i]); });
}
const crouch = { Upper: deg(9), FarUpper: deg(8) };
// every leg joint through a list of [frame, pose, ease] (a pose is a map of offsets; missing = rest)
const legPose = (frames) => Object.fromEntries(LEGS6.map((n) => [`${n}.rotation`, frames.map(([fr, pose, how]) => [fr, (pose ?? {})[n] ?? 0, how])]));
const pupils = (keys) => ({ 'Pupils.scaleX': keys, 'Pupils.scaleY': keys });

// still: reduced motion. Settled, and nothing moves.
const still = mood('still', 60, false, {});
// happy: eyes squeezed, tail up with a curl (she caught it; she's glad you're here)
const happyM = mood('happy', 80, false, {
  ...happyEyes(3, 66), ...breath(80, 80, 0.01),
  'Neck.rotation': [[0, 0], [14, -0.08], [62, -0.06], [80, 0]],
  [T(1)]: [[0, 0], [14, 0.3], [62, 0.28], [80, 0]], [T(2)]: [[0, 0], [14, -0.16], [62, -0.14], [80, 0]],
  [T(4)]: [[0, 0], [14, 0.2], [28, 0.05], [40, 0.2], [80, 0]],
});
// stalk: a toy is moving near her. Crouched, paws gathered under her, rump wiggling, pupils wide.
const wig = (a, b) => [[0, a, 'linear'], [6, b, 'linear'], [12, a, 'linear'], [18, b, 'linear'], [24, a]];
const stalkM = mood('stalk', 24, true, {
  ...legPose([[0, crouch]]),
  'Hips.x': wig(-4, 4), 'Hips.rotation': [[0, -0.06]], 'Chest.rotation': [[0, 0.06]], 'Neck.rotation': [[0, 0.12]],
  ...pupils([[0, 1.3]]),
  [T(1)]: [[0, -0.2]], [T(4)]: wig(0.25, -0.1),
});
// air: mid-leap. Her paws unfold out in front of her, her tail streams behind.
const air = mood('air', 30, false, {
  ...legPose([[0, null], [14, reach]]),
  'Chest.rotation': [[0, 0], [14, -0.05]], 'Hips.rotation': [[0, 0], [14, 0.03]], 'Neck.rotation': [[0, 0], [14, -0.04]],
  ...pupils([[0, 1], [10, 1.25]]),
  [T(1)]: [[0, 0], [14, -0.3]], [T(2)]: [[0, 0], [14, -0.12]], [T(3)]: [[0, 0], [14, 0.1]], [T(4)]: [[0, 0], [16, 0.2]],
});
// land: down on nothing in particular; the paws fold back as she lands
const land = mood('land', 26, false, {
  ...legPose([[0, reach], [20, null]]),
  'Chest.rotation': [[0, -0.05], [6, 0.04], [20, 0]], 'Hips.rotation': [[0, 0.03], [20, 0]],
  ...pupils([[0, 1.25], [16, 1]]),
  [T(1)]: [[0, -0.3], [22, 0]], [T(2)]: [[0, -0.12], [22, 0]], [T(3)]: [[0, 0.1], [22, 0]], [T(4)]: [[0, 0.2], [24, 0]],
});
// pat: down on a toy. Pat-pat with the near paw, pleased with herself, then the paws fold away.
const PAT = deg(-9);
const pat = mood('pat', 96, false, {
  ...legPose([[0, reach], [34, reach], [64, null]]),
  'Fore.rotation': [[0, reach.Fore], [5, reach.Fore + PAT, 'linear'], [11, reach.Fore], [16, reach.Fore + PAT, 'linear'], [22, reach.Fore], [34, reach.Fore], [64, 0]],
  'Chest.rotation': [[0, 0.04], [24, 0.02], [64, 0]],
  ...pupils([[0, 1.25], [24, 1]]),
  ...happyEyes(26, 84),
  [T(1)]: [[0, -0.1], [26, 0.28], [80, 0.24], [96, 0]], [T(4)]: [[0, 0.1], [26, 0.2], [40, 0.05], [52, 0.2], [96, 0]],
});
// on her own layers: a startle (pupils go wide), a slow blink (she likes you), the box (only her
// head shows over the rim), and nothing (a layer at rest leaves the others alone)
const plainAnim = (name, dur, tracks) => `    <LinearAnimation duration="${dur}" name="${name}" id="${id('anim:' + name)}">
${tracks.join('\n')}
    </LinearAnimation>`;
const startle = plainAnim('startle', 72, ['scaleX', 'scaleY'].map((p) => track('Pupils', p, [[0, 1], [9, 1.45], [63, 1.45], [72, 1]])));
const slowBlink = plainAnim('slowBlink', 84, [track('Eyes', 'scaleY', [[0, 1], [27, 0.12], [57, 0.12], [84, 1]])]);
const IN_BOX = ['body', 'bodyLoaf', 'tail', 'nearUpper', 'nearFore', 'nearPaw', 'nearPawTop', 'farUpper', 'farFore', 'farPaw'];
const boxIn = plainAnim('boxIn', 1, IN_BOX.map((n) => track('img:' + n, 'opacity', [[0, 0, 'hold']])));
const none = `    <LinearAnimation duration="1" name="none" id="${id('anim:none')}"/>`;

const BS = (n) => id('bs:' + n);
const bGo = (to, ms, conds = [], extra = '') => `                <StateTransition stateToId="${BS(to)}" duration="${ms}"${extra}>${conds.join('')}</StateTransition>`;
const bEnd = (to, ms, conds = [], weight) => bGo(to, ms, conds, ` enableExitTime="true" exitTimeIsPercetange="true" exitTime="100"${weight ? ` randomWeight="${weight}"` : ''}`);
const bState = (n, anim, x, y, attrs, transitions) => `            <AnimationState x="${x}" y="${y}" animationId="${id('anim:' + anim)}"${attrs} id="${BS(n)}">
${transitions.join('\n')}
            </AnimationState>`;
const EARLY = ' enableEarlyExit="true"';
const toAir = bGo('air', 100, [bIs('airborne', true)]);
const toPet = bGo('pet', 160, [bTrig('pet')]);
const toHappy = bGo('happy', 160, [bTrig('happy')]);
const toStalk = bGo('stalk', 200, [bIs('stalk', true)]);
const toDrowse = bGo('drowse', 600, [bIs('asleep', true)]);
const awake = [toAir, toPet, toHappy, toStalk, toDrowse];
// settled, she picks at random what to do next (mostly: stay settled); with reduced motion, nothing
const moving = bIs('calm', false);
const bNext = (self) => [
  bEnd(self === 'settleA' ? 'settleB' : 'settleA', 300, [moving], 5), bEnd('flick', 200, [moving], 2), bEnd('tilt', 300, [moving], 2),
  bEnd('tap', 300, [moving], 2), bEnd('knead', 300, [moving], 1), bEnd('still', 300, [bIs('calm', true)], 1),
];
const bareMachine = `    <StateMachine name="Mocha" id="${id('bsm')}">
        <StateMachineLayer name="Mood" id="${id('blayer:mood')}">
            <AnyState x="160" y="-200"/>
            <ExitState x="1000" y="-200"/>
            <EntryState x="0" y="0"><StateTransition stateToId="${BS('nap')}"/></EntryState>
${bState('settleA', 'settle', 200, -60, ' random="true" reset="true"', [...awake, ...bNext('settleA')])}
${bState('settleB', 'settle', 200, 60, ' random="true" reset="true"', [...awake, ...bNext('settleB')])}
${bState('still', 'still', 200, -200, ' reset="true"', [...awake, bGo('settleA', 300, [moving])])}
${['flick', 'tilt', 'tap', 'knead'].map((n, i) => bState(n, n, 480, -240 + i * 120, ' reset="true"', [...awake, bEnd('settleA', n === 'flick' ? 200 : 300)])).join('\n')}
${bState('happy', 'happy', 760, -240, ' reset="true"', [toAir, toPet, toStalk, toDrowse, bEnd('settleA', 260)])}
${bState('pet', 'pet', 760, -120, ' reset="true"', [toAir, toStalk, toDrowse, bEnd('settleA', 260)])}
${bState('stalk', 'stalk', 760, 0, '', [toAir, toPet, bGo('settleA', 250, [bIs('stalk', false)])])}
${bState('air', 'air', 1000, 0, ' reset="true"', [bGo('pat', 80, [bTrig('pat')]), bGo('land', 80, [bIs('airborne', false)])])}
${bState('land', 'land', 1000, 120, ' reset="true"', [...awake, bEnd('settleA', 200)])}
${bState('pat', 'pat', 1000, -120, ' reset="true"', [toAir, toStalk, bEnd('settleA', 260)])}
${bState('drowse', 'drowse', 200, 240, ' reset="true"', [bGo('settleA', 500, [bIs('asleep', false)], EARLY), toAir, toPet, bEnd('nap', 900)])}
${bState('nap', 'nap', 480, 300, '', [toAir, bGo('pet', 300, [bTrig('pet')]), bGo('wake', 400, [bIs('asleep', false)], EARLY)])}
${bState('wake', 'wake', 760, 300, ' reset="true"', [...awake, bEnd('settleA', 300)])}
        </StateMachineLayer>
        <StateMachineLayer name="Blink" id="${id('blayer:blink')}">
            <AnyState x="160" y="-140"/>
            <ExitState x="600" y="-140"/>
            <EntryState x="0" y="0"><StateTransition stateToId="${BS('blinkA')}"/></EntryState>
${bState('blinkA', 'blink', 200, -60, ' random="true" reset="true"', [bGo('slowBlink', 0, [bTrig('slowBlink')]), bEnd('blinkB', 0, [], 3), bEnd('blinkTwice', 0, [], 1)])}
${bState('blinkB', 'blink', 200, 60, ' random="true" reset="true"', [bGo('slowBlink', 0, [bTrig('slowBlink')]), bEnd('blinkA', 0, [], 3), bEnd('blinkTwice', 0, [], 1)])}
${bState('blinkTwice', 'blink2', 440, 0, ' reset="true"', [bGo('slowBlink', 0, [bTrig('slowBlink')]), bEnd('blinkA', 0)])}
${bState('slowBlink', 'slowBlink', 440, 120, ' reset="true"', [bEnd('blinkA', 0)])}
        </StateMachineLayer>
        <StateMachineLayer name="Face" id="${id('blayer:face')}">
            <AnyState x="160" y="-140"/>
            <ExitState x="600" y="-140"/>
            <EntryState x="0" y="0"><StateTransition stateToId="${BS('faceIdle')}"/></EntryState>
${bState('faceIdle', 'none', 200, 0, '', [bGo('startle', 0, [bTrig('startle')])])}
${bState('startle', 'startle', 440, 0, ' reset="true"', [bGo('startle', 0, [bTrig('startle')]), bEnd('faceIdle', 0)])}
        </StateMachineLayer>
        <StateMachineLayer name="Box" id="${id('blayer:box')}">
            <AnyState x="160" y="-140"/>
            <ExitState x="600" y="-140"/>
            <EntryState x="0" y="0"><StateTransition stateToId="${BS('outOfBox')}"/></EntryState>
${bState('outOfBox', 'none', 200, 0, '', [bGo('inBox', 0, [bIs('boxed', true)])])}
${bState('inBox', 'boxIn', 440, 0, '', [bGo('outOfBox', 0, [bIs('boxed', false)])])}
        </StateMachineLayer>
    </StateMachine>`;
const gazeBind = (n, key) => `<DataBindContext sourcePathIds="${bvm}-${P[n]}" propertyKey="${key}"/>`;
const BARE_ASSETS = ASSETS.filter((p) => p !== 'mouse' && p !== 'cushion');
const bareScene = `<Rive version="1" kind="fragment">
<Artboard defaultStateMachineId="${id('bsm')}" viewModelId="${bvm}" viewModelInstanceId="${id('bvmi')}" width="${BARE.w}" height="${BARE.h}" originX="${f(-BARE.x / BARE.w)}" originY="${f(-BARE.y / BARE.h)}" styleId="${id('bstyle')}" name="Mocha" id="${id('bartboard')}">
    <LayoutComponentStyle name="Artboard Style" id="${id('bstyle')}"/>
${bareMachine}
    <Node x="${f(wristRest[0])}" y="${f(wristRest[1])}" name="Reach" id="${id('Reach')}"/>
    <Node x="${f(farWristRest[0])}" y="${f(farWristRest[1])}" name="FarReach" id="${id('FarReach')}"/>
    <Joystick posX="0" posY="0" width="2" height="2" xId="${id('anim:lookX')}" yId="${id('anim:lookY')}" name="Gaze" id="${id('Gaze')}">${gazeBind('lookX', 299)}${gazeBind('lookY', 300)}</Joystick>
${skeleton}
${legImg('nearPaw')}
${legImg('nearPawTop')}
${legImg('nearFore')}
${legImg('nearUpper')}
${imageWithMesh('head', headMesh)}
${imageWithMesh('body', bodyMesh)}
${imageWithMesh('bodyLoaf', loafMesh)}
${legImg('farPaw')}
${legImg('farFore')}
${legImg('farUpper')}
${imageWithMesh('tail', tailMesh)}
${[settle, flick, tilt, knead1, tap, pet, drowse, nap, wake, still, happyM, stalkM, air, land, pat, blink, blink2, slowBlink, startle, boxIn, none, lookX, lookY].join('\n')}
</Artboard>
<ViewModel defaultInstanceId="${id('bvmi')}" name="Mocha" id="${bvm}">
${BOOLS.map((n) => `    <ViewModelPropertyBoolean name="${n}" id="${P[n]}"/>`).join('\n')}
${NUMS.map((n) => `    <ViewModelPropertyNumber name="${n}" id="${P[n]}"/>`).join('\n')}
${TRIGS.map((n) => `    <ViewModelPropertyTrigger name="${n}" id="${P[n]}"/>`).join('\n')}
    <ViewModelInstance exports="true" name="Default" id="${id('bvmi')}">
${BOOLS.map((n) => `        <ViewModelInstanceBoolean${n === 'asleep' ? ' propertyValue="true"' : ''} viewModelPropertyId="${P[n]}"/>`).join('\n')}
${NUMS.map((n) => `        <ViewModelInstanceNumber viewModelPropertyId="${P[n]}"/>`).join('\n')}
${TRIGS.map((n) => `        <ViewModelInstanceTrigger viewModelPropertyId="${P[n]}"/>`).join('\n')}
    </ViewModelInstance>
</ViewModel>
${BARE_ASSETS.map((p) => `<ImageAsset file="../kitten/art/${p}.png" name="${p}" id="${id('asset:' + p)}"/>`).join('\n')}
</Rive>
`;
const BARE_OUT = path.join(OUT, '..', 'kitten-bare');
fs.mkdirSync(BARE_OUT, { recursive: true });
if (!fs.existsSync(path.join(BARE_OUT, 'rive.yaml'))) fs.writeFileSync(path.join(BARE_OUT, 'rive.yaml'), 'name: mocha\nlogs:\n  file: build/rive.log\n  problems: build/problems.log\n');
fs.writeFileSync(path.join(BARE_OUT, 'scene.rml'), bareScene);
console.log(`tail ${tailMesh.count}v/${tailMesh.tris}t, body ${bodyMesh.count}v/${bodyMesh.tris}t; rest wrists near ${wristRest.map(Math.round)}, far ${farWristRest.map(Math.round)}; pounce target ${target.map(Math.round)}`);
