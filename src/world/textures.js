// Procedural canvas textures generated at runtime (no external image files, works offline).
import * as THREE from 'three';

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** Asphalt: light neutral grey so vertex colours set the final road tone. Tiles along the road. */
export function makeAsphaltTexture() {
  const W = 256, H = 512;
  const c = canvas(W, H), x = c.getContext('2d');
  const r = rng(97);
  x.fillStyle = '#d9d6d0'; x.fillRect(0, 0, W, H);
  // long tonal streaks along the driving direction (u = across, v = along)
  for (let i = 0; i < 40; i++) {
    const u = r() * W, w = 6 + r() * 30;
    x.fillStyle = r() < 0.5 ? `rgba(120,114,104,${0.05 + r() * 0.07})` : `rgba(255,252,244,${0.05 + r() * 0.07})`;
    x.fillRect(u - w / 2, 0, w, H);
  }
  // worn wheel tracks (two darker bands per lane) + dusty edges
  const band = (u, w, a) => {
    const g = x.createLinearGradient(u - w, 0, u + w, 0);
    g.addColorStop(0, 'rgba(70,66,60,0)'); g.addColorStop(0.5, `rgba(70,66,60,${a})`); g.addColorStop(1, 'rgba(70,66,60,0)');
    x.fillStyle = g; x.fillRect(u - w, 0, w * 2, H);
  };
  band(W * 0.26, 20, 0.2); band(W * 0.74, 20, 0.2);
  // dust / sand along the kerbs (u = 0 and u = 1)
  for (const u of [0, W]) {
    const g = x.createLinearGradient(u === 0 ? 0 : W, 0, u === 0 ? 26 : W - 26, 0);
    g.addColorStop(0, 'rgba(186,160,120,0.6)'); g.addColorStop(1, 'rgba(186,160,120,0)');
    x.fillStyle = g; x.fillRect(u === 0 ? 0 : W - 26, 0, 26, H);
  }
  // aggregate speckle
  for (let i = 0; i < 9000; i++) {
    const v = r();
    x.fillStyle = v < 0.5 ? 'rgba(52,50,46,0.2)' : v < 0.85 ? 'rgba(250,248,240,0.24)' : 'rgba(150,120,90,0.3)';
    const s = 0.8 + r() * 1.8;
    x.fillRect(r() * W, r() * H, s, s);
  }
  // patches / repairs (slightly darker rectangles)
  for (let i = 0; i < 7; i++) {
    x.fillStyle = `rgba(70,66,60,${0.1 + r() * 0.1})`;
    x.fillRect(r() * W * 0.8, r() * H, 30 + r() * 70, 14 + r() * 30);
  }
  // hairline cracks
  x.strokeStyle = 'rgba(50,46,40,0.45)'; x.lineWidth = 1.2;
  for (let i = 0; i < 12; i++) {
    let px = r() * W, py = r() * H, a = Math.PI / 2 + (r() - 0.5) * 1.6;
    x.beginPath(); x.moveTo(px, py);
    for (let k = 0; k < 6; k++) { a += (r() - 0.5) * 1.1; px += Math.cos(a) * (6 + r() * 14); py += Math.sin(a) * (10 + r() * 22); x.lineTo(px, py); }
    x.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

/** Concrete slabs for footpaths & kerbs: paver grid, speckle, stained joints. */
export function makeConcreteTexture() {
  const S = 512;
  const c = canvas(S, S), x = c.getContext('2d');
  const r = rng(71);
  x.fillStyle = '#cdc6b6'; x.fillRect(0, 0, S, S);
  for (let i = 0; i < 120; i++) {
    const px = r() * S, py = r() * S, rad = 12 + r() * 60;
    const g = x.createRadialGradient(px, py, 0, px, py, rad);
    const dark = r() < 0.55;
    g.addColorStop(0, dark ? 'rgba(96,90,78,0.16)' : 'rgba(246,242,230,0.16)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g; x.beginPath(); x.arc(px, py, rad, 0, 6.283); x.fill();
  }
  for (let i = 0; i < 7000; i++) {
    const v = r();
    x.fillStyle = v < 0.5 ? 'rgba(84,78,66,0.22)' : 'rgba(250,246,236,0.24)';
    const s = 0.8 + r() * 1.6;
    x.fillRect(r() * S, r() * S, s, s);
  }
  // slab joints every 128 px with a dark gap + light edge
  for (const p of [0, 128, 256, 384]) {
    x.fillStyle = 'rgba(66,60,50,0.55)'; x.fillRect(0, p, S, 3); x.fillRect(p, 0, 3, S);
    x.fillStyle = 'rgba(255,252,242,0.35)'; x.fillRect(0, p + 3, S, 2); x.fillRect(p + 3, 0, 2, S);
  }
  // cracks & stains
  x.strokeStyle = 'rgba(80,72,60,0.4)'; x.lineWidth = 1.1;
  for (let i = 0; i < 8; i++) {
    let px = r() * S, py = r() * S, a = r() * 6.28;
    x.beginPath(); x.moveTo(px, py);
    for (let k = 0; k < 5; k++) { a += (r() - 0.5) * 1.2; px += Math.cos(a) * 14; py += Math.sin(a) * 14; x.lineTo(px, py); }
    x.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

/** Leaf-cluster cards for tree canopies: transparent background, alphaTest material. */
export function makeLeafTexture() {
  const S = 256;
  const c = canvas(S, S), x = c.getContext('2d');
  const r = rng(113);
  const greens = ['#3d7a34', '#4c8a3f', '#5da34a', '#2f6333', '#6aa84f', '#57963f'];
  for (let i = 0; i < 520; i++) {
    // denser toward the centre of the card
    const a = r() * 6.283, rad = Math.pow(r(), 0.6) * S * 0.46;
    const px = S / 2 + Math.cos(a) * rad, py = S / 2 + Math.sin(a) * rad * 0.82;
    const len = 7 + r() * 13, wid = len * (0.32 + r() * 0.2);
    x.save(); x.translate(px, py); x.rotate(r() * 6.283);
    x.fillStyle = greens[Math.floor(r() * greens.length)];
    x.globalAlpha = 0.82 + r() * 0.18;
    x.beginPath(); x.ellipse(0, 0, len / 2, wid / 2, 0, 0, 6.283); x.fill();
    x.globalAlpha = 0.5; x.strokeStyle = 'rgba(24,52,20,0.6)'; x.lineWidth = 1;
    x.beginPath(); x.moveTo(-len / 2, 0); x.lineTo(len / 2, 0); x.stroke();
    x.restore();
  }
  x.globalAlpha = 1;
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** Lawn / park grass, seamless, tiles every ~8 m. Bright enough that vertex colours can tint it. */
export function makeGrassTexture() {
  const S = 512;
  const c = canvas(S, S), x = c.getContext('2d');
  const r = rng(31);
  x.fillStyle = '#64874d'; x.fillRect(0, 0, S, S);
  // soft mottling (sun-bleached and lush patches)
  for (let i = 0; i < 110; i++) {
    const px = r() * S, py = r() * S, rad = 18 + r() * 70;
    const tcol = r();
    const col = tcol < 0.42 ? [124, 156, 94] : tcol < 0.72 ? [84, 118, 70] : tcol < 0.9 ? [146, 146, 88] : [150, 128, 94];
    const a = 0.16 + r() * 0.2;
    const g = x.createRadialGradient(px, py, 0, px, py, rad);
    g.addColorStop(0, `rgba(${col[0]},${col[1]},${col[2]},${a})`);
    g.addColorStop(1, `rgba(${col[0]},${col[1]},${col[2]},0)`);
    x.fillStyle = g;
    for (const dx of [-S, 0, S]) for (const dy of [-S, 0, S]) {
      if (px + dx + rad < 0 || px + dx - rad > S || py + dy + rad < 0 || py + dy - rad > S) continue;
      x.save(); x.translate(dx, dy); x.beginPath(); x.arc(px, py, rad, 0, 6.283); x.fill(); x.restore();
    }
  }
  // thousands of blades (tiny vertical strokes with lighter tips)
  for (let i = 0; i < 9000; i++) {
    const px = r() * S, py = r() * S, h = 2 + r() * 4;
    const t = r();
    x.strokeStyle = t < 0.4 ? `rgba(${46 + r() * 20 | 0},${86 + r() * 24 | 0},${42 + r() * 20 | 0},0.5)`
      : t < 0.82 ? `rgba(${104 + r() * 30 | 0},${142 + r() * 28 | 0},${76 + r() * 22 | 0},0.5)`
      : `rgba(${156 + r() * 28 | 0},${166 + r() * 20 | 0},${98 + r() * 20 | 0},0.42)`;
    x.lineWidth = 0.8 + r() * 0.8;
    x.beginPath(); x.moveTo(px, py); x.lineTo(px + (r() - 0.5) * 2.2, py - h); x.stroke();
  }
  // worn earth patches & tiny flowers
  for (let i = 0; i < 30; i++) {
    const px = r() * S, py = r() * S, rad = 8 + r() * 30;
    const g = x.createRadialGradient(px, py, 0, px, py, rad);
    g.addColorStop(0, 'rgba(150,126,90,0.5)'); g.addColorStop(1, 'rgba(150,126,90,0)');
    x.fillStyle = g; x.beginPath(); x.arc(px, py, rad, 0, 6.283); x.fill();
  }
  for (let i = 0; i < 90; i++) {
    x.fillStyle = r() < 0.5 ? 'rgba(250,244,214,0.85)' : 'rgba(248,206,92,0.85)';
    x.fillRect(r() * S, r() * S, 1.6, 1.6);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

/** Concrete rooftop: slabs, water stains, moss and tar patches, seamless, tiles every ~9 m. */
export function makeRoofTexture() {
  const S = 512;
  const c = canvas(S, S), x = c.getContext('2d');
  const r = rng(53);
  x.fillStyle = '#cfc8ba'; x.fillRect(0, 0, S, S);
  for (let i = 0; i < 140; i++) {
    const px = r() * S, py = r() * S, rad = 8 + r() * 46;
    const dark = r() < 0.6;
    const col = dark ? [90, 84, 74] : [238, 232, 220];
    const g = x.createRadialGradient(px, py, 0, px, py, rad);
    g.addColorStop(0, `rgba(${col[0]},${col[1]},${col[2]},${0.1 + r() * 0.16})`); g.addColorStop(1, `rgba(${col[0]},${col[1]},${col[2]},0)`);
    x.fillStyle = g;
    for (const dx of [-S, 0, S]) for (const dy of [-S, 0, S]) {
      if (px + dx + rad < 0 || px + dx - rad > S || py + dy + rad < 0 || py + dy - rad > S) continue;
      x.save(); x.translate(dx, dy); x.beginPath(); x.arc(px, py, rad, 0, 6.283); x.fill(); x.restore();
    }
  }
  // slab joints
  x.strokeStyle = 'rgba(70,64,56,0.4)'; x.lineWidth = 2;
  for (const p of [0, 170, 341, 511]) { x.beginPath(); x.moveTo(0, p); x.lineTo(S, p); x.stroke(); x.beginPath(); x.moveTo(p, 0); x.lineTo(p, S); x.stroke(); }
  x.strokeStyle = 'rgba(255,250,240,0.35)'; x.lineWidth = 1;
  for (const p of [2, 172, 343]) { x.beginPath(); x.moveTo(0, p); x.lineTo(S, p); x.stroke(); }
  // moss & grime
  for (let i = 0; i < 26; i++) {
    const px = r() * S, py = r() * S, rad = 6 + r() * 22;
    const g = x.createRadialGradient(px, py, 0, px, py, rad);
    g.addColorStop(0, r() < 0.5 ? 'rgba(88,104,62,0.34)' : 'rgba(52,48,42,0.3)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g; x.beginPath(); x.arc(px, py, rad, 0, 6.283); x.fill();
  }
  // grit
  for (let i = 0; i < 2200; i++) {
    x.fillStyle = r() < 0.5 ? 'rgba(60,54,46,0.2)' : 'rgba(250,246,236,0.22)';
    x.fillRect(r() * S, r() * S, 1 + r() * 2, 1 + r() * 2);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

/** Ground texture: warm dusty earth, patches of grass, bare soil and stone chips. Seamless. */
export function makeGroundTexture() {
  const S = 1024;
  const c = canvas(S, S), x = c.getContext('2d');
  const r = rng(7);
  x.fillStyle = '#a3947c'; x.fillRect(0, 0, S, S);
  // soft colour fields (grass, dusty earth, darker soil) wrapped for seamless tiling
  const blot = (px, py, rad, col, a) => {
    const g = x.createRadialGradient(px, py, 0, px, py, rad);
    g.addColorStop(0, `rgba(${col[0]},${col[1]},${col[2]},${a})`);
    g.addColorStop(0.6, `rgba(${col[0]},${col[1]},${col[2]},${a * 0.45})`);
    g.addColorStop(1, `rgba(${col[0]},${col[1]},${col[2]},0)`);
    x.fillStyle = g;
    for (const dx of [-S, 0, S]) for (const dy of [-S, 0, S]) {
      if (px + dx + rad < 0 || px + dx - rad > S || py + dy + rad < 0 || py + dy - rad > S) continue;
      x.save(); x.translate(dx, dy); x.beginPath(); x.arc(px, py, rad, 0, 6.283); x.fill(); x.restore();
    }
  };
  const palettes = [[92, 128, 72], [104, 138, 78], [84, 116, 68], [124, 112, 90], [136, 122, 98], [108, 98, 80], [142, 130, 108], [86, 120, 70]];
  for (let i = 0; i < 180; i++) {
    const col = palettes[Math.floor(r() * palettes.length)];
    blot(r() * S, r() * S, 30 + r() * 120, col, 0.2 + r() * 0.24);
  }
  // low patches of grass / weeds (kept small so the ground reads crisp up close)
  for (let i = 0; i < 3600; i++) {
    const px = r() * S, py = r() * S;
    const green = r() < 0.7;
    x.strokeStyle = green ? `rgba(${66 + r() * 34 | 0},${104 + r() * 40 | 0},${48 + r() * 26 | 0},0.5)` : 'rgba(104,90,68,0.36)';
    x.lineWidth = 0.8 + r() * 0.9;
    for (let k = 0; k < 3; k++) {
      x.beginPath(); x.moveTo(px + k * 1.3, py); x.lineTo(px + k * 1.3 + (r() - 0.5) * 4, py - 2 - r() * 4); x.stroke();
    }
  }
  // tiny pebbles / debris / grit
  for (let i = 0; i < 9000; i++) {
    const v = r();
    x.fillStyle = v < 0.42 ? 'rgba(72,62,46,0.26)' : v < 0.84 ? 'rgba(232,220,194,0.26)' : 'rgba(242,228,150,0.5)';
    const s = 0.9 + r() * 1.7;
    x.fillRect(r() * S, r() * S, s, s);
  }
  // faint dry-earth cracks
  x.strokeStyle = 'rgba(92,80,62,0.22)'; x.lineWidth = 1.2;
  for (let i = 0; i < 70; i++) {
    let px = r() * S, py = r() * S, a = r() * 6.28;
    x.beginPath(); x.moveTo(px, py);
    for (let k = 0; k < 5; k++) { a += (r() - 0.5) * 1.3; px += Math.cos(a) * (8 + r() * 16); py += Math.sin(a) * (8 + r() * 16); x.lineTo(px, py); }
    x.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}

/** Water surface: slow ripple normal-ish pattern drawn into a colour+alpha map. */
export function makeWaterTexture() {
  const c = canvas(256, 256), x = c.getContext('2d');
  const r = rng(19);
  x.fillStyle = '#2a5665'; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 140; i++) {
    const y = r() * 256, len = 20 + r() * 70, px = r() * 256;
    x.strokeStyle = r() < 0.5 ? 'rgba(160,205,210,0.20)' : 'rgba(15,40,55,0.25)';
    x.lineWidth = 1 + r() * 2;
    x.beginPath();
    for (let k = 0; k < len; k += 8) {
      const yy = y + Math.sin((px + k) * 0.06 + i) * 2.2;
      if (k === 0) x.moveTo(px + k, yy); else x.lineTo(px + k, yy);
    }
    x.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** Flag of India, simple canvas. */
export function makeFlagTexture() {
  const c = canvas(256, 170), x = c.getContext('2d');
  x.fillStyle = '#ff9933'; x.fillRect(0, 0, 256, 57);
  x.fillStyle = '#ffffff'; x.fillRect(0, 57, 256, 57);
  x.fillStyle = '#138808'; x.fillRect(0, 114, 256, 56);
  x.strokeStyle = '#000080'; x.lineWidth = 3;
  x.beginPath(); x.arc(128, 85, 21, 0, 6.283); x.stroke();
  for (let i = 0; i < 24; i++) {
    const a = i * Math.PI / 12;
    x.beginPath(); x.moveTo(128, 85); x.lineTo(128 + Math.cos(a) * 20, 85 + Math.sin(a) * 20); x.stroke();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

/** Clock face texture. */
export function makeClockTexture() {
  const c = canvas(128, 128), x = c.getContext('2d');
  x.fillStyle = '#f4ecd8'; x.beginPath(); x.arc(64, 64, 60, 0, 6.283); x.fill();
  x.strokeStyle = '#22303e'; x.lineWidth = 6; x.stroke();
  x.fillStyle = '#22303e';
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6;
    x.beginPath(); x.arc(64 + Math.cos(a) * 48, 64 + Math.sin(a) * 48, i % 3 === 0 ? 4 : 2, 0, 6.283); x.fill();
  }
  x.lineWidth = 5; x.lineCap = 'round';
  x.beginPath(); x.moveTo(64, 64); x.lineTo(64 + 22, 64 - 16); x.stroke(); // hour
  x.lineWidth = 3.5;
  x.beginPath(); x.moveTo(64, 64); x.lineTo(64 - 10, 64 - 40); x.stroke(); // minute
  x.fillStyle = '#b23a2a'; x.beginPath(); x.arc(64, 64, 5, 0, 6.283); x.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

/** Soft cloud texture for sky billboards. */
export function makeCloudTexture() {
  const c = canvas(256, 128), x = c.getContext('2d');
  const r = rng(31);
  for (let i = 0; i < 26; i++) {
    const px = 40 + r() * 176, py = 45 + r() * 50, rad = 16 + r() * 30;
    const g = x.createRadialGradient(px, py, 0, px, py, rad);
    g.addColorStop(0, 'rgba(255,255,255,0.55)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.beginPath(); x.arc(px, py, rad, 0, 6.283); x.fill();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

/** Rain streak texture for LineSegments/points. */
export function makeRainTexture() {
  const c = canvas(16, 64), x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, 64);
  g.addColorStop(0, 'rgba(200,225,255,0)'); g.addColorStop(0.5, 'rgba(220,238,255,0.85)'); g.addColorStop(1, 'rgba(200,225,255,0)');
  x.fillStyle = g; x.fillRect(6, 0, 4, 64);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

/** Puddle alpha blob. */
export function makePuddleTexture() {
  const c = canvas(128, 128), x = c.getContext('2d');
  const g = x.createRadialGradient(64, 64, 4, 64, 64, 62);
  g.addColorStop(0, 'rgba(180,205,215,0.55)'); g.addColorStop(0.55, 'rgba(120,150,165,0.32)'); g.addColorStop(1, 'rgba(120,150,165,0)');
  x.fillStyle = g; x.beginPath();
  for (let i = 0; i <= 24; i++) {
    const a = i / 24 * Math.PI * 2, rr = 48 + Math.sin(a * 3 + 1) * 6 + Math.sin(a * 5) * 4;
    const px = 64 + Math.cos(a) * rr, py = 64 + Math.sin(a) * rr * 0.8;
    if (i === 0) x.moveTo(px, py); else x.lineTo(px, py);
  }
  x.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
