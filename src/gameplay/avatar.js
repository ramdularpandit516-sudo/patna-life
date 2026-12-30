// Low-poly humanoid builder shared by the player, named NPCs, ambient crowd and remote players.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const MATERIAL = new THREE.MeshLambertMaterial({ vertexColors: true });

function tint(geo, hex) {
  const c = new THREE.Color(hex);
  const n = geo.attributes.position.count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b; }
  geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return geo;
}
function box(w, h, d, x, y, z, hex) { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); return tint(g, hex); }
function sph(r, x, y, z, hex, sx = 1, sy = 1, sz = 1, seg = 10) {
  const g = new THREE.SphereGeometry(r, seg, Math.max(6, Math.round(seg * 0.75)));
  g.scale(sx, sy, sz); g.translate(x, y, z); return tint(g, hex);
}
function cyl(rt, rb, h, x, y, z, hex, seg = 8) { const g = new THREE.CylinderGeometry(rt, rb, h, seg); g.translate(x, y, z); return tint(g, hex); }
function merge(geos) {
  // normalize to non-indexed so mixes of indexed/non-indexed merge fine
  const list = geos.map((g) => (g.index ? g.toNonIndexed() : g));
  const out = mergeGeometries(list, false);
  geos.forEach((g) => g.dispose());
  list.forEach((g) => g.dispose());
  return out;
}

export const DEFAULT_LOOK = { gender: 'm', skin: '#a86e48', outfit: '#e07a3f', hair: '#15120f', scale: 1, turban: null, coat: false, cap: null };

/**
 * Build a humanoid. Faces +z. Feet at y=0.
 * @param {object} spec { gender:'m'|'f', skin, outfit, hair, scale, turban, coat, cap, kid, noLabel }
 */
