// Furnished public-building interiors (station, thana, hospital, college, court, company, dhaba, mall, jail).
// Every room is built from real meshes, has collision rects, sittable seats and interaction spots that
// the LifeSystem turns into real actions (no decorative-only buttons).
import * as THREE from 'three';
import { makeSignTexture } from '../world/signs.js';

const HX = 8.2, HZ = 5.7, H = 3.25, W = HX * 2, D = HZ * 2;

const THEME = {
  station: { wall: '#e9dfc8', wall2: '#b7563a', floor: '#b3ada1', trim: '#3d5a73', accent: '#f0b03c', signBg: '#123a5e' },
  police: { wall: '#e6e1d4', wall2: '#4a6b8a', floor: '#a5a29a', trim: '#33475c', accent: '#e0a33a', signBg: '#1c3550' },
  hospital: { wall: '#e3efec', wall2: '#7fae9f', floor: '#cddfd8', trim: '#4f7f76', accent: '#e05a5a', signBg: '#14605a' },
  college: { wall: '#efe7d2', wall2: '#9a6a48', floor: '#b3a489', trim: '#5a3e2c', accent: '#e6b24a', signBg: '#4a2f22' },
  court: { wall: '#ece5d6', wall2: '#7c6a4f', floor: '#bfb197', trim: '#4d3d2b', accent: '#d6a03a', signBg: '#3a2c1e' },
  company: { wall: '#edf1f6', wall2: '#5f7f9f', floor: '#b4c2cf', trim: '#3f566e', accent: '#49b6a6', signBg: '#16344d' },
  dhaba: { wall: '#f0e2c4', wall2: '#c06a3a', floor: '#ac8c64', trim: '#5a3a22', accent: '#e6a23a', signBg: '#8a2f1c' },
  mall: { wall: '#f3efea', wall2: '#b58fa6', floor: '#d3cfc8', trim: '#5a5068', accent: '#e06a8a', signBg: '#3a2446' },
  jail: { wall: '#d5d5cf', wall2: '#8a8f96', floor: '#8f908b', trim: '#4a4f56', accent: '#f0b03a', signBg: '#2a2e36' },
};

