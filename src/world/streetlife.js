// Street life layer: bazaar stalls with signboards, hoardings, parked auto-rickshaws,
// e-rickshaws, cycle rickshaws, cars, bikes, scooters, utility poles and sagging wires.
// Everything is merged (vertex-coloured) or instanced so the whole layer costs ~15 draw calls.
import * as THREE from 'three';
import { pointAtDistance } from './geo.js';
import { HERO_ZONES } from './heroes.js';
import { makeGlowTexture, makeSignTexture } from './signs.js';
import { addChunked } from './chunks.js';
import { makeGroundTexture } from './textures.js';
import { LANDMARKS } from '../core/content.js';

// Places where gameplay actors live (shops, job spots, property doors, parked quest vehicles):
// street props keep a small clear radius around these so nothing ever buries an interactable.
const KEEP_CLEAR = [
  [-590, -300, 4.5], [-610, -154, 4.5], [-1278, 615, 4.5], [-1434, 493, 4.5], [-1240, 560, 4.5], [454, -781, 4.5],
  [-3607, -474, 4.5], [-2235, 862, 5.5], [-900, -150, 4.2], [-1215, 1146, 5.5], [-1779, 1316, 4.5], [-179, -346, 4.2],
  [505, -669, 5], [1018, -870, 5], [1023, 1518, 4.2], [474, 1940, 5], [-3450, -635, 4.2], [1349, 942, 4.5], [-610, -365, 5.5],
  [-598, -336, 5.5], [-548, -470, 3.2], [-624, -371, 2.6], [-615.5, -359, 2.4], [-606, -374, 2.4], [-642, -381, 3.2],
  [-1206, 1143, 3.0], [478, 1931, 3.0], [1355, 947, 2.6], [7894, 1790, 3.0], [-2222, 872, 5.5], [8032, 1812, 30], [-1102, -829, 26], [-1275, 1117, 34],
  // camera / viewpoint anchors (kept free so stalls, trees & poles never block the player's view)
  [-1085, -790, 3.2], [-1265, 1075, 3.2], [8005, 1765, 3.2], [760, -1100, 3.2], [-3450, -600, 3.2], [420, 1905, 3.2], [2600, -900, 3.2],
  [291, 1626, 3.0], [1340, 1010, 2.6], [3304, -784, 2.6], [804, -1132, 2.6], [-3648, 1545, 2.6], [3500, 1480, 2.6], [1018, -870, 2.6], [-3637, -443, 2.6],
];
function keepClear(x, z, pad = 0) {
  for (const h of HERO_ZONES) if (Math.hypot(x - h.x, z - h.z) < h.r + pad) return true;
  for (const k of KEEP_CLEAR) if (Math.hypot(x - k[0], z - k[1]) < k[2] + pad) return true;
  return false;
}

/** True when (x, z) is inside a gameplay keep-clear zone or a hero landmark zone. */
export function inClearZone(x, z, pad = 0) { return keepClear(x, z, pad); }

const FONT_HI = '"Nirmala UI", "Mangal", "Noto Sans Devanagari", sans-serif';
const FONT_EN = '"Bahnschrift", "Arial Narrow", "Segoe UI", sans-serif';

const ROAD_W = {
  motorway: 13.5, trunk: 13, primary: 11, secondary: 9.4, tertiary: 8.2, residential: 6.4, unclassified: 6.0,
  living_street: 5.2, service: 4.2, pedestrian: 4.2, track: 3.4, footway: 1.7, path: 1.7, steps: 1.9, cycleway: 2.0,
  motorway_link: 6.5, trunk_link: 6.5, primary_link: 6, secondary_link: 5.4, tertiary_link: 5,
};

export const STREET_HOTSPOTS = [
  { x: -610, z: -365, r: 340, w: 0.85 },   // Gandhi Maidan
  { x: -590, z: -300, r: 130, w: 1.0 },    // chai stall corner
  { x: -900, z: -150, r: 250, w: 0.95 },   // Fraser Road
  { x: -1275, z: 1110, r: 280, w: 0.9 },   // Patna Junction
  { x: -1215, z: 1146, r: 90, w: 1.0 },    // auto stand
  { x: 291, z: 1626, r: 340, w: 0.85 },    // Kankarbagh Mor
  { x: 474, z: 1940, r: 230, w: 0.85 },    // Kankarbagh Niwas
  { x: -3637, z: -443, r: 330, w: 0.85 },  // Boring Road
  { x: -2235, z: 862, r: 240, w: 0.85 },   // Bailey Road showroom
  { x: 1340, z: 1010, r: 270, w: 0.85 },   // Rajendra Nagar
  { x: 8020, z: 1822, r: 320, w: 0.9 },    // Patna Sahib
  { x: 3304, z: -784, r: 210, w: 0.65 },   // Ganga riverfront
  { x: 804, z: -1132, r: 240, w: 0.72 },   // Marine Drive
  { x: 3500, z: 1480, r: 240, w: 0.6 },    // Kumhrar
  { x: 1018, z: -870, r: 170, w: 0.7 },    // PMCH
  { x: -1434, z: 493, r: 160, w: 0.75 },   // property office / bank
  { x: -1240, z: 560, r: 170, w: 0.8 },    // bazaar lane
  { x: 505, z: -669, r: 210, w: 0.65 },    // college
  { x: -1102, z: -829, r: 150, w: 0.6 },   // Golghar
  { x: 941, z: -785, r: 140, w: 0.6 },     // doctor
  { x: 1024, z: 1518, r: 170, w: 0.55 },   // teacher
];

export function hotWeight(x, z) {
  let w = 0.05;
  for (const h of STREET_HOTSPOTS) {
    const d = Math.hypot(x - h.x, z - h.z);
    if (d < h.r) w = Math.max(w, h.w * (1 - 0.55 * d / h.r));
  }
  return w;
}

export function makeRng(seed) {
  let s = seed >>> 0;
  return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
}

const _colCache = new Map();
export function col(hex) {
  let c = _colCache.get(hex);
  if (!c) { const c3 = new THREE.Color(hex); c = [c3.r, c3.g, c3.b]; _colCache.set(hex, c); }
  return c;
}
/** Rotate local (lx, lz) by yaw (forward = (sin, cos), right = (cos, -sin)). */
export function rotXZ(lx, lz, yaw) { const s = Math.sin(yaw), c = Math.cos(yaw); return [lx * c + lz * s, -lx * s + lz * c]; }

// --------------------------------------------------------------------------- vertex-coloured builder
export class VColBuilder {
  constructor() { this.pos = []; this.nor = []; this.uv = []; this.col = []; this.idx = []; this.n = 0; }
  quad(a, b, c, d, n, uv, colors) {
    const i = this.n;
    this.pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2], d[0], d[1], d[2]);
    this.nor.push(n[0], n[1], n[2], n[0], n[1], n[2], n[0], n[1], n[2], n[0], n[1], n[2]);
    this.uv.push(uv[0], uv[1], uv[2], uv[3], uv[4], uv[5], uv[6], uv[7]);
    for (let k = 0; k < 4; k++) this.col.push(colors[k * 3], colors[k * 3 + 1], colors[k * 3 + 2]);
    this.idx.push(i, i + 1, i + 2, i, i + 2, i + 3); this.n += 4;
  }
  tri(a, b, c, n, uv, colors) {
    const i = this.n;
    this.pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    this.nor.push(n[0], n[1], n[2], n[0], n[1], n[2], n[0], n[1], n[2]);
    this.uv.push(uv[0], uv[1], uv[2], uv[3], uv[4], uv[5]);
    for (let k = 0; k < 3; k++) this.col.push(colors[k * 3], colors[k * 3 + 1], colors[k * 3 + 2]);
    this.idx.push(i, i + 1, i + 2); this.n += 3;
  }
  /** Axis-aligned box rotated by yaw around its center (cx, cz). */
  box(cx, cy, cz, sx, sy, sz, yaw = 0, color = '#ffffff', opts = {}) {
    const c = typeof color === 'string' ? col(color) : color;
    const hx = sx / 2, hy = sy / 2, hz = sz / 2;
    const s = Math.sin(yaw), co = Math.cos(yaw);
    const P = (lx, ly, lz) => [cx + lx * co + lz * s, cy + ly, cz - lx * s + lz * co];
    const N = (lx, lz) => [lx * co + lz * s, 0, -lx * s + lz * co];
    const face = (pts, n, k) => {
      const cc = [c[0] * k, c[1] * k, c[2] * k];
      this.quad(pts[0], pts[1], pts[2], pts[3], n, [0, 0, 1, 0, 1, 1, 0, 1], [...cc, ...cc, ...cc, ...cc]);
    };
    const top = opts.top != null ? opts.top : 1.06, bot = opts.bottom != null ? opts.bottom : 0.72;
    face([P(-hx, -hy, hz), P(hx, -hy, hz), P(hx, hy, hz), P(-hx, hy, hz)], N(0, 1), opts.front != null ? opts.front : 1.0);
    face([P(hx, -hy, -hz), P(-hx, -hy, -hz), P(-hx, hy, -hz), P(hx, hy, -hz)], N(0, -1), opts.back != null ? opts.back : 0.84);
    face([P(hx, -hy, hz), P(hx, -hy, -hz), P(hx, hy, -hz), P(hx, hy, hz)], N(1, 0), 0.93);
    face([P(-hx, -hy, -hz), P(-hx, -hy, hz), P(-hx, hy, hz), P(-hx, hy, -hz)], N(-1, 0), 0.88);
    face([P(-hx, hy, hz), P(hx, hy, hz), P(hx, hy, -hz), P(-hx, hy, -hz)], [0, 1, 0], top);
    if (!opts.noBottom) face([P(-hx, -hy, -hz), P(hx, -hy, -hz), P(hx, -hy, hz), P(-hx, -hy, hz)], [0, -1, 0], bot);
  }
  /** Wheel: cylinder with axis along local X, centered at (cx, cy, cz). */
  wheel(cx, cy, cz, r, w, color = '#17181a', hub = '#8d9195', seg = 7) {
    const c = typeof color === 'string' ? col(color) : color;
    const hc = typeof hub === 'string' ? col(hub) : hub;
    for (let i = 0; i < seg; i++) {
      const a0 = (i / seg) * Math.PI * 2, a1 = ((i + 1) / seg) * Math.PI * 2;
      const y0 = Math.cos(a0) * r, z0 = Math.sin(a0) * r, y1 = Math.cos(a1) * r, z1 = Math.sin(a1) * r;
      const am = (a0 + a1) / 2, n = [0, Math.cos(am), Math.sin(am)];
      const cc = [c[0], c[1], c[2], c[0], c[1], c[2], c[0], c[1], c[2], c[0], c[1], c[2]];
      this.quad([cx - w, cy + y0, cz + z0], [cx - w, cy + y1, cz + z1], [cx + w, cy + y1, cz + z1], [cx + w, cy + y0, cz + z0], n, [0, 0, 1, 0, 1, 1, 0, 1], cc);
      // caps (hub colour ring + rim)
      const cA = [hc[0], hc[1], hc[2], c[0], c[1], c[2], c[0], c[1], c[2]];
      this.tri([cx + w, cy, cz], [cx + w, cy + y1, cz + z1], [cx + w, cy + y0, cz + z0], [1, 0, 0], [0.5, 0.5, 1, 1, 1, 0], [hc[0], hc[1], hc[2], c[0], c[1], c[2], c[0], c[1], c[2]]);
      this.tri([cx - w, cy, cz], [cx - w, cy + y0, cz + z0], [cx - w, cy + y1, cz + z1], [-1, 0, 0], [0.5, 0.5, 1, 0, 1, 1], [hc[0], hc[1], hc[2], c[0], c[1], c[2], c[0], c[1], c[2]]);
      void cA;
    }
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setIndex(this.idx);
    g.computeBoundingSphere();
    return g;
  }
}

// --------------------------------------------------------------------------- sign atlas (stalls + hoardings)
const SIGN_DEFS = [
  ['चाय · समोसा', 'CHAI & SAMOSA', '#b3261e', '#fff7e6', '#ffd36b'],
  ['लिट्टी चोखा', 'LITTI CHOKHA', '#d97706', '#ffffff', '#fff3c4'],
  ['पान भंडार', 'PAN BHANDAR', '#166534', '#fef9c3', '#fde68a'],
  ['किराना स्टोर', 'KIRANA STORE', '#1d4ed8', '#ffffff', '#fde68a'],
  ['मिठाई घर', 'SWEET HOUSE', '#be185d', '#ffffff', '#fde68a'],
  ['मोबाइल रिचार्ज', 'MOBILE RECHARGE', '#0f766e', '#ffffff', '#99f6e4'],
  ['सब्ज़ी मंडी', 'VEGETABLE MARKET', '#15803d', '#ffffff', '#fef08a'],
  ['साड़ी · कपड़े', 'SAREES & CLOTH', '#7e22ce', '#ffffff', '#f0abfc'],
  ['टायर · पंचर', 'TYRE & PUNCTURE', '#27272a', '#fde047', '#fde047'],
  ['स्टेशनरी · ज़ेरॉक्स', 'STATIONERY & XEROX', '#0369a1', '#ffffff', '#bae6fd'],
  ['लस्सी · दही', 'LASSI & DAHI', '#ca8a04', '#ffffff', '#fef9c3'],
  ['चाट भंडार', 'CHAAT BHANDAR', '#b91c1c', '#ffffff', '#fecaca'],
  ['भोजनालय', 'BHOJANALAY · MEALS', '#a16207', '#ffffff', '#fef08a'],
  ['फल · सब्ज़ी', 'FRUITS & VEG', '#4d7c0f', '#ffffff', '#ecfccb'],
  ['जनरल स्टोर', 'GENERAL STORE', '#334155', '#ffffff', '#fbbf24'],
  ['ऑटो · ई-रिक्शा', 'AUTO · E-RICKSHAW', '#eab308', '#1c1917', '#166534'],
  ['दवाई घर', 'MEDICAL STORE', '#dc2626', '#ffffff', '#fee2e2'],
  ['अंडा · मुर्गा', 'EGGS & CHICKEN', '#9a3412', '#ffffff', '#fed7aa'],
];

export function makeSignAtlas() {
  const cw = 512, ch = 144, cols = 2, rows = Math.ceil(SIGN_DEFS.length / 2); // 2 x 9 = 18 cells, no wrapping duplicates
  const c = document.createElement('canvas'); c.width = cw * cols; c.height = ch * rows;
  const x = c.getContext('2d');
  x.fillStyle = '#101418'; x.fillRect(0, 0, c.width, c.height);
  SIGN_DEFS.forEach((d, i) => {
    const cx = (i % cols) * cw, cy = Math.floor(i / cols) * ch;
    const [hi, en, bg, fg, accent] = d;
    x.save(); x.translate(cx, cy);
    // subtle vertical gradient background
    const bgGrad = x.createLinearGradient(0, 0, 0, ch);
    bgGrad.addColorStop(0, bg); bgGrad.addColorStop(1, 'rgba(0,0,0,0.55)');
    x.fillStyle = bg; x.fillRect(0, 0, cw, ch);
    x.fillStyle = bgGrad; x.fillRect(0, 0, cw, ch);
    // decorative side blocks + top highlight
    x.fillStyle = accent; x.fillRect(0, 0, 24, ch); x.fillRect(cw - 24, 0, 24, ch);
    x.fillStyle = 'rgba(255,255,255,0.16)'; x.fillRect(24, 0, cw - 48, 8);
    // border
    x.strokeStyle = accent; x.lineWidth = 5; x.strokeRect(5, 5, cw - 10, ch - 10);
    // Hindi title (auto-fit, single bold line)
    let size = 74;
    x.textAlign = 'center'; x.textBaseline = 'middle';
    do { x.font = `800 ${size}px ${FONT_HI}`; if (x.measureText(hi).width <= cw - 76) break; size -= 3; } while (size > 32);
    x.fillStyle = 'rgba(0,0,0,0.5)'; x.fillText(hi, cw / 2 + 2, 56 + 3);
    x.fillStyle = fg; x.fillText(hi, cw / 2, 56);
    // English subtitle
    let es = 30;
    do { x.font = `700 ${es}px ${FONT_EN}`; if (x.measureText(en).width <= cw - 90) break; es -= 1; } while (es > 15);
    x.fillStyle = 'rgba(0,0,0,0.45)'; x.fillText(en, cw / 2 + 1, 114 + 2);
    x.fillStyle = accent; x.fillText(en, cw / 2, 114);
    x.restore();
  });
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 8;
  const cellUV = (i) => {
    const idx = ((i % SIGN_DEFS.length) + SIGN_DEFS.length) % SIGN_DEFS.length;
    const colI = idx % cols, rowI = Math.floor(idx / cols);
    const u0 = colI / cols + 0.004, u1 = (colI + 1) / cols - 0.004;
    const vTop = 1 - rowI / rows - 0.006, vBot = 1 - (rowI + 1) / rows + 0.006;
    return [u0, vBot, u1, vTop];
  };
  return { texture: tex, cellUV };
}

// --------------------------------------------------------------------------- hoarding / poster atlas
// Authentic Patna & Bihar posters painted with vector art (no external assets), 2 x 4 = 8 cells.
const POSTER_DEFS = [
  { id: 'bihar', bg: ['#0f3d6e', '#1b74b8'], accent: '#ffd166', hi: 'बिहार देखो', en: 'BIHAR TOURISM', sub: 'पटना · नालंदा · राजगीर · गया' },
  { id: 'metro', bg: ['#13202c', '#25435c'], accent: '#ff8a3d', hi: 'पटना मेट्रो', en: 'PATNA METRO · COMING SOON', sub: 'आ रही है — सफ़र होगा आसान' },
  { id: 'chhath', bg: ['#ff9e2c', '#c9431b'], accent: '#fff3c4', hi: 'छठ पूजा', en: 'CHHATH PUJA · PATNA GHATS', sub: 'हमरा छठ · कार्तिक शुक्ल षष्ठी' },
  { id: 'litti', bg: ['#7a2e12', '#d9822b'], accent: '#ffe08a', hi: 'लिट्टी चोखा', en: 'LITTI CHOKHA · ₹30', sub: 'पटना का असली स्वाद' },
  { id: 'sonepur', bg: ['#1f4d2e', '#3f8a4f'], accent: '#ffe08a', hi: 'सोनपुर मेला', en: 'SONEPUR MELA · NOV', sub: 'एशिया का सबसे बड़ा पशु मेला' },
  { id: 'nalanda', bg: ['#5a3a1c', '#a8682f'], accent: '#ffe9b0', hi: 'नालंदा', en: 'NALANDA · 5th CENTURY CE', sub: 'प्राचीन विश्वविद्यालय' },
  { id: 'golghar', bg: ['#1d3557', '#457b9d'], accent: '#ffd166', hi: 'गोलघर', en: 'GOLGHAR · 1786', sub: 'पटना का गौरव' },
  { id: 'patnalife', bg: ['#12172b', '#2b3a7a'], accent: '#ff9f43', hi: 'पटना लाइफ', en: 'PATNA LIFE · THE REAL BIHAR', sub: 'दिल से पटना' },
];