export function buildHumanoid(spec = {}) {
  const s = { ...DEFAULT_LOOK, ...spec };
  const g = new THREE.Group();
  const female = s.gender === 'f';
  const dark = shade(s.outfit, -0.35);
  const pant = s.pants || (female ? shade(s.outfit, -0.52) : shade(s.outfit, -0.42));
  const shoe = s.shoes || '#2a221c';

  // ---- static body ----
  const bodyParts = [];
  if (s.coat) {
    bodyParts.push(box(0.5, 0.74, 0.3, 0, 1.12, 0, '#f2f1ec')); // long white coat
    bodyParts.push(box(0.46, 0.5, 0.26, 0, 1.36, 0, s.outfit));
  } else {
    // torso: tapered round chest + waist so the silhouette is not a plain crate + hip block + collar & placket
    bodyParts.push(tint(new THREE.CylinderGeometry(0.215, 0.19, 0.5, 10).scale(1.02, 1, 0.66).translate(0, 1.3, 0), s.outfit));
    bodyParts.push(tint(new THREE.CylinderGeometry(0.19, 0.175, 0.2, 10).scale(1.0, 1, 0.68).translate(0, 1.0, 0), s.outfit));
    bodyParts.push(box(0.37, 0.05, 0.23, 0, 1.07, 0, shade(s.outfit, -0.18))); // shirt hem band
    bodyParts.push(box(0.38, 0.15, 0.22, 0, 0.88, 0, pant));
    bodyParts.push(box(0.02, 0.2, 0.012, -0.11, 1.42, -0.135, shade(s.outfit, -0.22))); // back shoulder seams
    bodyParts.push(box(0.02, 0.2, 0.012, 0.11, 1.42, -0.135, shade(s.outfit, -0.22)));
    bodyParts.push(box(0.2, 0.05, 0.2, 0, 1.565, 0.01, shade(s.outfit, 0.14)));
    bodyParts.push(box(0.022, 0.34, 0.012, 0, 1.3, 0.125, shade(s.outfit, -0.22)));
    if (s.gamcha) {
      // cotton gamchha slung over the left shoulder, one end hanging down the back and one on the chest
      bodyParts.push(box(0.17, 0.07, 0.26, -0.13, 1.56, 0, s.gamcha));
      bodyParts.push(box(0.15, 0.5, 0.035, -0.15, 1.3, -0.145, s.gamcha));
      bodyParts.push(box(0.155, 0.03, 0.042, -0.15, 1.06, -0.147, shade(s.gamcha, -0.2)));
      bodyParts.push(box(0.14, 0.32, 0.03, -0.19, 1.36, 0.142, s.gamcha));
    }
  }
  if (female) {
    // saree / salwar drape
    bodyParts.push(tint(new THREE.CylinderGeometry(0.2, 0.36, 0.88, 8).translate(0, 0.6, 0), s.outfit));
    // dupatta / pallu across shoulder
    bodyParts.push(box(0.16, 0.5, 0.28, -0.14, 1.3, 0.01, s.dupatta || shade(s.outfit, 0.28)));
  }
  // neck & head
  bodyParts.push(cyl(0.075, 0.085, 0.12, 0, 1.6, 0, s.skin, 7));
  bodyParts.push(sph(0.168, 0, 1.74, 0, s.skin, 0.95, 1.1, 0.96, 12));
  // ears & nose hint
  bodyParts.push(sph(0.035, -0.16, 1.73, 0, s.skin, 0.7, 1, 0.7, 5));
  bodyParts.push(sph(0.035, 0.16, 1.73, 0, s.skin, 0.7, 1, 0.7, 5));
  // hair
  if (s.turban) {
    bodyParts.push(sph(0.205, 0, 1.89, -0.005, s.turban, 1.08, 0.72, 1.08, 10));
    bodyParts.push(tint(new THREE.CylinderGeometry(0.2, 0.195, 0.1, 10).translate(0, 1.82, 0), s.turban));
  } else if (s.cap) {
    bodyParts.push(sph(0.172, 0, 1.8, -0.02, s.hair, 0.99, 0.72, 1.0, 10));
    bodyParts.push(tint(new THREE.CylinderGeometry(0.175, 0.17, 0.09, 10).translate(0, 1.87, 0), s.cap));
    bodyParts.push(box(0.24, 0.025, 0.14, 0, 1.845, 0.2, '#1c1c1c'));
  } else if (female) {
    bodyParts.push(sph(0.178, 0, 1.8, -0.015, s.hair, 1.0, 0.82, 1.02, 10));
    bodyParts.push(box(0.32, 0.42, 0.1, 0, 1.55, -0.14, s.hair));
    if (s.bun !== false) bodyParts.push(sph(0.085, 0, 1.72, -0.2, s.hair, 1, 1, 0.9, 7));
  } else {
    bodyParts.push(sph(0.172, 0, 1.845, -0.035, s.hair, 1.0, 0.6, 1.02, 10));
    bodyParts.push(box(0.3, 0.16, 0.08, 0, 1.72, -0.13, s.hair));
  }
  // kids: no extra
  // simple face: eyes (tiny dark spheres) & moustache for some
  const eye = '#1b1512';
  bodyParts.push(sph(0.018, -0.06, 1.77, 0.155, eye, 1, 1, 0.6, 5));
  bodyParts.push(sph(0.018, 0.06, 1.77, 0.155, eye, 1, 1, 0.6, 5));
  if (s.moustache) bodyParts.push(box(0.13, 0.03, 0.03, 0, 1.67, 0.16, s.hair));
  if (s.beard) bodyParts.push(sph(0.1, 0, 1.64, 0.07, s.hair, 1.05, 0.8, 0.7, 7));

  const body = new THREE.Mesh(merge(bodyParts), MATERIAL);
  g.add(body);

  // soft contact shadow grounds every figure (also merged into static crowd figures)
  const shadowGeo = tint(new THREE.CircleGeometry(0.46, 14).rotateX(-Math.PI / 2).translate(0, 0.025, 0), '#2e2c24');
  const shadow = new THREE.Mesh(shadowGeo, MATERIAL);
  shadow.scale.set(1, 1, 1.25);
  shadow.userData.isShadow = true;
  g.add(shadow);

  // ---- limbs (pivot at joint) ----
  const mkLeg = (side) => {
    const parts = [
      tint(new THREE.CylinderGeometry(0.088, 0.064, 0.88, 8).scale(1.02, 1, 1.18).translate(0, -0.44, 0), pant),
      box(0.18, 0.11, 0.31, 0, -0.905, 0.055, shoe),
    ];
    if (female && !s.coat) parts[0] = box(0.165, 0.88, 0.19, 0, -0.44, 0, pant);
    const geo = merge(parts);
    const m = new THREE.Mesh(geo, MATERIAL);
    m.position.set(side * 0.115, 0.95, 0);
    return m;
  };
  const mkArm = (side) => {
    const sleeve = s.coat ? '#f2f1ec' : s.outfit;
    const parts = [
      tint(new THREE.CylinderGeometry(0.064, 0.056, 0.3, 8).scale(1, 1, 1.12).translate(0, -0.13, 0), sleeve), // sleeve
      cyl(0.052, 0.046, 0.26, 0, -0.4, 0, s.skin, 6),           // forearm
      sph(0.06, 0, -0.56, 0, s.skin, 0.95, 1.1, 1, 7),          // hand
    ];
    if (s.coat) parts.push(box(0.105, 0.3, 0.12, 0, -0.42, 0, '#f2f1ec')); // long sleeves
    if (female) parts.push(box(0.14, 0.17, 0.15, 0, -0.06, 0, s.dupatta || shade(s.outfit, 0.28)));
    const m = new THREE.Mesh(merge(parts), MATERIAL);
    m.position.set(side * 0.275, 1.52, 0);
    m.rotation.z = side * 0.07;
    return m;
  };
  const legL = mkLeg(-1), legR = mkLeg(1), armL = mkArm(-1), armR = mkArm(1);
  g.add(legL, legR, armL, armR);

  // back accessories
  let bag = null;
  if (s.bag) {
    bag = new THREE.Mesh(tint(new THREE.BoxGeometry(0.38, 0.46, 0.18), s.bag), MATERIAL);
    bag.position.set(0, 1.28, -0.22);
    g.add(bag);
  }
  if (s.scale && s.scale !== 1) g.scale.setScalar(s.scale);
  g.userData.isHumanoid = true;

  let phase = 0, sitAmt = 0, driveAmt = 0;
  const api = {
    group: g, body, legL, legR, armL, armR,
    /** Animate limbs. moving: 0..1, sitting: 0/1, driving: 0/1 */
    animate(dt, moving = 0, opts = {}) {
      const speed = opts.speed == null ? moving : opts.speed; // 0..1.8
      phase += dt * (4.2 + speed * 4.5) * (moving > 0.05 ? 1 : 0);
      const amp = Math.min(1, moving);
      sitAmt += ((opts.sitting ? 1 : 0) - sitAmt) * Math.min(1, dt * 8);
      driveAmt += ((opts.driving ? 1 : 0) - driveAmt) * Math.min(1, dt * 8);
      const sw = Math.sin(phase) * 0.62 * amp;
      const baseLeg = sitAmt * -1.35 + driveAmt * -1.25;
      legL.rotation.x = sw + baseLeg;
      legR.rotation.x = -sw + baseLeg;
      const armBase = driveAmt * -1.15 + sitAmt * -0.35;
      armL.rotation.x = -sw * 0.8 + armBase;
      armR.rotation.x = sw * 0.8 + armBase;
      armL.rotation.z = 0.06 + (opts.wave ? Math.sin(opts.time * 9) * 1.4 : 0);
      body.position.y = Math.abs(Math.sin(phase)) * 0.035 * amp - sitAmt * 0.44 - driveAmt * 0.38;
      body.rotation.x = driveAmt * 0.05 + sitAmt * 0.04;
      if (api._baseY) g.position.y = api._baseY;
      if (opts.sitting) { armL.position.y = 1.5; armR.position.y = 1.5; }
    },
    _baseY: 0,
  };
  return api;
}