export function buildPublicRoom(sys, b, origin) {
  const g = sys.game;
  const th = THEME[b.kind] || THEME.mall;
  const M = (c, o) => sys._mat(c, o);
  const group = new THREE.Group();
  group.position.copy(origin);
  const add = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); group.add(m); return m; };
  const box = (w, h, d, mat, x, y, z, ry = 0) => add(new THREE.BoxGeometry(w, h, d), mat, x, y, z, 0, ry, 0);
  const cyl = (rt, rb, h, seg, mat, x, y, z, rx = 0, rz = 0) => add(new THREE.CylinderGeometry(rt, rb, h, seg), mat, x, y, z, rx, 0, rz);

  const rects = [], sitSpots = [], spots = [];
  const block = (x, z, hw, hd) => rects.push({ minX: x - hw, maxX: x + hw, minZ: z - hd, maxZ: z + hd });
  const spot = (key, x, z, r = 2.1) => spots.push({ key, x, z, r });
  const sit = (x, z, label, h = 0, dx = 0, dz = 0.2) => {
    sitSpots.push({ x, z, label, h });
    // tiny blocker so you cannot walk through the seat itself
    block(x, z + dz, 0.42, 0.26);
  };

  // ---- shell
  const wall = M(th.wall), wall2 = M(th.wall2), floor = M(th.floor), trim = M(th.trim), ceil = M('#efe9dd');
  add(new THREE.PlaneGeometry(W, D), floor, 0, 0, 0, -Math.PI / 2);
  add(new THREE.PlaneGeometry(W, D), ceil, 0, H, 0, Math.PI / 2);
  // floor border strips for depth
  box(W, 0.012, 0.18, M(th.trim), 0, 0.008, -HZ + 0.4);
  box(W, 0.012, 0.18, M(th.trim), 0, 0.008, HZ - 0.4);
  const t = 0.18;
  box(W, H, t, wall, 0, H / 2, -HZ - t / 2);
  box(t, H, D + t * 2, wall, -HX - t / 2, H / 2, 0);
  box(t, H, D + t * 2, wall, HX + t / 2, H / 2, 0);
  box(HX - 0.75, H, t, wall, -(HX + 0.75) / 2, H / 2, HZ + t / 2);
  box(HX - 0.75, H, t, wall, (HX + 0.75) / 2, H / 2, HZ + t / 2);
  box(1.5, H - 2.34, t, wall, 0, 2.34 + (H - 2.34) / 2, HZ + t / 2);
  // wainscot band
  box(W - 0.04, 1.02, 0.03, wall2, 0, 0.51, -HZ + 0.02);
  box(0.03, 1.02, D - 0.04, wall2, -HX + 0.02, 0.51, 0);
  box(0.03, 1.02, D - 0.04, wall2, HX - 0.02, 0.51, 0);
  box(HX - 0.78, 1.02, 0.03, wall2, -(HX + 0.78) / 2, 0.51, HZ - 0.02);
  box(HX - 0.78, 1.02, 0.03, wall2, (HX + 0.78) / 2, 0.51, HZ - 0.02);
  // skirting
  box(W, 0.14, 0.06, trim, 0, 0.07, -HZ + 0.04);
  box(0.06, 0.14, D, trim, -HX + 0.04, 0.07, 0);
  box(0.06, 0.14, D, trim, HX - 0.04, 0.07, 0);

  // ---- door (double-leaf glass entrance at south)
  for (const s of [-1, 1]) {
    box(0.12, 2.36, 0.32, trim, s * 0.78, 1.18, HZ);
    box(0.08, 2.28, 0.1, trim, s * 0.2, 1.14, HZ - 0.04);
  }
  box(1.7, 0.12, 0.32, trim, 0, 2.36, HZ);
  const doorPivot = new THREE.Group(); doorPivot.position.set(-0.7, 0, HZ - 0.02); group.add(doorPivot);
  const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.68, 2.24, 0.06), M('#9fb6c2')); leaf.position.set(0.34, 1.12, 0); doorPivot.add(leaf);
  const leafFrame = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.1, 0.09), M('#4a5560')); leafFrame.position.set(0.34, 2.24, 0); doorPivot.add(leafFrame);
  const leafH = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 6), M('#d9b45a')); leafH.position.set(0.62, 1.08, -0.06); doorPivot.add(leafH);
  const leaf2 = box(0.68, 2.24, 0.06, M('#9fb6c2'), 0.34, 1.12, HZ - 0.01);
  // door floor mat
  box(1.9, 0.02, 0.9, M(th.wall2), 0, 0.012, HZ - 0.7);

  // ---- windows along the north wall
  const windowMats = [];
  const winXs = b.kind === 'jail' ? [-6.2, 6.2] : [-5.9, -3.75, 3.75, 5.9];
  const winH = b.kind === 'jail' ? 0.7 : 1.7, winY = b.kind === 'jail' ? 2.55 : 1.85;
  for (const wx of winXs) {
    box(1.8, winH + 0.18, 0.08, trim, wx, winY, -HZ + 0.04);
    const gm = new THREE.MeshBasicMaterial({ color: '#bfe2f7' });
    add(new THREE.PlaneGeometry(1.62, winH), gm, wx, winY, -HZ + 0.09);
    box(0.05, winH, 0.06, trim, wx, winY, -HZ + 0.11);
    box(1.62, 0.05, 0.06, trim, wx, winY, -HZ + 0.11);
    box(1.9, 0.09, 0.22, trim, wx, winY - winH / 2 - 0.06, -HZ + 0.13);
    windowMats.push(gm);
    if (b.kind !== 'jail') {
      // curtains
      box(0.3, winH + 0.25, 0.07, M(th.accent), wx - 0.92, winY, -HZ + 0.15);
      box(0.3, winH + 0.25, 0.07, M(th.accent), wx + 0.92, winY, -HZ + 0.15);
    }
  }

  // ---- name board
  if (b.kind !== 'jail') {
    const label = g.lang === 'hi' ? (b.name.hi || b.name.en) : b.name.en;
    const tex = makeSignTexture([{ text: (b.icon ? b.icon + '  ' : '') + label.toUpperCase(), size: 1 }], {
      w: 1024, h: 176, bg: th.signBg, accent: th.accent, hi: g.lang === 'hi', fg: '#fbf2df', border: true,
    });
    box(5.9, 1.28, 0.08, M('#1a1f26'), 0, 2.72, -HZ + 0.07);
    add(new THREE.PlaneGeometry(5.7, 1.1), new THREE.MeshBasicMaterial({ map: tex }), 0, 2.72, -HZ + 0.115);
  }

  // ---- ceiling lights + real point light
  for (const lx of [-4.2, 4.2]) {
    box(2.6, 0.06, 0.5, new THREE.MeshBasicMaterial({ color: '#fff3d9' }), lx, H - 0.045, 0);
    box(2.7, 0.05, 0.58, M('#b9b4a8'), lx, H - 0.02, 0);
  }
  const light = new THREE.PointLight(0xffe2b6, b.kind === 'jail' ? 26 : 62, 34, 1.25);
  light.position.set(0, 2.95, 0);
  group.add(light);
  const bulbMat = new THREE.MeshBasicMaterial({ color: '#fff3d6' });
  const dummyMat = new THREE.MeshBasicMaterial({ color: '#000000' });
  const empty = new THREE.Object3D();

  // ---- shared furniture helpers
  const chair = (x, z, ry = 0, c = '#6f4b30', seatY = 0.46) => {
    box(0.46, 0.06, 0.44, M(c), x, seatY, z, ry);
    box(0.46, 0.5, 0.06, M(c), x - Math.sin(ry) * 0.2, seatY + 0.3, z - Math.cos(ry) * 0.2, ry);
    for (const [lx, lz] of [[-0.19, -0.18], [0.19, -0.18], [-0.19, 0.18], [0.19, 0.18]]) {
      const wx = x + lx * Math.cos(ry) + lz * Math.sin(ry), wz = z - lx * Math.sin(ry) + lz * Math.cos(ry);
      box(0.05, seatY - 0.03, 0.05, M('#3a2c22'), wx, (seatY - 0.03) / 2, wz, ry);
    }
  };
  const bench = (x, z, w, ry = 0, c = '#8a6a44', label = 'bench') => {
    box(w, 0.07, 0.46, M(c), x, 0.45, z, ry);
    box(w, 0.44, 0.06, M(c), x - Math.sin(ry) * 0.2, 0.77, z - Math.cos(ry) * 0.2, ry);
    for (const s of [-1, 1]) {
      const lx = x + Math.cos(ry) * (w / 2 - 0.16) * s, lz = z - Math.sin(ry) * (w / 2 - 0.16) * s;
      box(0.09, 0.43, 0.46, M('#4a4038'), lx, 0.215, lz, ry);
    }
    const hx = Math.abs(Math.sin(ry)) > 0.5 ? 0.28 : w / 2;
    const hz = Math.abs(Math.sin(ry)) > 0.5 ? w / 2 : 0.28;
    rects.push({ minX: x - hx, maxX: x + hx, minZ: z - hz, maxZ: z + hz });
    sitSpots.push({ x, z, label, h: ry });
  };
  const table = (x, z, w, d, c = '#7a5a3a', h = 0.76) => {
    box(w, 0.06, d, M(c), x, h, z);
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) box(0.07, h - 0.03, 0.07, M('#3a2c22'), x + sx * (w / 2 - 0.08), (h - 0.03) / 2, z + sz * (d / 2 - 0.08));
    rects.push({ minX: x - w / 2 - 0.04, maxX: x + w / 2 + 0.04, minZ: z - d / 2 - 0.04, maxZ: z + d / 2 + 0.04 });
  };
  const counter = (x, z, w, d, h = 1.02, c = th.wall2, top = '#d8cfbe') => {
    box(w, h - 0.06, d, M(c), x, (h - 0.06) / 2, z);
    box(w + 0.12, 0.07, d + 0.12, M(top), x, h, z);
    block(x, z, w / 2 + 0.06, d / 2 + 0.06);
  };
  const plant = (x, z, s = 1) => {
    cyl(0.24 * s, 0.18 * s, 0.36 * s, 10, M('#b5653a'), x, 0.18 * s, z);
    for (let i = 0; i < 6; i++) {
      const a = i * 1.05;
      add(new THREE.SphereGeometry(0.13 * s, 6, 5), M(i % 2 ? '#3f8f4f' : '#57a35c'), x + Math.cos(a) * 0.16 * s, 0.56 * s + (i % 3) * 0.12 * s, z + Math.sin(a) * 0.16 * s);
    }
    cyl(0.02, 0.02, 0.42 * s, 5, M('#4f7a3c'), x, 0.44 * s, z);
  };
  const poster = (x, y, w, h, bg, lines) => {
    box(w + 0.08, h + 0.08, 0.05, M('#2a2f36'), x, y, -HZ + 0.07);
    add(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: bg }), x, y, -HZ + 0.1);
    for (let i = 0; i < lines; i++) box(w * (0.72 - (i % 3) * 0.12), 0.045, 0.02, M('#f2e9d8'), x, y + h * 0.32 - i * (h * 0.17), -HZ + 0.115);
  };

  // ============================================================ per-kind furnishing
  if (b.kind === 'station') {
    // ticket counter, west side
    counter(-6.6, -1.7, 1.5, 5.6, 1.08, '#7a4a34', '#d6c7ac');
    box(1.62, 0.08, 5.8, M('#3f5f7f'), -6.6, 1.13, -1.7);
    // glass screen + two counter windows
    for (const wz of [-3.5, -1.7, 0.1]) box(0.05, 0.8, 0.08, M('#3d5a73'), -5.95, 1.65, wz);
    box(0.05, 0.06, 5.4, M('#3d5a73'), -5.95, 2.06, -1.7);
    add(new THREE.PlaneGeometry(5.4, 0.72), new THREE.MeshBasicMaterial({ color: '#bfe2f7', transparent: true, opacity: 0.28 }), -5.95, 1.68, -1.7, 0, Math.PI / 2, 0);
    for (const wz of [-3.5, -1.7, 0.1]) { chair(-7.4, wz, Math.PI, '#3f4f5f'); }
    box(1.6, 0.05, 5.2, M('#c9b896'), -7.35, 2.3, -1.7);
    poster(3.4, 2.0, 2.6, 1.3, '#152b3d', 5);
    spot('ticket', -5.4, -1.7, 2.2);
    // benches: three rows, two columns
    for (const bz of [-3.6, -1.7, 0.2]) {
      bench(-2.7, bz, 3.0, 0, '#7a6a52', 'bench');
      bench(2.6, bz, 3.0, 0, '#7a6a52', 'bench');
    }
    // tea stall, east side
    counter(6.9, 2.5, 1.3, 3.2, 1.0, '#9c5a3a', '#e2d3b8');
    cyl(0.2, 0.16, 0.3, 10, M('#b9bec2'), 6.9, 1.18, 1.6);
    for (let i = 0; i < 4; i++) cyl(0.05, 0.05, 0.1, 8, M('#f2ead8'), 6.9, 1.1, 2.2 + i * 0.24);
    box(1.3, 0.5, 0.06, M('#e6a23a'), 6.9, 1.85, 3.95);
    box(1.2, 0.06, 0.5, M('#e6a23a'), 6.9, 2.1, 3.9);
    spot('tea', 5.9, 2.5, 2.1);
    // train boarding gate: big departure board by the counter
    box(0.06, 1.7, 3.4, M('#20303f'), -5.8, 2.0, 1.2);
    box(0.05, 1.45, 3.1, M('#f2c230'), -5.76, 2.0, 1.2);
    spot('train', -5.0, 1.2, 2.2);
    // pillars
    for (const px of [-0.15]) { box(0.5, H, 0.5, M('#e0d2b6'), px, H / 2, 2.0); block(px, 2.0, 0.3, 0.3); }
    plant(-7.2, 3.9); plant(7.3, -4.4);
  } else if (b.kind === 'police') {
    // inspector desk (left)
    table(-3.6, -2.6, 3.2, 1.25, '#5a4030', 0.84);
    box(0.5, 0.34, 0.06, M('#1b2733'), -4.3, 1.08, -2.95);
    add(new THREE.PlaneGeometry(0.42, 0.26), new THREE.MeshBasicMaterial({ color: '#6fb7d6' }), -4.3, 1.08, -2.91);
    box(0.3, 0.04, 0.22, M('#2b2f34'), -3.1, 0.88, -2.5);
    // file stacks
    for (let i = 0; i < 4; i++) box(0.34, 0.05, 0.26, M(['#c9b27a', '#b34a3c', '#3f7f8f', '#d9d2c2'][i]), -2.5, 0.9 + i * 0.05, -2.4, i * 0.12);
    chair(-3.6, -1.55, Math.PI, '#3f4f5f');
    chair(-2.2, -3.3, 0.4, '#3f4f5f');
    spot('fir', -3.6, -1.6, 2.2);
    // records cabinet west wall
    for (let i = 0; i < 3; i++) {
      box(0.6, 2.1, 1.1, M('#6a7a86'), -7.4, 1.05, -4.2 + i * 1.2);
      for (let k = 0; k < 4; k++) box(0.03, 0.42, 0.95, M('#4f5d68'), -7.08, 0.35 + k * 0.5, -4.2 + i * 1.2);
    }
    block(-7.4, -3.0, 0.36, 1.85);
    // lock-up iron door east wall
    box(0.12, 2.3, 1.35, M('#3a3f45'), 8.0, 1.15, -3.6);
    for (let i = 0; i < 6; i++) cyl(0.035, 0.035, 2.2, 6, M('#77808a'), 7.9, 1.15, -4.15 + i * 0.22);
    box(0.1, 0.12, 0.3, M('#c9a23a'), 7.86, 1.12, -3.1);
    spot('lockup', 7.0, -3.6, 2.2);
    // visitors bench + notice board
    bench(0.9, -0.6, 2.6, 0, '#7a6a52', 'bench');
    bench(0.9, 1.4, 2.6, 0, '#7a6a52', 'bench');
    poster(4.0, 1.95, 2.6, 1.25, '#1c3550', 5);
    plant(7.2, 4.3); plant(-7.2, 1.0);
  } else if (b.kind === 'hospital') {
    // reception / OPD counter (left)
    counter(-5.4, -3.9, 4.0, 1.2, 1.06, '#4f9a8f', '#e6efe9');
    box(1.2, 0.5, 0.06, M('#e05a5a'), -5.4, 1.7, -4.7);
    add(new THREE.PlaneGeometry(1.05, 0.36), new THREE.MeshBasicMaterial({ color: '#ffffff' }), -5.4, 1.7, -4.66);
    add(new THREE.BoxGeometry(0.34, 0.1, 0.02), new THREE.MeshBasicMaterial({ color: '#e05a5a' }), -5.4, 1.7, -4.64);
    add(new THREE.BoxGeometry(0.1, 0.34, 0.02), new THREE.MeshBasicMaterial({ color: '#e05a5a' }), -5.4, 1.7, -4.63);
    chair(-6.6, -3.0, Math.PI, '#dfe6e4'); chair(-5.2, -3.0, Math.PI, '#dfe6e4');
    spot('reception', -5.4, -2.9, 2.2);
    // medicine cabinet west wall
    box(0.55, 2.1, 2.4, M('#e6ecea'), -7.45, 1.05, -0.6);
    for (let k = 0; k < 4; k++) box(0.03, 0.02, 2.2, M('#8aa9a2'), -7.16, 0.34 + k * 0.48, -0.6);
    for (let k = 0; k < 16; k++) box(0.16, 0.22, 0.12, M(['#e05a5a', '#4f9a8f', '#e6b24a', '#6f8fd0'][k % 4]), -7.14, 0.47 + Math.floor(k / 8) * 0.48 + Math.floor((k % 8) / 4) * 0.24, -1.5 + (k % 4) * 0.3 + Math.floor((k % 8) / 4) * 1.2);
    block(-7.45, -0.6, 0.34, 1.24);
    // ward: three beds on the right
    const bed = (bx, bz, ry = 0) => {
      box(1.06, 0.18, 2.0, M('#d8dcd8'), bx, 0.42, bz, ry);
      box(1.02, 0.2, 1.9, M('#8fc7bd'), bx, 0.58, bz, ry);
      box(0.62, 0.12, 0.34, M('#fbf7ee'), bx, 0.72, bz - 0.7, ry);
      box(1.06, 0.55, 0.06, M('#9aa5a8'), bx, 0.52, bz - 1.02, ry);
      for (const s of [-1, 1]) box(0.06, 0.36, 0.06, M('#8a9497'), bx + s * 0.46, 0.18, bz - 0.9, ry);
      block(bx, bz, 0.62, 1.08);
    };
    bed(3.2, -3.9); bed(5.6, -3.9); bed(7.0, -0.9, Math.PI / 2);
    // IV stands
    for (const [ix, iz] of [[4.3, -4.4], [6.7, -4.4], [6.1, -0.9]]) {
      cyl(0.025, 0.025, 1.8, 6, M('#b9bec2'), ix, 0.9, iz);
      cyl(0.2, 0.2, 0.05, 10, M('#8a9497'), ix, 0.03, iz);
      add(new THREE.SphereGeometry(0.09, 8, 6), M('#d7eef7'), ix + 0.1, 1.62, iz);
    }
    // privacy curtain rail + curtain panels
    for (const cz of [-2.6, -1.6]) box(3.6, 0.05, 0.05, M('#8a9497'), 4.4, 2.55, cz);
    box(0.06, 1.7, 0.9, M('#bfe0da'), 2.5, 1.55, -3.3);
    box(0.06, 1.7, 0.9, M('#bfe0da'), 4.4, 1.55, -2.55);
    spot('ward', 3.2, -2.4, 2.3);
    // waiting bench at entrance side
    bench(1.6, 2.2, 2.8, 0, '#5f9a90', 'bench');
    bench(-1.6, 2.2, 2.2, 0, '#5f9a90', 'bench');
    poster(-1.2, 2.0, 1.8, 1.1, '#14605a', 4);
    plant(7.4, 4.4); plant(-7.3, 3.9);
  } else if (b.kind === 'college') {
    // blackboard on north wall
    box(5.8, 1.85, 0.08, M('#5a3e2c'), 0, 1.85, -HZ + 0.06);
    add(new THREE.PlaneGeometry(5.5, 1.6), M('#234a3a'), 0, 1.85, -HZ + 0.105);
    box(5.8, 0.06, 0.16, M('#d9d2c2'), 0, 1.04, -HZ + 0.14);
    for (let i = 0; i < 5; i++) box(1.6 - (i % 3) * 0.35, 0.035, 0.01, M('#e8e2d2'), -1.4 + (i % 2) * 1.6, 2.25 - i * 0.22, -HZ + 0.12);
    box(0.035, 0.5, 0.01, M('#e8e2d2'), 1.9, 1.7, -HZ + 0.12);
    // teacher desk + chair
    table(0, -4.2, 1.9, 0.75, '#6a4a30', 0.82);
    chair(0, -4.9, 0, '#4a3a2a');
    // student desks: 3 rows x 2 columns
    for (const sz of [-1.9, -0.1, 1.7]) {
      for (const sx of [-2.9, 2.9]) {
        table(sx, sz - 0.28, 2.3, 0.55, '#8a623e', 0.74);
        bench(sx, sz + 0.18, 2.3, 0, '#7a5636', 'bench');
        // notebooks
        box(0.3, 0.025, 0.22, M(['#f2ead8', '#d9c27a', '#b34a3c'][Math.round(sz * 2 + 9) % 3]), sx - 0.6, 0.785, sz - 0.28, 0.1);
      }
    }
    // computer lab along east wall
    const pcMat = new THREE.MeshBasicMaterial({ color: '#0d2236' });
    for (const pz of [-3.9, -2.2, -0.5, 1.2]) {
      table(7.05, pz, 0.9, 1.0, '#6a4a30', 0.76);
      box(0.06, 0.42, 0.56, M('#16191d'), 7.28, 1.05, pz);
      add(new THREE.PlaneGeometry(0.5, 0.34), new THREE.MeshBasicMaterial({ color: ['#1f4a6b', '#275a4a', '#3a2c5a', '#1f4a6b'][Math.round(pz + 5) % 4] }), 7.24, 1.05, pz, 0, -Math.PI / 2, 0);
      box(0.18, 0.03, 0.34, M('#c9c2b4'), 6.86, 0.79, pz);
      chair(6.5, pz, -Math.PI / 2, '#3f4f5f');
    }
    spot('comms', -2.9, -0.6, 2.2);
    spot('tech', 6.35, -0.5, 2.2);
    poster(-4.4, 2.0, 1.6, 1.1, '#4a2f22', 4);
    poster(4.4, 2.05, 1.6, 1.1, '#254a3a', 4);
    plant(7.4, 4.5); plant(-7.3, 4.3);
  } else if (b.kind === 'court') {
    // raised judge dais
    box(6.2, 0.42, 2.2, M('#8a7458'), 0, 0.21, -4.5); block(0, -4.5, 3.1, 1.1);
    box(4.6, 1.12, 1.0, M('#5a4030'), 0, 0.98, -4.7);
    box(4.8, 0.08, 1.1, M('#7a5636'), 0, 1.58, -4.7);
    box(1.3, 0.72, 0.9, M('#5a4030'), 0, 1.9, -5.0);
    box(1.36, 0.86, 0.08, M('#4a3426'), 0, 2.12, -5.42);
    // emblem
    cyl(0.34, 0.34, 0.06, 20, M('#d9a23a'), 0, 2.92, -HZ + 0.12, Math.PI / 2);
    cyl(0.24, 0.24, 0.07, 20, M('#f2ead8'), 0, 2.92, -HZ + 0.14, Math.PI / 2);
    // gavel
    cyl(0.035, 0.035, 0.34, 8, M('#5a3a22'), -0.5, 1.68, -4.4, 0, Math.PI / 2);
    box(0.12, 0.12, 0.3, M('#3a2416'), -0.5, 1.68, -4.4);
    // witness stand
    box(0.9, 0.95, 0.6, M('#7a5a3a'), -2.9, 0.48, -3.0); block(-2.9, -3.0, 0.48, 0.34);
    // lawyer tables
    table(-2.6, -0.9, 2.2, 0.85, '#6a4a30', 0.8); chair(-3.1, -0.2, 0, '#3f4f5f'); chair(-2.1, -0.2, 0, '#3f4f5f');
    table(2.6, -0.9, 2.2, 0.85, '#6a4a30', 0.8); chair(2.1, -0.2, 0, '#3f4f5f'); chair(3.1, -0.2, 0, '#3f4f5f');
    // public gallery benches
    bench(-3.1, 1.9, 3.0, 0, '#7a5636', 'bench'); bench(3.1, 1.9, 3.0, 0, '#7a5636', 'bench');
    bench(-3.1, 3.5, 3.0, 0, '#7a5636', 'bench'); bench(3.1, 3.5, 3.0, 0, '#7a5636', 'bench');
    // rails
    for (const rx of [-1.4, 1.4]) { cyl(0.04, 0.04, 1.0, 8, M('#6a4a30'), rx, 0.5, -2.0); cyl(0.04, 0.04, 0.9, 8, M('#6a4a30'), rx, 0.98, -2.0, 0, Math.PI / 2); }
    spot('hearing', 0, -1.9, 2.4);
    poster(-5.4, 2.05, 1.5, 1.1, '#3a2c1e', 4); poster(5.4, 2.05, 1.5, 1.1, '#3a2c1e', 4);
    plant(-7.3, 4.4); plant(7.3, 4.4);
  } else if (b.kind === 'company') {
    // 3 work desks with monitors
    const mkDesk = (dx, dz) => {
      table(dx, dz, 2.2, 1.05, '#d9d3c6', 0.76);
      box(0.72, 0.44, 0.05, M('#16191d'), dx, 1.06, dz - 0.28);
      add(new THREE.PlaneGeometry(0.64, 0.36), new THREE.MeshBasicMaterial({ color: '#1f5a7a' }), dx, 1.06, dz - 0.25);
      box(0.42, 0.03, 0.15, M('#2b2f34'), dx, 0.79, dz + 0.08);
      box(0.22, 0.03, 0.3, M('#49b6a6'), dx + 0.75, 0.79, dz + 0.08, 0.2);
      block(dx, dz + 0.42, 0.26, 0.26);
      sitSpots.push({ x: dx, z: dz + 0.62, label: 'office chair', h: Math.PI });
      rects.push({ minX: dx - 0.3, maxX: dx + 0.3, minZ: dz + 0.38, maxZ: dz + 0.86 });
      const cx = dx, cz = dz + 1.0;
      cyl(0.05, 0.05, 0.36, 8, M('#3a3f45'), cx, 0.2, cz);
      box(0.48, 0.08, 0.48, M('#3f566e'), cx, 0.46, cz, 0.785);
      box(0.48, 0.52, 0.07, M('#3f566e'), cx, 0.82, cz + 0.22);
    };
    mkDesk(-5.6, -2.6); mkDesk(-3.0, -2.6); mkDesk(-0.4, -2.6);
    spot('work', -3.0, -1.2, 2.2);
    // laptop counter (freelance corner)
    table(2.3, -2.2, 1.9, 0.85, '#d9d3c6', 0.74);
    box(0.46, 0.03, 0.32, M('#2b2f34'), 2.3, 0.77, -2.15);
    box(0.46, 0.3, 0.03, M('#16191d'), 2.3, 0.93, -2.4, 0);
    add(new THREE.PlaneGeometry(0.4, 0.24), new THREE.MeshBasicMaterial({ color: '#49b6a6' }), 2.3, 0.93, -2.38);
    chair(2.3, -1.55, Math.PI, '#3f566e');
    spot('laptop', 2.3, -1.35, 2.0);
    // HR glass cabin on the right (x > 4.4)
    box(0.08, 2.7, 5.2, M('#9fb6c2'), 4.45, 1.35, -3.1); block(4.45, -3.1, 0.1, 2.6);
    box(0.08, 0.08, 5.2, M('#3f566e'), 4.45, 2.72, -3.1);
    box(2.6, 2.2, 0.07, M('#3f566e'), 5.8, 1.25, -0.52); // cabin south wall with opening
    box(0.5, 2.2, 0.07, M('#3f566e'), 4.7, 1.25, -0.52);
    table(6.2, -3.6, 2.1, 0.9, '#5a4030', 0.8);
    box(0.46, 0.3, 0.03, M('#16191d'), 6.0, 0.97, -3.86);
    add(new THREE.PlaneGeometry(0.4, 0.24), new THREE.MeshBasicMaterial({ color: '#bfe2f7' }), 6.0, 0.97, -3.84);
    box(0.26, 0.04, 0.32, M('#f2ead8'), 6.7, 0.83, -3.45, 0.2);
    chair(6.2, -2.95, Math.PI, '#3f566e');
    chair(6.2, -4.25, 0, '#3f566e');
    spot('hr', 5.7, -2.2, 2.3);
    // meeting table + whiteboard
    table(0.6, 1.9, 3.2, 1.3, '#d9d3c6', 0.76);
    for (const [mx, mz, ry] of [[-0.9, 1.25, 0], [0.6, 1.25, 0], [2.1, 1.25, 0], [-0.9, 2.55, Math.PI], [0.6, 2.55, Math.PI], [2.1, 2.55, Math.PI]]) {
      chair(mx, mz, ry, '#3f566e');
    }
    box(3.4, 1.5, 0.06, M('#8a9497'), -1.2, 2.0, -HZ + 0.07);
    add(new THREE.PlaneGeometry(3.2, 1.32), M('#f6f7f4'), -1.2, 2.0, -HZ + 0.11);
    for (let i = 0; i < 4; i++) box(1.6 - (i % 2) * 0.5, 0.05, 0.01, M(['#49b6a6', '#d9794a', '#3f566e', '#49b6a6'][i]), -1.5 + (i % 2) * 0.6, 2.4 - i * 0.26, -HZ + 0.125);
    plant(-7.3, 4.4); plant(7.3, 4.4); plant(4.9, 0.1, 0.85);
  } else if (b.kind === 'dhaba') {
    // kitchen counter along north-west
    counter(-5.0, -4.5, 5.2, 1.15, 1.02, '#8a4a2c', '#d9c6a4');
    // tawa + pots + stove
    cyl(0.42, 0.38, 0.12, 16, M('#2e3236'), -6.4, 1.12, -4.5);
    cyl(0.3, 0.26, 0.22, 12, M('#b9bec2'), -5.2, 1.2, -4.5);
    cyl(0.24, 0.2, 0.2, 12, M('#c9a05a'), -4.2, 1.19, -4.5);
    for (let i = 0; i < 3; i++) cyl(0.1, 0.1, 0.03, 10, M('#e8703a'), -3.4, 1.1, -4.8 + i * 0.3);
    // chimney hood
    box(2.6, 0.5, 1.1, M('#8f959a'), -5.0, 2.25, -4.8);
    box(0.7, 1.0, 0.6, M('#7a8085'), -5.0, 2.9, -5.0);
    // clay oven visual
    cyl(0.5, 0.62, 0.7, 14, M('#9a5a3c'), -1.6, 0.36, -4.6);
    box(0.3, 0.3, 0.06, M('#2a1a10'), -1.6, 0.36, -4.02);
    block(-1.6, -4.6, 0.66, 0.66);
    // hanging bulb + menu board
    poster(1.4, 2.05, 2.2, 1.25, '#3a2416', 6);
    spot('meal', -5.0, -3.3, 2.3);
    // dining tables with charpai-style benches around
    const dining = (tx, tz) => {
      table(tx, tz, 1.35, 1.35, '#7a5232', 0.74);
      for (const [ddx, ddz, ry] of [[-0.92, 0, -Math.PI / 2], [0.92, 0, Math.PI / 2], [0, -0.92, 0], [0, 0.92, Math.PI]]) {
        bench(tx + ddx, tz + ddz, 1.15, ry, '#6a4a2c', 'charpai');
      }
      // steel thali & cup
      cyl(0.17, 0.17, 0.025, 12, M('#cfd4d6'), tx - 0.2, 0.785, tz + 0.15);
      cyl(0.06, 0.05, 0.1, 8, M('#cfd4d6'), tx + 0.25, 0.83, tz - 0.2);
    };
    dining(-3.2, 1.1); dining(2.6, 1.1); dining(5.8, 1.1); dining(-3.2, 3.6); dining(0.0, 3.5); dining(5.8, 3.6);
    plant(-7.2, 4.5); plant(7.3, 4.6);
  } else if (b.kind === 'mall') {
    // clothing store (west)
    counter(-6.9, -1.6, 1.3, 4.2, 1.0, '#b58fa6', '#efe6ee');
    for (let i = 0; i < 5; i++) {
      const rxx = -7.72, rzz = -4.4 + i * 0.9;
      box(0.06, 1.5, 0.06, M('#6a5a4a'), rxx, 1.25, rzz);
      box(0.5, 0.04, 0.06, M('#6a5a4a'), rxx + 0.25, 1.95, rzz);
      for (let k = 0; k < 3; k++) box(0.42, 0.62 - k * 0.06, 0.12, M(['#c94f5a', '#4f7fc9', '#d9a23a', '#5aa97a', '#8a5ac9'][(i + k) % 5]), rxx + 0.26, 1.55 - k * 0.04, rzz - 0.12 + k * 0.12);
    }
    box(0.7, 2.0, 0.7, M('#d9cfe0'), -7.6, 1.0, 4.6);
    spot('clothing', -6.0, -1.6, 2.3);
    // electronics store (east)
    counter(6.9, -1.6, 1.3, 4.2, 1.0, '#4f6a8a', '#dfe7ef');
    for (let i = 0; i < 4; i++) {
      const ez = -4.2 + i * 1.0;
      box(0.62, 1.9, 0.1, M('#2a3440'), 7.75, 1.35, ez);
      box(0.5, 0.36, 0.04, M('#16191d'), 7.7, 1.85, ez - 0.06);
      add(new THREE.PlaneGeometry(0.44, 0.3), new THREE.MeshBasicMaterial({ color: ['#49b6a6', '#6f9fe0', '#e0a34a', '#d96a8a'][i] }), 7.7, 1.85, ez - 0.09);
      box(0.4, 0.5, 0.3, M('#d9dde0'), 7.6, 0.9, ez);
    }
    spot('electronics', 6.0, -1.6, 2.3);
    // centre fountain
    cyl(1.45, 1.5, 0.42, 22, M('#d8d4cd'), 0, 0.21, -0.6);
    cyl(1.3, 1.3, 0.06, 22, M('#6fb7d6'), 0, 0.4, -0.6);
    cyl(0.16, 0.22, 1.0, 10, M('#cfc8bc'), 0, 0.8, -0.6);
    cyl(0.62, 0.5, 0.12, 16, M('#d8d4cd'), 0, 1.3, -0.6);
    cyl(0.5, 0.5, 0.04, 16, M('#8fd0e6'), 0, 1.37, -0.6);
    add(new THREE.SphereGeometry(0.26, 10, 8), new THREE.MeshBasicMaterial({ color: '#cfeef8', transparent: true, opacity: 0.75 }), 0, 1.62, -0.6);
    block(0, -0.6, 1.55, 1.5);
    // escalator visual (north-east)
    const esc = add(new THREE.BoxGeometry(1.4, 0.28, 4.6), M('#9aa2a8'), 4.6, 1.0, -3.3, -0.42); block(4.6, -3.3, 0.8, 2.2);
    box(0.08, 0.9, 4.8, M('#5a6470'), 3.86, 1.45, -3.3, 0);
    // seating
    bench(-3.4, 2.5, 2.8, 0, '#b58fa6', 'bench'); bench(3.4, 2.5, 2.8, 0, '#b58fa6', 'bench');
    bench(-3.4, 4.2, 2.8, 0, '#b58fa6', 'bench'); bench(3.4, 4.2, 2.8, 0, '#b58fa6', 'bench');
    poster(0, 2.55, 3.2, 0.95, '#3a2446', 3);
    plant(-7.4, 4.6); plant(7.4, 4.6); plant(-7.4, -4.6, 0.85); plant(7.4, -4.6, 0.85);
  } else if (b.kind === 'jail') {
    // bars partition across the room at z = 1.3 with a gate gap at x ∈ [-0.5, 0.5]? Gate stays blocked with bars visually; release via spot.
    const barMat = M('#4a4f56');
    for (let i = 0; i <= 20; i++) {
      const bx0 = -HX + 0.15 + i * ((W - 0.3) / 20);
      if (Math.abs(bx0) < 0.55) continue;
      cyl(0.035, 0.035, 2.6, 6, barMat, bx0, 1.32, 1.3);
    }
    for (const by of [0.35, 1.35, 2.5]) box(W, 0.09, 0.09, barMat, 0, by, 1.3);
    for (const gx of [-0.55, 0.55]) box(0.09, 2.6, 0.09, barMat, gx, 1.32, 1.3);
    // gate leaf (bars) slightly ajar visually? keep closed
    for (let i = 0; i < 4; i++) cyl(0.028, 0.028, 2.2, 6, barMat, -0.36 + i * 0.24, 1.3, 1.38);
    box(1.0, 0.08, 0.08, barMat, 0, 0.5, 1.38); box(1.0, 0.08, 0.08, barMat, 0, 2.1, 1.38);
    box(0.16, 0.2, 0.12, M('#c9a23a'), 0.38, 1.3, 1.44);
    block(0, 1.3, HX, 0.12); // bars block movement
    // cot inside cell (north-west)
    box(1.0, 0.1, 2.0, M('#c9a86e'), -3.6, 0.42, -3.4);
    for (const [cxx, czz] of [[-4.05, -4.3], [-3.15, -4.3], [-4.05, -2.5], [-3.15, -2.5]]) box(0.08, 0.38, 0.08, M('#5a4030'), cxx, 0.19, czz);
    box(0.92, 0.14, 1.2, M('#9a6a4a'), -3.6, 0.52, -3.0);
    box(0.56, 0.12, 0.34, M('#e6dcc8'), -3.6, 0.56, -4.1);
    block(-3.6, -3.4, 0.56, 1.06);
    sitSpots.push({ x: -3.6, z: -3.4, label: 'jail cot', h: Math.PI });
    // stone toilet corner (north-east)
    box(1.3, 1.5, 1.3, M('#9a9d99'), 6.9, 0.75, -4.9);
    box(0.5, 0.42, 0.62, M('#cfd3cf'), 6.9, 0.2, -4.2);
    block(6.9, -4.85, 0.7, 0.72);
    // wall scratches / count marks
    for (let i = 0; i < 9; i++) box(0.035, 0.34, 0.01, M('#e8e4d8'), -7.6 + i * 0.11, 1.6, -HZ + 0.09);
    for (let i = 0; i < 4; i++) box(0.36, 0.035, 0.01, M('#e8e4d8'), -7.45 + i * 0.22, 1.6, -HZ + 0.092);
    // guard desk on the outside (south side of the bars)
    table(2.6, 3.9, 1.8, 0.8, '#5a4a3a', 0.8);
    chair(2.6, 4.6, 0, '#3a3f45');
    box(0.36, 0.26, 0.03, M('#16191d'), 2.3, 0.96, 3.78);
    add(new THREE.PlaneGeometry(0.3, 0.2), new THREE.MeshBasicMaterial({ color: '#6fb7d6' }), 2.3, 0.96, 3.8);
    box(0.3, 0.05, 0.4, M('#f2ead8'), 3.0, 0.84, 3.95, 0.15);
    spot('jail_bail', 2.6, 3.3, 2.0);
    spot('jail_gate', 0, 2.35, 1.9);
    plant(7.3, 4.7, 0.8);
  }

  // ---- collect room record
  const room = {
    group, light, bulbMat, windowMats,
    tvMat: dummyMat, tvScreen: empty, pcMat: dummyMat, fanBody: empty, doorPivot,
    fridgeDoorPivot: empty, sw1: empty, sw2: empty, bedX: 0, bedZ: 0,
    propId: null, publicId: b.id, theme: th,
  };
  return { room, rects, sitSpots, spots, hx: HX, hz: HZ, camHalf: { x: HX - 0.45, z: HZ - 0.45, y: 3.05 }, camDist: 4.8 };
}
