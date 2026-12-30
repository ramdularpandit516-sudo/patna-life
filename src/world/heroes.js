// Hand-built low-poly Patna landmarks placed at their real OSM coordinates.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { makeSignTexture, makeGlowTexture } from './signs.js';
import { makeFlagTexture, makeClockTexture } from './textures.js';
import { smoothstep } from '../core/util.js';

export const HERO_ZONES = [
  { id: 'golghar', x: -1102, z: -829, r: 27 },
  { id: 'patna_junction', x: -1275, z: 1117, r: 36 },
  { id: 'patna_sahib', x: 8032, z: 1812, r: 31 },
];

class Kit {
  constructor() {
    this.buckets = new Map();
    this._m = new THREE.Matrix4();
    this._q = new THREE.Quaternion();
    this._e = new THREE.Euler();
    this._p = new THREE.Vector3();
    this._s = new THREE.Vector3(1, 1, 1);
  }
  mat(key, make) {
    let b = this.buckets.get(key);
    if (!b) { b = { mat: make(), geos: [] }; this.buckets.set(key, b); }
    return b;
  }
  lam(color, opts = {}) {
    return this.mat('lam:' + color + JSON.stringify(opts), () => new THREE.MeshLambertMaterial({ color, ...opts }));
  }
  phong(color, opts = {}) {
    return this.mat('phong:' + color + JSON.stringify(opts), () => new THREE.MeshPhongMaterial({ color, ...opts }));
  }
  _push(bucket, geo) {
    const b = this.buckets.get(bucket.mat.uuid) || bucket;
    b.geos.push(geo);
  }
  // generic transform push (bucket is {mat, geos})
  put(bucket, geo, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    this._e.set(rx, ry, rz);
    this._q.setFromEuler(this._e);
    this._p.set(x, y, z);
    this._s.set(1, 1, 1);
    this._m.compose(this._p, this._q, this._s);
    geo.applyMatrix4(this._m);
    bucket.geos.push(geo);
    return geo;
  }
  box(bucket, sx, sy, sz, x, y, z, ry = 0, rx = 0, rz = 0) { return this.put(bucket, new THREE.BoxGeometry(sx, sy, sz), x, y, z, rx, ry, rz); }
  cyl(bucket, rt, rb, h, x, y, z, seg = 10, ry = 0, rx = 0, rz = 0) { return this.put(bucket, new THREE.CylinderGeometry(rt, rb, h, seg), x, y, z, rx, ry, rz); }
  sphere(bucket, r, x, y, z, sx = 1, sy = 1, sz = 1, seg = 10) {
    const g = new THREE.SphereGeometry(r, seg, Math.max(6, Math.round(seg * 0.7)));
    g.scale(sx, sy, sz);
    return this.put(bucket, g, x, y, z);
  }
  cone(bucket, r, h, x, y, z, seg = 10, ry = 0) { return this.put(bucket, new THREE.ConeGeometry(r, h, seg), x, y, z, 0, ry, 0); }
  lathe(bucket, pts, x, y, z, seg = 20, sx = 1, sy = 1, sz = 1) {
    const g = new THREE.LatheGeometry(pts.map(([r, yy]) => new THREE.Vector2(r, yy)), seg);
    g.scale(sx, sy, sz);
    return this.put(bucket, g, x, y, z);
  }
  circle(bucket, r, x, y, z, seg = 16, ry = 0, thetaStart = 0, thetaLen = Math.PI * 2) {
    return this.put(bucket, new THREE.CircleGeometry(r, seg, thetaStart, thetaLen), x, y, z, 0, ry, 0);
  }
  finalize(parent) {
    const group = new THREE.Group();
    for (const b of this.buckets.values()) {
      if (!b.geos.length) continue;
      let merged;
      try { merged = b.geos.length === 1 ? b.geos[0] : mergeGeometries(b.geos, false); } catch { merged = null; }
      if (!merged) {
        for (const g of b.geos) group.add(new THREE.Mesh(g, b.mat));
      } else {
        group.add(new THREE.Mesh(merged, b.mat));
      }
    }
    parent.add(group);
    return group;
  }
}

function signPlate(textures, en, hi, opts = {}) {
  const tex = makeSignTexture([
    { text: en, size: 1.15, weight: 900 },
    ...(hi ? [{ text: hi, size: 0.8, hi: true, color: opts.hiColor || '#ffd98a', weight: 700 }] : []),
  ], { w: opts.w || 1024, h: opts.h || 224, bg: opts.bg || '#12233b', accent: opts.accent || '#e3a13a', stripe: true });
  const mat = new THREE.MeshLambertMaterial({ map: tex, emissive: new THREE.Color('#ffffff'), emissiveMap: tex, emissiveIntensity: 0.25, side: THREE.DoubleSide });
  textures.push(mat);
  return mat;
}

const ROT = (lx, lz, ry) => [lx * Math.cos(ry) + lz * Math.sin(ry), -lx * Math.sin(ry) + lz * Math.cos(ry)];

/** Free-standing gateway with two posts + a sign banner. Returns blockers. */
function archGate(kit, blockers, signMats, x, z, ry, width, en, hi, opts = {}) {
  const postH = opts.height || 5.6, postR = opts.postR || 0.24;
  const postMat = kit.lam(opts.postColor || '#e9e2d4');
  const baseMat = kit.lam('#7a6a58');
  const bg = opts.bg || '#7a2620', accent = opts.accent || '#e9c46a';
  for (const lx of [-(width / 2 + 0.55), width / 2 + 0.55]) {
    kit.box(postMat, postR * 2, postH, postR * 2, lx, postH / 2, 0);
    kit.box(baseMat, postR * 3.2, 0.55, postR * 3.2, lx, 0.275, 0);
    kit.box(postMat, postR * 2.6, 0.22, 1.6, lx, 0.12, 0);
    const [wx, wz] = ROT(lx, 0, ry);
    blockers.push({ x: x + wx, z: z + wz, r: 0.55 });
  }
  // arch top beam
  kit.box(postMat, width + 1.2, 0.42, 0.42, 0, postH + 0.2, 0);
  // sign plate
  const mat = signPlate(signMats, en, hi, { w: 1024, h: 220, bg, accent });
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(width, width * 0.215), mat);
  plate.position.set(0, postH + 0.95, 0.02);
  const frame = new THREE.Mesh(new THREE.BoxGeometry(width + 0.2, width * 0.215 + 0.2, 0.14), kit.lam('#8a7a63').mat);
  frame.position.set(0, postH + 0.95, -0.08);
  plate.position.set(x + Math.sin(ry) * 0.02, postH + 0.95, z + Math.cos(ry) * 0.02);
  plate.rotation.y = ry;
  frame.position.set(x - Math.sin(ry) * 0.12, postH + 0.95, z - Math.cos(ry) * 0.12);
  frame.rotation.y = ry;
  // readable from behind too (back plate with the same artwork, turned π)
  const plateB = new THREE.Mesh(new THREE.PlaneGeometry(width, width * 0.215), mat);
  plateB.position.set(x - Math.sin(ry) * 0.21, postH + 0.95, z - Math.cos(ry) * 0.21);
  plateB.rotation.y = ry + Math.PI;
  return { extras: [plate, frame, plateB] };
}