function paintPosterArt(x, id, W, H, def) {
  // scenery shared helpers (drawing in cell-local coordinates, W=512 H=256)
  const sun = (cx, cy, r, c1, c2) => {
    const g = x.createRadialGradient(cx, cy, r * 0.15, cx, cy, r * 1.9);
    g.addColorStop(0, c1); g.addColorStop(0.45, c2); g.addColorStop(1, 'rgba(255,180,80,0)');
    x.fillStyle = g; x.beginPath(); x.arc(cx, cy, r * 1.9, 0, 6.283); x.fill();
  };
  if (id === 'bihar') {
    // Mahabodhi-style spire silhouette + sun
    sun(95, 70, 34, '#fff3c4', 'rgba(255,209,102,0.55)');
    x.fillStyle = '#0a2a4d';
    x.beginPath(); x.moveTo(60, 236); x.lineTo(100, 104); x.lineTo(118, 62); x.lineTo(136, 104); x.lineTo(176, 236); x.closePath(); x.fill();
    x.beginPath(); x.moveTo(40, 236); x.lineTo(66, 150); x.lineTo(92, 236); x.closePath(); x.fill();
    x.beginPath(); x.moveTo(144, 236); x.lineTo(170, 150); x.lineTo(196, 236); x.closePath(); x.fill();
    x.strokeStyle = '#ffd166'; x.lineWidth = 4; x.beginPath(); x.arc(118, 50, 12, 0, 6.283); x.stroke();
    x.fillStyle = '#0a2a4d'; x.fillRect(30, 236, 210, 20);
  } else if (id === 'metro') {
    // elevated metro viaduct + train
    x.fillStyle = '#0c1620'; x.fillRect(0, 190, W, 66);
    x.fillStyle = '#49627a'; x.fillRect(40, 192, 22, 64); x.fillRect(240, 192, 22, 64);
    x.fillStyle = '#6c8199'; x.fillRect(20, 172, 300, 16);
    x.fillStyle = '#e8edf2'; x.beginPath(); x.roundRect(64, 126, 128, 44, 12); x.fill();
    x.fillStyle = '#ff8a3d'; x.fillRect(64, 154, 128, 8);
    x.fillStyle = '#1c3348'; for (let k = 0; k < 4; k++) x.fillRect(78 + k * 28, 134, 20, 16);
    x.fillStyle = '#ffd166'; x.fillRect(184, 150, 22, 6);
  } else if (id === 'chhath') {
    sun(256, 178, 46, '#fff7d6', 'rgba(255,210,90,0.85)');
    x.fillStyle = 'rgba(70,22,6,0.78)';
    for (let k = 0; k < 9; k++) { const y = 190 + k * 7, inset = 80 - k * 8; x.fillRect(inset, y, W - inset * 2, 6); }
    // devotees silhouettes with soop
    x.fillStyle = '#33140a';
    for (const dx of [150, 256, 362]) {
      x.beginPath(); x.arc(dx, 162, 12, 0, 6.283); x.fill();
      x.fillRect(dx - 14, 172, 28, 44);
      x.beginPath(); x.ellipse(dx + 24, 190, 24, 12, -0.4, 0, 6.283); x.fill();
    }
  } else if (id === 'litti') {
    x.fillStyle = '#f4e3c2'; x.beginPath(); x.ellipse(150, 162, 104, 44, 0, 0, 6.283); x.fill();
    x.strokeStyle = '#8a5a2b'; x.lineWidth = 6; x.stroke();
    x.fillStyle = '#b5651d';
    for (const [dx, dy] of [[-46, -8], [8, -14], [-6, 12], [48, 2]]) { x.beginPath(); x.arc(150 + dx, 158 + dy, 24, 0, 6.283); x.fill(); }
    x.fillStyle = '#8a3b12'; for (const [dx, dy] of [[-46, -8], [8, -14], [-6, 12], [48, 2]]) { x.beginPath(); x.arc(150 + dx, 152 + dy, 13, 0, 6.283); x.fill(); }
    // chokha bowl + green chutney
    x.fillStyle = '#5a3a1a'; x.beginPath(); x.ellipse(315, 172, 62, 24, 0, 0, 6.283); x.fill();
    x.fillStyle = '#c97a3a'; x.beginPath(); x.ellipse(315, 168, 48, 17, 0, 0, 6.283); x.fill();
    x.fillStyle = '#3f8a3a'; x.beginPath(); x.ellipse(392, 140, 26, 18, 0, 0, 6.283); x.fill();
  } else if (id === 'sonepur') {
    sun(410, 70, 30, '#fff3c4', 'rgba(255,220,120,0.55)');
    x.fillStyle = '#173a22'; // elephant silhouette
    x.beginPath(); x.ellipse(160, 168, 84, 56, 0, 0, 6.283); x.fill();
    x.beginPath(); x.arc(238, 150, 40, 0, 6.283); x.fill();
    x.beginPath(); x.ellipse(268, 176, 20, 36, 0.3, 0, 6.283); x.fill();
    x.beginPath(); x.moveTo(218, 132); x.quadraticCurveTo(250, 80, 285, 96); x.quadraticCurveTo(250, 104, 234, 146); x.fill();
    for (const lx of [110, 146, 190, 214]) x.fillRect(lx, 210, 22, 38);
  } else if (id === 'nalanda') {
    x.fillStyle = '#3a2410'; // brick monastery arches
    for (let k = 0; k < 4; k++) { const x0 = 34 + k * 82; x.fillRect(x0, 150, 66, 106); x.fillStyle = '#6b3f1a'; x.beginPath(); x.arc(x0 + 33, 152, 22, Math.PI, 0); x.fill(); x.fillStyle = '#3a2410'; }
    x.fillStyle = '#2a1808'; for (let k = 0; k < 4; k++) { const x0 = 34 + k * 82; x.fillRect(x0 + 18, 150, 30, 60); }
    x.fillStyle = '#e0a45a'; x.fillRect(0, 246, W, 10);
  } else if (id === 'golghar') {
    sun(430, 64, 26, '#fff3c4', 'rgba(255,220,120,0.5)');
    x.fillStyle = '#16324a'; x.beginPath(); x.arc(256, 214, 108, Math.PI, 0); x.fill();
    x.fillStyle = '#f1e6cf'; x.beginPath(); x.arc(256, 214, 108, Math.PI, 0); x.fill();
    x.fillStyle = '#c9b99a'; x.fillRect(148, 212, 216, 14);
    x.fillStyle = '#d9cbb0'; for (let k = 0; k < 7; k++) x.fillRect(166 + k * 28, 206 - (k < 3 ? k * 8 : k < 5 ? 24 - (k - 3) * 8 : 8), 18, 10);
    x.fillStyle = '#f7e7b0'; x.beginPath(); x.arc(256, 98, 16, Math.PI, 0); x.fill(); x.fillRect(246, 56, 20, 32);
  } else if (id === 'patnalife') {
    // skyline with Golghar dome + temple + metro + sun
    sun(420, 70, 30, '#ffe3a1', 'rgba(255,159,67,0.55)');
    x.fillStyle = '#0b1022';
    for (let k = 0; k < 16; k++) { const h = 40 + ((k * 53) % 90), bw = 26 + ((k * 17) % 16); x.fillRect(10 + k * 31, 246 - h, bw, h); }
    x.beginPath(); x.arc(92, 150, 40, Math.PI, 0); x.fill(); x.fillRect(52, 150, 80, 96);
    x.fillStyle = '#ffd166'; for (let k = 0; k < 40; k++) x.fillRect(18 + ((k * 37) % 480), 170 + ((k * 13) % 66), 4, 5);
  }
}

export function makePosterAtlas() {
  const cw = 512, ch = 256, cols = 2, rows = Math.ceil(POSTER_DEFS.length / 2);
  const c = document.createElement('canvas'); c.width = cw * cols; c.height = ch * rows;
  const x = c.getContext('2d');
  POSTER_DEFS.forEach((d, i) => {
    const cx = (i % cols) * cw, cy = Math.floor(i / cols) * ch;
    x.save(); x.translate(cx, cy);
    x.beginPath(); x.rect(0, 0, cw, ch); x.clip();
    const g = x.createLinearGradient(0, 0, 0, ch);
    g.addColorStop(0, d.bg[0]); g.addColorStop(1, d.bg[1]);
    x.fillStyle = g; x.fillRect(0, 0, cw, ch);
    // subtle paper grain
    x.globalAlpha = 0.06;
    for (let k = 0; k < 160; k++) { x.fillStyle = k % 2 ? '#fff' : '#000'; x.fillRect(Math.random() * cw, Math.random() * ch, 2, 2); }
    x.globalAlpha = 1;
    paintPosterArt(x, d.id, cw, ch, d);
    // darken lower band for text legibility + top band
    const tg = x.createLinearGradient(0, 0, 0, 86);
    tg.addColorStop(0, 'rgba(0,0,0,0.72)'); tg.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = tg; x.fillRect(0, 0, cw, 86);
    const bg2 = x.createLinearGradient(0, ch - 74, 0, ch);
    bg2.addColorStop(0, 'rgba(0,0,0,0)'); bg2.addColorStop(1, 'rgba(0,0,0,0.62)');
    x.fillStyle = bg2; x.fillRect(0, ch - 74, cw, 74);
    // border
    x.strokeStyle = d.accent; x.lineWidth = 7; x.strokeRect(8, 8, cw - 16, ch - 16);
    // Hindi headline
    let size = 62;
    x.textAlign = 'left'; x.textBaseline = 'middle';
    do { x.font = `800 ${size}px ${FONT_HI}`; if (x.measureText(d.hi).width <= cw - 76) break; size -= 2; } while (size > 28);
    x.fillStyle = 'rgba(0,0,0,0.55)'; x.fillText(d.hi, 34, 48);
    x.fillStyle = '#fff8e7'; x.fillText(d.hi, 32, 46);
    // English tag
    let es = 25;
    do { x.font = `700 ${es}px ${FONT_EN}`; if (x.measureText(d.en).width <= cw - 70) break; es -= 1; } while (es > 13);
    x.fillStyle = d.accent; x.fillText(d.en, 32, ch - 42);
    // Hindi tagline
    let ss = 22;
    do { x.font = `600 ${ss}px ${FONT_HI}`; if (x.measureText(d.sub).width <= cw - 70) break; ss -= 1; } while (ss > 12);
    x.fillStyle = 'rgba(255,255,255,0.9)'; x.fillText(d.sub, 32, ch - 18);
    x.restore();
  });
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 8;
  const cellUV = (i) => {
    const idx = ((i % POSTER_DEFS.length) + POSTER_DEFS.length) % POSTER_DEFS.length;
    const colI = idx % cols, rowI = Math.floor(idx / cols);
    const u0 = colI / cols + 0.006, u1 = (colI + 1) / cols - 0.006;
    const vTop = 1 - rowI / rows - 0.01, vBot = 1 - (rowI + 1) / rows + 0.01;
    return [u0, vBot, u1, vTop];
  };
  return { texture: tex, cellUV };
}

/** Closest kerbside point to (x,z): projected onto the nearest drivable way, pushed out past the road edge. */
function roadsideSpot(geo, x, z, extraOff) {
  const allow = new Set(['trunk', 'primary', 'secondary', 'tertiary', 'residential', 'unclassified']);
  let best = null, bd = 1e9;
  for (const w of geo.roadWays) {
    if (!allow.has(w.c)) continue;
    const bb = w.bb;
    if (x < bb.minX - 60 || x > bb.maxX + 60 || z < bb.minZ - 60 || z > bb.maxZ + 60) continue;
    const p = w.p;
    for (let i = 2; i < p.length; i += 2) {
      const ax = p[i - 2], az = p[i - 1], bx = p[i], bz = p[i + 1];
      const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz;
      if (l2 < 1e-9) continue;
      let t = ((x - ax) * dx + (z - az) * dz) / l2; t = t < 0 ? 0 : t > 1 ? 1 : t;
      const qx = ax + dx * t, qz = az + dz * t, d = Math.hypot(x - qx, z - qz);
      if (d < bd) { bd = d; const len = Math.sqrt(l2); best = { qx, qz, tx: dx / len, tz: dz / len, w }; }
    }
  }
  if (!best || bd > 55) return null;
  const width = ROAD_W[best.w.c] || 6.4;
  let nx = best.tz, nz = -best.tx;
  if ((x - best.qx) * nx + (z - best.qz) * nz < 0) { nx = -nx; nz = -nz; }
  const off = width / 2 + extraOff;
  return { x: best.qx + nx * off, z: best.qz + nz * off, heading: Math.atan2(best.tx, best.tz) + Math.PI };
}

