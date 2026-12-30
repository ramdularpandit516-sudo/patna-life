import * as THREE from 'three';

const FONT_HI = '"Nirmala UI", "Mangal", "Noto Sans Devanagari", sans-serif';
const FONT_EN = '"Bahnschrift", "Arial Narrow", "Segoe UI", sans-serif';

/** Paint a crisp signboard texture on a 2D canvas. */
export function makeSignTexture(lines, opts = {}) {
  const w = opts.w || 768, h = opts.h || 192;
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext('2d');
  const bg = opts.bg || '#0e1a2b';
  const accent = opts.accent || '#e8a33a';
  // background
  if (opts.gradient) {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, opts.gradient[0]); g.addColorStop(1, opts.gradient[1]);
    ctx.fillStyle = g;
  } else ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);
  // subtle paper grain
  ctx.globalAlpha = 0.06;
  for (let i = 0; i < 220; i++) {
    ctx.fillStyle = i % 2 ? '#ffffff' : '#000000';
    ctx.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 3, 1);
  }
  ctx.globalAlpha = 1;
  if (opts.border !== false) {
    ctx.strokeStyle = accent; ctx.lineWidth = Math.max(4, h * 0.035);
    const m = ctx.lineWidth * 1.2;
    ctx.strokeRect(m, m, w - m * 2, h - m * 2);
  }
  if (opts.stripe) {
    ctx.fillStyle = accent; ctx.fillRect(0, h - Math.max(8, h * 0.09), w, Math.max(8, h * 0.09));
  }
  const rows = lines.map((l) => (typeof l === 'string' ? { text: l } : l));
  const totalWeight = rows.reduce((s, r) => s + (r.size || 1), 0);
  let y = 0;
  for (const r of rows) {
    const rh = (h * (r.size || 1)) / totalWeight;
    const size = Math.floor(rh * (r.fill || 0.72));
    ctx.font = `${r.weight || 800} ${size}px ${r.hi ? FONT_HI : FONT_EN}`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = r.color || opts.fg || '#f4ead8';
    const cy = y + rh * 0.5 + (r.dy || 0);
    // text shadow for legibility
    ctx.shadowColor = 'rgba(0,0,0,0.45)'; ctx.shadowBlur = 4; ctx.shadowOffsetY = 2;
    ctx.fillText(r.text, w / 2, cy);
    ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
    y += rh;
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

/** A double-sided signboard mesh on two posts. */
export function makeSignBoard(lines, opts = {}) {
  const width = opts.width || 7.2, height = opts.height || 1.8;
  const g = new THREE.Group();
  const tex = makeSignTexture(lines, opts);
  const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8, metalness: 0.05, emissive: new THREE.Color('#ffffff'), emissiveMap: tex, emissiveIntensity: opts.glow || 0.0 });
  const board = new THREE.Mesh(new THREE.PlaneGeometry(width, height), mat);
  board.position.y = (opts.baseY || 0) + (opts.postH || 3.4) + height / 2;
  g.add(board);
  const back = new THREE.Mesh(new THREE.BoxGeometry(width + 0.12, height + 0.12, 0.12), new THREE.MeshStandardMaterial({ color: opts.frame || '#2a2f38', roughness: 0.65, metalness: 0.35 }));
  back.position.set(0, board.position.y, -0.075);
  g.add(back);
  const postMat = new THREE.MeshStandardMaterial({ color: '#4a505a', roughness: 0.7, metalness: 0.4 });
  for (const x of [-width * 0.38, width * 0.38]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, board.position.y - height / 2, 0.14), postMat);
    post.position.set(x, (board.position.y - height / 2) / 2, -0.08);
    g.add(post);
  }
  g.userData.signMat = mat;
  return g;
}