/** A single-draw-call crowd figure: the whole humanoid merged into one vertex-coloured mesh. */
export function buildStaticHumanoid(spec = {}) {
  const full = buildHumanoid(spec);
  const geos = [];
  for (const child of full.group.children) {
    if (!child.isMesh) continue;
    const g = (child.geometry.index ? child.geometry.toNonIndexed() : child.geometry.clone());
    // normalise attributes to position/normal/uv/color
    if (!g.attributes.uv) {
      const n = g.attributes.position.count;
      g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
    }
    if (!g.attributes.color) tint(g, '#cccccc');
    child.updateMatrix();
    g.applyMatrix4(child.matrix);
    geos.push(g);
  }
  // drop attributes that are not common to every geometry
  const allowed = new Set(['position', 'normal', 'uv', 'color']);
  for (const g of geos) for (const name of Object.keys(g.attributes)) if (!allowed.has(name)) g.deleteAttribute(name);
  const merged = mergeGeometries(geos, false);
  geos.forEach((g) => g.dispose());
  const mesh = new THREE.Mesh(merged, MATERIAL);
  const grp = new THREE.Group();
  grp.add(mesh);
  if (spec.scale && spec.scale !== 1) grp.scale.setScalar(spec.scale);
  return { group: grp, mesh, animate() {} };
}

