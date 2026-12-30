// Builds the whole Patna city mesh from real OpenStreetMap data:
// merged roads, buildings with lit windows, parks, water, railways, trees, streetlights.
import * as THREE from 'three';
import { pointInPoly, pointAtDistance, polyBBox } from './geo.js';
import { makeGroundTexture, makeWaterTexture, makeCloudTexture, makeRainTexture, makePuddleTexture, makeGrassTexture, makeRoofTexture, makeAsphaltTexture, makeConcreteTexture, makeLeafTexture } from './textures.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { makeWindowTextures, makeGlowTexture } from './signs.js';
import { buildHeroes, HERO_ZONES } from './heroes.js';
import { buildStreetLife, hotWeight, inClearZone, makeShadowMesh, VColBuilder } from './streetlife.js';
import { addChunked, cellKey } from './chunks.js';

export { HERO_ZONES };

// Colours are albedo tints multiplied by the asphalt map (mean ~0.85), so they are lighter than they look.
const ROAD_STYLE = {
  motorway: { w: 13.5, c: '#595d64' }, trunk: { w: 13, c: '#5b5f66' }, primary: { w: 11, c: '#61656c' }, secondary: { w: 9.4, c: '#686c73' },
  tertiary: { w: 8.2, c: '#70737a' }, residential: { w: 6.4, c: '#7b7d82' }, unclassified: { w: 6.0, c: '#84868a' },
  living_street: { w: 5.2, c: '#8d8b87' }, service: { w: 4.2, c: '#898a8d' }, pedestrian: { w: 4.2, c: '#b39c80' },
  track: { w: 3.4, c: '#b3a184' }, footway: { w: 1.7, c: '#c2b49c' }, path: { w: 1.7, c: '#b0a58c' }, steps: { w: 1.9, c: '#b5ab95' }, cycleway: { w: 2.0, c: '#ae8a7d' },
  motorway_link: { w: 6.5, c: '#64686f' }, trunk_link: { w: 6.5, c: '#666a71' }, primary_link: { w: 6, c: '#6c7077' }, secondary_link: { w: 5.4, c: '#73767c' }, tertiary_link: { w: 5, c: '#7a7d82' },
};
const ROAD_Y = {
  motorway: 0.075, trunk: 0.072, primary: 0.066, secondary: 0.060, tertiary: 0.055, motorway_link: 0.052, trunk_link: 0.051, primary_link: 0.050,
  secondary_link: 0.049, tertiary_link: 0.048, residential: 0.045, unclassified: 0.043, living_street: 0.041, service: 0.039, pedestrian: 0.038, track: 0.037, footway: 0.036, path: 0.035, steps: 0.034, cycleway: 0.035,
};
const MARKED = new Set(['motorway', 'trunk', 'primary', 'secondary', 'motorway_link', 'trunk_link', 'primary_link', 'secondary_link']);
const LAMP_CLASSES = new Set(['motorway', 'trunk', 'primary', 'secondary', 'tertiary']);

class MeshBuilder {
  constructor() { this.pos = []; this.nor = []; this.uv = []; this.col = []; this.idx = []; this.n = 0; }
  quad(a, b, c, d, n, uvs, cols) {
    const i = this.n;
    this.pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2], d[0], d[1], d[2]);
    for (let k = 0; k < 4; k++) { this.nor.push(n[0], n[1], n[2]); this.uv.push(uvs[k * 2], uvs[k * 2 + 1]); if (cols) this.col.push(cols[k * 3], cols[k * 3 + 1], cols[k * 3 + 2]); }
    this.idx.push(i, i + 1, i + 2, i, i + 2, i + 3);
    this.n += 4;
  }
  tri(a, b, c, n, uvs, cols) {
    const i = this.n;
    this.pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    for (let k = 0; k < 3; k++) { this.nor.push(n[0], n[1], n[2]); this.uv.push(uvs[k * 2], uvs[k * 2 + 1]); if (cols) this.col.push(cols[k * 3], cols[k * 3 + 1], cols[k * 3 + 2]); }
    this.idx.push(i, i + 1, i + 2);
    this.n += 3;
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    if (this.col.length) g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setIndex(this.idx);
    g.computeBoundingSphere();
    return g;
  }
}

const hex = (h) => new THREE.Color(h);

/** Add a ribbon following a polyline. Continuous strip with mitred joins so bends never
 *  tear, overlap or sprout side flaps (the old per-segment "ext" overlap caused that). */
function addRibbon(mb, p, width, y, color, opts = {}) {
  const col = color instanceof THREE.Color ? color : hex(color);
  const c = [col.r, col.g, col.b];
  const cols = [c[0], c[1], c[2], c[0], c[1], c[2], c[0], c[1], c[2], c[0], c[1], c[2]];
  const off = opts.offset || 0;
  const uScale = opts.uScale || 1;
  // de-duplicate near-identical points
  const pts = [];
  for (let i = 0; i < p.length; i += 2) {
    const x = p[i], z = p[i + 1];
    const last = pts[pts.length - 1];
    if (last && Math.hypot(x - last.x, z - last.z) < 0.06) continue;
    if (isFinite(x) && isFinite(z)) pts.push({ x, z });
  }
  if (pts.length < 2) return;
  // subdivide long straight stretches so per-cell frustum culling can drop off-screen road pieces
  for (let i = pts.length - 1; i > 0; i--) {
    const a = pts[i - 1], b = pts[i];
    const L = Math.hypot(b.x - a.x, b.z - a.z);
    if (L > 80) {
      const nSub = Math.ceil(L / 80);
      const ins = [];
      for (let k = 1; k < nSub; k++) ins.push({ x: a.x + (b.x - a.x) * k / nSub, z: a.z + (b.z - a.z) * k / nSub });
      pts.splice(i, 0, ...ins);
    }
  }
  const n = pts.length;
  const hw = width / 2;
  // direction of each segment
  const segD = [];
  for (let i = 0; i < n - 1; i++) {
    const dx = pts[i + 1].x - pts[i].x, dz = pts[i + 1].z - pts[i].z;
    const len = Math.hypot(dx, dz) || 1e-6;
    segD.push({ tx: dx / len, tz: dz / len, len });
  }
  // mitred normal at each vertex: n = (-tz, tx), offset scaled by 1/cos(half turn), clamped
  const verts = [];
  let dist = 0;
  for (let i = 0; i < n; i++) {
    const prev = i > 0 ? segD[i - 1] : null, next = i < n - 1 ? segD[i] : null;
    let tx = 0, tz = 0;
    if (prev) { tx += prev.tx; tz += prev.tz; }
    if (next) { tx += next.tx; tz += next.tz; }
    const tl = Math.hypot(tx, tz);
    if (tl < 1e-5) { // 180 degree reversal: fall back to previous direction
      tx = (prev || next).tx; tz = (prev || next).tz;
    } else { tx /= tl; tz /= tl; }
    const nx = -tz, nz = tx;
    let miter = 1;
    if (prev && next) {
      // 1 / cos(half turn) = 2 / |n_prev + n_next|, clamped so hairpins do not spike
      const npx = -prev.tz, npz = prev.tx, nnx = -next.tz, nnz = next.tx;
      const mx = npx + nnx, mz = npz + nnz, ml = Math.hypot(mx, mz);
      if (ml > 1e-4) miter = Math.min(2.4, 2 / ml);
    }
    verts.push({ x: pts[i].x + nx * off, z: pts[i].z + nz * off, nx, nz, half: hw * miter, d: dist });
    if (i < n - 1) dist += segD[i].len;
  }
  for (let i = 0; i < n - 1; i++) {
    const a = verts[i], b = verts[i + 1];
    // winding so the front face looks up (+y): A(left), B(right), C(right next), D(left next)
    const A = [a.x - a.nx * a.half, y, a.z - a.nz * a.half];
    const B = [a.x + a.nx * a.half, y, a.z + a.nz * a.half];
    const Cc = [b.x + b.nx * b.half, y, b.z + b.nz * b.half];
    const D = [b.x - b.nx * b.half, y, b.z - b.nz * b.half];
    const v0 = a.d * uScale, v1 = b.d * uScale;
    mb.quad(A, B, Cc, D, [0, 1, 0], [0, v0, 1, v0, 1, v1, 0, v1], cols);
  }
}