/** Window grid textures used by the merged city buildings (day albedo + night emissive). */
export function makeWindowTextures() {
  // One tile = 6.9 m wide x 6.4 m tall (2 floors x 3 bays). Wall colour comes from vertex colours.
  const S = 512;
  const mk = () => { const c = document.createElement('canvas'); c.width = c.height = S; return c; };
  const a = mk(), ac = a.getContext('2d');
  const e = mk(), ec = e.getContext('2d');
  const rnd = (() => { let s = 1234567; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; })();

  // ---- plaster base (near-white so the building's vertex colour tints it) ----
  ac.fillStyle = '#f3eee4'; ac.fillRect(0, 0, S, S);
  for (let i = 0; i < 900; i++) {
    ac.fillStyle = rnd() < 0.5 ? 'rgba(120,106,88,0.05)' : 'rgba(255,255,255,0.06)';
    ac.fillRect(rnd() * S, rnd() * S, 2 + rnd() * 14, 2 + rnd() * 8);
  }
  // damp streaks and grime
  for (let i = 0; i < 26; i++) {
    const x = rnd() * S, y = 240 + rnd() * 60, len = 60 + rnd() * 180;
    const g = ac.createLinearGradient(0, y, 0, y + len);
    g.addColorStop(0, 'rgba(84,72,58,0.16)'); g.addColorStop(1, 'rgba(84,72,58,0)');
    ac.fillStyle = g; ac.fillRect(x, y, 3 + rnd() * 9, len);
  }
  // floor slabs (chajja bands)
  for (const y of [0, 250, 498]) {
    ac.fillStyle = 'rgba(255,255,255,0.55)'; ac.fillRect(0, y, S, 3);
    ac.fillStyle = 'rgba(70,58,46,0.28)'; ac.fillRect(0, y + 3, S, 5);
    ac.fillStyle = 'rgba(0,0,0,0.1)'; ac.fillRect(0, y + 8, S, 2);
  }
  // vertical drain pipe
  ac.fillStyle = '#8b8f93'; ac.fillRect(474, 0, 9, S);
  ac.fillStyle = 'rgba(0,0,0,0.25)'; ac.fillRect(481, 0, 3, S);

  ec.fillStyle = '#000000'; ec.fillRect(0, 0, S, S);

  const BAYS = [82, 250, 412];
  const LIT = [[1, 0, 1], [0, 1, 0]];
  for (let fl = 0; fl < 2; fl++) {
    const top = 34 + fl * 250;           // window top y
    const wh = 118, ww = 78;
    for (let b = 0; b < 3; b++) {
      const cx = BAYS[b] + (b === 1 ? 4 : 0), x0 = cx - ww / 2;
      const style = (b + fl * 2) % 4;
      // sunshade chajja above window
      ac.fillStyle = 'rgba(60,50,40,0.32)'; ac.fillRect(x0 - 14, top - 12, ww + 28, 10);
      ac.fillStyle = 'rgba(255,255,255,0.5)'; ac.fillRect(x0 - 14, top - 15, ww + 28, 3);
      // outer frame
      ac.fillStyle = style === 1 ? '#6f4a2e' : style === 2 ? '#5e6c74' : '#7a7d7c';
      ac.fillRect(x0 - 5, top - 2, ww + 10, wh + 8);
      // glass
      const gg = ac.createLinearGradient(x0, top, x0 + ww, top + wh);
      gg.addColorStop(0, '#38526e'); gg.addColorStop(0.5, '#243a50'); gg.addColorStop(1, '#4a6376');
      ac.fillStyle = gg; ac.fillRect(x0, top, ww, wh);
      ac.fillStyle = 'rgba(206,228,244,0.34)';
      ac.beginPath(); ac.moveTo(x0 + 4, top); ac.lineTo(x0 + 30, top); ac.lineTo(x0 + 8, top + 40); ac.lineTo(x0 + 4, top + 40); ac.fill();
      // mullions
      ac.fillStyle = '#a3a7a7';
      ac.fillRect(cx - 1.5, top, 3, wh); ac.fillRect(x0, top + wh * 0.46, ww, 3);
      // grille on some
      if (style === 0 || style === 3) {
        ac.fillStyle = 'rgba(40,42,44,0.75)';
        for (let k = 1; k < 6; k++) ac.fillRect(x0 + (ww / 6) * k - 1, top + 2, 2, wh - 4);
      }
      // AC unit beside some windows
      if ((b + fl) % 3 === 0) {
        ac.fillStyle = '#d9dcdd'; ac.fillRect(x0 + ww + 12, top + wh - 44, 30, 24);
        ac.fillStyle = '#9aa0a3'; ac.fillRect(x0 + ww + 15, top + wh - 38, 24, 2); ac.fillRect(x0 + ww + 15, top + wh - 32, 24, 2); ac.fillRect(x0 + ww + 15, top + wh - 26, 24, 2);
      }
      // sill
      ac.fillStyle = '#d5cfc2'; ac.fillRect(x0 - 8, top + wh + 6, ww + 16, 5);
      ac.fillStyle = 'rgba(0,0,0,0.18)'; ac.fillRect(x0 - 6, top + wh + 11, ww + 12, 3);
      // flower pot / tulsi on a sill
      if (b === 2 && fl === 0) { ac.fillStyle = '#a55a34'; ac.fillRect(cx + 14, top + wh - 6, 16, 12); ac.fillStyle = '#3d7a3a'; ac.fillRect(cx + 15, top + wh - 16, 14, 11); }
      // emissive lit window
      if (LIT[fl][b]) {
        const eg = ec.createLinearGradient(0, top, 0, top + wh);
        eg.addColorStop(0, style === 2 ? '#d8f1ff' : '#ffe3a4'); eg.addColorStop(0.55, style === 2 ? '#a9d4ee' : '#ffc874'); eg.addColorStop(1, '#ffb24e');
        ec.fillStyle = eg; ec.fillRect(x0 + 2, top + 2, ww - 4, wh - 4);
        ec.fillStyle = 'rgba(0,0,0,0.7)'; ec.fillRect(cx - 1.5, top, 3, wh); ec.fillRect(x0, top + wh * 0.46, ww, 3);
        // curtain shadow
        ec.fillStyle = 'rgba(90,50,10,0.35)'; ec.fillRect(x0 + 2, top + 2, 14, wh - 4);
      } else {
        // very dim TV / tube glow
        if ((b + fl) % 3 === 1) { ec.fillStyle = 'rgba(80,140,190,0.35)'; ec.fillRect(x0 + 8, top + 12, 26, 20); }
      }
    }
    // balcony railing on middle bay (lower floor)
    if (fl === 1) {
      ac.fillStyle = 'rgba(40,44,48,0.8)';
      const ry = top - 34;
      ac.fillRect(BAYS[1] - 52, ry, 112, 4);
      for (let k = 0; k <= 10; k++) ac.fillRect(BAYS[1] - 50 + k * 10.8, ry, 2.5, 30);
    }
  }
  // paint a couple of hairline cracks
  ac.strokeStyle = 'rgba(70,60,48,0.3)'; ac.lineWidth = 1.4;
  for (let i = 0; i < 4; i++) {
    let px = rnd() * S, py = 250 + rnd() * 240;
    ac.beginPath(); ac.moveTo(px, py);
    for (let k = 0; k < 4; k++) { px += (rnd() - 0.5) * 34; py += 10 + rnd() * 18; ac.lineTo(px, py); }
    ac.stroke();
  }

  const map = new THREE.CanvasTexture(a);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 4;
  const emissive = new THREE.CanvasTexture(e);
  emissive.colorSpace = THREE.SRGBColorSpace;
  emissive.wrapS = emissive.wrapT = THREE.RepeatWrapping;
  return { map, emissive };
}

/** Small soft radial glow sprite texture. */
export function makeGlowTexture(color = '255,214,140') {
  const s = 64; const c = document.createElement('canvas'); c.width = c.height = s;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  g.addColorStop(0, `rgba(${color},1)`); g.addColorStop(0.25, `rgba(${color},0.7)`); g.addColorStop(1, `rgba(${color},0)`);
  ctx.fillStyle = g; ctx.fillRect(0, 0, s, s);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