export function shade(hex, amt) {
  const c = new THREE.Color(hex);
  const hsl = { h: 0, s: 0, l: 0 }; c.getHSL(hsl);
  c.setHSL(hsl.h, hsl.s, Math.max(0.02, Math.min(0.97, hsl.l + amt)));
  return '#' + c.getHexString();
}

// ---------------------------------------------------------------------------
// Name label sprite
// ---------------------------------------------------------------------------
const labelCache = new Map();
export function makeLabelSprite(text, opts = {}) {
  const key = (opts.nameHi || '') + '|' + (opts.role || '') + '|' + (opts.color || '') + '|' + text;
  if (labelCache.has(key)) { const sp = labelCache.get(key).clone(); sp.material = labelCache.get(key).material; return sp; }
  const dpr = 2;
  const w = 512, h = opts.role ? 140 : 92;
  const c = document.createElement('canvas'); c.width = w * dpr; c.height = h * dpr;
  const x = c.getContext('2d'); x.scale(dpr, dpr);
  // pill
  x.fillStyle = opts.bg || 'rgba(8,14,22,0.78)';
  const r = 26;
  x.beginPath(); x.moveTo(r, 6); x.lineTo(w - r, 6); x.quadraticCurveTo(w - 6, 6, w - 6, 6 + r); x.lineTo(w - 6, h - 6 - r); x.quadraticCurveTo(w - 6, h - 6, w - r, h - 6); x.lineTo(r, h - 6); x.quadraticCurveTo(6, h - 6, 6, h - 6 - r); x.lineTo(6, 6 + r); x.quadraticCurveTo(6, 6, r, 6); x.closePath(); x.fill();
  x.strokeStyle = opts.color || 'rgba(255,214,138,0.75)'; x.lineWidth = 3; x.stroke();
  x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillStyle = '#fff6e6'; x.font = '800 44px "Segoe UI", "Nirmala UI", sans-serif';
  x.fillText(text, w / 2, opts.role ? 46 : h / 2 + 1, w - 36);
  if (opts.role) { x.fillStyle = '#ffcf7a'; x.font = '600 28px "Segoe UI", "Nirmala UI", sans-serif'; x.fillText(opts.role, w / 2, 98, w - 40); }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, fog: false });
  const sprite = new THREE.Sprite(mat);
  const scale = opts.scale || 1;
  sprite.scale.set(1.9 * scale, (1.9 * h / w) * scale, 1);
  sprite.userData.baseScale = sprite.scale.clone();
  labelCache.set(key, sprite);
  return sprite.clone ? Object.assign(sprite.clone(), { material: mat }) : sprite;
}

/** Convert a {en,hi} or string into a plain string in the current language. */
export function labelPick(obj, lang, fallback = '') {
  if (obj == null) return fallback;
  if (typeof obj === 'string') return obj;
  return obj[lang] || obj.en || obj.hi || fallback;
}