function addDashed(mb, p, width, y, color, dash = 3.2, gap = 4.2) {
  const col = hex(color);
  const c = [col.r, col.g, col.b];
  const cols = [c[0], c[1], c[2], c[0], c[1], c[2], c[0], c[1], c[2], c[0], c[1], c[2]];
  const hw = width / 2;
  let carry = 0, drawing = true, remain = dash;
  for (let i = 2; i < p.length; i += 2) {
    const ax = p[i - 2], az = p[i - 1], bx = p[i], bz = p[i + 1];
    const segLen = Math.hypot(bx - ax, bz - az);
    if (segLen < 0.05) continue;
    const dx = (bx - ax) / segLen, dz = (bz - az) / segLen;
    const nx = -dz, nz = dx;
    let t = 0;
    while (t < segLen - 0.01) {
      const step = Math.min(remain, segLen - t);
      if (drawing) {
        const x1 = ax + dx * t, z1 = az + dz * t, x2 = ax + dx * (t + step), z2 = az + dz * (t + step);
        mb.quad(
          [x1 - nx * hw, y, z1 - nz * hw], [x1 + nx * hw, y, z1 + nz * hw], [x2 + nx * hw, y, z2 + nz * hw], [x2 - nx * hw, y, z2 - nz * hw],
          [0, 1, 0], [0, 0, 1, 0, 1, 1, 0, 1], cols
        );
      }
      t += step; remain -= step;
      if (remain <= 1e-4) { drawing = !drawing; remain = drawing ? dash : gap; }
    }
  }
}

function addPolygon(mb, poly, y, color, uvScale = 5) {
  const pts = [];
  for (let i = 0; i < poly.length; i += 2) {
    const x = poly[i], z = poly[i + 1];
    const last = pts[pts.length - 1];
    if (last && Math.hypot(last.x - x, last.y - z) < 0.02) continue;
    pts.push(new THREE.Vector2(x, z));
  }
  if (pts.length > 2 && Math.hypot(pts[0].x - pts[pts.length - 1].x, pts[0].y - pts[pts.length - 1].y) < 0.02) pts.pop();
  if (pts.length < 3) return;
  let tris;
  try { tris = THREE.ShapeUtils.triangulateShape(pts, []); } catch { return; }
  if (!tris || !tris.length) return;
  const col = color instanceof THREE.Color ? color : hex(color);
  const c = [col.r, col.g, col.b];
  for (const t of tris) {
    let a = pts[t[0]], b = pts[t[1]], d = pts[t[2]];
    // skip slivers
    const cross = (b.x - a.x) * (d.y - a.y) - (d.x - a.x) * (b.y - a.y);
    if (Math.abs(cross) < 0.05) continue;
    // OSM rings arrive in either winding: keep triangles facing up (+y) so nothing is back-face culled.
    if (cross > 0) { const tmp = b; b = d; d = tmp; }
    mb.tri([a.x, y, a.y], [b.x, y, b.y], [d.x, y, d.y], [0, 1, 0],
      [a.x * uvScale, a.y * uvScale, b.x * uvScale, b.y * uvScale, d.x * uvScale, d.y * uvScale],
      [c[0], c[1], c[2], c[0], c[1], c[2], c[0], c[1], c[2]]);
  }
}

function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
}