// --------------------------------------------------------------------------- street life builder
// --------------------------------------------------------------------------- soft blob shadows ("dhoop")
let _blobTex = null;
function blobTexture() {
  if (_blobTex) return _blobTex;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(32, 32, 2, 32, 32, 31);
  g.addColorStop(0, 'rgba(0,0,0,0.62)'); g.addColorStop(0.55, 'rgba(0,0,0,0.42)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  _blobTex = new THREE.CanvasTexture(c);
  return _blobTex;
}

/** One InstancedMesh of soft ground shadows; items = [{x, z, rx, rz, rot}] (rx/rz = radii in metres). */
export function makeShadowMesh(items, y = 0.082, opacity = 1) {
  const geo = new THREE.PlaneGeometry(1, 1); geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({ map: blobTexture(), transparent: true, depthWrite: false, opacity, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2, toneMapped: false });
  const mesh = new THREE.InstancedMesh(geo, mat, Math.max(1, items.length));
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  items.forEach((it, i) => {
    q.setFromAxisAngle(up, it.rot || 0); p.set(it.x, it.y != null ? it.y : y, it.z); s.set(it.rx * 2, 1, it.rz * 2);
    m.compose(p, q, s); mesh.setMatrixAt(i, m);
  });
  mesh.count = items.length;
  mesh.instanceMatrix.needsUpdate = true;
  mesh.renderOrder = 2;
  mesh.frustumCulled = false;
  return mesh;
}

export function buildStreetLife(scene, data, geo, opts = {}) {
  const R = makeRng(opts.seed || 778899);
  const group = new THREE.Group();
  group.name = 'patna-streetlife';
  scene.add(group);
  const stats = { stalls: 0, hoardings: 0, poles: 0, transformers: 0, parked: 0, trains: 0 };
  const atlas = makeSignAtlas();
  const posterAtlas = makePosterAtlas();

  const plain = new VColBuilder();   // vertex-coloured props
  const signB = new VColBuilder();   // atlas-mapped signboards
  const posterB = new VColBuilder(); // atlas-mapped hoarding posters
  const white = [1, 1, 1];

  const palettes = [
    ['#e8590c', '#f7f2e7'], ['#c92a2a', '#ffe066'], ['#1864ab', '#f8f9fa'], ['#2b8a3e', '#fff3bf'],
    ['#9c36b5', '#f8f0fc'], ['#e67700', '#212529'], ['#0c8599', '#e3fafc'], ['#d6336c', '#fff0f6'],
  ];
  const choose = (arr) => arr[Math.floor(R() * arr.length)];

  const bulbPos = [];        // warm hanging bulbs under stall awnings (rendered as glow points at night)
  function addStall(x, z, yaw, signIdx) {
    const W = (lx, lz) => { const o = rotXZ(lx, lz, yaw); return [x + o[0], z + o[1]]; };
    const B = (lx, ly, lz, sx, sy, sz, color, o) => { const p = W(lx, lz); plain.box(p[0], ly, p[1], sx, sy, sz, yaw, color, o); };
    const def = SIGN_DEFS[signIdx] || SIGN_DEFS[0];
    const pal = [def[2], def[4], def[3]];       // [primary, accent, light] straight from the shop's sign palette
    const pal2 = choose(palettes);
    const counterCols = ['#8a6b4a', '#9c7a52', '#6f5a45', '#7b5e3f'];
    const wood = choose(counterCols);
    const goods = ['#e8590c', '#fcc419', '#f1f3f5', '#c92a2a', '#2b8a3e', '#1c7ed6', '#e64980', '#f08c00', '#0b7285'];
    // High-detail stalls near busy hotspots / the camera; lighter stalls elsewhere (same silhouette, sign & awning)
    const full = hotWeight(x, z) >= 0.47;

    // ---- plinth + counter cabinet with plank lines + cloth drape -------------------------------
    B(0, 0.05, 0, 2.5, 0.1, 1.72, '#8f887c', { top: 1.08 });
    B(0, 0.46, 0.44, 2.0, 0.72, 0.56, wood, { top: 1.05 });
    B(0, 0.30, 0.725, 1.98, 0.035, 0.025, '#3c2e22'); B(0, 0.56, 0.725, 1.98, 0.035, 0.025, '#3c2e22');
    // coloured cloth drape on the counter front (vertical strips)
    if (full && def[2] !== '#27272a' && R() < 0.72) for (let k = 0; k < 7; k++) B(-0.84 + k * 0.28, 0.44, 0.735, 0.27, 0.58, 0.02, k % 2 ? pal[1] : pal[0], { top: 0.95 });
    // counter top (steel / wood)
    B(0, 0.86, 0.42, 2.14, 0.07, 0.74, R() < 0.4 ? '#b9c0c6' : '#c9a978', { top: 1.08 });

    // ---- back rack with shelves and packed goods ------------------------------------------------
    B(0, 1.16, -0.72, 2.16, 2.3, 0.08, '#40342a', { top: 0.9 });
    B(0, 1.12, -0.62, 2.1, 2.02, 0.1, '#5b4632', { top: 0.95 });
    const packetCols = ['#e8590c', '#1c7ed6', '#2f9e44', '#f08c00', '#c2255c', '#f1f3f5', '#fcc419', '#5f3dc4', '#0b7285'];
    if (full) {
      for (const sy of [0.98, 1.42, 1.86]) B(0, sy, -0.55, 2.06, 0.045, 0.18, '#7a6044');
      for (let row = 0; row < 3; row++) {
        const n = 5 + Math.floor(R() * 2);
        for (let k = 0; k < n; k++) {
          const bw = 0.24 + R() * 0.08, bh = 0.2 + R() * 0.1;
          B(-0.84 + k * (1.68 / Math.max(1, n - 1)), 1.0 + row * 0.44 + bh / 2, -0.47, bw, bh, 0.05, choose(packetCols), { top: 0.95 });
        }
      }
    } else {
      B(0, 1.0, -0.6, 2.06, 0.045, 0.18, '#7a6044');
      for (let k = 0; k < 4; k++) B(-0.72 + k * 0.48, 1.16, -0.5, 0.36, 0.3, 0.05, choose(packetCols), { top: 0.95 });
    }

    // ---- frame posts (bamboo) + optional side tarp ----------------------------------------------
    for (const px of [-1.06, 1.06]) for (const pz of [0.72, -0.72]) B(px, 1.28, pz, 0.075, 2.56, 0.075, '#b08f5a', { top: 1.05 });
    if (full && R() < 0.45) {
      const sx = R() < 0.5 ? -1.08 : 1.08;
      B(sx, 1.36, -0.02, 0.035, 1.5, 1.3, pal2[0], { top: 0.95, back: 0.8 });
    }

    // ---- striped tin / tarpaulin awning sloping toward the street -----------------------------
    const stripes = 6, x0a = -1.3, x0b = 1.3;
    for (let i = 0; i < stripes; i++) {
      const xa = x0a + (i / stripes) * (x0b - x0a), xb = x0a + ((i + 1) / stripes) * (x0b - x0a);
      const a = W(xa, -0.86), b = W(xb, -0.86), c = W(xb, 1.16), d = W(xa, 1.16);
      const cc = col(i % 2 ? pal[1] : pal[0]);
      const n = [Math.sin(yaw) * 0.5, 0.86, Math.cos(yaw) * 0.5];
      plain.quad([a[0], 2.56, a[1]], [d[0], 2.14, d[1]], [c[0], 2.14, c[1]], [b[0], 2.56, b[1]], n, [0, 0, 0, 1, 1, 1, 1, 0], [...cc, ...cc, ...cc, ...cc]);
    }
    B(0, 2.55, -0.86, 2.62, 0.07, 0.09, '#5a4a38');
    // front valance: alternating scalloped flaps
    if (full) {
      for (let i = 0; i < 8; i++) {
        const fx = x0a + (i + 0.5) / 8 * (x0b - x0a);
        B(fx, 2.07 - (i % 2 ? 0.0 : 0.035), 1.15, 0.315, 0.16, 0.025, i % 2 ? pal[1] : pal[0], { top: 0.95, back: 0.8 });
      }
    } else {
      B(0, 2.05, 1.15, 2.6, 0.17, 0.025, pal[0], { top: 0.95, back: 0.8 });
    }

    // ---- signboard: framed, tilted slightly down toward the buyer ------------------------------
    const uv = atlas.cellUV(signIdx);
    const sBL = W(-1.12, 0.9), sBR = W(1.12, 0.9), sTR = W(1.12, 0.7), sTL = W(-1.12, 0.7);
    const sn = [Math.sin(yaw) * 0.94, 0.34, Math.cos(yaw) * 0.94];
    signB.quad([sBL[0], 2.3, sBL[1]], [sBR[0], 2.3, sBR[1]], [sTR[0], 2.96, sTR[1]], [sTL[0], 2.96, sTL[1]], sn,
      [uv[0], uv[1], uv[2], uv[1], uv[2], uv[3], uv[0], uv[3]], [...white, ...white, ...white, ...white]);
    const bk = col('#221e1a');
    const sBLb = W(-1.12, 0.865), sBRb = W(1.12, 0.865), sTRb = W(1.12, 0.665), sTLb = W(-1.12, 0.665);
    signB.quad([sBRb[0], 2.3, sBRb[1]], [sBLb[0], 2.3, sBLb[1]], [sTLb[0], 2.96, sTLb[1]], [sTRb[0], 2.96, sTRb[1]], [-sn[0], -0.34, -sn[2]],
      [uv[0], uv[1], uv[2], uv[1], uv[2], uv[3], uv[0], uv[3]], [...white, ...white, ...white, ...white]);

    // ---- rear of the stall: corrugated back sheet + a pasted Bihar poster so backs are not blank walls
    B(0, 1.28, -0.79, 2.3, 2.5, 0.04, choose(['#7c7468', '#6f7d86', '#8a7a62', '#5f7a6a']), { top: 0.96, back: 0.85 });
    if (full) for (let k = 0; k < 6; k++) B(-0.95 + k * 0.38, 1.28, -0.805, 0.03, 2.46, 0.025, '#57514a', { top: 0.8 });
    if (R() < 0.7) {
      const uvp = posterAtlas.cellUV(Math.floor(R() * POSTER_DEFS.length));
      const bpL = W(0.86, -0.84), bpR = W(-0.86, -0.84);
      const bpn = [-Math.sin(yaw), 0, -Math.cos(yaw)];
      posterB.quad([bpL[0], 0.8, bpL[1]], [bpR[0], 0.8, bpR[1]], [bpR[0], 2.62, bpR[1]], [bpL[0], 2.62, bpL[1]], bpn,
        [uvp[0], uvp[1], uvp[2], uvp[1], uvp[2], uvp[3], uvp[0], uvp[3]], [...white, ...white, ...white, ...white]);
    }

    // ---- hanging bulbs + snack sachet strips under the awning ----------------------------------
    for (const bx of [-0.82, 0.82]) {
      B(bx, 2.12, 0.98, 0.02, 0.16, 0.02, '#2a2622');
      const bp = W(bx, 0.98);
      bulbPos.push(bp[0], 2.0, bp[1]);
    }
    if (full && R() < 0.55) {
      for (let s = 0; s < 3; s++) {
        const sx = -0.5 + s * 0.5 + (R() - 0.5) * 0.08, topY = 2.1;
        B(sx, topY - 0.22, 1.02, 0.2, 0.44, 0.02, choose(packetCols), { top: 0.95 });
        B(sx, topY - 0.52, 1.02, 0.18, 0.16, 0.025, choose(packetCols), { top: 0.95 });
      }
    }

    // ---- crates / sacks stacked beside the stall ------------------------------------------------
    if (full) {
      B(1.3, 0.24, 0.12, 0.52, 0.48, 0.62, choose(['#9c6b3f', '#2b8a3e', '#c92a2a', '#3b5bdb', '#b08968']));
      if (R() < 0.68) B(1.33, 0.64, 0.08, 0.44, 0.32, 0.52, choose(['#e8590c', '#f1f3f5', '#fcc419', '#2b8a3e']));
      if (R() < 0.45) B(-1.32, 0.3, 0.15, 0.46, 0.56, 0.58, choose(['#d8c59c', '#c9a96b', '#b08968']), { top: 1.04 });
    }

    // ---- type-specific goods on the counter / front ---------------------------------------------
    const T = signIdx;
    const gy = 0.9; // counter surface
    if (!full) {
      // compact but type-coloured goods so distant stalls still read as shops
      B(0, gy + 0.09, 0.34, 1.5, 0.18, 0.36, pal[4], { top: 1.03 });
      B(-0.52, gy + 0.22, 0.34, 0.36, 0.18, 0.3, choose(goods));
      B(0.48, gy + 0.2, 0.34, 0.34, 0.2, 0.3, choose(goods));
    } else if (T === 0) { // chai & samosa
      B(-0.62, gy + 0.11, 0.34, 0.4, 0.22, 0.4, '#33363a');
      B(-0.62, gy + 0.3, 0.34, 0.22, 0.2, 0.22, '#c4c9ce', { top: 1.15 });
      B(-0.62, gy + 0.43, 0.34, 0.1, 0.06, 0.1, '#8f969c');
      for (let k = 0; k < 6; k++) B(-0.15 + (k % 2) * 0.16, gy + 0.05 + Math.floor(k / 2) * 0.06, 0.36 + (k % 2) * 0.05, 0.16, 0.08, 0.13, '#e0a040');
      B(0.5, gy + 0.03, 0.42, 0.5, 0.05, 0.3, '#b9c0c6');
      for (let k = 0; k < 4; k++) B(0.28 + k * 0.13, gy + 0.09, 0.5, 0.075, 0.11, 0.075, '#d7dce0');
      B(0.68, gy + 0.12, 0.28, 0.22, 0.22, 0.22, '#d9d2c0', { top: 1.05 });
    } else if (T === 1) { // litti chokha
      B(-0.55, gy + 0.1, 0.34, 0.52, 0.2, 0.44, '#a85b34');
      for (let k = 0; k < 5; k++) B(-0.74 + k * 0.1, gy + 0.24 + (k % 2) * 0.03, 0.32 + (k % 2) * 0.14, 0.11, 0.09, 0.11, '#c98a44');
      B(0.35, gy + 0.03, 0.38, 0.5, 0.05, 0.32, '#c3c9ce');
      B(0.35, gy + 0.12, 0.38, 0.24, 0.12, 0.18, '#3f8a3a');
      B(0.7, gy + 0.11, 0.3, 0.26, 0.2, 0.26, '#5a3a1a', { top: 1.05 });
      B(0.1, gy + 0.12, 0.25, 0.5, 0.22, 0.02, '#e8e2d4', { top: 0.95 });
    } else if (T === 2) { // pan bhandar
      for (let k = 0; k < 5; k++) B(-0.62 + k * 0.3, gy + 0.09, 0.3, 0.24, 0.16, 0.28, k % 2 ? '#2f8f3a' : '#1f7a2c', { top: 1.05 });
      for (let k = 0; k < 3; k++) B(-0.4 + k * 0.4, 1.86, 0.98, 0.16, 0.46, 0.02, ['#1f7a2c', '#f1f3f5', '#c92a2a'][k]);
      for (let k = 0; k < 3; k++) B(0.25 + k * 0.22, gy + 0.17, 0.42, 0.14, 0.28, 0.14, ['#e64980', '#fcc419', '#1c7ed6'][k], { top: 1.1 });
    } else if (T === 3) { // kirana
      for (let k = 0; k < 3; k++) B(-0.66 + k * 0.34, gy + 0.18, 0.36, 0.26, 0.34, 0.26, ['#d8c59c', '#c9a96b', '#b08968'][k], { top: 1.04 });
      for (let k = 0; k < 4; k++) B(0.28 + k * 0.18, gy + 0.1, 0.3 + (k % 2) * 0.14, 0.15, 0.16, 0.15, goods[k]);
      B(1.3, 0.78, 0.1, 0.44, 0.76, 0.56, '#d8c59c', { top: 1.04 });
      B(-1.3, 0.24, 0.25, 0.44, 0.46, 0.56, '#b08968');
    } else if (T === 4) { // sweets
      for (let t = 0; t < 2; t++) {
        B(-0.42 + t * 0.84, gy + 0.03, 0.36, 0.74, 0.05, 0.46, '#c3c9ce');
        for (let k = 0; k < 6; k++) B(-0.72 + t * 0.84 + k * 0.12, gy + 0.1, 0.3 + (k % 2) * 0.14, 0.1, 0.09, 0.1, ['#f08c00', '#2f9e44', '#e64980', '#fcc419', '#f1f3f5', '#9c5a2a'][k]);
      }
      B(0.72, gy + 0.14, 0.35, 0.3, 0.26, 0.3, '#d9d2c0', { top: 1.08 });
    } else if (T === 5) { // mobile recharge
      for (let s = 0; s < 5; s++) for (let k = 0; k < 3; k++) B(-0.62 + s * 0.3, 1.86 - k * 0.26, 0.99, 0.2, 0.22, 0.02, goods[(s + k) % goods.length], { top: 0.95 });
      B(0.55, gy + 0.12, 0.34, 0.42, 0.22, 0.3, '#1f2933', { top: 1.05 });
      B(-0.45, gy + 0.16, 0.36, 0.3, 0.3, 0.26, '#2f5d9e');
    } else if (T === 6 || T === 13) { // vegetables / fruits
      const cols6 = T === 6 ? ['#c92a2a', '#5f3dc4', '#2f9e44', '#f08c00', '#fcc419', '#e64980'] : ['#fcc419', '#f08c00', '#2f9e44', '#c92a2a', '#ffe066', '#8a5a2b'];
      for (let k = 0; k < 4; k++) {
        const cx6 = -0.78 + k * 0.52;
        B(cx6, 0.72, 0.62, 0.46, 0.24, 0.4, '#a9763f', { top: 1.05 });
        B(cx6 - 0.1, 0.88, 0.62, 0.2, 0.12, 0.3, cols6[k * 2 % cols6.length]);
        B(cx6 + 0.1, 0.89, 0.62, 0.2, 0.14, 0.3, cols6[(k * 2 + 1) % cols6.length]);
      }
      for (let k = 0; k < 3; k++) B(-0.5 + k * 0.48, gy + 0.09, 0.3, 0.24, 0.14, 0.24, cols6[(k + 3) % cols6.length], { top: 1.05 });
      B(0.72, gy + 0.15, 0.28, 0.16, 0.3, 0.16, '#4a5560'); B(0.72, gy + 0.33, 0.36, 0.26, 0.05, 0.22, '#b9c0c6');
    } else if (T === 7) { // sarees & cloth
      for (let k = 0; k < 4; k++) {
        const sc = ['#d6336c', '#0c8599', '#e67700', '#7048e8'][k];
        B(-0.72 + k * 0.48, 1.62, 0.96, 0.38, 0.78, 0.025, sc, { top: 0.95 });
        B(-0.72 + k * 0.48, 1.25, 0.975, 0.38, 0.07, 0.028, '#fcc419');
      }
      for (let k = 0; k < 4; k++) B(-0.7 + k * 0.46, gy + 0.07 + (k % 2) * 0.02, 0.34, 0.34, 0.13, 0.28, ['#e64980', '#20c997', '#fab005', '#7950f2'][k]);
    } else if (T === 8 || T === 15) { // tyre puncture / auto spares
      for (let k = 0; k < 3; k++) B(-0.6, 0.3 + k * 0.17, 0.86, 0.6, 0.16, 0.5, '#1b1d20', { top: 1.15 });
      B(0.35, gy + 0.11, 0.32, 0.5, 0.2, 0.32, '#424a52');
      B(0.55, 1.72, 0.97, 0.34, 0.54, 0.02, '#1b1d20'); B(0.55, 1.72, 0.99, 0.16, 0.16, 0.02, '#b9c0c6');
      B(0.75, gy + 0.08, 0.42, 0.3, 0.14, 0.24, '#c92a2a');
    } else if (T === 9) { // stationery & xerox
      const st = ['#1c7ed6', '#e64980', '#2f9e44', '#f08c00', '#5f3dc4'];
      for (let k = 0; k < 5; k++) B(-0.72 + k * 0.26, gy + 0.045 + (k % 2) * 0.085, 0.36, 0.22, 0.04, 0.3, st[k]);
      B(0.5, gy + 0.19, 0.34, 0.6, 0.38, 0.44, '#d9dde0', { top: 1.08 }); B(0.5, gy + 0.4, 0.34, 0.56, 0.04, 0.32, '#2b3138');
      B(0.5, gy + 0.13, 0.57, 0.4, 0.03, 0.02, '#2b3138');
    } else if (T === 10) { // lassi & dahi
      for (let k = 0; k < 4; k++) {
        B(-0.66 + k * 0.34, gy + 0.16, 0.34, 0.26, 0.3, 0.26, '#9c6644', { top: 1.08 });
        B(-0.66 + k * 0.34, gy + 0.34, 0.34, 0.2, 0.06, 0.2, '#e9e2d0');
      }
      B(0.7, gy + 0.12, 0.36, 0.3, 0.22, 0.3, '#c3c9ce');
    } else if (T === 11) { // chaat bhandar
      B(-0.42, gy + 0.03, 0.36, 0.76, 0.05, 0.42, '#c3c9ce');
      for (let k = 0; k < 6; k++) B(-0.72 + k * 0.12, gy + 0.11, 0.3 + (k % 2) * 0.14, 0.1, 0.09, 0.1, ['#f08c00', '#c92a2a', '#2f9e44', '#fcc419', '#e8e2d4', '#8a5a2b'][k]);
      B(0.52, gy + 0.1, 0.36, 0.46, 0.18, 0.34, '#4a5560');
      for (let k = 0; k < 4; k++) B(0.36 + k * 0.11, gy + 0.22, 0.36, 0.08, 0.1, 0.08, ['#e8590c', '#c92a2a', '#2f9e44', '#fcc419'][k]);
    } else if (T === 12) { // bhojanalay
      B(-0.5, gy + 0.08, 0.34, 0.56, 0.14, 0.44, '#2f3337');
      B(-0.5, gy + 0.16, 0.34, 0.3, 0.05, 0.3, '#e0b05a');
      for (let k = 0; k < 4; k++) B(0.25 + k * 0.14, gy + 0.16, 0.34, 0.11, 0.16, 0.11, '#c3c9ce');
      B(0.7, gy + 0.2, 0.3, 0.32, 0.34, 0.3, '#8d9196', { top: 1.08 });
    } else if (T === 16) { // medical store
      for (let k = 0; k < 3; k++) B(-0.42 + k * 0.42, gy + 0.1, 0.34, 0.34, 0.18, 0.28, ['#f1f3f5', '#e8f0f5', '#fff5f5'][k]);
      B(0.62, gy + 0.2, 0.34, 0.4, 0.4, 0.3, '#f1f3f5'); B(0.62, gy + 0.24, 0.495, 0.18, 0.05, 0.02, '#c92a2a'); B(0.62, gy + 0.26, 0.495, 0.05, 0.14, 0.02, '#c92a2a');
    } else { // eggs & chicken
      for (let k = 0; k < 3; k++) B(-0.62, 0.16 + k * 0.16, 0.82, 0.56, 0.14, 0.44, '#b0a48f');
      for (let k = 0; k < 6; k++) B(-0.84 + (k % 3) * 0.18, 0.26 + Math.floor(k / 3) * 0.16, 0.86 + (k % 2) * 0.1, 0.11, 0.09, 0.11, '#f1e3c8');
      B(0.62, 1.36, 0.42, 0.7, 0.6, 0.5, '#5a626a'); B(0.62, 1.66, 0.42, 0.74, 0.05, 0.54, '#3b4148');
      for (let k = 0; k < 3; k++) B(0.44 + k * 0.18, 1.18, 0.52, 0.1, 0.22, 0.12, ['#f1f3f5', '#c98a44', '#f1f3f5'][k]);
    }

    // small parasol beside some stalls for shade
    if (full && R() < 0.3) {
      const ux = -1.42, uz = 0.35, rim = 0.82, apexY = 2.34, rimY = 1.98;
      B(ux, 1.1, uz, 0.05, 2.2, 0.05, '#4a4e54');
      const up = W(ux, uz);
      const cols2 = [pal2[0], pal2[1]];
      for (let k = 0; k < 8; k++) {
        const a0 = (k / 8) * Math.PI * 2, a1 = ((k + 1) / 8) * Math.PI * 2;
        const p0 = [up[0] + Math.cos(a0) * rim, rimY, up[1] + Math.sin(a0) * rim];
        const p1 = [up[0] + Math.cos(a1) * rim, rimY, up[1] + Math.sin(a1) * rim];
        const cc = col(cols2[k % 2]);
        plain.tri([up[0], apexY, up[1]], p1, p0, [0, 1, 0], [0, 0, 0, 1, 1, 1], [...cc, ...cc, ...cc]);
      }
    }
  }

  // ---- stall rows: tidy kerbside bazaar rows, one side per busy street, even spacing -------------
  // Every stall in a row sits at the same offset from the kerb and squarely faces the road,
  // so the bazaar reads as organisedPatna street life instead of scattered boxes.
  const stallSpots = [];
  const shadowItems = [];   // soft blob shadows (stalls, parked vehicles, crowd, cattle)
  const stallSide = new Map();   // roadWay index -> chosen side (+1/-1)
  const nearStall = (x, z, d) => { for (const s of stallSpots) { if (Math.abs(s[0] - x) < d && Math.abs(s[1] - z) < d && Math.hypot(s[0] - x, s[1] - z) < d) return true; } return false; };
  {
    const classes = new Set(['primary', 'secondary', 'tertiary', 'residential', 'unclassified', 'living_street']);
    const ways = geo.roadWays.filter((w) => classes.has(w.c) && w.len >= 26 && w.len <= 2200);
    const rows = [];
    ways.forEach((w) => {
      const width = ROAD_W[w.c] || 6.4;
      const mid = pointAtDistance(w.p, w.len / 2);
      if (!mid || !isFinite(mid.x)) return;
      const txm = Math.sin(mid.angle), tzm = Math.cos(mid.angle), nxm = tzm, nzm = -txm;
      const probe = width / 2 + 3.4;
      const wA = hotWeight(mid.x + nxm * probe, mid.z + nzm * probe), wB = hotWeight(mid.x - nxm * probe, mid.z - nzm * probe);
      const hw = Math.max(wA, wB, hotWeight(mid.x, mid.z) * 0.9);
      if (hw < 0.34) return;
      const sd = wA >= wB ? 1 : -1;
      stallSide.set(w, sd);
      const spacing = 5.85;
      const start = 9 + (w.len % 4);          // whole-metre start => rows line up predictably
      const slots = [];
      for (let d = start; d <= w.len - 9; d += spacing) {
        const pt = pointAtDistance(w.p, d);
        if (!pt || !isFinite(pt.x)) continue;
        const tx = Math.sin(pt.angle), tz = Math.cos(pt.angle), nx = tz, nz = -tx;
        const off = width / 2 + 2.45;
        slots.push({
          x: pt.x + nx * sd * off, z: pt.z + nz * sd * off,
          yaw: Math.atan2(-nx * sd, -nz * sd), pri: hotWeight(pt.x, pt.z), sign: Math.floor(R() * SIGN_DEFS.length),
        });
      }
      if (slots.length) rows.push({ pri: hw * Math.min(1, slots.length / 5), slots });
    });
    rows.sort((a, b) => b.pri - a.pri);
    let total = 0;
    for (const row of rows) {
      if (total >= 330) break;
      let placedInRow = 0;
      for (const c of row.slots) {
        if (total >= 330) break;
        if (row.slots.length > 6 && placedInRow >= 22) break;
        if (geo.blocked(c.x, c.z, 1.15, true)) continue;
        if (keepClear(c.x, c.z, 0.2)) continue;
        if (nearStall(c.x, c.z, 4.4)) continue;
        // the whole stall footprint (awning overhang included) must stay off every carriageway
        let onRoad = geo.nearRoad(c.x, c.z, 1.75);
        for (const [fx, fz] of [[-1.35, 1.15], [1.35, 1.15], [1.35, -0.9], [-1.35, -0.9], [0, 1.15]]) {
          const o = rotXZ(fx, fz, c.yaw);
          if (geo.nearRoad(c.x + o[0], c.z + o[1], 0.32)) { onRoad = true; break; }
        }
        if (onRoad) continue;
        addStall(c.x, c.z, c.yaw, c.sign);
        stallSpots.push([c.x, c.z, c.yaw]);
        // solid stall body: player and vehicles collide with it
        for (const bx of [-0.6, 0.6]) { const o = rotXZ(bx, 0.1, c.yaw); geo.addBlocker(c.x + o[0], c.z + o[1], 0.74); }
        shadowItems.push({ x: c.x, z: c.z, rx: 1.95, rz: 1.45, rot: c.yaw });
        placedInRow++; total++;
      }
    }
    stats.stalls = stallSpots.length;
  }

  // ---- hoardings along bigger roads ------------------------------------------------------------
  {
    const classes = new Set(['trunk', 'primary', 'secondary', 'tertiary']);
    const ways = geo.roadWays.filter((w) => classes.has(w.c) && w.len >= 50 && w.len <= 3000);
    const cand = [];
    for (const w of ways) {
      const width = ROAD_W[w.c] || 9;
      const spacing = 72;
      const n = Math.min(40, Math.floor(w.len / spacing));
      for (let i = 0; i < n; i++) {
        const pt = pointAtDistance(w.p, (i + 0.3 + R() * 0.4) * spacing);
        if (!pt || !isFinite(pt.x)) continue;
        const pri = hotWeight(pt.x, pt.z) * (0.5 + 0.5 * R());
        if (pri < 0.22) continue;
        const tx = Math.sin(pt.angle), tz = Math.cos(pt.angle), nx = tz, nz = -tx;
        const side = R() < 0.5 ? 1 : -1;
        const off = width / 2 + 3.4;
        cand.push({ x: pt.x + nx * side * off, z: pt.z + nz * side * off, yaw: Math.atan2(-nx * side, -nz * side), pri, sign: Math.floor(R() * POSTER_DEFS.length) });
      }
    }
    cand.sort((a, b) => b.pri - a.pri);
    const spots = [];
    for (const c of cand) {
      if (spots.length >= 90) break;
      if (geo.blocked(c.x, c.z, 2.2, true)) continue;
      if (keepClear(c.x, c.z, 1.4)) continue;
      if (spots.some((s) => Math.hypot(s[0] - c.x, s[1] - c.z) < 28)) continue;
      if (stallSpots.some((s) => Math.hypot(s[0] - c.x, s[1] - c.z) < 5.4)) continue;
      // board is 7 m wide along the kerb: keep both ends and the posts clear of all carriageways
      const yaw = c.yaw;
      const W = (lx, lz) => { const o = rotXZ(lx, lz, yaw); return [c.x + o[0], c.z + o[1]]; };
      let onRoad = geo.nearRoad(c.x, c.z, 0.55);
      for (const lx of [-3.5, -1.6, 0, 1.6, 3.5]) { const p = W(lx, 0.1); if (geo.nearRoad(p[0], p[1], 0.5)) { onRoad = true; break; } }
      if (onRoad) continue;
      for (const px of [-2.5, 2.5]) {
        const p = W(px, -0.06);
        plain.box(p[0], 2.75, p[1], 0.22, 5.5, 0.22, yaw, '#4b5158');
        plain.box(p[0], 0.18, p[1], 0.62, 0.36, 0.62, yaw, '#8b8f93', { top: 0.95 });
        geo.addBlocker(p[0], p[1], 0.34);
      }
      // horizontal support rails behind the poster
      for (const ry of [4.35, 6.05]) { const p = W(0, -0.02); plain.box(p[0], ry, p[1], 5.4, 0.1, 0.12, yaw, '#5d646b'); }
      const uv = posterAtlas.cellUV(c.sign);
      const y0 = 4.1, y1 = 6.3, hw = 3.4;
      const bl = W(-hw, 0.11), br = W(hw, 0.11);
      const sn = [Math.sin(yaw), 0, Math.cos(yaw)];
      posterB.quad([bl[0], y0, bl[1]], [br[0], y0, br[1]], [br[0], y1, br[1]], [bl[0], y1, bl[1]], sn,
        [uv[0], uv[1], uv[2], uv[1], uv[2], uv[3], uv[0], uv[3]], [...white, ...white, ...white, ...white]);
      // back face carries a second poster (readable from behind) instead of a flat black board
      const uvb = posterAtlas.cellUV((c.sign + 5) % POSTER_DEFS.length);
      const bbl = W(-hw, 0.05), bbr = W(hw, 0.05);
      posterB.quad([bbr[0], y0, bbr[1]], [bbl[0], y0, bbl[1]], [bbl[0], y1, bbl[1]], [bbr[0], y1, bbr[1]], [-sn[0], 0, -sn[2]],
        [uvb[0], uvb[1], uvb[2], uvb[1], uvb[2], uvb[3], uvb[0], uvb[3]], [...white, ...white, ...white, ...white]);
      // a smaller notice board hung under one end of the frame (another poster cell)
      const u2 = posterAtlas.cellUV((c.sign + 3) % POSTER_DEFS.length);
      const nbl = W(hw - 1.35, 0.14), nbr = W(hw - 0.05, 0.14);
      posterB.quad([nbl[0], 2.9, nbl[1]], [nbr[0], 2.9, nbr[1]], [nbr[0], 3.55, nbr[1]], [nbl[0], 3.55, nbl[1]], sn,
        [u2[0], u2[1], u2[2], u2[1], u2[2], u2[3], u2[0], u2[3]], [...white, ...white, ...white, ...white]);
      spots.push([c.x, c.z]);
    }
    stats.hoardings = spots.length;
  }

  // ---- utility poles + wires + pole transformers (Bihar electricity board style) ----------------
  const wirePos = [], poleSpots = [], transformerSpots = [];
  {
    const classes = new Set(['residential', 'unclassified', 'tertiary', 'secondary']);
    const ways = geo.roadWays.filter((w) => classes.has(w.c) && w.len >= 26 && w.len <= 900 && hotWeight(pointAtDistance(w.p, w.len / 2).x, pointAtDistance(w.p, w.len / 2).z) > 0.36).sort((a, b) => b.len - a.len);
    let poles = 0, transformers = 0;
    const pushWire = (ax, ay, az, bx, by, bz, ox, oz, oy, sag, segs = 3) => {
      const dx = bx - ax, dz = bz - az;
      let px = ax + ox, py = ay + oy, pz = az + oz;
      for (let s = 1; s <= segs; s++) {
        const t = s / segs;
        const nx2 = ax + dx * t + ox, nz2 = az + dz * t + oz, ny2 = ay + oy - Math.sin(t * Math.PI) * sag;
        wirePos.push(px, py, pz, nx2, ny2, nz2);
        px = nx2; py = ny2; pz = nz2;
      }
    };
    for (const w of ways) {
      if (poles >= 520) break;
      const width = ROAD_W[w.c] || 6.4;
      const spacing = 32;
      const n = Math.floor(w.len / spacing);
      if (n < 2) continue;
      const side = R() < 0.5 ? 1 : -1;
      let last = null;
      for (let i = 0; i < n; i++) {
        const pt = pointAtDistance(w.p, (i + 0.4) * spacing);
        if (!pt || !isFinite(pt.x)) { last = null; continue; }
        const tx = Math.sin(pt.angle), tz = Math.cos(pt.angle), nx = tz, nz = -tx;
        const x = pt.x + nx * side * (width / 2 + 0.72), z = pt.z + nz * side * (width / 2 + 0.72);
        if (geo.blocked(x, z, 0.25, true) || keepClear(x, z, 0.2) || geo.nearRoad(x, z, 0.2) || stallSpots.some((s) => Math.hypot(s[0] - x, s[1] - z) < 1.8)) { last = null; continue; }
        const yaw = Math.atan2(-nx * side, -nz * side);
        const steel = R() < 0.35;
        // pole shaft (concrete / steel), plinth collar, two cross-arms
        plain.box(x, 3.5, z, 0.17, 7.0, 0.17, yaw, steel ? '#5a5f66' : '#8e8b84', { top: 1.03, noBottom: true });
        plain.box(x, 0.28, z, 0.34, 0.56, 0.34, yaw, '#a7a39b', { top: 1.05 });
        plain.box(x, 6.55, z, 1.55, 0.09, 0.09, yaw + Math.PI / 2, '#3d3a36', { noBottom: true });
        plain.box(x, 5.85, z, 1.02, 0.08, 0.08, yaw + Math.PI / 2, '#3d3a36', { noBottom: true });
        // porcelain insulators on both cross-arms
        for (const [ix, iy] of [[-0.66, 6.66], [0.66, 6.66], [0, 6.78], [-0.42, 5.95], [0.42, 5.95]]) {
          const o = rotXZ(ix, 0, yaw + Math.PI / 2);
          plain.box(x + o[0], iy, z + o[1], 0.08, 0.18, 0.08, yaw, '#e4e0d2', { top: 1.02 });
        }
        // AE meter box / junction box on the shaft
        if (R() < 0.45) {
          const o = rotXZ(0.16, 0.1, yaw);
          plain.box(x + o[0], 2.1 + R() * 0.7, z + o[1], 0.34, 0.44, 0.2, yaw, R() < 0.5 ? '#4f6b80' : '#6b6f72', { top: 1.05 });
          plain.box(x + o[0], 2.36, z + o[1], 0.24, 0.1, 0.02, yaw, '#d9e1e6');
        }
        const top = [x, 6.78, z];
        if (last) {
          const dx = top[0] - last[0], dz = top[2] - last[2], len = Math.hypot(dx, dz);
          if (len < 48) {
            // three phase conductors + one lower LT line, each with its own sag (offsets span the cross-arm)
            const fx = Math.sin(yaw), fz = Math.cos(yaw);
            pushWire(last[0], last[1], last[2], top[0], last[1], top[2], -0.66 * fx, -0.66 * fz, 0.02, 0.58, 3);
            pushWire(last[0], last[1], last[2], top[0], last[1], top[2], 0.66 * fx, 0.66 * fz, 0.02, 0.66, 3);
            pushWire(last[0], last[1], last[2], top[0], last[1], top[2], 0, 0, 0.04, 0.74, 3);
            pushWire(last[0], 5.88, last[2], top[0], 5.88, top[2], 0, 0, 0, 0.5, 3);
          }
        }
        // pole-mounted distribution transformer beside some poles near busy bazaars
        if (poles % 4 === 2 && transformers < 46 && hotWeight(pt.x, pt.z) > 0.5) {
          const bx = x + nx * side * 1.15, bz = z + nz * side * 1.15;
          const Wt = (lx, lz) => { const o = rotXZ(lx, lz, yaw); return [bx + o[0], bz + o[1]]; };
          const Bt = (lx, ly, lz, sx, sy, sz, color, o) => { const p = Wt(lx, lz); plain.box(p[0], ly, p[1], sx, sy, sz, yaw, color, o); };
          if (!geo.nearRoad(bx, bz, 0.55) && !geo.blocked(bx, bz, 0.75, true) && !keepClear(bx, bz, 0.3) && !stallSpots.some((s) => Math.hypot(s[0] - bx, s[1] - bz) < 2.6) && !geo.nearRoad(bx + nx * side, bz + nz * side, 0.3)) {
            Bt(0, 0.2, 0, 1.34, 0.4, 1.05, '#9a968d', { top: 1.04 });
            Bt(0, 0.9, 0, 0.96, 1.0, 0.78, '#3c6d58', { top: 1.06 });
            Bt(0, 1.44, 0, 1.04, 0.08, 0.86, '#2f5546', { top: 1.04 });
            for (const fz of [-0.28, 0.28]) for (const fx of [-0.56, 0.56]) Bt(fx, 0.92, fz, 0.07, 0.72, 0.3, '#33584a', { top: 1.02 });
            for (const bxx of [-0.3, 0, 0.3]) Bt(bxx, 1.6, 0.12, 0.09, 0.26, 0.09, '#e6e1d2', { top: 1.05 });
            Bt(0.26, 1.02, 0.404, 0.3, 0.24, 0.02, '#f2c230'); // yellow danger plate facing the road
            Bt(0.26, 1.03, 0.418, 0.16, 0.5, 0.02, '#1f1f1f'); // (crossed-out HV mark strip)
            plain.box(x + rotXZ(0, 0.86, yaw)[0], 5.4, z + rotXZ(0, 0.86, yaw)[1], 0.07, 0.07, 1.4, yaw, '#3d3a36'); // jumper arm
            const bxw = Wt(0, 0.12);
            pushWire(x, 5.9, z, bxw[0], 1.72, bxw[1], 0, 0, 0, 0.36, 3);
            pushWire(x, 5.86, z, bxw[0], 1.72, bxw[1], 0.22 * tx, 0.22 * tz, 0, 0.42, 3);
            geo.addBlocker(bx, bz, 0.82);
            transformerSpots.push([bx, bz]);
            shadowItems.push({ x: bx, z: bz, rx: 1.15, rz: 1.0, rot: yaw });
            transformers++;
          }
        }
        // service drop wire to a nearby stall from the lower cross-arm
        const ns = stallSpots.find((s) => Math.hypot(s[0] - x, s[1] - z) < 13);
        if (ns) pushWire(x, 5.86, z, ns[0], 2.42, ns[1], 0, 0, 0, 0.28, 2);
        geo.addBlocker(x, z, 0.24);
        poleSpots.push([x, z]);
        last = top; poles++;
        if (poles >= 520) break;
      }
    }
    stats.poles = poles; stats.transformers = transformers;
  }

  // ---- parked vehicles (instanced low-poly models) ----------------------------------------------
  // Parked in a neat line along the kerb lane (inside the asphalt edge), parallel to the road.
  const parked = [];   // { type, variant, x, z, heading }
  {
    const classes = new Set(['trunk', 'primary', 'secondary', 'tertiary', 'residential', 'unclassified']);
    const ways = geo.roadWays.filter((w) => classes.has(w.c) && w.len >= 30 && w.len <= 2200);
    const rows = [];
    ways.forEach((w) => {
      const width = ROAD_W[w.c] || 6.4;
      const mid = pointAtDistance(w.p, w.len / 2);
      if (!mid || !isFinite(mid.x)) return;
      const hw = hotWeight(mid.x, mid.z);
      if (hw < 0.36) return;
      // opposite kerb from the stalls (or the busier side if the street has no stall row)
      const ss = stallSide.get(w);
      const sd = ss ? -ss : 1;
      const spacing = 7.4;
      const start = 12 + (w.len % 5) * 0.5;
      const slots = [];
      for (let d = start; d <= w.len - 10; d += spacing) {
        const pt = pointAtDistance(w.p, d);
        if (!pt || !isFinite(pt.x)) continue;
        const tx = Math.sin(pt.angle), tz = Math.cos(pt.angle), nx = tz, nz = -tx;
        const roll = R();
        let type, variant = 0, len = 2.4, rad = 1.0, off = 0.95;
        if (roll < 0.24) { type = 'auto'; variant = R() < 0.7 ? 0 : 1; len = 2.6; rad = 1.15; off = 0.95; }
        else if (roll < 0.42) { type = 'erickshaw'; variant = R() < 0.6 ? 0 : 1; len = 2.5; rad = 1.0; off = 0.95; }
        else if (roll < 0.54) { type = 'rickshaw'; len = 2.3; rad = 0.9; off = 0.9; }
        else if (roll < 0.68) { type = 'bike'; variant = R() < 0.5 ? 0 : 1; len = 2.0; rad = 0.8; off = 0.7; }
        else if (roll < 0.80) { type = 'scooter'; variant = R() < 0.6 ? 0 : 1; len = 1.9; rad = 0.8; off = 0.7; }
        else { type = 'car'; variant = Math.floor(R() * 2); len = 3.9; rad = 1.35; off = 1.05; }
        const off2 = width / 2 - off - 0.18;    // inside the carriageway edge, hugging the kerb
        slots.push({
          x: pt.x + nx * sd * off2, z: pt.z + nz * sd * off2, tx, tz, side: sd, type, variant, len, rad,
          heading: Math.atan2(tx, tz) + (sd > 0 ? Math.PI : 0),
        });
      }
      if (slots.length) rows.push({ pri: hw * Math.min(1, slots.length / 6), slots });
    });
    rows.sort((a, b) => b.pri - a.pri);
    for (const row of rows) {
      if (parked.length >= 285) break;
      let inRow = 0;
      for (const c of row.slots) {
        if (parked.length >= 285) break;
        if (row.slots.length > 8 && inRow >= 10) break;
        if (R() < 0.22) { inRow = 0; continue; }      // natural gaps in the line
        if (geo.blocked(c.x, c.z, c.rad * 0.8, true)) { inRow = 0; continue; }
        if (keepClear(c.x, c.z, 0.4)) { inRow = 0; continue; }
        if (stallSpots.some((s) => Math.hypot(s[0] - c.x, s[1] - c.z) < 3.2)) continue;
        if (parked.some((p) => Math.hypot(p.x - c.x, p.z - c.z) < 4.4)) continue;
        parked.push({ type: c.type, variant: c.variant, x: c.x, z: c.z, heading: c.heading, len: c.len, rad: c.rad });
        inRow++;
      }
    }
    // guaranteed small clusters near the hot anchors (chai stall corner, auto stand, showroom, maidan gate, ghats)
    const anchors = [
      [-575, -315, 'rickshaw', 0.9], [-640, -322, 'auto', 1.0], [-612, -316, 'bike', 0.85],
      [-1194, 1158, 'auto', 1.0], [-1228, 1132, 'erickshaw', 0.95], [-1218, 1120, 'auto', 1.0],
      [-2236, 870, 'auto', 0.95], [-2218, 884, 'erickshaw', 0.95], [7908, 1800, 'rickshaw', 0.9], [7916, 1786, 'auto', 1.0],
      [464, 1936, 'erickshaw', 0.95], [1344, 958, 'bike', 0.85], [796, -1120, 'erickshaw', 0.95], [-3620, -470, 'auto', 1.0],
      [-588, -318, 'auto', 1.0], [-905, -138, 'auto', 1.0], [8020, 1790, 'erickshaw', 0.95], [8090, 1770, 'rickshaw', 0.9],
      [-1500, 560, 'auto', 1.0], [-1210, 470, 'rickshaw', 0.9],
    ];
    for (const [ax, az, type, extra] of anchors) {
      const sp = roadsideSpot(geo, ax, az, extra);
      if (!sp) continue;
      const { x, z } = sp;
      if (geo.blocked(x, z, 1.0, true)) continue;
      if (keepClear(x, z, -0.5)) continue;
      if (parked.some((p) => Math.hypot(p.x - x, p.z - z) < 3.2)) continue;
      if (stallSpots.some((s) => Math.hypot(s[0] - x, s[1] - z) < 2.6)) continue;
      const variant = (type === 'auto' || type === 'erickshaw') && R() < 0.35 ? 1 : 0;
      parked.push({ type, variant, x, z, heading: sp.heading + (R() - 0.5) * 0.16, len: 2.5, rad: 1.0 });
    }
    for (const p of parked) shadowItems.push({ x: p.x, z: p.z, rx: p.type === 'car' ? 1.25 : 0.85, rz: (p.len || 2.4) * 0.62, rot: p.heading });
    stats.parked = parked.length;
  }

  // ---- crowd (bheed) + roadside animals: every figure is a handful of boxes merged into `plain` ----
  {
    const SK = ['#9a6742', '#b07a52', '#c79168', '#8a5a38', '#d3a27c', '#c08a60'];
    const OM = ['#3d7f8f', '#b5563c', '#4f7f4f', '#7a5a9a', '#c79a35', '#5b6f8a', '#d8d2c2', '#8b4a3d', '#2f5d7c', '#e8e2d4', '#c9643c', '#2f7a5a', '#e0b13a'];
    const OF = ['#c8433f', '#d98a2b', '#2f8f83', '#7b4fa0', '#d65a8a', '#3d6fb4', '#e0b13a', '#4f8a4f', '#b83a5e', '#e7c15a', '#2f6f8f', '#f0e4c8'];
    const PANTS = ['#2c2f3a', '#3a3f4a', '#4a4038', '#1f2430', '#5b544a', '#243a52'];
    const HR = ['#15120f', '#1c1714', '#241b16', '#2f2620'];
    const TURBAN = ['#e9d8a6', '#2f5d9e', '#d9622b', '#f0f0ea', '#1f1f24'];
    const DUPATTA = ['#f0c24a', '#e8613c', '#3fa7a0', '#e8e2d4', '#d65a8a', '#fff7ea'];
    const GAMCHA = ['#d9482b', '#2f8f83', '#e0b13a', '#f0ede4', '#1f6fa8'];
    const pick = (a) => a[Math.floor(R() * a.length)];
    const shadeHex = (hex, l) => { const c = new THREE.Color(hex); c.offsetHSL(0, 0, l); return '#' + c.getHexString(); };
    const lookFor = (kind) => {
      const female = kind === 'f' || kind === 'girl';
      const kid = kind === 'boy' || kind === 'girl';
      const turban = kind === 'sardar' ? pick(TURBAN) : null;
      const shirt = female ? pick(OF) : pick(OM);
      return {
        sc: kid ? 0.64 + R() * 0.1 : (female ? 0.93 + R() * 0.06 : 0.96 + R() * 0.08),
        female, kid, turban, shirt,
        pants: female ? shadeHex(shirt, -0.1) : pick(PANTS),
        skin: pick(SK), hair: pick(HR),
        dupatta: female ? pick(DUPATTA) : null,
        gamcha: (!female && !kid && R() < 0.34) ? pick(GAMCHA) : null,
        kidCap: kid && R() < 0.45 ? (R() < 0.5 ? '#e8e4d8' : '#2f5d9e') : null,
      };
    };
    function addPerson(x, z, h, lk) {
      const sc = lk.sc;
      const B = (lx, ly, lz, sx, sy, sz, color, o) => {
        const p = rotXZ(lx * sc, lz * sc, h);
        plain.box(x + p[0], ly * sc, z + p[1], sx * sc, sy * sc, sz * sc, h, color, o);
      };
      if (lk.female) {
        B(0, 0.47, 0, 0.44, 0.94, 0.32, lk.shirt, { top: 0.95, bottom: 0.86 });          // saree / salwar drape
        B(-0.19, 0.34, 0.03, 0.13, 0.66, 0.25, shadeHex(lk.shirt, -0.08));
        B(0.19, 0.34, 0.03, 0.13, 0.66, 0.25, shadeHex(lk.shirt, -0.08));
        if (lk.dupatta) { B(-0.13, 1.24, -0.15, 0.17, 0.52, 0.04, lk.dupatta); B(0, 1.45, 0, 0.32, 0.07, 0.28, lk.dupatta); }
      } else {
        B(-0.1, 0.42, 0, 0.165, 0.82, 0.19, lk.pants, { bottom: 0.8 });
        B(0.1, 0.42, 0, 0.165, 0.82, 0.19, lk.pants, { bottom: 0.8 });
        B(0, 0.9, 0, 0.37, 0.16, 0.23, lk.pants);
      }
      B(-0.1, 0.045, 0.05, 0.17, 0.09, 0.27, '#2a221c');
      B(0.1, 0.045, 0.05, 0.17, 0.09, 0.27, '#2a221c');
      B(0, 1.14, 0, 0.43, 0.5, 0.25, lk.shirt, { top: 1.05 });
      for (const s of [-1, 1]) {
        B(s * 0.27, 1.2, 0, 0.115, 0.32, 0.135, lk.shirt, { top: 1.05 });
        B(s * 0.27, 0.93, 0.02, 0.09, 0.24, 0.1, lk.skin);
        B(s * 0.27, 0.79, 0.04, 0.085, 0.09, 0.09, lk.skin);
      }
      B(0, 1.44, 0, 0.11, 0.1, 0.11, lk.skin);
      B(0, 1.61, 0.01, 0.25, 0.27, 0.25, lk.skin);
      B(-0.055, 1.64, 0.137, 0.03, 0.028, 0.02, '#1b1512');
      B(0.055, 1.64, 0.137, 0.03, 0.028, 0.02, '#1b1512');
      if (lk.turban) {
        B(0, 1.77, 0, 0.31, 0.16, 0.31, lk.turban, { top: 1.08 });
        B(0, 1.85, 0.02, 0.2, 0.07, 0.22, lk.turban);
      } else if (lk.kidCap) {
        B(0, 1.74, 0, 0.27, 0.09, 0.27, lk.kidCap);
        B(0, 1.71, 0.17, 0.24, 0.025, 0.12, '#1c1c1c');
      } else {
        B(0, 1.73, -0.015, 0.27, 0.1, 0.27, lk.hair);
        B(0, 1.61, -0.12, 0.26, 0.24, 0.07, lk.hair);
        if (lk.female) B(0, 1.5, -0.16, 0.12, 0.24, 0.09, lk.hair);
      }
      if (lk.gamcha) {
        B(-0.14, 1.54, 0, 0.17, 0.06, 0.27, lk.gamcha);
        B(-0.17, 1.24, -0.16, 0.15, 0.52, 0.035, lk.gamcha);
        B(-0.21, 1.3, 0.155, 0.13, 0.3, 0.03, lk.gamcha);
      }
    }
    const placed = [];
    let peopleCount = 0;
    const tryPerson = (x, z, heading, kind) => {
      if (peopleCount >= 350 || !isFinite(x) || !isFinite(z)) return false;
      if (geo.blocked(x, z, 0.3, true)) return false;
      if (KEEP_CLEAR.some((k) => Math.hypot(x - k[0], z - k[1]) < 1.8)) return false;
      if (placed.some((p) => Math.hypot(p[0] - x, p[1] - z) < 1.0)) return false;
      placed.push([x, z]);
      geo.addBlocker(x, z, 0.36); // street crowd figures are solid — no walking through people
      shadowItems.push({ x, z, rx: 0.46, rz: 0.5, rot: heading });
      let kd = kind;
      if (kind === 'sahib') kd = R() < 0.5 ? 'sardar' : (R() < 0.5 ? 'm' : 'f');
      else if (kind === 'kids') kd = R() < 0.7 ? (R() < 0.5 ? 'boy' : 'girl') : (R() < 0.5 ? 'm' : 'f');
      else { const r = R(); kd = r < 0.38 ? 'f' : r < 0.43 ? 'boy' : r < 0.48 ? 'girl' : 'm'; }
      addPerson(x, z, heading, lookFor(kd));
      peopleCount++;
      return true;
    };
    // customers standing at the front of street stalls
    for (const s of stallSpots) {
      const roll = R();
      if (roll > 0.56) continue;
      const fx = Math.sin(s[2]), fz = Math.cos(s[2]);
      const n = roll < 0.14 ? 2 : 1;
      for (let i = 0; i < n; i++) {
        const lat = (i === 0 ? 0 : (R() < 0.5 ? -1 : 1) * (0.6 + R() * 0.25)) + (R() - 0.5) * 0.3;
        const push = 1.3 + R() * 0.32 + i * 0.2;
        tryPerson(s[0] + fx * push + Math.cos(s[2]) * lat, s[1] + fz * push - Math.sin(s[2]) * lat, s[2] + Math.PI + (R() - 0.5) * 0.5, 'mix');
      }
    }
    // lingering clusters at the city's busy corners (x, z, radius, count, kind)
    const clusters = [
      [-590, -300, 14, 6, 'mix'], [-592, -342, 16, 7, 'mix'], [-612, -348, 12, 5, 'mix'], [-585, -374, 16, 7, 'kids'],
      [-556, -398, 24, 9, 'kids'], [-548, -470, 26, 7, 'kids'], [-1215, 1146, 12, 6, 'mix'],
      [-1275, 1112, 22, 10, 'mix'], [8032, 1815, 25, 13, 'sahib'], [-1255, 610, 28, 9, 'mix'], [291, 1626, 24, 8, 'mix'],
      [-3637, -443, 26, 8, 'mix'], [3304, -784, 18, 8, 'mix'], [804, -1132, 22, 7, 'mix'], [1340, 1010, 20, 6, 'mix'],
      [-1102, -829, 22, 6, 'mix'], [3500, 1480, 18, 5, 'mix'], [1018, -870, 16, 6, 'mix'], [505, -669, 18, 7, 'kids'],
      [-3648, 1545, 20, 6, 'mix'], [-2400, 380, 24, 7, 'mix'], [-1779, 1316, 11, 4, 'mix'], [941, -785, 9, 3, 'mix'],
      [1024, 1518, 11, 4, 'mix'], [474, 1940, 14, 4, 'mix'],
    ];
    for (const [cx, cz, rad, count, kind] of clusters) {
      let done = 0, guard = 0;
      while (done < count && guard++ < count * 16) {
        const p = geo.randomOpenNear(cx, cz, rad, R, 30, true);
        if (!p) break;
        if (tryPerson(p[0], p[1], R() * 6.28, kind)) done++;
      }
    }
    stats.crowd = peopleCount;

    // ---- roadside cattle & street dogs -----
    const localBox = (x, z, h, lx, ly, lz, sx, sy, sz, color, o) => {
      const p = rotXZ(lx, lz, h);
      plain.box(x + p[0], ly, z + p[1], sx, sy, sz, h, color, o);
    };
    const addCow = (x, z, h, body) => {
      localBox(x, z, h, 0, 1.06, 0, 0.56, 0.62, 1.45, body);
      localBox(x, z, h, 0, 1.46, 0.34, 0.3, 0.26, 0.52, body);
      localBox(x, z, h, 0, 1.26, 0.84, 0.34, 0.42, 0.34, body);
      localBox(x, z, h, 0, 1.36, 1.1, 0.3, 0.3, 0.36, body);
      localBox(x, z, h, 0, 1.22, 1.27, 0.24, 0.14, 0.1, '#d9b3a2');
      localBox(x, z, h, -0.23, 1.42, 1.0, 0.14, 0.07, 0.12, body);
      localBox(x, z, h, 0.23, 1.42, 1.0, 0.14, 0.07, 0.12, body);
      localBox(x, z, h, -0.12, 1.6, 1.06, 0.05, 0.22, 0.05, '#e2d6ae');
      localBox(x, z, h, 0.12, 1.6, 1.06, 0.05, 0.22, 0.05, '#e2d6ae');
      for (const [lx, lz] of [[-0.2, 0.5], [0.2, 0.5], [-0.2, -0.52], [0.2, -0.52]]) localBox(x, z, h, lx, 0.38, lz, 0.15, 0.76, 0.15, body, { top: 0.86 });
      localBox(x, z, h, 0, 0.86, -0.78, 0.06, 0.72, 0.06, body);
      localBox(x, z, h, 0, 0.46, -0.85, 0.07, 0.16, 0.07, '#3a2c20');
      localBox(x, z, h, 0, 0.8, -0.28, 0.28, 0.18, 0.32, '#dcb2a4');
      localBox(x, z, h, 0.29, 1.16, -0.22, 0.03, 0.46, 0.5, '#a2765a');
      localBox(x, z, h, -0.09, 1.42, 1.21, 0.05, 0.05, 0.04, '#1c1a18');
      localBox(x, z, h, 0.09, 1.42, 1.21, 0.05, 0.05, 0.04, '#1c1a18');
    };
    const addDog = (x, z, h, body) => {
      localBox(x, z, h, 0, 0.3, 0, 0.22, 0.22, 0.62, body);
      localBox(x, z, h, 0, 0.42, 0.36, 0.18, 0.18, 0.2, body);
      localBox(x, z, h, 0, 0.36, 0.5, 0.1, 0.09, 0.12, body);
      localBox(x, z, h, -0.07, 0.52, 0.34, 0.05, 0.1, 0.05, '#6b4a30');
      localBox(x, z, h, 0.07, 0.52, 0.34, 0.05, 0.1, 0.05, '#6b4a30');
      for (const [lx, lz] of [[-0.08, 0.22], [0.08, 0.22], [-0.08, -0.22], [0.08, -0.22]]) localBox(x, z, h, lx, 0.11, lz, 0.065, 0.22, 0.065, body, { top: 0.85 });
      localBox(x, z, h, 0, 0.44, -0.34, 0.05, 0.3, 0.05, body);
    };
    const cowSpots = [
      [-655, -352, '#e8e1d1'], [-530, -347, '#c9c1b2'], [-706, -430, '#e8e1d1'], [-1260, 668, '#b98d62'], [-3645, -412, '#e8e1d1'],
      [272, 1598, '#c9c1b2'], [8014, 1788, '#e8e1d1'], [3320, -804, '#d8d2c4'], [-1302, 1092, '#c9c1b2'], [812, -1108, '#e8e1d1'],
      [1372, 990, '#b98d62'], [-3600, 1572, '#d8d2c4'], [3532, 1502, '#e8e1d1'], [-2406, 366, '#c9c1b2'], [-450, -330, '#e8e1d1'],
    ];
    let cows = 0;
    for (const [cx, cz, colr] of cowSpots) {
      const p = geo.randomOpenNear(cx, cz, 5, R, 24, true);
      if (!p || keepClear(p[0], p[1], 0)) continue;
      const ch = R() * 6.28;
      addCow(p[0], p[1], ch, colr);
      shadowItems.push({ x: p[0], z: p[1], rx: 0.92, rz: 1.18, rot: ch });
      placed.push([p[0], p[1]]);
      cows++;
    }
    let dogs = 0;
    for (const [cx, cz] of [[-590, -300], [-597, -338], [-1215, 1146], [-1275, 1118], [-1255, 610], [291, 1626], [8032, 1810], [3304, -784], [804, -1132], [-1102, -829], [3500, 1480], [1018, -870], [-3648, 1545], [-2400, 380], [505, -669], [1340, 1010], [-3637, -443], [1024, 1518]]) {
      if (R() < 0.35) continue;
      const p = geo.randomOpenNear(cx, cz, 12, R, 20, true);
      if (!p || keepClear(p[0], p[1], 0)) continue;
      if (placed.some((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < 1.0)) continue;
      const dh = R() * 6.28;
      addDog(p[0], p[1], dh, pick(['#b98a56', '#8d6844', '#d6bf9a', '#5c4632', '#3a3532']));
      shadowItems.push({ x: p[0], z: p[1], rx: 0.3, rz: 0.58, rot: dh });
      placed.push([p[0], p[1]]);
      dogs++;
    }
    stats.cows = cows; stats.dogs = dogs;
  }

  // ---- build plain + sign meshes ---------------------------------------------------------------
  // ---- Patna–Gaya rail corridor: real station sequence south from Patna Jn (game-compressed 92 km -> 27.6 km) ----
  let gayaTrain = null;
  {
    const GAYA_STATIONS = [
      { name: 'Patna Junction', hi: 'पटना जंक्शन', code: 'PNBE', km: 0 },
      { name: 'Parsa Bazar', hi: 'पारसा बाज़ार', code: 'PRBZ', km: 6 },
      { name: 'Ramgovindsingh Mahuli', hi: 'रामगोविंदसिंह महुली', code: 'RSMN', km: 10 },
      { name: 'Punpun Ghat', hi: 'पुनपुन घाट', code: 'PNUG', km: 12 },
      { name: 'Punpun', hi: 'पुनपुन', code: 'PPN', km: 13 },
      { name: 'Jatdumri', hi: 'जतदुमरी', code: 'JTDM', km: 15 },
      { name: 'Pothahi', hi: 'पोठाही', code: 'PFT', km: 19 },
      { name: 'Nadwan', hi: 'नदवान', code: 'NDW', km: 24 },
      { name: 'Taregna', hi: 'तरेगना', code: 'TEA', km: 30 },
      { name: 'Nadaul', hi: 'नदौल', code: 'NDU', km: 36 },
      { name: 'Karona', hi: 'करोना', code: 'KRON', km: 40 },
      { name: 'Jehanabad', hi: 'जहानाबाद', code: 'JHD', km: 45 },
      { name: 'Jehanabad Court', hi: 'जहानाबाद कोर्ट', code: 'JHDC', km: 48 },
      { name: 'Tehta', hi: 'तेहटा', code: 'THA', km: 58 },
      { name: 'Makhdumpur Gaya', hi: 'मखदुमपुर गया', code: 'MDE', km: 62 },
      { name: 'Bela', hi: 'बेला', code: 'BELA', km: 73 },
      { name: 'Ore', hi: 'ओरे', code: 'ORE', km: 79 },
      { name: 'Chakand', hi: 'चकंद', code: 'CKH', km: 83 },
      { name: 'Gaya Junction', hi: 'गया जंक्शन', code: 'GAYA', km: 92 },
    ];
    const GSCALE = 300; // game metres per real km
    const pathPts = [];
    const NSEG = 72, GLEN = 92 * GSCALE;
    for (let i = 0; i <= NSEG; i++) {
      const t = i / NSEG;
      const z = 1092 + t * GLEN;
      const x = -1266 - 4200 * t + Math.sin(t * Math.PI * 3.1) * 330 * Math.sin(Math.PI * t);
      pathPts.push([x, z]);
    }
    const gayaWay = { p: pathPts.flat() };
    let pathLen = 0;
    for (let i = 1; i < pathPts.length; i++) pathLen += Math.hypot(pathPts[i][0] - pathPts[i - 1][0], pathPts[i][1] - pathPts[i - 1][1]);
    const C3 = (h) => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
    const rep4 = (c) => [...c, ...c, ...c, ...c];
    const strip = (pts, width, y, colorHex, offset = 0) => {
      const cc = rep4(C3(colorHex));
      for (let i = 1; i < pts.length; i++) {
        const [ax, az] = pts[i - 1], [bx, bz] = pts[i];
        const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz) || 1;
        const nx = dz / L, nz = -dx / L, hw = width / 2;
        const ox = nx * offset, oz = nz * offset;
        plain.quad(
          [ax - nx * hw + ox, y, az - nz * hw + oz], [ax + nx * hw + ox, y, az + nz * hw + oz],
          [bx + nx * hw + ox, y, bz + nz * hw + oz], [bx - nx * hw + ox, y, bz - nz * hw + oz],
          [0, 1, 0], [0, 0, 1, 0, 1, 1, 0, 1], cc);
      }
    };
    const samplePath = (step) => {
      const pts = [];
      for (let d = 0; d <= pathLen; d += step) { const pt = pointAtDistance(gayaWay.p, d); pts.push([pt.x, pt.z]); }
      const last = pathPts[pathPts.length - 1]; pts.push([...last]);
      return pts;
    };
    // farmland fields either side of the line (aerial patchwork from the train window)
    {
      const fieldCols = ['#7fae56', '#97b95f', '#b5a26b', '#6f9c4c', '#c2ab72', '#85a854', '#a8a05e'];
      const pts = samplePath(230);
      for (let i = 1; i < pts.length; i++) {
        const cc = rep4(C3(fieldCols[Math.floor(R() * fieldCols.length)]));
        const [ax, az] = pts[i - 1], [bx, bz] = pts[i];
        const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz) || 1;
        const nx = dz / L, nz = -dx / L, W2 = 460;
        plain.quad([ax - nx * W2, -0.03, az - nz * W2], [ax + nx * W2, -0.03, az + nz * W2], [bx + nx * W2, -0.03, bz + nz * W2], [bx - nx * W2, -0.03, bz - nz * W2], [0, 1, 0], [0, 0, 1, 0, 1, 1, 0, 1], cc);
      }
    }
    // base ground only beyond the main city plane (z>6000) so Patna never pays its fill cost
    {
      const gt = makeGroundTexture(); gt.repeat.set(14000 / 40, 23000 / 40);
      const gm = new THREE.Mesh(new THREE.PlaneGeometry(14000, 23000), new THREE.MeshLambertMaterial({ map: gt, color: 0xd8d2c0 }));
      gm.rotation.x = -Math.PI / 2; gm.position.set(-3600, -0.09, 17500);
      group.add(gm);
    }
    const ballastPts = samplePath(120);
    strip(ballastPts, 4.9, 0.05, '#776e60');                 // ballast bed
    strip(ballastPts, 0.17, 0.15, '#c9ced4', 0.75);          // rails (bright steel)
    strip(ballastPts, 0.17, 0.15, '#c9ced4', -0.75);
    { // sleepers every 3 m
      const cc = rep4(C3('#4a3b2c'));
      for (let d = 0; d < pathLen; d += 3) {
        const pt = pointAtDistance(gayaWay.p, d);
        const pt2 = pointAtDistance(gayaWay.p, Math.min(pathLen, d + 0.55));
        const fx = Math.sin(pt.angle), fz = Math.cos(pt.angle);
        const px2 = fz, pz2 = -fx; // perpendicular
        const C = (P, along, side) => [P.x + fx * along + px2 * side, 0.09, P.z + fz * along + pz2 * side];
        plain.quad(C(pt, -0.27, -1.25), C(pt, -0.27, 1.25), C(pt2, 0.27, 1.25), C(pt2, 0.27, -1.25),
          [0, 1, 0], [0, 0, 1, 0, 1, 1, 0, 1], cc);
      }
    }
    // trees + village houses sprinkled along the line
    const greensC = ['#437c3a', '#4c8a3f', '#356b34', '#598f43'];
    for (let d = 200; d < pathLen; d += 90 + R() * 130) {
      const pt = pointAtDistance(gayaWay.p, d);
      const side = R() < 0.5 ? -1 : 1, off = 14 + R() * 80;
      const px = Math.cos(pt.angle) * side, pz = -Math.sin(pt.angle) * side;
      const x = pt.x + px * off, z = pt.z + pz * off;
      if (geo.nearRoad(x, z, 3) && d < 6000) continue;
      plain.box(x, 1.2, z, 0.3, 2.4, 0.3, 0, '#6b523a', { noBottom: true });
      plain.box(x, 3.1, z, 3.4 + R() * 1.6, 2.3, 3.4 + R() * 1.6, R() * 3, greensC[Math.floor(R() * 4)], { top: 1.08 });
      plain.box(x + 1.2, 2.5, z + 0.6, 2.2, 1.6, 2.2, R() * 3, greensC[Math.floor(R() * 4)], { top: 1.05 });
    }
    const houseCols = ['#e3d5bb', '#d9c6ab', '#c97b9a', '#7fb3a8', '#e8b64c', '#d97b57', '#cfd6d2'];
    const roofCols = ['#8a4a34', '#6e3a2a', '#7a5a44', '#5d4a3a'];
    const village = (cx, cz, n) => {
      for (let i = 0; i < n; i++) {
        const a = R() * 6.28, rr = 55 + R() * 110;
        const x = cx + Math.cos(a) * rr, z = cz + Math.sin(a) * rr;
        const yaw = R() * 6.28, w = 5 + R() * 4, dep = 4 + R() * 3, h = 2.8 + R() * 1.6;
        plain.box(x, h / 2, z, w, h, dep, yaw, houseCols[Math.floor(R() * houseCols.length)], { top: 1.03, noBottom: true });
        plain.box(x, h + 0.18, z, w + 0.5, 0.35, dep + 0.5, yaw, roofCols[Math.floor(R() * roofCols.length)], { top: 1.06 });
        geo.addBlocker(x, z, Math.max(w, dep) * 0.42);
      }
    };
    // ---- stations ----
    const stops = [];
    for (const st of GAYA_STATIONS) {
      const s = (st.km / 92) * pathLen;
      const pt = pointAtDistance(gayaWay.p, s);
      stops.push({ name: st.name, hi: st.hi, code: st.code, km: st.km, s, x: pt.x, z: pt.z, angle: pt.angle });
    }
    // termini: stop the loco 70 m inside the line so the 4-coach rake fits on the corridor at both ends
    stops[0].s = Math.min(stops[0].s + 70, pathLen - 70);
    stops[stops.length - 1].s = Math.max(stops[stops.length - 1].s - 70, 70);
    const signMatsG = new Map();
    const ticketMatG = new THREE.MeshLambertMaterial({
      map: makeSignTexture([
        { text: 'TICKET टिकट', hi: true, size: 1.15, color: '#ffffff' },
        { text: 'टिकट काउंटर · TICKETS HERE', hi: true, size: 0.8, color: '#ffd166' },
      ], { bg: '#6e1f1f', accent: '#f0b03c', gradient: ['#7d2424', '#571616'] }),
      emissive: new THREE.Color('#ffffff'), emissiveIntensity: 0.2,
    });
    for (let si = 0; si < stops.length; si++) {
      const st = stops[si];
      if (si === 0) continue; // Patna Jn already has the full hero station — corridor structures would slice through it
      const fx = Math.sin(st.angle), fz = Math.cos(st.angle);
      const px = fz, pz = -fx; // platform side (+perp)
      const platC = [st.x + px * 5.4, st.z + pz * 5.4];
      plain.box(platC[0], 0.1, platC[1], 4.8, 0.24, 150, st.angle, '#a39d90', { top: 1.04 }); // platform slab (length along local z)
      // shelter: pillars + blue tin roof
      for (let d = -52; d <= 52; d += 16) {
        plain.box(platC[0] + fx * d + px * 1.8, 1.5, platC[1] + fz * d + pz * 1.8, 0.24, 2.8, 0.24, st.angle, '#5d646b', { noBottom: true });
      }
      plain.box(platC[0], 3.0, platC[1], 5.6, 0.16, 118, st.angle, '#274f7c', { top: 1.06 });
      plain.box(platC[0], 3.12, platC[1], 5.0, 0.1, 118, st.angle, '#3a6ea8', { top: 1.08 });
      // benches + lamp posts
      for (const d of [-34, 0, 34]) {
        plain.box(platC[0] + fx * d + px * 1.2, 0.62, platC[1] + fz * d + pz * 1.2, 1.9, 0.12, 0.5, st.angle + Math.PI / 2, '#7a5a34');
        plain.box(platC[0] + fx * d - px * 2.0, 2.3, platC[1] + fz * d - pz * 2.0, 0.13, 4.6, 0.13, st.angle, '#3d3a36', { noBottom: true });
        plain.box(platC[0] + fx * d - px * 2.0, 4.65, platC[1] + fz * d - pz * 2.0, 0.55, 0.16, 0.3, st.angle, '#ffe2a8', { top: 1.15 });
      }
      // station building behind the platform
      const bx2 = st.x + px * 13.5, bz2 = st.z + pz * 13.5;
      plain.box(bx2, 2.3, bz2, 11, 4.6, 15, st.angle, '#d9cdb2', { top: 1.03, noBottom: true });
      plain.box(bx2, 4.8, bz2, 12, 0.4, 16, st.angle, '#8a4a34', { top: 1.06 });
      plain.box(bx2 - px * 5.6, 1.5, bz2 - pz * 5.6, 0.25, 3.0, 1.8, st.angle, '#33241a'); // door toward track
      for (const d of [-4.2, 4.2]) plain.box(bx2 - px * 5.6 + fx * d, 2.7, bz2 - pz * 5.6 + fz * d, 0.22, 1.5, 1.6, st.angle, '#b7563a');
      geo.addBlocker(bx2, bz2, 4.2);
      geo.addBlocker(st.x + px * 5.4, st.z + pz * 5.4, 0.1); // (kept tiny: platform itself is walkable)
      // name board: posts + double-sided printed plate facing the train
      const nKey = st.code;
      if (!signMatsG.has(nKey)) {
        const tex = makeSignTexture([
          { text: st.hi, hi: true, size: 1.15, color: '#ffffff' },
          { text: st.name.toUpperCase() + ' · ' + st.code, size: 0.85, color: '#ffd166' },
        ], { bg: '#123a5e', accent: '#f0b03c', gradient: ['#17456e', '#0d2c48'] });
        signMatsG.set(nKey, new THREE.MeshLambertMaterial({ map: tex, emissive: new THREE.Color('#ffffff'), emissiveMap: tex, emissiveIntensity: 0.25 }));
      }
      const boardMat = signMatsG.get(nKey);
      // front plate faces the track/train, back plate faces the platform — both readable
      const boardF = new THREE.Mesh(new THREE.PlaneGeometry(11, 1.8), boardMat);
      boardF.position.set(platC[0] + px * 2.5, 3.3, platC[1] + pz * 2.5);
      boardF.rotation.y = st.angle - Math.PI / 2;
      group.add(boardF);
      const boardB = new THREE.Mesh(new THREE.PlaneGeometry(11, 1.8), boardMat);
      boardB.position.set(platC[0] + px * 2.62, 3.3, platC[1] + pz * 2.62);
      boardB.rotation.y = st.angle + Math.PI / 2;
      group.add(boardB);
      for (const d of [-4.6, 4.6]) {
        plain.box(platC[0] + fx * d + px * 2.55, 1.55, platC[1] + fz * d + pz * 2.55, 0.16, 3.1, 0.16, st.angle, '#3d3a36', { noBottom: true });
      }
      // opposite-side platform (smaller): slab + shelter so the station is dressed on both sides of the track
      {
        const p2 = [st.x - px * 5.4, st.z - pz * 5.4];
        plain.box(p2[0], 0.1, p2[1], 4.2, 0.24, 130, st.angle, '#9d978a', { top: 1.04 });
        for (let d = -44; d <= 44; d += 16) {
          plain.box(p2[0] + fx * d - px * 1.6, 1.5, p2[1] + fz * d - pz * 1.6, 0.24, 2.8, 0.24, st.angle, '#5d646b', { noBottom: true });
        }
        plain.box(p2[0], 3.0, p2[1], 5.0, 0.16, 100, st.angle, '#274f7c', { top: 1.06 });
        const board2 = new THREE.Mesh(new THREE.PlaneGeometry(10, 1.6), boardMat);
        board2.position.set(st.x - px * 7.9, 3.3, st.z - pz * 7.9);
        board2.rotation.y = st.angle + Math.PI / 2;
        group.add(board2);
      }
      // ticket hut at the platform end: counter facing the track + TICKET sign overhead
      {
        const hx = platC[0] + fx * -58 + px * 2.2, hz2 = platC[1] + fz * -58 + pz * 2.2;
        plain.box(hx, 1.45, hz2, 4.6, 2.9, 3.6, st.angle, '#cbb590', { top: 1.03, noBottom: true });
        plain.box(hx, 3.05, hz2, 5.2, 0.3, 4.2, st.angle, '#8a4a34', { top: 1.06 });
        plain.box(hx - px * 1.85, 1.75, hz2 - pz * 1.85, 0.22, 1.5, 2.7, st.angle, '#2b211a'); // counter opening (dark)
        plain.box(hx - px * 2.2, 1.02, hz2 - pz * 2.2, 0.7, 0.12, 3.1, st.angle, '#8a7a5c', { top: 1.05 }); // counter slab
        const tsign = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 0.95), ticketMatG);
        tsign.position.set(hx - px * 1.98, 2.72, hz2 - pz * 1.98);
        tsign.rotation.y = st.angle - Math.PI / 2;
        group.add(tsign);
        geo.addBlocker(hx, hz2, 2.1);
      }
      village(bx2 - px * 26, bz2 - pz * 26, si === 0 ? 0 : 7);
      if (['PPN', 'JHD', 'MDE', 'GAYA'].includes(st.code)) {
        pushLandmarkGaya(st);
      }
    }
    function pushLandmarkGaya(st) {
      if (LANDMARKS.some((l) => l.id === 'stn_' + st.code)) return;
      LANDMARKS.push({
        id: 'stn_' + st.code, pos: [Math.round(st.x), Math.round(st.z)], radius: 240, map: true, prio: 2,
        name: { en: st.name + ' Railway Station', hi: st.hi + ' रेलवे स्टेशन' },
        desc: { en: `Station on the Patna–Gaya line (${st.km} km from Patna Jn, compressed in-game).`, hi: `पटना–गया लाइन का स्टेशन (पटना जंक्शन से ${st.km} किमी, गेम में संकुचित)।` },
      });
    }
    // overhead electrification (OHE) portals straddling the track every 60 m along the corridor
    for (let d = 280; d < pathLen - 100; d += 60) {
      const pt = pointAtDistance(gayaWay.p, d);
      const px3 = Math.cos(pt.angle), pz3 = -Math.sin(pt.angle);
      for (const sd of [-1, 1]) {
        plain.box(pt.x + px3 * 4.6 * sd, 3.7, pt.z + pz3 * 4.6 * sd, 0.3, 7.4, 0.3, pt.angle, '#767c82', { noBottom: true });
        geo.addBlocker(pt.x + px3 * 4.6 * sd, pt.z + pz3 * 4.6 * sd, 0.35);
      }
      plain.box(pt.x, 7.5, pt.z, 10.6, 0.34, 0.34, pt.angle, '#848b91', { top: 1.04 });
      plain.box(pt.x, 7.18, pt.z, 9.6, 0.1, 0.18, pt.angle, '#5d646b');
      for (const sd of [-1, 1]) plain.box(pt.x + px3 * 0.75 * sd, 6.85, pt.z + pz3 * 0.75 * sd, 0.08, 0.8, 0.08, pt.angle, '#3a3f45', { noBottom: true });
    }
    // Mahabodhi-side temple cluster at Gaya (stepped shikhara silhouette)
    {
      const gst = stops[stops.length - 1];
      const fx = Math.sin(gst.angle), fz = Math.cos(gst.angle);
      const px = -fz, pz = fx; // west side
      const tx2 = gst.x + px * 70, tz2 = gst.z + pz * 70;
      const sand = '#c9a06a', sand2 = '#b98f56';
      plain.box(tx2, 1.2, tz2, 26, 2.4, 26, 0, sand2, { top: 1.03 });
      let ty = 2.4, tsz = 15;
      for (let lvl = 0; lvl < 6; lvl++) {
        plain.box(tx2, ty + 1.7, tz2, tsz, 3.4, tsz, 0, lvl % 2 ? sand2 : sand, { top: 1.05 });
        ty += 3.4; tsz *= 0.78;
      }
      plain.box(tx2, ty + 1.1, tz2, 2.2, 2.2, 2.2, Math.PI / 4, '#e2b23e', { top: 1.15 });
      geo.addBlocker(tx2, tz2, 11);
    }
    stats.gayaStations = stops.length;
    stats.gayaLen = Math.round(pathLen);

    // ---- the Patna–Gaya passenger rake (loco + 4 coaches with real interiors) ----
    const rakeMat = new THREE.MeshLambertMaterial({ vertexColors: true });
    const coachBuilder = () => {
      const b = new VColBuilder();
      const BODY = '#1c4f8f', BODY2 = '#e8e2d0', SEAT_A = '#c4502e', SEAT_B = '#2e6db4';
      b.box(0, 0.42, 0, 2.7, 0.5, 14.6, 0, '#23262b', { top: 0.9 });                 // underframe
      b.box(-0.95, 0.3, -5, 1.1, 0.6, 2.4, 0, '#17191c'); b.box(0.95, 0.3, -5, 1.1, 0.6, 2.4, 0, '#17191c');
      b.box(-0.95, 0.3, 5, 1.1, 0.6, 2.4, 0, '#17191c'); b.box(0.95, 0.3, 5, 1.1, 0.6, 2.4, 0, '#17191c'); // bogies
      b.box(0, 0.82, 0, 2.85, 0.3, 15, 0, '#5a4a38', { top: 1.02 });                  // floor
      for (const side of [-1, 1]) {
        b.box(side * 1.42, 1.32, 0, 0.07, 1.05, 15, 0, BODY);                        // lower wall
        b.box(side * 1.44, 1.95, 0, 0.04, 0.3, 15, 0, '#f2c230', { top: 0.95 });      // yellow stripe
        for (let wz = -6.6; wz <= 6.61; wz += 1.9) b.box(side * 1.42, 2.32, wz, 0.09, 1.15, 0.24, 0, BODY); // window pillars
        b.box(side * 1.42, 2.92, 0, 0.08, 0.34, 15, 0, BODY2);                       // top rail
        b.box(side * 1.18, 2.52, 0, 0.42, 0.07, 13.5, 0, '#8a8f93');                 // luggage rack
        for (let rz = -6.2; rz <= 6.21; rz += 1.55) {                                 // seats facing +z
          const sc = Math.round(rz * 10) % 2 ? SEAT_A : SEAT_B;
          b.box(side * 0.78, 1.14, rz, 1.02, 0.16, 1.05, 0, sc, { top: 1.05 });
          b.box(side * 0.78, 1.52, rz - 0.52, 1.02, 0.85, 0.14, 0, sc);
        }
      }
      b.box(0, 3.16, 0, 3.0, 0.16, 15.3, 0, '#cfd4d9', { top: 1.06 });                // roof
      b.box(0, 3.3, 0, 2.2, 0.14, 14.6, 0, '#b9bfc4', { top: 1.04 });
      for (const ez of [-7.5, 7.5]) {                                                  // end walls with centre door gap
        b.box(-0.98, 1.9, ez, 0.95, 2.1, 0.09, 0, BODY2);
        b.box(0.98, 1.9, ez, 0.95, 2.1, 0.09, 0, BODY2);
        b.box(0, 2.78, ez, 1.05, 0.42, 0.09, 0, BODY2);
      }
      for (let fz2 = -5; fz2 <= 5; fz2 += 2.5) b.box(0, 2.98, fz2, 0.9, 0.07, 0.28, 0, '#3a3f45'); // ceiling fans
      return b.build();
    };
    const locoBuilder = () => {
      const b = new VColBuilder();
      b.box(0, 0.55, 0, 2.6, 0.45, 14.8, 0, '#26282c', { top: 0.9 });
      b.box(-1.0, 0.3, 5.2, 2.3, 0.5, 2.3, 0, '#202226'); b.box(1.0, 0.3, 5.2, 2.3, 0.5, 2.3, 0, '#202226');
      b.box(-1.0, 0.3, -5.2, 2.3, 0.5, 2.3, 0, '#202226'); b.box(1.0, 0.3, -5.2, 2.3, 0.5, 2.3, 0, '#202226');
      b.box(0, 2.1, 0, 2.95, 2.4, 15.4, 0, '#c1352b', { top: 1.08 });
      b.box(0, 3.42, 0, 2.55, 0.14, 14.8, 0, '#d0d4d8', { top: 0.95 });
      for (const side of [-1, 1]) {
        for (let k = 0; k < 3; k++) b.box(side * 1.49, 2.55, -3.4 + k * 3.2, 0.04, 0.62, 1.5, 0, '#1e3048');
        b.box(side * 1.5, 1.15, 0, 0.04, 0.28, 15.0, 0, '#f2c230');
      }
      b.box(0, 2.6, 7.72, 2.3, 0.8, 0.06, 0, '#182b40');
      b.box(0, 1.1, 7.72, 2.7, 0.34, 0.07, 0, '#f2c230');
      b.box(0, 3.85, 1.5, 1.5, 0.08, 0.1, 0, '#3b3f45');
      b.box(0.35, 4.1, 1.5, 0.07, 0.55, 0.07, 0.4, '#3b3f45'); b.box(-0.35, 4.1, 1.5, 0.07, 0.55, 0.07, -0.4, '#3b3f45');
      b.box(0, 4.38, 1.75, 1.7, 0.07, 0.14, 0, '#2a2d31');
      return b.build();
    };
    const rakeGroup = new THREE.Group();
    rakeGroup.name = 'gaya-rake';
    const locoMesh = new THREE.Mesh(locoBuilder(), rakeMat);
    rakeGroup.add(locoMesh);
    const coachGeo = coachBuilder();
    for (let k = 1; k <= 4; k++) {
      const cm = new THREE.Mesh(coachGeo, rakeMat);
      cm.position.z = -16.4 * k;
      rakeGroup.add(cm);
    }
    group.add(rakeGroup);
    gayaTrain = {
      way: gayaWay, len: pathLen, s: stops[0].s, dir: 1, speed: 0, cruise: 34, accel: 3.2, linear: true,
      dwell: 24, stopIdx: 0, nextIdx: 1, stops, group: rakeGroup, gap: 16.4,
      events: [], speedMul: 1, stopped: true, atStation: stops[0],
    };
  }

  // ---- Patna Metro construction corridor (Fraser Road): median pillars, pier caps, finished spans + barricades ----
  {
    const MZ = -140, MX0 = -980, MX1 = -560, STEP = 28;
    const pierCols = ['#b8b4aa', '#beb9ae', '#b2aea3'];
    let pi = 0;
    for (let x = MX0; x <= MX1; x += STEP, pi++) {
      plain.box(x, 4.3, MZ, 1.55, 8.6, 1.55, 0, pierCols[pi % 3], { top: 1.04, noBottom: true });
      plain.box(x, 8.95, MZ, 2.1, 0.75, 7.8, 0, '#cdc8bb', { top: 1.05 });           // pier cap across the carriageway
      plain.box(x, 0.35, MZ, 2.5, 0.7, 2.5, 0, '#9d998e', { top: 1.05 });            // footing
      geo.addBlocker(x, MZ, 1.15);
      // orange-white construction barricades around the pier base
      for (const [bx, bz, sx, sz] of [[x, MZ - 2.1, 3.6, 0.18], [x, MZ + 2.1, 3.6, 0.18], [x - 1.8, MZ, 0.18, 4.2], [x + 1.8, MZ, 0.18, 4.2]]) {
        plain.box(bx, 0.55, bz, sx, 1.05, sz, 0, '#e8641e', { top: 1.05, noBottom: true });
        plain.box(bx, 1.02, bz, sx, 0.12, sz === 0.18 ? 0.22 : sz, 0, '#f2ede2', { top: 1.1 });
      }
      // first spans are complete (deck girder + parapets); later piers still bare, with rebar cages on top
      if (pi < 6) {
        plain.box(x + STEP / 2, 9.75, MZ, STEP - 0.4, 0.85, 2.5, 0, '#c4bfb2', { top: 1.05 });
        plain.box(x + STEP / 2, 10.35, MZ - 1.35, STEP - 0.4, 0.55, 0.22, 0, '#b5b0a3');
        plain.box(x + STEP / 2, 10.35, MZ + 1.35, STEP - 0.4, 0.55, 0.22, 0, '#b5b0a3');
      } else if (pi % 2 === 0) {
        for (const [ox, oz] of [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]]) {
          plain.box(x + ox, 9.9, MZ + oz, 0.07, 1.5, 0.07, 0, '#4a4238', { noBottom: true });
        }
      }
    }
    // site board with the metro poster at the south kerb
    {
      const cx = -762, cz = MZ + 7.2, yaw = 0;
      plain.box(cx - 1.9, 1.1, cz, 0.16, 2.2, 0.16, yaw, '#5d646b');
      plain.box(cx + 1.9, 1.1, cz, 0.16, 2.2, 0.16, yaw, '#5d646b');
      const uv = posterAtlas.cellUV(1); // metro poster
      const bl = [cx - 2.3, cz + 0.06], br = [cx + 2.3, cz + 0.06];
      posterB.quad([bl[0], 1.15, bl[1]], [br[0], 1.15, br[1]], [br[0], 3.15, br[1]], [bl[0], 3.15, bl[1]], [0, 0, 1],
        [uv[0], uv[1], uv[2], uv[1], uv[2], uv[3], uv[0], uv[3]], [...white, ...white, ...white, ...white]);
      geo.addBlocker(cx - 1.9, cz, 0.3); geo.addBlocker(cx + 1.9, cz, 0.3);
    }
    stats.metroPiers = pi;
  }

  const plainMat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const signMat = new THREE.MeshLambertMaterial({ map: atlas.texture, vertexColors: true, emissive: new THREE.Color('#ffffff'), emissiveMap: atlas.texture, emissiveIntensity: 0, side: THREE.DoubleSide });
  const posterMat = new THREE.MeshLambertMaterial({ map: posterAtlas.texture, vertexColors: true, emissive: new THREE.Color('#ffffff'), emissiveMap: posterAtlas.texture, emissiveIntensity: 0, side: THREE.DoubleSide });
  addChunked(group, plain.build(), plainMat, 260);
  addChunked(group, signB.build(), signMat, 260);
  addChunked(group, posterB.build(), posterMat, 260);

  // warm bulb glows under the stall awnings (fade in at dusk)
  let bulbPoints = null;
  if (bulbPos.length) {
    const bg = new THREE.BufferGeometry();
    bg.setAttribute('position', new THREE.Float32BufferAttribute(bulbPos, 3));
    bulbPoints = new THREE.Points(bg, new THREE.PointsMaterial({ map: makeGlowTexture('255,196,110'), size: 2.1, sizeAttenuation: true, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, color: 0xffc56e }));
    bulbPoints.frustumCulled = false;
    group.add(bulbPoints);
  }

  // wires: dark conductor lines + glowing "current" pulses that run along them
  let wires = null, currentPts = null, wireSpans = [];
  if (wirePos.length) {
    const wg = new THREE.BufferGeometry();
    wg.setAttribute('position', new THREE.Float32BufferAttribute(wirePos, 3));
    wires = new THREE.LineSegments(wg, new THREE.LineBasicMaterial({ color: 0x101114, transparent: true, opacity: 0.92 }));
    wires.frustumCulled = false;
    group.add(wires);
    for (let i = 0; i + 5 < wirePos.length; i += 6) {
      const s = { ax: wirePos[i], ay: wirePos[i + 1], az: wirePos[i + 2], bx: wirePos[i + 3], by: wirePos[i + 4], bz: wirePos[i + 5], len: Math.hypot(wirePos[i + 3] - wirePos[i], wirePos[i + 4] - wirePos[i + 1], wirePos[i + 5] - wirePos[i + 2]) };
      if (s.len > 0.25) wireSpans.push(s);
    }
    const NP = Math.min(150, wireSpans.length);
    if (NP > 0) {
      const pos = new Float32Array(NP * 3);
      const cg = new THREE.BufferGeometry();
      cg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      currentPts = new THREE.Points(cg, new THREE.PointsMaterial({ map: makeGlowTexture('255,214,130'), size: 1.15, sizeAttenuation: true, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending, color: 0xffd27a }));
      currentPts.frustumCulled = false;
      currentPts.userData.pulses = [];
      for (let i = 0; i < NP; i++) currentPts.userData.pulses.push({ span: Math.floor(R() * wireSpans.length), t: R(), sp: 0.5 + R() * 0.9, dir: R() < 0.5 ? 1 : -1 });
      group.add(currentPts);
    }
  }

  // ---- vehicle geometry builders ---------------------------------------------------------------
  function addAuto(b, body, roof) {
    b.box(0, 0.56, 0, 1.22, 0.6, 2.3, 0, body);
    b.box(0, 0.7, 1.02, 0.98, 0.46, 0.34, 0, body);
    b.box(0, 0.98, -0.74, 1.24, 0.74, 0.78, 0, body);
    b.box(0, 1.74, -0.08, 1.28, 0.1, 2.36, 0, roof);
    b.box(0, 1.68, 1.12, 1.22, 0.07, 0.34, 0, roof);
    b.box(0, 1.16, 0.94, 1.16, 0.08, 0.08, 0, body);
    b.box(0, 1.3, 0.94, 0.98, 0.62, 0.05, 0, '#2a3f52');
    for (const [px, pz] of [[-0.6, 0.92], [0.6, 0.92], [-0.6, -1.0], [0.6, -1.0]]) b.box(px, 1.32, pz, 0.07, 0.92, 0.07, 0, body);
    b.box(0, 1.0, -0.32, 1.04, 0.52, 0.18, 0, '#22252a');
    b.box(0, 0.86, 1.2, 0.24, 0.13, 0.05, 0, '#fdf3c4');
    b.box(-0.44, 0.8, 1.2, 0.12, 0.1, 0.05, 0, '#d9483b'); b.box(0.44, 0.8, 1.2, 0.12, 0.1, 0.05, 0, '#d9483b');
    b.wheel(0, 0.24, 1.0, 0.24, 0.1);
    b.wheel(-0.58, 0.24, -0.72, 0.24, 0.11); b.wheel(0.58, 0.24, -0.72, 0.24, 0.11);
  }
  function addErickshaw(b, body, canopy) {
    b.box(0, 0.5, 0, 1.16, 0.5, 2.2, 0, body);
    b.box(0, 0.82, -0.45, 1.02, 0.42, 0.55, 0, '#2f3237');
    b.box(0, 1.1, -0.74, 1.02, 0.52, 0.14, 0, '#1b1d20');
    b.box(0, 1.8, -0.15, 1.26, 0.09, 2.52, 0, canopy);
    for (const [px, pz] of [[-0.57, -1.28], [0.57, -1.28], [-0.57, 0.52], [0.57, 0.52]]) b.box(px, 1.32, pz, 0.06, 0.98, 0.06, 0, '#e9b62a');
    b.box(0, 1.08, 0.98, 0.12, 0.86, 0.12, 0, '#e9b62a');
    b.box(0, 1.42, 0.98, 0.64, 0.07, 0.07, 0, '#202124');
    b.box(0, 0.74, 1.12, 0.5, 0.34, 0.24, 0, '#6b7280');
    b.wheel(0, 0.24, 1.05, 0.24, 0.09);
    b.wheel(-0.57, 0.24, -0.72, 0.24, 0.1); b.wheel(0.57, 0.24, -0.72, 0.24, 0.1);
  }
  function addRickshaw(b) {
    b.wheel(-0.64, 0.42, -0.15, 0.42, 0.06); b.wheel(0.64, 0.42, -0.15, 0.42, 0.06);
    b.wheel(0, 0.36, 0.96, 0.36, 0.055);
    b.box(0, 0.58, 0.35, 0.08, 0.08, 1.2, 0, '#2b6cb0');
    b.box(0, 0.78, -0.1, 1.22, 0.07, 0.9, 0, '#4a3a2a');
    b.box(0, 0.99, -0.35, 1.06, 0.13, 0.64, 0, '#1f4f9c');
    b.box(0, 1.34, -0.68, 1.06, 0.54, 0.1, 0, '#1f4f9c');
    b.box(0, 1.68, -0.5, 1.14, 0.06, 0.68, 0, '#c0392b');
    b.box(-0.5, 1.46, -0.76, 0.05, 0.62, 0.05, 0, '#2b2b2b'); b.box(0.5, 1.46, -0.76, 0.05, 0.62, 0.05, 0, '#2b2b2b');
    b.box(0, 0.72, 0.92, 0.07, 0.76, 0.07, 0, '#33363a');
    b.box(0, 1.08, 0.88, 0.56, 0.06, 0.06, 0, '#202124');
    b.box(0, 0.78, 0.58, 0.7, 0.3, 0.52, 0, '#5b4636');
  }
  function addBike(b, body) {
    b.wheel(0, 0.28, 0.62, 0.28, 0.07); b.wheel(0, 0.28, -0.6, 0.28, 0.095);
    b.box(0, 0.68, 0.08, 0.28, 0.26, 0.6, 0, body);
    b.box(0, 0.44, 0.05, 0.3, 0.32, 0.5, 0, '#3a3d40');
    b.box(0, 0.82, -0.36, 0.28, 0.1, 0.62, 0, '#1c1c1e');
    b.box(0, 0.62, 0.56, 0.07, 0.68, 0.07, 0, '#9aa0a4');
    b.box(0, 1.0, 0.5, 0.64, 0.06, 0.06, 0, '#1c1c1e');
    b.box(0, 0.86, 0.7, 0.16, 0.13, 0.06, 0, '#fdf3c4');
    b.box(0, 0.52, -0.68, 0.28, 0.08, 0.34, 0, '#2a2c2f');
    b.box(-0.3, 0.52, -0.5, 0.06, 0.3, 0.06, 0, '#2a2c2f');
  }
  function addScooter(b, body) {
    b.wheel(0, 0.26, 0.6, 0.26, 0.075); b.wheel(0, 0.26, -0.58, 0.26, 0.085);
    b.box(0, 0.56, 0.12, 0.44, 0.48, 1.05, 0, body);
    b.box(0, 0.8, 0.55, 0.48, 0.68, 0.12, 0, body);
    b.box(0, 0.88, -0.34, 0.4, 0.1, 0.64, 0, '#1c1c1e');
    b.box(0, 1.1, 0.52, 0.58, 0.06, 0.06, 0, '#1c1c1e');
    b.box(0, 0.66, 0.66, 0.2, 0.2, 0.07, 0, body);
    b.box(0, 1.05, 0.62, 0.16, 0.12, 0.06, 0, '#fdf3c4');
  }
  function addCar(b, body) {
    b.box(0, 0.62, 0, 1.72, 0.5, 3.7, 0, body);
    b.box(0, 0.87, 1.3, 1.62, 0.2, 1.1, 0, body);
    b.box(0, 1.17, -0.22, 1.56, 0.56, 2.1, 0, body);
    b.box(0, 1.2, -0.22, 1.6, 0.4, 1.8, 0, '#22364a');
    b.box(0, 1.16, 0.87, 1.44, 0.42, 0.07, 0, '#2c4863');
    b.box(0, 1.16, -1.3, 1.4, 0.38, 0.06, 0, '#2c4863');
    b.box(0, 0.52, 1.86, 1.64, 0.2, 0.1, 0, '#2a2c2f');
    b.box(0, 0.52, -1.86, 1.64, 0.2, 0.1, 0, '#2a2c2f');
    b.box(-0.58, 0.78, 1.85, 0.32, 0.13, 0.05, 0, '#fff6cf'); b.box(0.58, 0.78, 1.85, 0.32, 0.13, 0.05, 0, '#fff6cf');
    b.box(-0.58, 0.8, -1.86, 0.3, 0.12, 0.05, 0, '#d9483b'); b.box(0.58, 0.8, -1.86, 0.3, 0.12, 0.05, 0, '#d9483b');
    b.box(0, 1.47, -0.22, 1.3, 0.04, 1.7, 0, body, { top: 1.02 });
    b.wheel(-0.8, 0.32, 1.18, 0.32, 0.11); b.wheel(0.8, 0.32, 1.18, 0.32, 0.11);
    b.wheel(-0.8, 0.32, -1.16, 0.32, 0.11); b.wheel(0.8, 0.32, -1.16, 0.32, 0.11);
  }

  const GEOS = {
    auto: [() => { const b = new VColBuilder(); addAuto(b, '#e2a91f', '#146b3a'); return b.build(); }, () => { const b = new VColBuilder(); addAuto(b, '#e0b226', '#1c1c1f'); return b.build(); }],
    erickshaw: [() => { const b = new VColBuilder(); addErickshaw(b, '#1f8a4c', '#1c64c8'); return b.build(); }, () => { const b = new VColBuilder(); addErickshaw(b, '#1b7a44', '#137a3f'); return b.build(); }],
    rickshaw: [() => { const b = new VColBuilder(); addRickshaw(b); return b.build(); }],
    bike: [() => { const b = new VColBuilder(); addBike(b, '#b3392f'); return b.build(); }, () => { const b = new VColBuilder(); addBike(b, '#23272c'); return b.build(); }],
    scooter: [() => { const b = new VColBuilder(); addScooter(b, '#eceff1'); return b.build(); }, () => { const b = new VColBuilder(); addScooter(b, '#c94f7c'); return b.build(); }],
    car: [() => { const b = new VColBuilder(); addCar(b, '#e9eaec'); return b.build(); }, () => { const b = new VColBuilder(); addCar(b, '#b3392f'); return b.build(); }, () => { const b = new VColBuilder(); addCar(b, '#2f5d9e'); return b.build(); }],
  };

  const vehMat = new THREE.MeshLambertMaterial({ vertexColors: true });
  const instanced = [];
  const groups = new Map();
  for (const p of parked) {
    const key = p.type + ':' + (p.variant || 0);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(p);
  }
  const dummy = new THREE.Object3D();
  for (const [key, list] of groups) {
    const [type, vStr] = key.split(':');
    const builders = GEOS[type]; if (!builders) continue;
    const g = builders[Math.min(builders.length - 1, Number(vStr) || 0)]();
    const mesh = new THREE.InstancedMesh(g, vehMat, list.length);
    list.forEach((p, i) => {
      dummy.position.set(p.x, 0.02, p.z); dummy.rotation.set(0, p.heading, 0); dummy.scale.set(1, 1, 1); dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere?.();
    group.add(mesh); instanced.push(mesh);
  }

  // ---- trains: real rakes running along the OSM railway lines (Patna Junction, Rajendra Nagar, Kumhrar) ----
  const trains = [];
  let locoMesh = null, coachMesh = null;
  {
    const rw = (data.rails || []).map((r) => ({ r, len: (() => { let L = 0; for (let i = 2; i < r.p.length; i += 2) L += Math.hypot(r.p[i] - r.p[i - 2], r.p[i + 1] - r.p[i - 1]); return L; })() }))
      .filter((o) => o.len >= 620);
    for (const o of rw) {
      let best = 0;
      const step = Math.max(12, o.len / 90);
      for (let d = 0; d <= o.len; d += step) { const pt = pointAtDistance(o.r.p, d); best = Math.max(best, hotWeight(pt.x, pt.z)); }
      o.hot = best;
    }
    rw.sort((a, b) => (b.hot - a.hot) || (b.len - a.len));
    const pick = rw.filter((o) => o.hot >= 0.48).slice(0, 7);
    if (pick.length < 5) for (const o of rw) { if (pick.length >= 5) break; if (o.hot >= 0.3 && !pick.includes(o)) pick.push(o); }
    const CAR_GAP = 16.4, COACHES = 5;

    function addCoach(b, body, stripe) {
      // body (forward = +z)
      b.box(0, 0.55, 0, 2.5, 0.34, 13.6, 0, '#2b2d31', { top: 0.9 });        // underframe
      b.box(-0.95, 0.3, 4.9, 2.2, 0.42, 2.0, 0, '#222428'); b.box(0.95, 0.3, 4.9, 2.2, 0.42, 2.0, 0, '#222428');
      b.box(-0.95, 0.3, -4.9, 2.2, 0.42, 2.0, 0, '#222428'); b.box(0.95, 0.3, -4.9, 2.2, 0.42, 2.0, 0, '#222428');
      b.box(0, 2.02, 0, 2.9, 2.42, 14.6, 0, body, { top: 1.06 });
      b.box(0, 3.28, 0, 2.5, 0.16, 14.2, 0, '#b9c0c6', { top: 0.95 });
      b.box(0, 1.28, 0, 2.94, 0.16, 14.62, 0, stripe, { noBottom: true });
      // side windows (warm-lit at night) + doors
      for (const side of [-1, 1]) {
        for (let k = 0; k < 7; k++) {
          const wz = -5.6 + k * 1.86;
          b.box(side * 1.465, 2.35, wz, 0.04, 0.66, 1.2, 0, '#243a52', { top: 0.9 });
          b.box(side * 1.47, 2.35, wz, 0.03, 0.46, 0.95, 0, '#f0d48e', { top: 0.9 });
        }
        for (const dz of [-6.9, 6.9]) b.box(side * 1.47, 1.95, dz, 0.04, 2.0, 0.72, 0, '#2c3f54');
      }
      b.box(0, 2.02, 7.33, 2.1, 2.2, 0.08, 0, '#3c4854'); // end gangway
      b.box(0, 2.02, -7.33, 2.1, 2.2, 0.08, 0, '#3c4854');
      b.box(-0.9, 0.5, 7.2, 0.5, 0.5, 0.3, 0, '#1c1d20'); b.box(0.9, 0.5, 7.2, 0.5, 0.5, 0.3, 0, '#1c1d20');
    }
    function addLoco(b, body) {
      // WAP-4 style electric locomotive
      b.box(0, 0.62, 0, 2.55, 0.4, 14.8, 0, '#26282c', { top: 0.9 });
      b.box(-1.0, 0.32, 5.2, 2.3, 0.46, 2.3, 0, '#202226'); b.box(1.0, 0.32, 5.2, 2.3, 0.46, 2.3, 0, '#202226');
      b.box(-1.0, 0.32, -5.2, 2.3, 0.46, 2.3, 0, '#202226'); b.box(1.0, 0.32, -5.2, 2.3, 0.46, 2.3, 0, '#202226');
      b.box(0, 2.15, 0, 2.95, 2.5, 15.4, 0, body, { top: 1.08 });
      b.box(0, 3.5, 0, 2.55, 0.14, 14.8, 0, '#d0d4d8', { top: 0.95 });
      // cab windows + front windscreen + yellow warning band
      for (const side of [-1, 1]) {
        for (let k = 0; k < 3; k++) b.box(side * 1.49, 2.6, -3.4 + k * 3.2, 0.04, 0.62, 1.5, 0, '#1e3048');
        b.box(side * 1.5, 1.2, 0, 0.04, 0.28, 15.0, 0, '#f2c230');
      }
      b.box(0, 2.65, 7.72, 2.3, 0.8, 0.06, 0, '#182b40');
      b.box(0, 1.12, 7.72, 2.7, 0.34, 0.07, 0, '#f2c230');
      b.box(0, 0.72, 7.85, 2.6, 0.34, 0.34, 0, '#1c1d20'); // buffer beam
      b.box(-0.85, 1.02, 7.9, 0.34, 0.24, 0.08, 0, '#fff6cf'); b.box(0.85, 1.02, 7.9, 0.34, 0.24, 0.08, 0, '#fff6cf');
      b.box(-0.85, 0.54, 7.86, 0.2, 0.12, 0.06, 0, '#d62828'); b.box(0.85, 0.54, 7.86, 0.2, 0.12, 0.06, 0, '#d62828');
      // pantograph on the roof
      b.box(0, 3.64, 1.5, 1.3, 0.08, 0.08, 0, '#3b3f45');
      b.box(0.3, 3.95, 1.5, 0.06, 0.62, 0.06, 0.4, '#3b3f45');
      b.box(-0.3, 3.95, 2.0, 0.06, 0.62, 0.06, -0.4, '#3b3f45');
      b.box(0, 4.3, 1.75, 1.6, 0.07, 0.12, 0, '#2a2d31');
      b.box(0, 4.3, 4.6, 1.0, 0.46, 1.5, 0, '#6f7479', { top: 0.95 }); // roof equipment
    }
    const standAlone = pick.map((o, i) => {
      const body = i % 3 === 0 ? '#1d5fa8' : i % 3 === 1 ? '#b02a2a' : '#2b6f4e';
      return { way: o.r, len: o.len, s: (o.len * (0.15 + 0.11 * i)) % o.len, dir: i % 2 === 0 ? 1 : -1, speed: o.len < 1200 ? 8.5 + R() * 2 : 11 + R() * 4, body, cars: COACHES + 1, gap: CAR_GAP };
    });
    if (standAlone.length) {
      const coachBody = ['#1c4f8f', '#1b5d8f', '#274f7c'];
      const cg = (() => { const b = new VColBuilder(); addCoach(b, coachBody[0], '#e8e2d0'); return b.build(); })();
      const lg = (() => { const b = new VColBuilder(); addLoco(b, '#c1352b'); return b.build(); })();
      coachMesh = new THREE.InstancedMesh(cg, vehMat, standAlone.length * COACHES);
      locoMesh = new THREE.InstancedMesh(lg, vehMat, standAlone.length);
      coachMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); locoMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      coachMesh.frustumCulled = false; locoMesh.frustumCulled = false;
      group.add(coachMesh, locoMesh);
      standAlone.forEach((tr, i) => { tr.locoIdx = i; tr.coachBase = i * COACHES; trains.push(tr); });
      // every rake also halts at Patna Junction (so any train can be boarded there)
      for (const tr of trains) {
        let bestD = Infinity, bestS = -1;
        for (let s = 0; s < tr.len; s += 20) {
          const pt = pointAtDistance(tr.way.p, s);
          const d = Math.hypot(pt.x + 1266, pt.z - 1092);
          if (d < bestD) { bestD = d; bestS = s; }
        }
        tr.stopS = bestD < 140 ? bestS : -1;
        tr.dwell = 0; tr.stopped = false;
      }
    }
    stats.trains = trains.length;
  }
  const _trm = new THREE.Matrix4(), _trq = new THREE.Quaternion(), _trp = new THREE.Vector3(), _trs = new THREE.Vector3(1, 1, 1), _trup = new THREE.Vector3(0, 1, 0);
  function updateTrains(dt) {
    if (!trains.length) return;
    for (const tr of trains) {
      if (tr.dwell > 0) {
        tr.dwell -= dt;
        tr.stopped = true;
      } else {
        tr.stopped = false;
        const prevS = tr.s;
        tr.s += tr.dir * tr.speed * dt;
        if (tr.s > tr.len + 25) tr.s -= tr.len + 50; else if (tr.s < -25) tr.s += tr.len + 50;
        if (tr.stopS >= 0) {
          const crossed = tr.dir > 0 ? (prevS < tr.stopS && tr.s >= tr.stopS) : (prevS > tr.stopS && tr.s <= tr.stopS);
          if (crossed) { tr.s = tr.stopS; tr.dwell = 9; tr.stopped = true; }
        }
      }
      for (let k = 0; k < tr.cars; k++) {
        let d = tr.s - tr.dir * k * tr.gap;
        d = ((d % tr.len) + tr.len) % tr.len;
        const pt = pointAtDistance(tr.way.p, d);
        const h = pt.angle + (tr.dir < 0 ? Math.PI : 0);
        // gentle sway on the bogies so the rake feels alive
        const bob = Math.sin(timeNow * 7 + k * 1.1 + tr.locoIdx) * 0.012;
        _trp.set(pt.x, 0.088 + bob, pt.z); _trq.setFromAxisAngle(_trup, h); _trm.compose(_trp, _trq, _trs);
        if (k === 0) locoMesh.setMatrixAt(tr.locoIdx, _trm);
        else coachMesh.setMatrixAt(tr.coachBase + (k - 1), _trm);
      }
    }
    locoMesh.instanceMatrix.needsUpdate = true; coachMesh.instanceMatrix.needsUpdate = true;
  }

  // ---- Patna–Gaya passenger rake: runs the corridor, dwells at every station, ping-pongs Jn<->Gaya ----
  function updateGayaTrain(dt) {
    const tr = gayaTrain;
    if (!tr) return;
    if (tr.dwell > 0) {
      tr.dwell -= dt;
      tr.speed = 0;
      if (tr.dwell <= 0) tr.events.push({ type: 'depart', name: tr.stops[tr.stopIdx].name, idx: tr.stopIdx });
    } else {
      const target = tr.stops[tr.nextIdx].s;
      const dist = Math.abs(target - tr.s);
      const cruise = tr.cruise * (tr.speedMul || 1);
      tr.speed = Math.min(tr.speed + tr.accel * dt * (tr.speedMul || 1), cruise, Math.max(2.0, dist * 0.5));
      tr.s += tr.dir * tr.speed * dt;
      const passed = tr.dir > 0 ? tr.s >= target : tr.s <= target;
      if (passed || dist < 0.8) {
        tr.s = target; tr.speed = 0;
        tr.stopIdx = tr.nextIdx;
        const stn = tr.stops[tr.stopIdx];
        tr.atStation = stn;
        const terminal = tr.stopIdx === 0 || tr.stopIdx === tr.stops.length - 1;
        tr.dwell = terminal ? 12 : 6;
        tr.events.push({ type: 'arrive', name: stn.name, idx: tr.stopIdx, terminal });
        if (tr.stopIdx >= tr.stops.length - 1) { tr.dir = -1; tr.nextIdx = tr.stops.length - 2; }
        else if (tr.stopIdx <= 0) { tr.dir = 1; tr.nextIdx = 1; }
        else tr.nextIdx = tr.stopIdx + tr.dir;
      }
    }
    const wrapped = ((tr.s % tr.len) + tr.len) % tr.len;
    const pt = pointAtDistance(tr.way.p, wrapped);
    const h = pt.angle + (tr.dir < 0 ? Math.PI : 0);
    const bob = Math.sin(performance.now() / 110 + tr.s * 0.05) * 0.012 * Math.min(1, tr.speed / 8);
    tr.group.position.set(pt.x, 0.1 + bob, pt.z);
    tr.group.rotation.y = h;
    tr.stopped = tr.dwell > 0;
    tr.heading = h;
  }

  // ---- moving traffic: autos, e-rickshaws, bikes, cars & cycles cruising the main roads --------
  const traffic = [];
  const trafficMeshes = [];
  {
    const classes = { trunk: 1.15, primary: 1.15, secondary: 1.0, tertiary: 0.9 };
    const ways = geo.roadWays.filter((w) => classes[w.c] && w.len >= 70 && w.len <= 3200);
    const cands = [];
    for (const w of ways) {
      const mid = pointAtDistance(w.p, w.len / 2);
      if (!mid || !isFinite(mid.x)) continue;
      const hw = hotWeight(mid.x, mid.z);
      if (hw < 0.32) continue;
      if (Math.abs(mid.z + 140) < 14 && mid.x > -1040 && mid.x < -500) continue; // metro construction corridor: traffic routed around the piers
      cands.push({ w, pri: classes[w.c] * hw * (0.55 + R() * 0.6) });
    }
    cands.sort((a, b) => b.pri - a.pri);
    // [type, variant, probability, minSpeed, maxSpeed, laneOffset, wheelRadius]
    const TYPES = [
      ['auto', 0, 0.27, 5.6, 7.8, 1.35, 0.24], ['erickshaw', 0, 0.17, 5.0, 6.6, 1.3, 0.24],
      ['car', 0, 0.11, 8.0, 10.5, 1.7, 0.32], ['car', 1, 0.08, 8.0, 10.5, 1.7, 0.32],
      ['bike', 0, 0.14, 9.0, 12.5, 1.0, 0.28], ['bike', 1, 0.09, 9.0, 12.5, 1.0, 0.28],
      ['scooter', 0, 0.08, 7.2, 9.5, 1.1, 0.26], ['rickshaw', 0, 0.06, 3.4, 4.4, 1.2, 0.36],
    ];
    const pickType = () => { let r = R(); for (const t of TYPES) { if (r < t[2]) return t; r -= t[2]; } return TYPES[0]; };
    const MAX_AGENTS = 78;
    outerTraffic:
    for (const c of cands) {
      const w = c.w, len = w.len;
      const st = ROAD_W[w.c] || 8;
      const n = Math.min(4, Math.max(1, Math.round((len / 95) * (0.5 + R() * 0.7))));
      for (let i = 0; i < n; i++) {
        if (traffic.length >= MAX_AGENTS) break outerTraffic;
        const t = pickType();
        const dir = R() < 0.5 ? 1 : -1;
        const lane = Math.min(t[5], Math.max(0.8, st / 2 - 1.0));
        traffic.push({
          way: w, len, s: ((i + R() * 0.4) / n) * len, dir, speed: t[3] + (t[4] - t[3]) * R(),
          type: t[0], variant: t[1], lane, wheelR: t[6], mesh: null, idx: 0,
        });
      }
    }
    const tGroups = new Map();
    for (const a of traffic) { const key = a.type + ':' + a.variant; if (!tGroups.has(key)) tGroups.set(key, []); tGroups.get(key).push(a); }
    for (const [key, list] of tGroups) {
      const [type, vStr] = key.split(':');
      const builders = GEOS[type]; if (!builders) { for (const a of list) a.dead = true; continue; }
      const g = builders[Math.min(builders.length - 1, Number(vStr) || 0)]();
      const mesh = new THREE.InstancedMesh(g, vehMat, list.length);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.frustumCulled = false;
      group.add(mesh); trafficMeshes.push(mesh);
      list.forEach((a, i) => { a.mesh = mesh; a.idx = i; });
    }
    stats.traffic = traffic.filter((a) => !a.dead).length;
  }
  const _tm = new THREE.Matrix4(), _tq = new THREE.Quaternion(), _tp = new THREE.Vector3(), _ts = new THREE.Vector3(1, 1, 1), _tup = new THREE.Vector3(0, 1, 0);
  function updateTraffic(dt) {
    if (!trafficMeshes.length) return;
    for (const a of traffic) {
      if (a.dead) continue;
      a.s += a.speed * dt * a.dir;
      if (a.s > a.len) a.s -= a.len; else if (a.s < 0) a.s += a.len;
      const pt = pointAtDistance(a.way.p, Math.min(a.len - 0.02, Math.max(0.02, a.s)));
      const tx = Math.sin(pt.angle), tz = Math.cos(pt.angle);
      // left-hand traffic (India): keep to the left of the direction of travel
      const lx = -tz, lz = tx;
      const d = a.dir * a.lane;
      const x = pt.x + lx * d, z = pt.z + lz * d;
      const heading = a.dir > 0 ? pt.angle : pt.angle + Math.PI;
      // tiny bounce so vehicles feel alive on Patna's potholed roads
      const bounce = Math.sin(timeNow * 9 + a.idx * 2.3 + a.s * 0.15) * 0.012 * Math.min(1, a.speed / 6);
      _tp.set(x, 0.083 + bounce, z); _tq.setFromAxisAngle(_tup, heading); _tm.compose(_tp, _tq, _ts);
      a.mesh.setMatrixAt(a.idx, _tm);
      if (trafficShadow && a.shadowIdx != null) {
        _tp.set(x, 0.0835, z); _ts.set(a.shadowScale[0] * 2, 1, a.shadowScale[1] * 2); _tm.compose(_tp, _tq, _ts);
        trafficShadow.setMatrixAt(a.shadowIdx, _tm); _ts.set(1, 1, 1);
      }
    }
    for (const m of trafficMeshes) m.instanceMatrix.needsUpdate = true;
    if (trafficShadow) trafficShadow.instanceMatrix.needsUpdate = true;
  }
  let timeNow = 0;

  // ---- soft blob shadows: one instanced mesh for all static props, one dynamic for moving traffic
  let shadowMesh = null, trafficShadow = null;
  if (shadowItems.length) {
    shadowMesh = makeShadowMesh(shadowItems, 0.081, 1);
    group.add(shadowMesh);
  }
  {
    const tg = new THREE.PlaneGeometry(1, 1); tg.rotateX(-Math.PI / 2);
    const tm = new THREE.MeshBasicMaterial({ map: blobTexture(), transparent: true, depthWrite: false, opacity: 1, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2, toneMapped: false });
    const live = traffic.filter((a) => !a.dead);
    trafficShadow = new THREE.InstancedMesh(tg, tm, Math.max(1, live.length));
    trafficShadow.count = live.length;
    trafficShadow.renderOrder = 2;
    trafficShadow.frustumCulled = false;
    trafficShadow.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    live.forEach((a, i) => {
      a.shadowIdx = i;
      a.shadowScale = a.type === 'car' ? [1.15, 2.1] : a.type === 'rickshaw' ? [0.7, 1.15] : (a.type === 'bike' || a.type === 'scooter') ? [0.5, 1.0] : [0.8, 1.35];
    });
    group.add(trafficShadow);
  }

  return {
    group, stats, trains, gayaTrain, wireSpans, stallSpots, poleSpots, transformerSpots,
    currentPulses: currentPts ? currentPts.userData.pulses : null,
    update(env, dt, time) {
      const night = env.nightFactor || 0;
      timeNow = time;
      const glow = Math.min(0.78, Math.max(0, night * 0.9 - 0.06));
      signMat.emissiveIntensity = glow;
      posterMat.emissiveIntensity = glow;
      if (bulbPoints) {
        bulbPoints.material.opacity = Math.min(0.95, Math.max(0, night * 1.15 - 0.1));
        bulbPoints.visible = night > 0.04;
      }
      // traffic slows a little at night / in rain, and never needs more than 60 fps worth of steps
      const step = Math.min(dt, 0.1);
      const slow = (1 - night * 0.25) * (1 - (env.rain || 0) * 0.2);
      updateTraffic(step * slow);
      updateTrains(step);
      updateGayaTrain(step);
      // electricity "current" pulses racing along the overhead wires
      if (currentPts && wireSpans.length) {
        const pulses = currentPts.userData.pulses;
        const arr = currentPts.geometry.attributes.position.array;
        for (let i = 0; i < pulses.length; i++) {
          const p = pulses[i];
          p.t += p.dir * p.sp * step * 1.6;
          if (p.t > 1 || p.t < 0) { p.t = p.dir > 0 ? 0 : 1; p.span = (p.span + 37 + i * 13) % wireSpans.length; }
          const s = wireSpans[p.span];
          arr[i * 3] = s.ax + (s.bx - s.ax) * p.t; arr[i * 3 + 1] = s.ay + (s.by - s.ay) * p.t; arr[i * 3 + 2] = s.az + (s.bz - s.az) * p.t;
        }
        currentPts.geometry.attributes.position.needsUpdate = true;
        const flick = 0.5 + 0.22 * Math.sin(time * 19) + 0.12 * Math.sin(time * 31 + 1.3);
        currentPts.material.opacity = (0.28 + night * 0.55) * flick;
      }
    },
  };
}