export function buildHeroes(group, geo, stats, { R }) {
  const blockers = [];
  const signMats = [];
  const extras = [];
  const nightUpdaters = [];
  const glowTex = makeGlowTexture('255,206,128');

  // -------------------------------------------------------------------------
  // 1. GOLGHAR — beehive granary with spiral stair
  // -------------------------------------------------------------------------
  {
    const kit = new Kit();
    const plaster = kit.lam('#c9b08f');
    const darkPlaster = kit.lam('#a98d6d');
    const stone = kit.lam('#b3a086');
    const dark = kit.lam('#2b211a');
    const cream = kit.lam('#e8dcc6');
    // plinth
    kit.cyl(stone, 18.2, 19.2, 1.4, 0, 0.7, 0, 36);
    kit.cyl(cream, 15.6, 15.8, 0.5, 0, 1.55, 0, 36);
    // beehive body
    const prof = [[15.3, 0], [16.0, 2.6], [16.1, 6.5], [15.7, 10.2], [14.6, 13.8], [12.9, 17.2], [10.5, 20.0], [7.6, 22.2], [5.2, 23.6], [4.4, 24.2]];
    kit.lathe(plaster, prof, 0, 1.7, 0, 36);
    // gallery ring and cap
    kit.cyl(cream, 5.3, 5.3, 0.5, 0, 26.2, 0, 24);
    kit.cyl(cream, 4.6, 4.9, 1.5, 0, 27.2, 0, 24);
    kit.cyl(cream, 5.0, 5.0, 0.25, 0, 28.05, 0, 24);
    kit.lathe(cream, [[4.4, 0], [3.4, 0.7], [1.6, 1.15], [0.2, 1.35]], 0, 28.15, 0, 20);
    // railing around gallery
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2;
      kit.cyl(cream, 0.07, 0.07, 1.0, Math.cos(a) * 5.05, 26.95, Math.sin(a) * 5.05, 5);
    }
    kit.put(cream, new THREE.TorusGeometry(5.05, 0.07, 5, 36), 0, 27.45, 0, Math.PI / 2, 0, 0);
    // entrance on south side
    kit.box(dark, 2.5, 3.2, 0.8, 0, 3.0, 15.9);
    kit.circle(dark, 1.25, 0, 4.6, 16.32, 14, 0, 0, Math.PI);
    kit.box(cream, 0.35, 3.6, 0.5, -1.5, 3.2, 16.15);
    kit.box(cream, 0.35, 3.6, 0.5, 1.5, 3.2, 16.15);
    kit.box(cream, 3.6, 0.35, 0.6, 0, 5.95, 16.1);
    // spiral stair ribbon following the lathe surface
    {
      const pts = [];
      const yOf = (t) => 2.0 + t * 21.6;
      const rOf = (y) => {
        for (let i = 0; i < prof.length - 1; i++) {
          const a = prof[i], b = prof[i + 1];
          if (y >= a[1] && y <= b[1]) { const u = (y - a[1]) / (b[1] - a[1] || 1); return a[0] + (b[0] - a[0]) * u; }
        }
        return 4.6;
      };
      const N = 150;
      const pos = [], uv = [], idx = [];
      for (let i = 0; i <= N; i++) {
        const t = i / N;
        const y = yOf(t);
        const ang = 2.1 + t * Math.PI * 4.6; // from south side winding up
        const r = rOf(y) + 0.12;
        const cy = y + 0.2;
        const dx = Math.cos(ang), dz = Math.sin(ang);
        // inner & outer edge, slightly lifted outward for thickness look
        const x1 = dx * (r + 0.05), z1 = dz * (r + 0.05);
        const x2 = dx * (r + 1.55), z2 = dz * (r + 1.55);
        pos.push(x1, cy, z1, x2, cy - 0.12, z2);
        uv.push(0, t * 30, 1, t * 30);
        if (i < N) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2, a, a + 2, a + 1, a + 1, a + 2, a + 3); }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      g.setIndex(idx);
      g.computeVertexNormals();
      const stairMat = kit.lam('#97795c', { side: THREE.DoubleSide });
      stairMat.geos.push(g);
    }
    // two lamp posts in front
    const lampMat = kit.lam('#3c4045');
    const glowMat = kit.mat('glow:golghar', () => new THREE.MeshLambertMaterial({ color: '#fff3cf', emissive: new THREE.Color('#ffcf7a'), emissiveIntensity: 0.1 }));
    for (const lx of [-8.5, 8.5]) {
      kit.cyl(lampMat, 0.09, 0.13, 4.6, lx, 2.3, 19.5, 6);
      kit.sphere(glowMat, 0.32, lx, 4.75, 19.5, 1, 1.2, 1, 8);
    }
    nightUpdaters.push((env) => { glowMat.mat.emissiveIntensity = 0.05 + env.nightFactor * 1.3; });
    const g = kit.finalize(group);
    g.position.set(-1102, 0, -829);
    blockers.push({ x: -1102, z: -829, r: 16.6 });
    // signboard
    const sm = signPlate(signMats, 'GOLGHAR · 1786', 'गोलघर · 1786', { bg: '#3a2a1c', accent: '#e3b05a' });
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(8.4, 1.85), sm);
    plate.position.set(-1102, 2.75, -812.4);
    extras.push(plate);
    // small sign posts? plate floats on plinth face - add frame
    const frame = new THREE.Mesh(new THREE.BoxGeometry(8.8, 2.15, 0.15), kit.lam('#2a2018').mat);
    frame.position.set(-1102, 2.75, -812.55);
    extras.push(frame);
  }

  // -------------------------------------------------------------------------
  // 2. PATNA JUNCTION — red-brick station with clock tower & canopy
  // -------------------------------------------------------------------------
  {
    const kit = new Kit();
    const brick = kit.lam('#b25b45');
    const brickDark = kit.lam('#9c4c3a');
    const cream = kit.lam('#eadfc9');
    const roof = kit.lam('#6f6258');
    const glass = kit.lam('#2c2a33');
    const door = kit.lam('#3a2a22');
    const steel = kit.lam('#465257');
    const gold = kit.lam('#d7b56a');
    // plinth
    kit.box(cream, 58, 0.8, 19, 0, 0.4, 0);
    // main block
    kit.box(brick, 46, 11, 14, 0, 0.8 + 5.5, 0);
    // side wings
    for (const sx of [-23.2, 23.2]) {
      kit.box(brickDark, 11.6, 8.6, 14, sx, 0.8 + 4.3, 0);
      kit.box(cream, 12.2, 0.35, 14.4, sx, 0.8 + 8.75, 0);
      kit.box(roof, 12.2, 0.3, 14.4, sx, 0.8 + 8.6, 0);
      // wing windows
      for (const wx of [-3.4, 0, 3.4]) {
        kit.box(glass, 1.9, 3.4, 0.18, sx + wx, 4.9, 7.05);
        kit.circle(glass, 0.95, sx + wx, 6.6, 7.15, 12, 0, 0, Math.PI);
        kit.box(cream, 2.4, 0.22, 0.3, sx + wx, 3.05, 7.12);
      }
    }
    // cream bands & cornice
    kit.box(cream, 47, 0.7, 14.5, 0, 1.55, 0);
    kit.box(cream, 46.6, 0.5, 14.4, 0, 11.55, 0);
    kit.box(cream, 47.4, 0.32, 14.9, 0, 11.95, 0);
    kit.box(roof, 46.2, 0.3, 14.2, 0, 12.05, 0);
    // pilasters + arches on the front (z = +7)
    for (let i = -5; i <= 5; i++) {
      const x = i * 4.1;
      if (Math.abs(x) > 4.8) kit.box(cream, 0.85, 9.6, 0.5, x, 6.3, 7.15);
    }
    // arches & doors
    for (const x of [-18.1, -13.3, -8.6, 8.6, 13.3, 18.1]) {
      kit.box(door, 2.5, 3.8, 0.25, x, 4.1, 7.12);
      kit.circle(door, 1.25, x, 6.0, 7.2, 14, 0, 0, Math.PI);
      kit.box(cream, 3.1, 0.22, 0.36, x, 2.02, 7.16);
    }
    // central entrance: three big arches
    for (const x of [-2.6, 0, 2.6]) {
      if (Math.abs(x) < 1) { kit.box(door, 2.4, 4.2, 0.3, x, 4.2, 7.1); kit.circle(door, 1.2, x, 6.3, 7.18, 14, 0, 0, Math.PI); }
      else { kit.box(door, 1.7, 2.6, 0.25, x, 3.6, 7.12); kit.circle(door, 0.85, x, 4.9, 7.2, 12, 0, 0, Math.PI); }
    }
    // clock tower (protruding forward)
    kit.box(brick, 9.4, 16.2, 9.4, 0, 0.8 + 8.1, 3.4);
    kit.box(cream, 10.0, 0.7, 10.0, 0, 9.4, 3.4);
    kit.box(cream, 10.2, 0.6, 10.2, 0, 16.1, 3.4);
    kit.box(cream, 7.6, 5.6, 7.6, 0, 19.3, 3.4);
    kit.box(cream, 8.2, 0.42, 8.2, 0, 22.2, 3.4);
    // clock faces
    const clockMat = kit.mat('clock', () => new THREE.MeshLambertMaterial({ map: makeClockTexture(), emissive: new THREE.Color('#ffe9c0'), emissiveIntensity: 0.15 }));
    const cf = kit.circle(clockMat, 2.25, 0, 13.6, 8.14, 24);
    kit.put(clockMat, new THREE.TorusGeometry(2.3, 0.16, 6, 24), 0, 13.6, 8.2);
    nightUpdaters.push((env) => { clockMat.mat.emissiveIntensity = 0.1 + env.nightFactor * 0.9; });
    // side clocks
    for (const sx of [-1, 1]) {
      kit.put(clockMat, new THREE.CircleGeometry(2.0, 22), sx * 4.75, 13.6, 3.4, 0, sx * Math.PI / 2, 0);
    }
    // tower crown: octagonal drum + dome + flag
    kit.cyl(cream, 4.2, 4.6, 1.0, 0, 22.95, 3.4, 8);
    kit.lathe(cream, [[4.1, 0], [3.9, 0.9], [3.1, 2.0], [1.8, 2.9], [0.6, 3.5], [0.18, 4.0]], 0, 23.4, 3.4, 8);
    kit.cyl(gold, 0.1, 0.14, 3.2, 0, 27.6, 3.4, 6);
    const flagMat = kit.mat('flagTex', () => new THREE.MeshLambertMaterial({ map: makeFlagTexture(), side: THREE.DoubleSide }));
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 2.1), flagMat.mat);
    flag.position.set(1.65, 28.2, 3.4);
    extras.push(flag);
    // entrance canopy
    for (const sx of [-6.8, 6.8]) {
      kit.cyl(cream, 0.34, 0.42, 4.6, sx, 3.1, 10.4, 10);
      blockers.push({ x: -1275 + sx, z: 1117 + 10.4, r: 0.6 });
    }
    kit.box(steel, 15.6, 0.35, 5.2, 0, 5.55, 9.4);
    kit.box(cream, 15.9, 0.28, 5.5, 0, 5.82, 9.4);
    kit.box(steel, 14.4, 0.3, 3.0, 0, 5.1, 10.6);
    // warm canopy lights
    const warm = kit.mat('warm:station', () => new THREE.MeshLambertMaterial({ color: '#fff0cc', emissive: new THREE.Color('#ffcb73'), emissiveIntensity: 0.1 }));
    for (const lx of [-4.6, 0, 4.6]) kit.box(warm, 1.1, 0.12, 0.35, lx, 5.25, 9.6);
    nightUpdaters.push((env) => { warm.mat.emissiveIntensity = 0.08 + env.nightFactor * 1.6; });
    // sign plate on facade above arches
    const sm = signPlate(signMats, 'PATNA JUNCTION', 'पटना जंक्शन · पूर्व मध्य रेलवे', { bg: '#2a1f19', accent: '#e7c06a' });
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(12.4, 2.0), sm);
    plate.position.set(0, 10.2, 7.28);
    extras.push(plate);
    // north (platform) side: window rows + big sign facing the tracks so the long red wall is not blank
    const litWin = kit.mat('winLit:stationN', () => new THREE.MeshLambertMaterial({ color: '#ffd894', emissive: new THREE.Color('#ffb45e'), emissiveIntensity: 0.1 }));
    nightUpdaters.push((env) => { litWin.mat.emissiveIntensity = 0.15 + env.nightFactor * 1.5; });
    for (let i = -5; i <= 5; i++) {
      const x = i * 4.1;
      kit.box(i % 2 === 0 ? litWin : glass, 1.9, 3.0, 0.18, x, 8.4, -7.06);
      kit.box(cream, 2.3, 0.2, 0.28, x, 6.75, -7.1);
      kit.box(i % 3 === 0 ? litWin : glass, 1.9, 2.6, 0.18, x, 4.6, -7.06);
      kit.box(cream, 2.3, 0.2, 0.28, x, 3.15, -7.1);
      if (Math.abs(x) > 4.8) kit.box(cream, 0.85, 9.6, 0.5, x, 6.3, -7.12);
    }
    const plateN = new THREE.Mesh(new THREE.PlaneGeometry(13.5, 2.1), sm);
    plateN.position.set(0, 10.4, -7.32);
    plateN.rotation.y = Math.PI;
    extras.push(plateN);
    // platform sheds behind
    const shed = kit.lam('#8a8f93');
    for (let i = 0; i < 3; i++) {
      kit.box(shed, 40, 0.22, 6.4, 0, 4.4, -11 - i * 7.5, 0, 0.06);
      for (const px of [-17, -6, 6, 17]) kit.cyl(shed, 0.14, 0.18, 4.3, px, 2.15, -11 - i * 7.5, 6);
    }
    // ---- upgraded platform: glossy slabs (sun/moon specular streaks), canopy light strips, real point lights at night, footbridge ----
    const platFloor = kit.phong('#948f84', { specular: '#ffe9c0', shininess: 85 });
    kit.box(platFloor, 86, 0.24, 5.2, 0, 0.12, -8.6);
    kit.box(platFloor, 86, 0.24, 5.2, 0, 0.12, -20.5);
    for (const lz of [-11, -18.5, -26]) for (const lx of [-16, -8, 0, 8, 16]) kit.box(warm, 1.5, 0.1, 0.4, lx, 4.18, lz);
    // footbridge across the tracks at the east end (stairs both sides + span + name board)
    {
      const fbX = 30;
      const fbGrey = kit.lam('#a8adb3');
      kit.box(cream, 2.6, 7.2, 2.6, fbX, 3.6, 9);
      kit.box(cream, 2.6, 7.2, 2.6, fbX, 3.6, -24);
      kit.box(fbGrey, 3.2, 0.5, 36, fbX, 7.35, -7.5);
      kit.box(cream, 3.4, 0.18, 36.4, fbX, 7.68, -7.5);
      for (const rz of [-25.2, 10.2]) kit.box(fbGrey, 0.14, 1.0, 35, fbX, 8.25, rz);
      for (let s = 0; s < 7; s++) kit.box(cream, 2.2, 0.32, 1.1, fbX, 0.8 + s * 0.95, 12.6 - s * 0.8);
      blockers.push({ x: -1275 + fbX, z: 1117 + 9, r: 1.9 }, { x: -1275 + fbX, z: 1117 - 24, r: 1.9 });
    }
    const g = kit.finalize(group);
    g.position.set(-1275, 0, 1117);
    // (platform glow is faked with emissive strips + glossy slabs: real PointLights would slow every
    // Lambert surface in the whole city on integrated GPUs — specular streaks still come from sun/moon.)
    for (const bx of [-22, -11, 0, 11, 22]) blockers.push({ x: -1275 + bx, z: 1117, r: 8.8 });
  }

  // -------------------------------------------------------------------------
  // 3. TAKHT SRI PATNA SAHIB — white marble gurdwara with golden domes
  // -------------------------------------------------------------------------
  {
    const kit = new Kit();
    const marble = kit.lam('#f0ece1');
    const marble2 = kit.lam('#e2dccd');
    const gold = kit.phong('#e2b23e', { specular: '#fff3c9', shininess: 85, emissive: new THREE.Color('#4a3106'), emissiveIntensity: 0.35 });
    const gold2 = kit.lam('#d9a436');
    const dark = kit.lam('#3a2c22');
    const orange = kit.lam('#f08a24', { side: THREE.DoubleSide });
    const pool = kit.phong('#3b7f8c', { specular: '#cfefff', shininess: 100 });
    nightUpdaters.push((env) => { gold.mat.emissiveIntensity = 0.25 + env.nightFactor * 0.75; });
    // plinth
    kit.box(marble2, 36, 0.9, 28, 0, 0.45, 0);
    kit.box(marble, 33, 0.4, 25, 0, 1.0, 0);
    // main hall
    kit.box(marble, 22, 9, 15, 0, 1.2 + 4.5, 0);
    kit.box(marble2, 22.8, 0.5, 15.8, 0, 10.3, 0);
    kit.box(gold2, 23.2, 0.32, 16.2, 0, 9.55, 0);
    // pilasters
    for (let i = -4; i <= 4; i++) {
      if (i === -1 || i === 0 || i === 1) continue;
      kit.box(marble2, 0.62, 9.2, 0.4, i * 2.5, 5.7, 7.65);
    }
    // three arched entrances
    for (const ax of [-5.2, 0, 5.2]) {
      kit.box(dark, 2.9, 4.0, 0.3, ax, 4.4, 7.58);
      kit.circle(dark, 1.45, ax, 6.4, 7.66, 16, 0, 0, Math.PI);
      kit.box(gold2, 0.28, 5.6, 0.4, ax - 1.72, 5.2, 7.68);
      kit.box(gold2, 0.28, 5.6, 0.4, ax + 1.72, 5.2, 7.68);
      kit.box(gold2, 3.8, 0.3, 0.42, ax, 8.05, 7.68);
    }
    // gold panels on facade
    for (const px of [-8.4, 8.4]) kit.box(gold2, 2.2, 2.6, 0.22, px, 5.4, 7.62);
    // main onion dome
    const dome = [[5.9, 0], [6.6, 0.75], [6.7, 1.9], [6.2, 3.1], [5.0, 4.2], [3.4, 5.3], [1.7, 6.4], [0.6, 7.4], [0.14, 8.4], [0.02, 9.0]];
    kit.cyl(marble2, 6.4, 6.8, 1.1, 0, 10.9, 0, 20);
    kit.lathe(gold, dome, 0, 11.45, 0, 24);
    kit.sphere(gold, 0.55, 0, 20.8, 0, 1, 1.3, 1, 10);
    kit.cone(gold, 0.3, 1.5, 0, 22.2, 0, 8);
    // corner chhatris
    for (const [cx, cz] of [[-9.6, -6.2], [9.6, -6.2], [-9.6, 6.2], [9.6, 6.2]]) {
      kit.cyl(marble2, 1.55, 1.75, 1.0, cx, 11.0, cz, 8);
      for (let i = 0; i < 4; i++) {
        const a = i * Math.PI / 2 + Math.PI / 4;
        kit.cyl(marble, 0.13, 0.15, 2.5, cx + Math.cos(a) * 1.35, 12.6, cz + Math.sin(a) * 1.35, 6);
      }
      kit.cyl(marble2, 1.8, 1.8, 0.3, cx, 13.95, cz, 8);
      kit.lathe(gold, dome.map(([r, y]) => [r * 0.3, y * 0.3]), cx, 14.05, cz, 14);
    }
    // small side domes
    for (const [cx, cz] of [[-4.6, -6.4], [4.6, -6.4]]) {
      kit.cyl(marble, 1.3, 1.4, 1.2, cx, 11.4, cz, 10);
      kit.lathe(gold, dome.map(([r, y]) => [r * 0.38, y * 0.38]), cx, 12.0, cz, 14);
    }
    // Nishan Sahib
    kit.cyl(gold2, 0.11, 0.15, 15, -20.5, 7.5, 9.5, 8);
    kit.sphere(gold2, 0.3, -20.5, 15.1, 9.5, 1, 1, 1, 8);
    kit.box(orange, 2.4, 3.4, 0.06, -19.25, 13.1, 9.5);
    kit.box(orange, 1.1, 3.4, 0.16, -19.25, 13.1, 9.5, 0, 0, 0.08);
    blockers.push({ x: 8032 - 20.5, z: 1812 + 9.5, r: 0.5 });
    // sarovar (small holy pool) on the right
    kit.box(marble2, 10, 0.55, 6.6, 15.2, 1.22, 8.2);
    kit.box(pool, 8.8, 0.12, 5.4, 15.2, 1.52, 8.2);
    blockers.push({ x: 8032 + 15.2, z: 1812 + 8.2, r: 5.2 });
    // warm lamps
    const warm = kit.mat('warm:sahib', () => new THREE.MeshLambertMaterial({ color: '#fff3d4', emissive: new THREE.Color('#ffd286'), emissiveIntensity: 0.1 }));
    for (const lx of [-8, -5.2, -2.6, 0, 2.6, 5.2, 8]) kit.box(warm, 0.34, 0.36, 0.3, lx, 9.0, 7.95);
    nightUpdaters.push((env) => { warm.mat.emissiveIntensity = 0.08 + env.nightFactor * 1.7; gold2.mat.emissive = gold2.mat.emissive || new THREE.Color('#000'); });
    const g = kit.finalize(group);
    g.position.set(8032, 0, 1812);
    for (const bx of [-8.5, 0, 8.5]) blockers.push({ x: 8032 + bx, z: 1812, r: 8.9 });
    // gateway sign facing the road (south)
    const gk = new Kit();
    const gate = archGate(gk, blockers, signMats, 8032, 1841, 0, 11.5, 'TAKHT SRI PATNA SAHIB', 'तख्त श्री पटना साहिब', { height: 6.2, postColor: '#f0ece1', bg: '#1c3a63', accent: '#f0b840' });
    extras.push(...gate.extras);
    gk.finalize(group);
  }

  // -------------------------------------------------------------------------
  // 4. GANDHI MAIDAN south gate, flag, benches & lamps
  // -------------------------------------------------------------------------
  {
    const kit = new Kit();
    const gate = archGate(kit, blockers, signMats, -598, -336, 0, 10.5, 'GANDHI MAIDAN', 'गांधी मैदान · पटना', { height: 5.8, postColor: '#e7dfcf', bg: '#5c2a1c', accent: '#e9c46a' });
    extras.push(...gate.extras);
    // flag pole
    const pole = kit.lam('#d9dde0');
    kit.cyl(pole, 0.14, 0.22, 30, -548, 15, -470, 10);
    kit.cyl(kit.lam('#c9cdd0'), 0.9, 1.2, 0.7, -548, 0.35, -470, 12);
    blockers.push({ x: -548, z: -470, r: 1.1 });
    const flagMat = new THREE.MeshLambertMaterial({ map: makeFlagTexture(), side: THREE.DoubleSide });
    const fg = new THREE.PlaneGeometry(6.4, 4.2, 12, 6);
    fg.translate(3.2, 0, 0);
    const flag = new THREE.Mesh(fg, flagMat);
    flag.position.set(-548, 26.8, -470);
    extras.push(flag);
    const basePos = fg.attributes.position.array.slice();
    nightUpdaters.push((env, t) => {
      const pos = fg.attributes.position.array;
      for (let i = 0; i < pos.length; i += 3) {
        const x = basePos[i];
        pos[i + 2] = Math.sin(x * 0.9 + t * 3.2) * 0.22 * (x / 6.4) + Math.sin(x * 2.1 + t * 5) * 0.05 * (x / 6.4);
      }
      fg.attributes.position.needsUpdate = true;
      fg.computeVertexNormals();
    });
    // benches & park lamps along south edge
    const wood = kit.lam('#7a5434'), iron = kit.lam('#2f3338');
    const lampGlow = kit.mat('glow:maidan', () => new THREE.MeshLambertMaterial({ color: '#fff2cc', emissive: new THREE.Color('#ffcb73'), emissiveIntensity: 0.1 }));
    const lampSpots = [[-570, -348], [-540, -342], [-505, -345], [-470, -350]];
    for (const [lx, lz] of lampSpots) {
      kit.cyl(iron, 0.07, 0.12, 3.6, lx, 1.8, lz, 6);
      kit.sphere(lampGlow, 0.3, lx, 3.75, lz, 1, 1.15, 1, 8);
      blockers.push({ x: lx, z: lz, r: 0.35 });
    }
    nightUpdaters.push((env) => { lampGlow.mat.emissiveIntensity = 0.06 + env.nightFactor * 1.6; });
    for (const [bx, bz, ry] of [[-575, -355, 0.3], [-548, -360, 0.1], [-520, -357, -0.2], [-492, -361, 0.15]]) {
      kit.box(wood, 1.9, 0.1, 0.5, bx, 0.52, bz, ry);
      kit.box(wood, 1.9, 0.45, 0.1, bx - Math.sin(ry) * 0.26, 0.86, bz - Math.cos(ry) * 0.26, ry);
      for (const dx of [-0.75, 0.75]) kit.box(iron, 0.1, 0.52, 0.5, bx + dx * Math.cos(ry), 0.26, bz - dx * Math.sin(ry), ry);
      blockers.push({ x: bx, z: bz, r: 0.8 });
    }
    kit.finalize(group);
  }

  // -------------------------------------------------------------------------
  // 5. Area gateways & landmark signs
  // -------------------------------------------------------------------------
  const gateDefs = [
    { x: -3637, z: -452, ry: 0, w: 11, en: 'BORING ROAD CROSSING', hi: 'बोरिंग रोड क्रॉसिंग', bg: '#16324a', accent: '#7fc8e8', post: '#e8e2d4', blockers: [] },
    { x: 291, z: 1610, ry: 0, w: 11, en: 'KANKARBAGH', hi: 'कंकड़बाग', bg: '#2a4a2a', accent: '#e9c46a', post: '#ece4d4' },
    { x: 1240, z: 1000, ry: Math.PI * 0.5, w: 10, en: 'RAJENDRA NAGAR', hi: 'राजेंद्र नगर', bg: '#3a2a52', accent: '#e7b95a', post: '#e8e2d6' },
    { x: -2250, z: 878, ry: -0.25, w: 10, en: 'BAILEY ROAD', hi: 'बेली रोड', bg: '#4a3320', accent: '#f0c36a', post: '#efe7d6' },
    { x: -1288, z: 770, ry: 0.15, w: 10, en: 'FRASER ROAD', hi: 'फ्रेजर रोड', bg: '#243b55', accent: '#f0b85a', post: '#ece4d4' },
    { x: 792, z: -1118, ry: 0.1, w: 11, en: 'PATNA MARINE DRIVE', hi: 'मरीन ड्राइव · जेपी गंगा पथ', bg: '#123f52', accent: '#8fd8ea', post: '#e6edf0' },
    { x: -3648, z: 1532, ry: 0, w: 10, en: 'ECO PARK', hi: 'इको पार्क', bg: '#1f4a2c', accent: '#a8e06a', post: '#e6e0d0' },
    { x: 505, z: -655, ry: 0.25, w: 10, en: 'PATNA COLLEGE · 1863', hi: 'पटना कॉलेज · 1863', bg: '#3b2418', accent: '#e8c070', post: '#efe6d2' },
    { x: 3304, z: -768, ry: 0, w: 10, en: 'GANGA RIVERFRONT', hi: 'गंगा तट · पटना', bg: '#143a4e', accent: '#f0b860', post: '#e8e0cf' },
    { x: 3500, z: 1494, ry: 0, w: 10, en: 'KUMHRAR · PATALIPUTRA', hi: 'कुम्हारार · पाटलिपुत्र', bg: '#3a2f22', accent: '#e6c27a', post: '#d8cdb8' },
    { x: 1010, z: -880, ry: 0, w: 11, en: 'PATNA MEDICAL COLLEGE', hi: 'पटना मेडिकल कॉलेज और अस्पताल', bg: '#17334a', accent: '#f0f0f0', post: '#f0efe9' },
  ];
  for (const gd of gateDefs) {
    const kit = new Kit();
    const gate = archGate(kit, blockers, signMats, gd.x, gd.z, gd.ry, gd.w, gd.en, gd.hi, { height: 5.4, postColor: gd.post, bg: gd.bg, accent: gd.accent });
    extras.push(...gate.extras);
    kit.finalize(group);
  }

  // -------------------------------------------------------------------------
  // 6. GANGA GHAT steps + aarti lamps at the riverfront
  // -------------------------------------------------------------------------
  {
    const kit = new Kit();
    const stone = kit.lam('#b9ad98'), stone2 = kit.lam('#a39680'), dark = kit.lam('#6f665a');
    const gx = 3304, gz = -784;
    for (let i = 0; i < 7; i++) {
      kit.box(i % 2 ? stone2 : stone, 30 - i * 0.6, 0.3, 1.6, 0, 0.15 - i * 0.012, -1.4 - i * 1.55);
    }
    // two small chhatri pavilions
    for (const sx of [-12.5, 12.5]) {
      for (const dx of [-1.1, 1.1]) for (const dz of [-1.1, 1.1]) kit.cyl(stone, 0.2, 0.24, 3.2, sx + dx, 1.6, 2.2 + dz, 8);
      kit.box(stone, 3.2, 0.3, 3.2, sx, 3.3, 2.2);
      kit.lathe(kit.lam('#c8753a'), [[2.1, 0], [1.6, 0.8], [0.7, 1.6], [0.12, 2.3]], sx, 3.45, 2.2, 8);
      blockers.push({ x: gx + sx, z: gz + 2.2, r: 2.0 });
    }
    // aarti lamp posts
    const diya = kit.mat('diya', () => new THREE.MeshLambertMaterial({ color: '#ffd27a', emissive: new THREE.Color('#ff9c3a'), emissiveIntensity: 0.4 }));
    for (const sx of [-6.5, -2.2, 2.2, 6.5]) {
      kit.cyl(dark, 0.08, 0.12, 1.3, sx, 0.65, 4.6, 6);
      kit.cyl(diya, 0.34, 0.2, 0.26, sx, 1.42, 4.6, 10);
    }
    nightUpdaters.push((env) => { diya.mat.emissiveIntensity = 0.3 + env.nightFactor * 2.6; });
    const g = kit.finalize(group);
    g.position.set(gx, 0, gz);
    // warm additive glow halos over the aarti lamps, ghat string lights and the chhatris at night
    {
      const pts = [];
      for (const sx of [-6.5, -2.2, 2.2, 6.5]) pts.push(sx, 1.55, 4.6);
      for (let k = 0; k < 7; k++) pts.push(-13 + k * 4.3, 3.15 + Math.sin(k * 1.7) * 0.1, 2.4);
      for (const sx of [-12.5, 12.5]) pts.push(sx, 4.2, 2.2);
      const bg = new THREE.BufferGeometry();
      bg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
      const glowMat = new THREE.PointsMaterial({ map: makeGlowTexture('255,176,84'), size: 4.4, sizeAttenuation: true, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, color: 0xffb454 });
      const glow = new THREE.Points(bg, glowMat);
      glow.frustumCulled = false;
      g.add(glow);
      nightUpdaters.push((env) => { glowMat.opacity = Math.min(0.95, env.nightFactor * 1.1); glow.visible = env.nightFactor > 0.03; });
    }
    // ghat blocker approximated with a few posts
    for (const sx of [-11, 0, 11]) blockers.push({ x: gx + sx, z: gz + 1.0, r: 1.4 });
  }

  // -------------------------------------------------------------------------
  // 7. KUMHRAR — Mauryan pillared hall
  // -------------------------------------------------------------------------
  {
    const kit = new Kit();
    const brick = kit.lam('#9a7a5c');
    const polish = kit.phong('#4a413a', { specular: '#d8c7a8', shininess: 70 });
    for (let i = 0; i < 2; i++) for (let j = 0; j < 3; j++) kit.box(brick, 5.6, 0.35 + i * 0.2, 4.2, -5 + j * 5, 0.2 + i * 0.1, -3 + i * 5.6);
    for (let i = 0; i < 4; i++) for (let r = 0; r < 2; r++) {
      const px = -5.5 + i * 3.7, pz = -3 + r * 5.6;
      kit.cyl(polish, 0.46, 0.56, 5.4, px, 2.95, pz, 14);
      kit.box(polish, 1.3, 0.35, 1.3, px, 5.85, pz);
      blockers.push({ x: 3500 + px, z: 1480 + pz, r: 0.75 });
    }
    const g = kit.finalize(group);
    g.position.set(3500, 0, 1480);
  }

  // -------------------------------------------------------------------------
  // 8. MAHATMA GANDHI SETU — elevated cable-stayed deck over the Ganga
  // -------------------------------------------------------------------------
  {
    const way = geo.roadWays.find((r) => r.n && r.n.replace(/\s/g, '').includes('NH22') && r.len > 1200);
    if (way) {
      const p = way.p;
      // cumulative distance
      const cum = [0];
      for (let i = 2; i < p.length; i += 2) cum.push(cum[cum.length - 1] + Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]));
      const total = cum[cum.length - 1];
      const deckH = (z) => {
        const f = Math.min(smoothstep((z + 4450) / 420), smoothstep((260 - z) / 420));
        return 10.5 * f;
      };
      // sample points along way every ~10 m inside bridge zone
      const pts = [];
      let seg = 1;
      for (let s = 0; s <= total; s += 8) {
        while (seg < cum.length - 1 && cum[seg] < s) seg++;
        const t = (s - cum[seg - 1]) / (cum[seg] - cum[seg - 1] || 1);
        const x = p[2 * (seg - 1)] + (p[2 * seg] - p[2 * (seg - 1)]) * t;
        const z = p[2 * (seg - 1) + 1] + (p[2 * seg + 1] - p[2 * (seg - 1) + 1]) * t;
        pts.push({ x, z, s, y: deckH(z) });
      }
      // keep only elevated/mid portion (y>0.05 or between)
      const sel = pts.filter((q, i) => q.y > 0.02 || (i > 0 && pts[i - 1].y > 0.02) || (i < pts.length - 1 && pts[i + 1].y > 0.02));
      const pos = [], nor = [], uv = [], idx = [];
      const hw = 8.2;
      let vi = 0;
      for (let i = 1; i < sel.length; i++) {
        const a = sel[i - 1], b = sel[i];
        let dx = b.x - a.x, dz = b.z - a.z; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
        const nx = -dz, nz = dx;
        // 4 verts per side for a chamfered kerb look: build top deck + side fascia
        const yA = a.y + 0.16, yB = b.y + 0.16;
        const A = [[a.x - nx * hw, yA, a.z - nz * hw], [a.x + nx * hw, yA, a.z + nz * hw]];
        const B = [[b.x - nx * hw, yB, b.z - nz * hw], [b.x + nx * hw, yB, b.z + nz * hw]];
        pos.push(...A[0], ...A[1], ...B[1], ...B[0]);
        for (let k = 0; k < 4; k++) nor.push(0, 1, 0);
        uv.push(0, a.s / 8, 1, a.s / 8, 1, b.s / 8, 0, b.s / 8);
        idx.push(vi, vi + 2, vi + 1, vi, vi + 3, vi + 2, vi, vi + 1, vi + 2, vi, vi + 2, vi + 3);
        vi += 4;
      }
      const deckGeo = new THREE.BufferGeometry();
      deckGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      deckGeo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
      deckGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      deckGeo.setIndex(idx);
      const deck = new THREE.Mesh(deckGeo, new THREE.MeshLambertMaterial({ color: '#565a60', side: THREE.DoubleSide }));
      group.add(deck);
      // kerbs / railings
      const kerbMat = new THREE.MeshLambertMaterial({ color: '#d8d4ca' });
      const kpos = [];
      for (let i = 1; i < sel.length; i++) {
        const a = sel[i - 1], b = sel[i];
        let dx = b.x - a.x, dz = b.z - a.z; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
        const nx = -dz, nz = dx;
        for (const side of [-1, 1]) {
          const ox = nx * side * (hw - 0.25), oz = nz * side * (hw - 0.25);
          const y0 = a.y + 0.16, y1 = b.y + 0.16, hgt = 1.1;
          const q = [
            [a.x + ox - nx * 0.12, y0, a.z + oz - nz * 0.12], [a.x + ox + nx * 0.12, y0, a.z + oz + nz * 0.12],
            [b.x + ox + nx * 0.12, y1, b.z + oz + nz * 0.12], [b.x + ox - nx * 0.12, y1, b.z + oz - nz * 0.12],
          ];
          const top = q.map((v) => [v[0], v[1] + hgt, v[2]]);
          kpos.push(...q[0], ...q[1], ...q[2], ...q[0], ...q[2], ...q[3]);
          kpos.push(...top[0], ...top[1], ...top[2], ...top[0], ...top[2], ...top[3]);
        }
      }
      const kg = new THREE.BufferGeometry();
      kg.setAttribute('position', new THREE.Float32BufferAttribute(kpos, 3));
      kg.computeVertexNormals();
      group.add(new THREE.Mesh(kg, new THREE.MeshLambertMaterial({ color: '#d8d4ca', side: THREE.DoubleSide })));

      // concrete pylons + piers
      const conc = new THREE.MeshLambertMaterial({ color: '#c9c5bb' });
      const pk = new Kit();
      const concB = pk.lam('#c9c5bb');
      const cableVerts = [];
      // piers every ~95 m where deck is high
      for (let i = 6; i < sel.length; i += 12) {
        const q = sel[i];
        if (q.y < 2.5) continue;
        for (const side of [-1, 1]) {
          // perpendicular
          const prev = sel[i - 1], next = sel[Math.min(sel.length - 1, i + 1)];
          let dx = next.x - prev.x, dz = next.z - prev.z; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
          const nx = -dz, nz = dx;
          pk.box(concB, 2.6, q.y + 0.4, 2.2, q.x + nx * side * 5.0, (q.y + 0.4) / 2 - 0.2, q.z + nz * side * 5.0, Math.atan2(dx, dz));
        }
      }
      // cable-stay pylons at two points in the deep section
      const high = sel.filter((q) => q.y > 9.8);
      const pylonIdx = high.length > 20 ? [Math.floor(high.length * 0.3), Math.floor(high.length * 0.72)] : [];
      // build cable geometry manually (not inside kit merge)
      const linePos = [];
      const towerH = 46;
      for (const pi of pylonIdx) {
        const q = high[pi];
        const qn = high[Math.min(high.length - 1, pi + 1)], qp = high[Math.max(0, pi - 1)];
        let dx = qn.x - qp.x, dz = qn.z - qp.z; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
        const nx = -dz, nz = dx;
        const yaw = Math.atan2(dx, dz);
        const baseY = q.y + 0.16;
        const towerTop = baseY + towerH;
        for (const side of [-1, 1]) {
          pk.box(concB, 2.2, towerH + 2, 2.0, q.x + nx * side * 7.4, baseY + towerH / 2, q.z + nz * side * 7.4, yaw);
          // crossbeam below the top
          pk.box(concB, 15.6, 1.8, 1.8, q.x + 0 * dx, baseY + towerH - 5, q.z, yaw);
          // cables fanning both directions
          for (let k = 1; k <= 11; k++) {
            const dist = k * 13.5;
            for (const dir of [-1, 1]) {
              const cx = q.x + dx * dist * dir, cz = q.z + dz * dist * dir;
              // find deck y by sampling z
              const cy = deckH(cz) + 0.3;
              // two cables per side anchor (stay in the pylon plane)
              linePos.push(q.x + nx * side * 7.4, baseY + towerH - 1.5 - k * 0.9, q.z + nz * side * 7.4, cx + nx * side * (hw - 0.6), cy, cz + nz * side * (hw - 0.6));
            }
          }
        }
        // top beam + aircraft light
        pk.box(concB, 17.0, 2.0, 2.2, q.x, towerTop, q.z, yaw);
      }
      const towers = pk.finalize(group);
      const lg = new THREE.BufferGeometry();
      lg.setAttribute('position', new THREE.Float32BufferAttribute(linePos, 3));
      const cables = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0xdfe6ea, transparent: true, opacity: 0.85 }));
      group.add(cables);
      // aviation lights
      const lights = pylonIdx.map((pi) => {
        const q = high[pi];
        const m = new THREE.Mesh(new THREE.SphereGeometry(0.55, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff4030 }));
        m.position.set(q.x, q.y + 0.16 + towerH + 2.0, q.z);
        group.add(m);
        return m;
      });
      nightUpdaters.push((env, t) => {
        const on = 0.35 + 0.65 * Math.abs(Math.sin(t * 1.6));
        for (const m of lights) m.material.color.setRGB(on, 0.15 * on, 0.1 * on);
      });
      stats.bridgePylons = pylonIdx.length;
    }
  }

  // -------------------------------------------------------------------------
  // sign plates + extras need to be in scene space
  // -------------------------------------------------------------------------
  for (const ex of extras) group.add(ex);

  // animated night materials updates
  // pillar lights: redraw each frame caller passes env/time
  for (const fn of nightUpdaters) {
    if (fn.length <= 1) fn.length = 1; // some take (env,t)
  }
  function update(dt, env, time) {
    // make updaters tolerant of optional time
    // note: nightUpdaters that animate flags need time
    for (const fn of nightUpdaters) fn(env, time);
    if (signMats.length) {
      const e = env.nightFactor > 0.25 ? 0.42 : 0.2;
      for (const m of signMats) m.emissiveIntensity = e;
    }
  }
  return { group, blockers, update, signMats, nightUpdaters };
}