// ---------------------------------------------------------------------------
export function buildWorld(scene, data, geo, opts = {}) {
  const group = new THREE.Group();
  group.name = 'patna-world';
  scene.add(group);
  const R = rng(20261229);
  const stats = {};

  // ---------------- Ground ----------------
  const groundTex = makeGroundTexture();
  groundTex.repeat.set(15000 / 15, 15000 / 15);
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(15000, 15000, 1, 1),
    new THREE.MeshLambertMaterial({ map: groundTex, color: 0xe6dfcc })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(800, -0.04, -1200);
  ground.receiveShadow = false;
  group.add(ground);

  // ---------------- Parks & green ----------------
  const grassTex = makeGrassTexture();
  {
    const mb = new MeshBuilder();
    // vertex colours tint the grass map (kept bright): lawns, darker groves, dry pitches, gardens
    const palettes = { park: ['#c3cfab', '#b5c49c', '#a7ba8f', '#bfb697', '#adbfa0'], forest: ['#93a884', '#859b78', '#9db08c'], pitch: ['#cbbd97', '#d0c29e', '#c2b48d'], garden: ['#c9d2b2', '#bcc7a0'] };
    for (const pk of data.parks) {
      const bb = polyBBox(pk.p);
      if (bb.maxX - bb.minX > 2500 || bb.maxZ - bb.minZ > 2500) continue;
      const pal = palettes[pk.k] || palettes.park;
      addPolygon(mb, pk.p, 0.030, pal[Math.floor(R() * pal.length)], 0.12);
    }
    addChunked(group, mb.build(), new THREE.MeshLambertMaterial({ vertexColors: true, map: grassTex }), 400);
    stats.parks = data.parks.length;
  }

  // ---------------- Water ----------------
  const waterTex = makeWaterTexture();
  waterTex.repeat.set(1, 1);
  let waterMat;
  {
    const mb = new MeshBuilder();
    let n = 0;
    for (const w of data.water) {
      const bb = polyBBox(w.p);
      if (bb.maxX - bb.minX > 30000 || bb.maxZ - bb.minZ > 30000) continue;
      // Ganga gets a richer teal, ponds a mossy green-blue.
      const isGanga = w.ganga || /ganga/i.test(w.n || '');
      const col = isGanga ? (w.n === 'Gandak' ? '#3d6a6c' : '#3f6f7c') : '#48706a';
      addPolygon(mb, w.p, 0.032, col, 0.016);
      n++;
    }
    waterMat = new THREE.MeshPhongMaterial({ map: waterTex, vertexColors: true, color: 0xbfd2d6, specular: 0x8fb6c9, shininess: 90, transparent: true, opacity: 0.93, depthWrite: false });
    for (const g of addChunked(group, mb.build(), waterMat, 600)) for (const ch of group.children) if (ch.geometry === g) ch.renderOrder = 1;
    stats.water = n;
  }

  // ---------------- Roads ----------------
  let roadMat;
  {
    const mb = new MeshBuilder();
    const markMb = new MeshBuilder();
    const walkMb = new MeshBuilder();
    const kerbMb = new MeshBuilder();
    const MAJOR = new Set(['trunk', 'primary', 'secondary', 'tertiary', 'trunk_link', 'primary_link', 'secondary_link', 'tertiary_link']);
    for (let ri = 0; ri < data.roads.length; ri++) {
      const r = data.roads[ri];
      const st = ROAD_STYLE[r.c] || ROAD_STYLE.residential;
      const y = ROAD_Y[r.c] != null ? ROAD_Y[r.c] : 0.042;
      // inset service ways inside building footprints look odd; keep all for coverage
      addRibbon(mb, r.p, st.w, y, st.c, { uScale: 0.2 });
      // raised concrete footpath + kerb along the busy major roads near hotspots
      const wge = geo.roadWays[ri];
      if (MAJOR.has(r.c) && wge && wge.len > 24 && hotWeight(wge.bb.cx, wge.bb.cz) > 0.2) {
        addRibbon(walkMb, r.p, st.w + 4.6, y - 0.012, '#b6ad9c', { uScale: 0.05 });
        addRibbon(kerbMb, r.p, 0.34, y - 0.004, '#d2ccbe', { offset: st.w / 2 + 0.17 });
        addRibbon(kerbMb, r.p, 0.34, y - 0.004, '#cfc8b9', { offset: -(st.w / 2 + 0.17) });
      }
      if (MARKED.has(r.c) && r.ow !== 1) {
        const isLight = r.c.endsWith('_link');
        if (isLight) addDashed(markMb, r.p, 0.14, y + 0.022, '#f4f0e2', 2.4, 3.4);
        else addDashed(markMb, r.p, 0.2, y + 0.022, r.c === 'trunk' || r.c === 'motorway' ? '#f6dc84' : '#f6f2e4', 3.4, 4.4);
        // worn solid edge lines on the carriageway
        addRibbon(markMb, r.p, 0.15, y + 0.02, '#e8e2d2', { offset: st.w / 2 - 0.35, uScale: 0.2 });
        addRibbon(markMb, r.p, 0.15, y + 0.02, '#e8e2d2', { offset: -(st.w / 2 - 0.35), uScale: 0.2 });
      }
    }
    const asphaltTex = makeAsphaltTexture();
    asphaltTex.repeat.set(2, 2); // finer grain across the carriageway instead of one stretched tile
    roadMat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, map: asphaltTex });
    addChunked(group, mb.build(), roadMat, 260);
    addChunked(group, markMb.build(), new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), 260);
    const concreteTex = makeConcreteTexture();
    concreteTex.repeat.set(8, 6);
    const concreteMat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, map: concreteTex });
    if (walkMb.n) addChunked(group, walkMb.build(), concreteMat, 260);
    if (kerbMb.n) addChunked(group, kerbMb.build(), concreteMat, 260);
    stats.roads = data.roads.length;
  }

  // ---------------- Railways ----------------
  {
    const bed = new MeshBuilder(), steel = new MeshBuilder(), sleepers = new MeshBuilder();
    const slCol = hex('#3d332a'); const slc = [slCol.r, slCol.g, slCol.b];
    const slCols = [...slc, ...slc, ...slc, ...slc];
    for (const rw of data.rails) {
      if (rw.p.length < 4) continue;
      addRibbon(bed, rw.p, 3.4, 0.052, rw.br ? '#7d766c' : '#8a8378', {});
      addRibbon(steel, rw.p, 0.16, 0.08, '#aab0b6', { offset: 0.58 });
      addRibbon(steel, rw.p, 0.16, 0.08, '#aab0b6', { offset: -0.58 });
      // timber/concrete sleepers every 0.95 m along the tracks near busy areas (reads as real railway)
      let acc = 0;
      for (let i = 2; i < rw.p.length; i += 2) {
        const ax = rw.p[i - 2], az = rw.p[i - 1], bx = rw.p[i], bz = rw.p[i + 1];
        const len = Math.hypot(bx - ax, bz - az);
        if (len < 0.1) continue;
        const tx = (bx - ax) / len, tz = (bz - az) / len;
        const mx = (ax + bx) / 2, mz = (az + bz) / 2;
        if (hotWeight(mx, mz) < 0.3) { acc = 0; continue; }
        const nx = -tz, nz = tx, step = 0.95, sw = 1.34, st = 0.13;
        while (acc < len) {
          const px = ax + tx * acc, pz = az + tz * acc;
          const A = [px - tx * st - nx * sw, 0.068, pz - tz * st - nz * sw];
          const B = [px - tx * st + nx * sw, 0.068, pz - tz * st + nz * sw];
          const Cc = [px + tx * st + nx * sw, 0.068, pz + tz * st + nz * sw];
          const D = [px + tx * st - nx * sw, 0.068, pz + tz * st - nz * sw];
          sleepers.quad(A, B, Cc, D, [0, 1, 0], [0, 0, 1, 0, 1, 1, 0, 1], slCols);
          acc += step;
        }
        acc -= len;
      }
    }
    const ballastTex = makeAsphaltTexture();
    ballastTex.repeat.set(2, 0.5);
    addChunked(group, bed.build(), new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, map: ballastTex }), 320);
    addChunked(group, steel.build(), new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), 320);
    if (sleepers.n) addChunked(group, sleepers.build(), new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), 320);
    stats.rails = data.rails.length;
  }

  // ---------------- Buildings ----------------
  const winTex = makeWindowTextures();
  let buildingMat, roofMat, buildingMesh = null;
  {
    const walls = new MeshBuilder(), roofs = new MeshBuilder();
    const detail = new VColBuilder();   // plinths, parapets, water tanks, gate walls (vertex colours)
    const tankCols = ['#1f2124', '#26292d', '#d8d4c8', '#1c1c1f', '#2e3136'];
    const TILE_W = 6.9, TILE_H = 6.4; // one facade tile = 3 bays x 2 floors
    const skipZones = HERO_ZONES;
    let count = 0, skippedOnRoad = 0;
    // Drop only footprints that genuinely sit on a carriageway: centre on the road, or a third+
    // of sampled points inside it. Buildings that merely abut a wide OSM carriageway stay.
    const polyRoadHit = (poly) => {
      const bb = polyBBox(poly);
      const cx = bb.cx, cz = bb.cz;
      if (geo.nearRoad(cx, cz, -0.35)) return true;
      const n = poly.length;
      let hits = 0, tot = 0;
      for (let i = 0; i < n; i += 2) {
        const x = poly[i], z = poly[i + 1];
        if (geo.nearRoad(x, z, -0.25)) hits++;
        const j = (i + 2) % n;
        if (geo.nearRoad((x + poly[j]) / 2, (z + poly[j + 1]) / 2, -0.25)) hits++;
        tot += 2;
        // interior sample pulled 30% toward the centroid
        if (geo.nearRoad(x + (cx - x) * 0.3, z + (cz - z) * 0.3, -0.25)) hits++;
        tot++;
      }
      return hits / Math.max(1, tot) >= 0.34;
    };
    for (const b of data.buildings) {
      const p = b.p;
      if (!p || p.length < 6) continue;
      const bb = polyBBox(p);
      if (skipZones.some((z) => Math.hypot(bb.cx - z.x, bb.cz - z.z) < z.r)) continue;
      if (bb.maxX - bb.minX > 600 || bb.maxZ - bb.minZ > 600) continue;
      if (polyRoadHit(p)) { skippedOnRoad++; b.__onRoad = true; continue; }
      const h = Math.max(3.0, Math.min(48, b.h || 6));
      const base = hex(b.col || '#d9c7a7');
      // variety by type
      if (b.t === 'commercial') base.lerp(hex('#cfd8de'), 0.25);
      else if (b.t === 'hospital') base.lerp(hex('#eef1ef'), 0.45);
      else if (b.t === 'school' || b.t === 'college') base.lerp(hex('#e6d3ae'), 0.3);
      // per-building hue/brightness jitter so whole streets are not one beige row (brick, concrete, painted plaster)
      base.offsetHSL((R() - 0.5) * 0.045, (R() - 0.5) * 0.24, (R() - 0.5) * 0.1);
      if (R() < 0.07) base.lerp(hex('#9a5a44'), 0.35);       // exposed brick houses
      else if (R() < 0.06) base.lerp(hex('#8fa3ad'), 0.3);   // bare grey concrete blocks
      const r1 = R(), r2 = Math.floor(R() * 4); // integer row offsets keep windows aligned to floor slabs
      // walls: keep each face's winding + normal pointing outward so DoubleSide never flips it dark
      for (let i = 0; i < p.length; i += 2) {
        const j = (i + 2) % p.length;
        const x1 = p[i], z1 = p[i + 1], x2 = p[j], z2 = p[j + 1];
        const len = Math.hypot(x2 - x1, z2 - z1);
        if (len < 0.1) continue;
        let nx = (z2 - z1) / len, nz = -(x2 - x1) / len;
        // outward test against the footprint centroid
        const mx = (x1 + x2) / 2 - bb.cx, mz = (z1 + z2) / 2 - bb.cz;
        const flip = nx * mx + nz * mz < 0;
        if (flip) { nx = -nx; nz = -nz; }
        const u0 = r1 + (i / 2) * 0.37, uTiles = Math.max(1, Math.round(len / TILE_W)), u1 = u0 + uTiles;
        const vTiles = Math.max(1, Math.round(h / TILE_H));
        // short buildings and sheds keep a low stretch of wall with fewer storeys
        const v0 = r2, v1 = r2 + (h < 4.6 ? 0.5 : vTiles);
        const shade = 0.74 + 0.16 * Math.min(1, h / 14);
        const cB = [base.r * shade * 0.86, base.g * shade * 0.86, base.b * shade * 0.86];
        const cT = [base.r * (shade + 0.12), base.g * (shade + 0.12), base.b * (shade + 0.12)];
        // bottom vertices darker (ground AO), top catches the sun
        // base order (p1b, p2b, p2t, p1t) faces (-dz, dx) which is outward exactly when `flip`; otherwise reverse
        if (flip) {
          walls.quad(
            [x1, 0, z1], [x2, 0, z2], [x2, h, z2], [x1, h, z1], [nx, 0, nz],
            [u0, v0, u1, v0, u1, v1, u0, v1],
            [...cB, ...cB, ...cT, ...cT]
          );
        } else {
          walls.quad(
            [x1, 0, z1], [x1, h, z1], [x2, h, z2], [x2, 0, z2], [nx, 0, nz],
            [u0, v0, u0, v1, u1, v1, u1, v0],
            [...cB, ...cT, ...cT, ...cB]
          );
        }
      }
      // roof
      const pts = [];
      for (let i = 0; i < p.length; i += 2) {
        const x = p[i], z = p[i + 1], last = pts[pts.length - 1];
        if (last && Math.hypot(last.x - x, last.y - z) < 0.05) continue;
        pts.push(new THREE.Vector2(x, z));
      }
      if (pts.length > 2 && Math.hypot(pts[0].x - pts[pts.length - 1].x, pts[0].y - pts[pts.length - 1].y) < 0.05) pts.pop();
      if (pts.length >= 3) {
        let tris = null;
        try { tris = THREE.ShapeUtils.triangulateShape(pts, []); } catch { tris = null; }
        if (tris) {
          const rc = [base.r * 0.68, base.g * 0.68, base.b * 0.68];
          // add subtle parapet colour noise
          const rr = 0.9 + R() * 0.2;
          for (const t of tris) {
            const a = pts[t[0]];
            let d = pts[t[1]], c = pts[t[2]];
            const cross = (d.x - a.x) * (c.y - a.y) - (c.x - a.x) * (d.y - a.y);
            if (Math.abs(cross) < 0.05) continue;
            if (cross > 0) { const tmp = d; d = c; c = tmp; } // face up so roofs are never culled from above
            roofs.tri([a.x, h + 0.03, a.y], [d.x, h + 0.03, d.y], [c.x, h + 0.03, c.y], [0, 1, 0],
              [a.x / 9, a.y / 9, d.x / 9, d.y / 9, c.x / 9, c.y / 9],
              [rc[0] * rr, rc[1] * rr, rc[2] * rr, rc[0] * rr, rc[1] * rr, rc[2] * rr, rc[0] * rr, rc[1] * rr, rc[2] * rr]);
          }
        }
      }
      // rooftop water tank + stand on larger flat roofs (instantly reads as an Indian city skyline)
      if (h >= 5 && bb.maxX - bb.minX > 5 && bb.maxZ - bb.minZ > 5 && R() < 0.34) {
        let okC = false;
        try { okC = pointInPoly(p, bb.cx, bb.cz); } catch { okC = false; }
        if (okC && !geo.waterAt(bb.cx, bb.cz, 0)) {
          const ty = h + 0.03;
          detail.box(bb.cx, ty + 0.22, bb.cz, 1.15, 0.44, 1.15, 0, '#6f6a62');
          detail.box(bb.cx, ty + 0.44 + 0.62, bb.cz, 1.3, 1.24, 1.3, R() * 0.5, tankCols[Math.floor(R() * tankCols.length)]);
        }
      }
      count++;
    }
    stats.skippedBuildingsOnRoad = skippedOnRoad;

    // ---- infill houses: neat street-front rows on both sides of busy galis ----------------------------
    // Every house uses the same setback and orientation as its neighbours, with a plinth, parapet,
    // rooftop tank / stair room and a low gate wall along the street, so the street reads as a row.
    let infill = 0;
    {
      const wallCols = ['#e3d5bb', '#d9c6ab', '#dccdbb', '#a8c8d8', '#e2d9c4', '#d97b57', '#dcc0aa', '#7fb3a8', '#cfd6d2', '#e8b64c', '#d4a98c', '#c97b9a', '#8bc38b', '#d6ddcf', '#9a5a44', '#e7dcc6', '#5f9ea6', '#c4553b'];
      const plinthCols = ['#8d877d', '#7b766d', '#969086', '#847d70', '#6f6a61'];
      const gateCols = ['#2f6f8f', '#3a7a4f', '#7a4a35', '#4a5560', '#8a3b3b', '#2f4f6d', '#5a5f66'];
      const parkRecs = [];
      for (const pk of data.parks) {
        if (pk.k === 'pitch') continue;
        const bb = polyBBox(pk.p);
        if (bb.maxX - bb.minX < 1400 && bb.maxZ - bb.minZ < 1400) parkRecs.push({ p: pk.p, bb });
      }
      const inPark = (x, z) => {
        for (const pk of parkRecs) {
          const bb = pk.bb;
          if (x >= bb.minX && x <= bb.maxX && z >= bb.minZ && z <= bb.maxZ && pointInPoly(pk.p, x, z)) return true;
        }
        return false;
      };
      // one rectangular house: centre (cx,cz), yaw so local X = across (depth) and local Z = along the street (frontage)
      const addHouse = (cx, cz, yaw, depth, frontW, h, hexCol, r1, r2, side, plinthCol) => {
        const cos = Math.cos(yaw), sin = Math.sin(yaw);
        const hd = depth / 2, hz = frontW / 2;
        const P = (lx, lz) => [cx + lx * cos + lz * sin, cz - lx * sin + lz * cos];
        const base = hex(hexCol);
        const shade = 0.74 + 0.16 * Math.min(1, h / 14);
        const cB = [base.r * shade * 0.86, base.g * shade * 0.86, base.b * shade * 0.86];
        const cT = [base.r * (shade + 0.12), base.g * (shade + 0.12), base.b * (shade + 0.12)];
        const vTiles = Math.max(1, Math.round(h / TILE_H));
        const v0 = h < 4.6 ? r2 + 0 : r2;      // short houses keep one storey row
        const v1 = v0 + (h < 4.6 ? 0.5 : vTiles);
        const faces = [
          [1, 0, hd, hz, hd, -hz, frontW],
          [-1, 0, -hd, -hz, -hd, hz, frontW],
          [0, 1, -hd, hz, hd, hz, depth],
          [0, -1, hd, -hz, -hd, -hz, depth],
        ];
        for (let k = 0; k < 4; k++) {
          const [nx0, nz0, ax, az, bx, bz, span] = faces[k];
          const a = P(ax, az), b = P(bx, bz);
          const wx = nx0 * cos + nz0 * sin, wz = -nx0 * sin + nz0 * cos;
          const u0 = r1 + k * 0.37, uTiles = Math.max(1, Math.round(span / TILE_W)), u1 = u0 + uTiles;
          walls.quad([a[0], 0, a[1]], [b[0], 0, b[1]], [b[0], h, b[1]], [a[0], h, a[1]], [wx, 0, wz],
            [u0, v0, u1, v0, u1, v1, u0, v1], [...cB, ...cB, ...cT, ...cT]);
        }
        const p1 = P(-hd, hz), p2 = P(hd, hz), p3 = P(hd, -hz), p4 = P(-hd, -hz);
        const rc = [base.r * 0.68, base.g * 0.68, base.b * 0.68];
        const rr = 0.9 + R() * 0.2, ry = h + 0.03;
        const rt = (a, b, c) => roofs.tri([a[0], ry, a[1]], [b[0], ry, b[1]], [c[0], ry, c[1]], [0, 1, 0],
          [a[0] / 9, a[1] / 9, b[0] / 9, b[1] / 9, c[0] / 9, c[1] / 9],
          [rc[0] * rr, rc[1] * rr, rc[2] * rr, rc[0] * rr, rc[1] * rr, rc[2] * rr, rc[0] * rr, rc[1] * rr, rc[2] * rr]);
        rt(p1, p2, p3); rt(p1, p3, p4);
        // ---- vertex-coloured details ----
        const D = (lx, ly, lz, sx, sy, sz, color, o) => { const p = P(lx, lz); detail.box(p[0], ly, p[1], sx, sy, sz, yaw, color, o); };
        // plinth
        D(0, 0.16, 0, depth + 0.34, 0.32, frontW + 0.34, plinthCol);
        // parapet
        const pcol = '#b7b0a3';
        D(hd, h + 0.28, 0, 0.16, 0.56, frontW, pcol);
        D(-hd, h + 0.28, 0, 0.16, 0.56, frontW, pcol);
        D(0, h + 0.28, hz, depth, 0.56, 0.16, pcol);
        D(0, h + 0.28, -hz, depth, 0.56, 0.16, pcol);
        // rooftop water tank on a small stand
        if (R() < 0.52) {
          const tx = -side * depth * 0.16, tz = (R() - 0.5) * frontW * 0.42;
          D(tx, h + 0.17, tz, 1.0, 0.3, 1.0, '#6f6a62');
          D(tx, h + 0.32 + 0.56, tz, 1.12, 1.12, 1.12, tankCols[Math.floor(R() * tankCols.length)]);
        }
        // stair room (mumty) on some roofs
        if (R() < 0.3 && frontW > 7.6) {
          D(side * depth * 0.16, h + 0.78, -frontW * 0.16, 1.25, 1.56, 1.5, '#cfc8ba');
          D(side * depth * 0.16, h + 1.64, -frontW * 0.16, 1.45, 0.12, 1.7, '#9d968a');
        }
        // low gate wall along the street with two pillars and a 1.7 m gate gap
        const wx = -side * (hd + 1.2);
        const segLen = hz - 0.95;
        if (segLen > 1.2) {
          D(wx, 0.68, -(0.95 + segLen / 2), 0.18, 1.36, segLen, plinthCol);
          D(wx, 0.68, (0.95 + segLen / 2), 0.18, 1.36, segLen, plinthCol);
          D(wx, 0.86, -0.95, 0.36, 1.72, 0.36, gateCols[Math.floor(R() * gateCols.length)]);
          D(wx, 0.86, 0.95, 0.36, 1.72, 0.36, gateCols[Math.floor(R() * gateCols.length)]);
        }
      };
      const classes = new Set(['residential', 'unclassified', 'living_street', 'tertiary', 'secondary', 'primary']);
      const ways = geo.roadWays.filter((w) => classes.has(w.c) && w.len >= 26 && w.len <= 2600).sort((a, b) => b.len - a.len);
      outerHouse:
      for (const w of ways) {
        const st = ROAD_STYLE[w.c] || ROAD_STYLE.residential;
        const mid = pointAtDistance(w.p, w.len / 2);
        if (!mid || !isFinite(mid.x)) continue;
        if (hotWeight(mid.x, mid.z) < 0.14) continue;
        for (const side of [1, -1]) {
          let d = 5 + (side > 0 ? 0 : 3.4);
          let rowCount = 0;
          while (d < w.len - 6) {
            if (infill >= 1550) break outerHouse;
            const frontW = 6.6 + R() * 3.0;
            const depth = 5.6 + R() * 2.1;
            const gap = 0.35 + R() * 0.45;
            const segMid = d + frontW / 2;
            d += frontW + gap;
            if (rowCount > 22) break;
            const pt = pointAtDistance(w.p, segMid);
            if (!pt || !isFinite(pt.x)) continue;
            const hw = hotWeight(pt.x, pt.z);
            if (hw < 0.11) { rowCount = 0; continue; }
            const tx = Math.sin(pt.angle), tz = Math.cos(pt.angle), nx = tz, nz = -tx;
            const yaw = Math.atan2(tx, tz);
            const setback = st.w / 2 + 4.3;           // road -> footpath -> gate wall
            const off = setback + 1.25 + depth / 2;   // gate strip, then the house
            const cx = pt.x + nx * side * off, cz = pt.z + nz * side * off;
            const rad = Math.hypot(frontW, depth) / 2 + 1.25;
            if (inPark(cx, cz)) { rowCount = 0; continue; }
            if (inClearZone(cx, cz, rad + 0.2)) { rowCount = 0; continue; }
            if (HERO_ZONES.some((z) => Math.hypot(cx - z.x, cz - z.z) < z.r + rad + 0.4)) { rowCount = 0; continue; }
            if (geo.blocked(cx, cz, rad - 0.3, true)) { rowCount = 0; continue; }
            const nr = geo.nearestRoadPoint(cx, cz, { maxD: 30 });
            if (nr && nr.dist < rad - 1.0) { rowCount = 0; continue; }
            // whole footprint (+ gate strip) must stay clear of every carriageway edge
            if (geo.nearRoad(cx, cz, rad + 0.45)) { rowCount = 0; continue; }
            const cos = Math.cos(yaw), sin = Math.sin(yaw);
            let bad = false;
            for (const [lx, lz] of [[-depth / 2, -frontW / 2], [depth / 2, -frontW / 2], [depth / 2, frontW / 2], [-depth / 2, frontW / 2]]) {
              const px = cx + lx * cos + lz * sin, pz = cz - lx * sin + lz * cos;
              if (inPark(px, pz) || geo.waterAt(px, pz, 0.2)) { bad = true; break; }
            }
            if (bad) { rowCount = 0; continue; }
            const hr = R();
            const hHouse = hr < 0.58 ? 3.4 + R() * 0.7 : hr < 0.9 ? 6.3 + R() * 0.9 : 9.5 + R() * 1.2;
            const r1 = R(), r2 = Math.floor(R() * 4);
            addHouse(cx, cz, yaw, depth, frontW, hHouse, wallCols[Math.floor(R() * wallCols.length)], r1, r2, side, plinthCols[Math.floor(R() * plinthCols.length)]);
            const poly = [];
            for (const [lx, lz] of [[-depth / 2, -frontW / 2], [depth / 2, -frontW / 2], [depth / 2, frontW / 2], [-depth / 2, frontW / 2]]) {
              poly.push(cx + lx * cos + lz * sin, cz - lx * sin + lz * cos);
            }
            geo.addBuilding(poly, hHouse);
            infill++; rowCount++;
          }
        }
      }
      stats.infill = infill;
    }

    buildingMat = new THREE.MeshLambertMaterial({
      map: winTex.map, emissiveMap: winTex.emissive, emissive: new THREE.Color('#ffd9a0'), emissiveIntensity: 0,
      vertexColors: true, side: THREE.DoubleSide,
    });
    const roofTex = makeRoofTexture();
    roofMat = new THREE.MeshLambertMaterial({ vertexColors: true, map: roofTex });
    addChunked(group, walls.build(), buildingMat, 260);
    addChunked(group, roofs.build(), roofMat, 260);
    if (detail.n) addChunked(group, detail.build(), new THREE.MeshLambertMaterial({ vertexColors: true }), 260);
    stats.buildings = count;
  }

  // ---------------- Trees (instanced) ----------------
  const treePos = [];
  {
    // inside parks
    for (const pk of data.parks) {
      const a = pk.a || 0;
      const bb = polyBBox(pk.p);
      if (bb.maxX - bb.minX > 900 || bb.maxZ - bb.minZ > 900) continue;
      let want = Math.min(42, Math.max(1, Math.round(a / 1100)));
      if (pk.k === 'pitch') want = Math.min(2, want);
      let tries = 0, placed = 0;
      while (placed < want && tries < want * 5) {
        tries++;
        const x = bb.minX + R() * (bb.maxX - bb.minX), z = bb.minZ + R() * (bb.maxZ - bb.minZ);
        if (!pointInPoly(pk.p, x, z)) continue;
        // keep Gandhi Maidan's central ground fairly open
        if (pk.n && /gandhi maidan/i.test(pk.n) && Math.abs(x + 500) < 120 && Math.abs(z + 560) < 150) continue;
        if (geo.blocked(x, z, 1.6, true)) continue;
        if (geo.nearRoad(x, z, 1.2)) continue;
        if (inClearZone(x, z, 0.4)) continue;
        treePos.push([x, z, 0.8 + R() * 0.65]);
        placed++;
      }
    }
    // along roads
    const classes = new Set(['trunk', 'primary', 'secondary', 'tertiary', 'residential', 'unclassified']);
    let along = 0;
    const order = geo.roadWays.filter((w) => classes.has(w.c) && w.len > 26).sort((a, b) => b.len - a.len);
    for (const w of order) {
      if (treePos.length >= 2000) break;
      const st = ROAD_STYLE[w.c] || ROAD_STYLE.residential;
      const spacing = w.c === 'residential' || w.c === 'unclassified' ? 34 : 26;
      const n = Math.min(150, Math.floor(w.len / spacing));
      for (let i = 0; i < n; i++) {
        if (R() < 0.35) continue; // natural gaps at junctions/shops
        const d = (i + 0.5 + R() * 0.5) * spacing;
        const pt = pointAtDistance(w.p, d);
        // tangent from angle: angle = atan2(dx,dz)
        const tx = Math.sin(pt.angle), tz = Math.cos(pt.angle);
        const nx = tz, nz = -tx;
        const side = R() < 0.5 ? 1 : -1;
        const off = st.w / 2 + 1.7 + R() * 0.5;
        const x = pt.x + nx * side * off, z = pt.z + nz * side * off;
        if (geo.blocked(x, z, 1.5, true)) continue;
        if (geo.nearRoad(x, z, 0.85)) continue;
        if (inClearZone(x, z, 0.5)) continue;
        // avoid other zone props roughly
        if (HERO_ZONES.some((h) => Math.hypot(x - h.x, z - h.z) < h.r)) continue;
        if (treePos.some((t) => Math.hypot(t[0] - x, t[1] - z) < 5.5)) continue;
        treePos.push([x, z, 0.75 + R() * 0.6]);
        along++;
        if (treePos.length >= 2000) break;
      }
    }
    // extra avenue trees along the busy hotspot streets
    {
      const classes2 = new Set(['trunk', 'primary', 'secondary', 'tertiary', 'residential', 'unclassified']);
      const ways2 = geo.roadWays.filter((w) => classes2.has(w.c) && w.len > 40 && w.len < 1400).sort((a, b) => b.len - a.len);
      for (const w of ways2) {
        if (treePos.length >= 2700) break;
        const mid = pointAtDistance(w.p, w.len / 2);
        const hw = hotWeight(mid.x, mid.z);
        if (hw < 0.42) continue;
        const st = ROAD_STYLE[w.c] || ROAD_STYLE.residential;
        const spacing = 21;
        const n = Math.min(44, Math.floor(w.len / spacing));
        if (n < 1) continue;
        for (let i = 0; i < n; i++) {
          if (treePos.length >= 2700) break;
          if (R() < 0.25) continue;
          const pt = pointAtDistance(w.p, (i + 0.3 + R() * 0.4) * spacing);
          const tx = Math.sin(pt.angle), tz = Math.cos(pt.angle);
          const nx = tz, nz = -tx;
          const side = R() < 0.5 ? 1 : -1;
          const off = st.w / 2 + 3.15 + R() * 0.4;
          const x = pt.x + nx * side * off, z = pt.z + nz * side * off;
          if (geo.blocked(x, z, 1.2, true)) continue;
          if (geo.nearRoad(x, z, 0.8)) continue;
          if (inClearZone(x, z, 0.6)) continue;
          if (treePos.some((t) => Math.abs(t[0] - x) < 4 && Math.abs(t[1] - z) < 4)) continue;
          treePos.push([x, z, 0.7 + R() * 0.5]);
        }
      }
    }
    // ring of trees around Gandhi Maidan's boundary (kept off the central playing ground)
    {
      const pk = data.parks.find((p) => p.n && /gandhi maidan/i.test(p.n));
      if (pk) {
        const p = pk.p, bb = polyBBox(p);
        const cx = bb.cx, cz = bb.cz;
        let guard = 0;
        for (let i = 0; i < 150 && guard < 2400; i++) {
          guard++;
          const a = R() * Math.PI * 2, k = 1.0 - R() * 0.14;
          const x = cx + (bb.maxX - bb.minX) * 0.5 * k * Math.cos(a), z = cz + (bb.maxZ - bb.minZ) * 0.5 * k * Math.sin(a);
          if (!pointInPoly(p, x, z)) continue;
          if (geo.blocked(x, z, 1.4, true) || inClearZone(x, z, 0.4) || geo.nearRoad(x, z, 1.2)) continue;
          if (treePos.some((t) => Math.hypot(t[0] - x, t[1] - z) < 8)) continue;
          treePos.push([x, z, 0.85 + R() * 0.55]);
        }
      }
    }
    stats.trees = treePos.length;
    // Trunks are solid: the player can't walk through trees, and street props keep clear of them.
    for (const [x, z, s] of treePos) geo.addBlocker(x, z, 0.5 * s);
  }
  let treeFoliageMat;
  {
    const N = treePos.length;
    const trunkMain = new THREE.CylinderGeometry(0.16, 0.27, 1, 5, 1, true); trunkMain.translate(0, 0.5, 0);
    const br1 = new THREE.CylinderGeometry(0.045, 0.09, 0.62, 5, 1, true); br1.translate(0, 0.31, 0); br1.rotateZ(0.68); br1.translate(0, 0.6, 0);
    const br2 = new THREE.CylinderGeometry(0.04, 0.08, 0.55, 5, 1, true); br2.translate(0, 0.27, 0); br2.rotateX(-0.78); br2.translate(0, 0.68, 0);
    const br3 = new THREE.CylinderGeometry(0.035, 0.07, 0.48, 5, 1, true); br3.translate(0, 0.24, 0); br3.rotateZ(-0.6); br3.rotateY(1.2); br3.translate(0, 0.76, 0);
    const trunkGeo = mergeGeometries([trunkMain, br1, br2, br3]);
    const trunkMat = new THREE.MeshLambertMaterial({ color: 0x6b523a });
    // jittered detail-1 icosahedron: irregular leafy canopy instead of a smooth lollipop ball
    const folGeo = new THREE.IcosahedronGeometry(1, 1);
    {
      const fp = folGeo.attributes.position;
      const seen = new Map();
      for (let vi = 0; vi < fp.count; vi++) {
        const vx = fp.getX(vi), vy = fp.getY(vi), vz = fp.getZ(vi);
        const key = vx.toFixed(3) + ',' + vy.toFixed(3) + ',' + vz.toFixed(3);
        let sc = seen.get(key);
        if (sc === undefined) {
          let h = 7;
          for (let ci = 0; ci < key.length; ci++) h = (h * 31 + key.charCodeAt(ci)) >>> 0;
          sc = 0.72 + ((h % 1000) / 1000) * 0.62;
          seen.set(key, sc);
        }
        fp.setXYZ(vi, vx * sc, vy * sc * 0.92, vz * sc);
      }
      folGeo.computeVertexNormals();
    }
    // leaf texture on the lobes too (transparent gaps read as dark leaf shadow) + crossed leaf cards in the canopy
    const leafTex = makeLeafTexture();
    treeFoliageMat = new THREE.MeshLambertMaterial({ color: 0xffffff, map: leafTex, flatShading: true });
    const leafMat = new THREE.MeshLambertMaterial({ map: leafTex, alphaTest: 0.42, side: THREE.DoubleSide });
    const lp1 = new THREE.PlaneGeometry(2.5, 1.8);
    const lp2 = lp1.clone(); lp2.rotateY(Math.PI / 2);
    const leafGeo = mergeGeometries([lp1, lp2]);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), pos = new THREE.Vector3(), scl = new THREE.Vector3();
    const c = new THREE.Color();
    const greens = ['#3f7a38', '#4c8a3f', '#356b34', '#598f43', '#437c3a', '#2f6333', '#477f42'];
    // Bucket instances by 320 m cell so the GPU can frustum-cull trees across the whole city.
    const tbuckets = new Map();
    for (let i = 0; i < N; i++) {
      const [x, z, s] = treePos[i];
      const key = cellKey(x, z, 320);
      let b = tbuckets.get(key);
      if (!b) { b = { t: [], f: [], f2: [], f3: [], lf: [], c1: [], c2: [], c3: [] }; tbuckets.set(key, b); }
      const trunkH = (2.3 + R() * 1.5) * s;
      pos.set(x, 0.06, z); scl.set(s, trunkH, s); q.identity(); m.compose(pos, q, scl); b.t.push(m.clone());
      const r = (1.75 + R() * 0.95) * s * 0.86;
      const jx = (R() - 0.5) * 0.4, jz = (R() - 0.5) * 0.4;
      pos.set(x + jx, trunkH + r * 0.55, z + jz);
      scl.set(r * (0.98 + R() * 0.24), r * (0.82 + R() * 0.28) * 0.86, r * (0.98 + R() * 0.24));
      q.setFromAxisAngle(new THREE.Vector3(0.22, 0.6, 0.16).normalize(), R() * 6.28);
      m.compose(pos, q, scl); b.f.push(m.clone());
      // leaf cards at the same canopy centre, slightly larger than the inner lobes
      pos.set(x + jx, trunkH + r * 0.55, z + jz);
      scl.set(r * 1.35, r * 1.05, r * 1.35);
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), R() * 6.28);
      m.compose(pos, q, scl); b.lf.push(m.clone());
      // second lobe bulging out to one side for a fuller, less lollipop-like canopy
      const ang = R() * 6.28, r2 = r * (0.56 + R() * 0.16);
      pos.set(x + jx + Math.cos(ang) * r * 0.74, trunkH + r * (0.38 + R() * 0.22), z + jz + Math.sin(ang) * r * 0.74);
      scl.set(r2 * 1.08, r2 * 0.86, r2 * 1.08);
      q.setFromAxisAngle(new THREE.Vector3(0.2, 0.7, 0.14).normalize(), R() * 6.28);
      m.compose(pos, q, scl); b.f2.push(m.clone());
      // third smaller lobe on the opposite side, lower — breaks the two-ball silhouette
      const ang3 = ang + Math.PI * (0.7 + R() * 0.5), r3 = r * (0.38 + R() * 0.14);
      pos.set(x + jx + Math.cos(ang3) * r * 0.82, trunkH + r * (0.26 + R() * 0.2), z + jz + Math.sin(ang3) * r * 0.82);
      scl.set(r3 * 1.05, r3 * 0.85, r3 * 1.05);
      q.setFromAxisAngle(new THREE.Vector3(0.16, 0.65, 0.2).normalize(), R() * 6.28);
      m.compose(pos, q, scl); b.f3.push(m.clone());
      c.set(greens[Math.floor(R() * greens.length)]);
      if (R() < 0.06) c.set('#9a9440'); // a few dry/yellow trees
      b.c1.push(c.clone());
      b.c2.push(c.clone().multiplyScalar(1.1));
      b.c3.push(c.clone().multiplyScalar(0.82));
    }
    for (const b of tbuckets.values()) {
      const n = b.t.length;
      const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, n);
      const fol = new THREE.InstancedMesh(folGeo, treeFoliageMat, n);
      const fol2 = new THREE.InstancedMesh(folGeo, treeFoliageMat, n);
      const fol3 = new THREE.InstancedMesh(folGeo, treeFoliageMat, n);
      const leaf = new THREE.InstancedMesh(leafGeo, leafMat, n);
      for (let i = 0; i < n; i++) {
        trunks.setMatrixAt(i, b.t[i]); fol.setMatrixAt(i, b.f[i]); fol2.setMatrixAt(i, b.f2[i]); fol3.setMatrixAt(i, b.f3[i]); leaf.setMatrixAt(i, b.lf[i]);
        fol.setColorAt(i, b.c1[i]); fol2.setColorAt(i, b.c2[i]); fol3.setColorAt(i, b.c3[i]);
      }
      trunks.instanceMatrix.needsUpdate = true; fol.instanceMatrix.needsUpdate = true; fol2.instanceMatrix.needsUpdate = true; fol3.instanceMatrix.needsUpdate = true; leaf.instanceMatrix.needsUpdate = true;
      if (fol.instanceColor) fol.instanceColor.needsUpdate = true;
      if (fol2.instanceColor) fol2.instanceColor.needsUpdate = true;
      if (fol3.instanceColor) fol3.instanceColor.needsUpdate = true;
      trunks.computeBoundingSphere(); fol.computeBoundingSphere(); fol2.computeBoundingSphere(); fol3.computeBoundingSphere(); leaf.computeBoundingSphere();
      group.add(trunks, fol, fol2, fol3, leaf);
    }
    // soft blob shadows under the trees keep them planted on the ground
    if (treePos.length && makeShadowMesh) {
      const ts = makeShadowMesh(treePos.map(([x, z, sc]) => ({ x, z, rx: 1.9 * sc, rz: 1.9 * sc, rot: 0 })), 0.041, 1);
      group.add(ts);
    }
  }

  // ---------------- Street lights (instanced) ----------------
  let lampPoints, glowTex, lampHeadMat;
  {
    const lamps = [];
    const order = geo.roadWays.filter((w) => LAMP_CLASSES.has(w.c) && w.len > 30).sort((a, b) => b.len - a.len);
    for (const w of order) {
      if (lamps.length >= 860) break;
      const st = ROAD_STYLE[w.c] || ROAD_STYLE.primary;
      const spacing = w.c === 'tertiary' ? 58 : 50;
      const n = Math.floor(w.len / spacing);
      for (let i = 0; i < n; i++) {
        if (lamps.length >= 860) break;
        const d = (i + 0.5) * spacing;
        const pt = pointAtDistance(w.p, d);
        const tx = Math.sin(pt.angle), tz = Math.cos(pt.angle);
        const nx = tz, nz = -tx;
        const side = i % 2 === 0 ? 1 : -1;
        const off = st.w / 2 + 0.9;
        const px = pt.x + nx * side * off, pz = pt.z + nz * side * off;
        if (geo.blocked(px, pz, 0.3, true)) continue;
        if (geo.nearRoad(px, pz, 0.18)) continue;
        if (inClearZone(px, pz, 0.2)) continue;
        if (HERO_ZONES.some((h) => Math.hypot(px - h.x, pz - h.z) < h.r * 0.8)) continue;
        const dirx = -nx * side, dirz = -nz * side;
        lamps.push({ x: px, z: pz, dx: dirx, dz: dirz, h: 7.2 + (R() - 0.5) * 0.5, yaw: Math.atan2(-dirz, dirx) });
      }
    }
    const N = lamps.length;
    const poleGeo = new THREE.CylinderGeometry(0.07, 0.11, 1, 5, 1); poleGeo.translate(0, 0.5, 0);
    const poleMat = new THREE.MeshLambertMaterial({ color: 0x3a3f45 });
    const armGeo = new THREE.BoxGeometry(1.7, 0.07, 0.07); armGeo.translate(0.85, 0, 0);
    const headGeo = new THREE.BoxGeometry(0.62, 0.13, 0.26);
    lampHeadMat = new THREE.MeshLambertMaterial({ color: 0x8c8f92, emissive: new THREE.Color('#ffd489'), emissiveIntensity: 0 });
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), pos = new THREE.Vector3(), scl = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
    const glowPos = new Float32Array(N * 3);
    const lbuckets = new Map();
    for (let i = 0; i < N; i++) {
      const l = lamps[i];
      const key = cellKey(l.x, l.z, 320);
      let b = lbuckets.get(key);
      if (!b) { b = { p: [], a: [], h: [] }; lbuckets.set(key, b); }
      q.identity(); pos.set(l.x, 0.05, l.z); scl.set(1, l.h, 1); m.compose(pos, q, scl); b.p.push(m.clone());
      q.setFromAxisAngle(up, l.yaw);
      pos.set(l.x, l.h - 0.06, l.z); scl.set(1, 1, 1); m.compose(pos, q, scl); b.a.push(m.clone());
      pos.set(l.x + l.dx * 1.62, l.h - 0.12, l.z + l.dz * 1.62); m.compose(pos, q, scl); b.h.push(m.clone());
      glowPos[i * 3] = l.x + l.dx * 1.62; glowPos[i * 3 + 1] = l.h - 0.2; glowPos[i * 3 + 2] = l.z + l.dz * 1.62;
    }
    for (const b of lbuckets.values()) {
      const n = b.p.length;
      const poles = new THREE.InstancedMesh(poleGeo, poleMat, n);
      const arms = new THREE.InstancedMesh(armGeo, poleMat, n);
      const heads = new THREE.InstancedMesh(headGeo, lampHeadMat, n);
      for (let i = 0; i < n; i++) { poles.setMatrixAt(i, b.p[i]); arms.setMatrixAt(i, b.a[i]); heads.setMatrixAt(i, b.h[i]); }
      poles.instanceMatrix.needsUpdate = true; arms.instanceMatrix.needsUpdate = true; heads.instanceMatrix.needsUpdate = true;
      poles.computeBoundingSphere(); arms.computeBoundingSphere(); heads.computeBoundingSphere();
      group.add(poles, arms, heads);
    }
    const pg = new THREE.BufferGeometry();
    pg.setAttribute('position', new THREE.BufferAttribute(glowPos, 3));
    glowTex = makeGlowTexture('255,205,130');
    lampPoints = new THREE.Points(pg, new THREE.PointsMaterial({ map: glowTex, size: 7.5, sizeAttenuation: true, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, color: 0xffcf8a }));
    lampPoints.frustumCulled = false;
    group.add(lampPoints);
    for (const l of lamps) geo.addBlocker(l.x, l.z, 0.2);
    stats.lamps = N;
  }

  // ---------------- Clouds ----------------
  const cloudSprites = [];
  {
    const cloudTex = makeCloudTexture();
    for (let i = 0; i < 14; i++) {
      const mat = new THREE.SpriteMaterial({ map: cloudTex, transparent: true, opacity: 0.16, depthWrite: false, fog: false, color: 0xffffff });
      const sp = new THREE.Sprite(mat);
      sp.position.set(-3000 + R() * 9000, 260 + R() * 220, -4200 + R() * 5200);
      const sc = 380 + R() * 420;
      sp.scale.set(sc, sc * 0.45, 1);
      sp.userData.speed = 1.2 + R() * 2;
      sp.renderOrder = -5;
      group.add(sp);
      cloudSprites.push(sp);
    }
  }

  // ---------------- Heroes ----------------
  const heroes = buildHeroes(group, geo, stats, { R });

  // extra blockers from heroes
  for (const b of heroes.blockers || []) geo.addBlocker(b.x, b.z, b.r);

  // ---------------- Street life (stalls, hoardings, wires, parked vehicles) ----------------
  const street = buildStreetLife(group, data, geo, { seed: 778899 });
  stats.stalls = street.stats.stalls;
  stats.hoardings = street.stats.hoardings;
  stats.utilityPoles = street.stats.poles;
  stats.transformers = street.stats.transformers || 0;
  stats.trains = street.stats.trains || 0;
  stats.parkedVehicles = street.stats.parked;
  stats.traffic = street.stats.traffic || 0;
  stats.crowd = street.stats.crowd || 0;
  stats.cows = street.stats.cows || 0;
  stats.dogs = street.stats.dogs || 0;

  // ---------------- Per-frame updates ----------------
  let time = 0;
  function update(env, dt, camera) {
    time += dt;
    const night = env.nightFactor;
    // windows light up at dusk and stay on until dawn, slightly fewer late at night
    buildingMat.emissiveIntensity = Math.min(1.0, Math.max(0, night * 1.15 - 0.08)) * 0.95;
    lampHeadMat.emissiveIntensity = Math.min(1.0, night * 1.6);
    lampPoints.material.opacity = Math.min(0.85, night * 0.95);
    lampPoints.visible = night > 0.05;
    // water shimmer
    waterTex.offset.x = time * 0.004;
    waterTex.offset.y = Math.sin(time * 0.12) * 0.012 + time * 0.002;
    waterMat.color.setRGB(0.75 + 0.05 * Math.sin(time * 0.5), 0.82, 0.86);
    // clouds drift + colour
    for (const sp of cloudSprites) {
      sp.position.x += sp.userData.speed * dt * (0.5 + env.cloud);
      if (sp.position.x > 6200) sp.position.x = -3600;
      sp.material.opacity = 0.12 + env.cloud * 0.5;
      sp.material.color.copy(env.cloudColor);
    }
    // night vertex ambient: tint roofs slightly cool? keep cheap
    if (heroes.update) heroes.update(dt, env, time, camera);
    street.update(env, dt, time);
    // ground tint with weather (wet ground gets darker)
    const wet = env.rain * 0.45;
    ground.material.color.setRGB(0.85 - wet * 0.28, 0.845 - wet * 0.26, 0.80 - wet * 0.22);
    roadMat.color.setRGB(1 - wet * 0.3, 1 - wet * 0.28, 1 - wet * 0.22);
    // water roughness-ish: increase opacity when raining, fog hides far water anyway
    waterMat.opacity = 0.93;
    if (treeFoliageMat) treeFoliageMat.color.setRGB(1 - wet * 0.15, 1 - wet * 0.08, 1 - wet * 0.12);
  }

  return { group, update, stats, buildingMat, roofMat, roadMat, waterMat, lampHeadMat, lampPoints, ground, heroes, street, cloudSprites, get time() { return time; } };
}
