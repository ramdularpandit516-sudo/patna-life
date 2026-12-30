// Low-poly vehicle models (face +z, origin at ground). Static parts are merged into one
// vertex-coloured mesh; wheels + lights stay separate for animation.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const STATIC_MAT = new THREE.MeshLambertMaterial({ vertexColors: true });
const WHEEL_MAT = new THREE.MeshLambertMaterial({ color: 0x17181a });
const HUB_MAT = new THREE.MeshLambertMaterial({ color: 0x9a9fa5 });
const wheelGeoCache = new Map();
function wheelGeo(r, w) {
  const k = r.toFixed(2) + ':' + w.toFixed(2);
  if (wheelGeoCache.has(k)) return wheelGeoCache.get(k);
  const g = new THREE.CylinderGeometry(r, r, w, 10); g.rotateZ(Math.PI / 2);
  wheelGeoCache.set(k, g); return g;
}

function tint(geo, hex) {
  const c = new THREE.Color(hex);
  const n = geo.attributes.position.count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b; }
  geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return geo;
}
function mk() {
  const list = [];
  const api = {
    list,
    box(w, h, d, x, y, z, hex, rx = 0, ry = 0, rz = 0) {
      const g = new THREE.BoxGeometry(w, h, d);
      if (rx || ry || rz) { g.rotateX(rx); g.rotateY(ry); g.rotateZ(rz); }
      g.translate(x, y, z); list.push(tint(g, hex)); return api;
    },
    cyl(rt, rb, h, x, y, z, hex, rx = 0, ry = 0, rz = 0, seg = 8) {
      const g = new THREE.CylinderGeometry(rt, rb, h, seg);
      if (rx || ry || rz) { g.rotateX(rx); g.rotateY(ry); g.rotateZ(rz); }
      g.translate(x, y, z); list.push(tint(g, hex)); return api;
    },
    sph(r, x, y, z, hex, sx = 1, sy = 1, sz = 1) {
      const g = new THREE.SphereGeometry(r, 8, 6); g.scale(sx, sy, sz); g.translate(x, y, z); list.push(tint(g, hex)); return api;
    },
    build() {
      const nonIdx = list.map((g) => (g.index ? g.toNonIndexed() : g));
      const merged = mergeGeometries(nonIdx, false);
      nonIdx.forEach((g) => g.dispose());
      return merged;
    },
  };
  return api;
}

const GLASS = '#1e2c3a', DARK = '#23272b', TYRE = '#17181a', CHROME = '#c9ced4';

/**
 * @returns {{group:THREE.Group, wheels:THREE.Mesh[], headMat:THREE.Material, tailMat:THREE.Material, dims:{halfW:number,halfL:number,seatH:number}}}
 */
export function buildVehicleModel(type, color) {
  const B = mk();
  const wheels = [];
  let wheelR = 0.3, wheelW = 0.16, wheelSpots = [];
  let halfW = 0.7, halfL = 1.2, seatH = 0.95;
  let headPos = [[-0.35, 0.75, 1.3], [0.35, 0.75, 1.3]], headR = 0.085;
  let tailPos = [[-0.45, 0.7, -1.2], [0.45, 0.7, -1.2]], tailSize = [0.16, 0.1, 0.06];

  if (type === 'auto' || type === 'taxi_auto') {
    const c = color || '#e3b22c';
    B.box(1.28, 0.24, 2.3, 0, 0.5, 0, DARK);
    B.box(1.3, 0.66, 1.45, 0, 0.98, -0.36, c);
    B.box(1.36, 0.1, 1.95, 0, 1.72, -0.12, c);
    B.box(1.02, 0.48, 0.62, 0, 0.88, 0.92, c);
    B.box(0.9, 0.22, 0.5, 0, 1.14, 0.9, c);
    B.box(1.16, 0.2, 0.62, 0, 1.1, 0.48, '#2a2320');
    B.box(1.14, 0.14, 0.5, 0, 1.12, -0.62, '#2a2320');
    // canopy pillars + green curtains
    for (const sx of [-0.64, 0.64]) for (const sz of [0.72, -0.93]) B.box(0.07, 0.66, 0.07, sx, 1.36, sz, c);
    B.box(1.2, 0.62, 0.05, 0, 1.38, -1.06, '#2c6a45');
    B.box(1.06, 0.52, 0.05, 0, 1.4, 0.84, GLASS, -0.2);
    B.box(1.18, 0.5, 0.04, 0, 1.38, 0.55, '#2c6a45'); // side curtain hint
    B.box(1.34, 0.1, 0.12, 0, 0.52, 1.22, CHROME);
    B.box(1.34, 0.1, 0.12, 0, 0.52, -1.2, CHROME);
    B.box(0.12, 0.06, 0.12, -0.2, 1.78, -0.55, '#2f8f6a'); // meter
    if (type === 'taxi_auto') {
      B.box(1.16, 0.16, 0.05, 0, 1.02, -1.1, '#1e6b4e');
    }
    B.box(0.5, 0.1, 0.05, 0, 1.62, 0.82, '#1b1b1b'); // top board
    wheelSpots = [[0, 0.3, 1.02, 0.3, 0.16, true], [-0.6, 0.3, -0.76, 0.3, 0.16], [0.6, 0.3, -0.76, 0.3, 0.16]];
    headPos = [[0, 0.92, 1.25]]; headR = 0.11;
    tailPos = [[-0.52, 0.78, -1.1], [0.52, 0.78, -1.1]]; tailSize = [0.14, 0.2, 0.05];
    halfW = 0.74; halfL = 1.28; seatH = 0.95;
  } else if (type === 'erickshaw') {
    const c = color || '#2f8f5a';
    B.box(1.44, 0.3, 2.55, 0, 0.46, 0, DARK);
    B.box(1.46, 1.1, 1.78, 0, 1.14, -0.5, c);
    B.box(1.52, 0.1, 2.35, 0, 1.84, -0.1, '#f0c23a');
    B.box(1.2, 0.7, 0.05, 0, 1.36, -1.4, '#f2ead6');
    B.box(1.34, 0.5, 0.05, 0, 1.36, 0.4, GLASS, -0.12);
    B.box(0.62, 0.52, 0.56, 0, 0.96, 0.82, c);
    B.box(0.56, 0.16, 0.5, 0, 1.14, 0.8, '#e6dfd0');
    for (const sx of [-0.7, 0.7]) for (const sz of [0.38, -1.38]) B.box(0.06, 0.72, 0.06, sx, 1.5, sz, '#2b3f36');
    B.box(0.5, 0.1, 0.68, 0, 1.0, 0.5, '#2a2320');
    B.box(1.46, 0.1, 0.1, 0, 0.5, 1.14, CHROME);
    B.box(0.5, 0.5, 0.05, 0, 1.3, -1.42, '#f2ead6');
    wheelSpots = [[0, 0.3, 0.98, 0.3, 0.14, true], [-0.68, 0.3, -0.85, 0.3, 0.16], [0.68, 0.3, -0.85, 0.3, 0.16]];
    headPos = [[0, 0.98, 1.12]]; headR = 0.09;
    tailPos = [[-0.58, 0.72, -1.4], [0.58, 0.72, -1.4]]; tailSize = [0.16, 0.1, 0.05];
    halfW = 0.8; halfL = 1.36; seatH = 1.0;
  } else if (type === 'sedan') {
    const c = color || '#e9e7e1';
    B.box(1.8, 0.5, 4.3, 0, 0.62, 0, c);
    B.box(1.72, 0.2, 4.34, 0, 0.42, 0, shadeHex(c, -0.18));
    B.box(1.6, 0.5, 2.25, 0, 1.08, -0.22, GLASS);
    B.box(1.5, 0.09, 2.0, 0, 1.37, -0.22, c);
    B.box(1.5, 0.04, 0.08, 0, 0.95, 2.14, CHROME);
    B.box(1.7, 0.14, 0.14, 0, 0.46, 2.14, DARK);
    B.box(1.7, 0.14, 0.14, 0, 0.46, -2.14, DARK);
    B.box(0.06, 0.5, 0.12, -0.8, 1.1, 0.4, c); B.box(0.06, 0.5, 0.12, 0.8, 1.1, 0.4, c);
    B.box(0.06, 0.5, 0.12, -0.8, 1.1, -0.9, c); B.box(0.06, 0.5, 0.12, 0.8, 1.1, -0.9, c);
    B.box(0.34, 0.16, 0.06, -0.68, 0.76, 2.16, '#fff3cf'); B.box(0.34, 0.16, 0.06, 0.68, 0.76, 2.16, '#fff3cf');
    if (type === 'taxi') B.box(0.7, 0.16, 0.3, 0, 1.5, -0.2, '#f0c23a');
    wheelR = 0.34; wheelW = 0.22;
    wheelSpots = [[-0.82, 0.34, 1.36, 0.34, 0.22, true], [0.82, 0.34, 1.36, 0.34, 0.22, true], [-0.82, 0.34, -1.36, 0.34, 0.22], [0.82, 0.34, -1.36, 0.34, 0.22]];
    headPos = [[-0.6, 0.76, 2.2], [0.6, 0.76, 2.2]]; headR = 0.1;
    tailPos = [[-0.62, 0.78, -2.2], [0.62, 0.78, -2.2]]; tailSize = [0.36, 0.12, 0.06];
    halfW = 0.92; halfL = 2.2; seatH = 0.72;
  } else if (type === 'scooter') {
    const c = color || '#c63f3f';
    B.box(0.44, 0.08, 0.86, 0, 0.42, 0.12, DARK);
    B.box(0.46, 0.44, 0.95, 0, 0.7, -0.36, c);
    B.box(0.52, 0.68, 0.1, 0, 0.9, 0.62, c, -0.16);
    B.box(0.6, 0.06, 0.08, 0, 1.16, 0.5, DARK);
    B.box(0.1, 0.3, 0.1, 0, 1.02, 0.55, DARK);
    B.box(0.42, 0.1, 0.64, 0, 0.98, -0.3, '#2c2119');
    B.box(0.42, 0.3, 0.06, 0, 0.72, -0.86, c);
    B.box(0.2, 0.1, 0.05, 0, 0.6, -0.9, '#b83232');
    wheelSpots = [[0, 0.28, 0.62, 0.28, 0.12, true], [0, 0.28, -0.54, 0.28, 0.12]];
    headPos = [[0, 0.98, 0.7]]; headR = 0.075;
    tailPos = [[0, 0.74, -0.9]]; tailSize = [0.16, 0.08, 0.05];
    halfW = 0.42; halfL = 0.95; seatH = 0.78;
  } else if (type === 'bike') {
    const c = color || '#22262b';
    B.box(0.28, 0.34, 0.86, 0, 0.72, -0.02, c);
    B.box(0.34, 0.24, 0.5, 0, 0.86, 0.34, shadeHex(c, 0.16));
    B.box(0.42, 0.28, 0.42, 0, 0.72, 0.5, c);
    B.box(0.66, 0.06, 0.08, 0, 1.02, 0.56, DARK);
    B.box(0.08, 0.36, 0.08, 0, 0.86, 0.58, DARK, -0.2);
    B.box(0.34, 0.1, 0.66, 0, 0.95, -0.34, '#241a14');
    B.box(0.14, 0.12, 0.4, 0, 0.46, -0.36, '#3a3d40');
    wheelSpots = [[0, 0.31, 0.66, 0.31, 0.1, true], [0, 0.31, -0.62, 0.31, 0.1]];
    headPos = [[0, 0.92, 0.74]]; headR = 0.075;
    tailPos = [[0, 0.76, -0.74]]; tailSize = [0.12, 0.07, 0.05];
    halfW = 0.38; halfL = 0.96; seatH = 0.8;
  } else if (type === 'cycle') {
    const c = color || '#2f7f6e';
    B.box(0.05, 0.05, 0.62, 0, 0.72, 0.1, c, 0.22);
    B.box(0.05, 0.05, 0.72, 0, 0.64, -0.28, c, -0.55);
    B.box(0.05, 0.06, 0.72, 0, 0.74, -0.12, c, 0.35);
    B.box(0.05, 0.5, 0.05, 0, 0.82, -0.56, c, 0.2);
    B.box(0.05, 0.62, 0.05, 0, 0.82, 0.5, c, -0.18);
    B.box(0.56, 0.05, 0.06, 0, 1.12, 0.44, '#2b2f33');
    B.box(0.24, 0.07, 0.32, 0, 1.0, -0.46, '#231a14');
    B.box(0.3, 0.04, 0.36, 0, 0.9, -0.64, '#4a4f54');
    B.box(0.14, 0.1, 0.08, 0, 0.86, 0.78, '#c9c3b4');
    wheelR = 0.33; wheelW = 0.05;
    wheelSpots = [[0, 0.33, 0.62, 0.33, 0.05, true], [0, 0.33, -0.62, 0.33, 0.05]];
    headPos = [[0, 0.94, 0.82]]; headR = 0.05;
    tailPos = [[0, 0.78, -0.78]]; tailSize = [0.08, 0.06, 0.04];
    halfW = 0.32; halfL = 0.9; seatH = 0.9;
  } else if (type === 'bus') {
    const c = color || '#2f6fb5';
    B.box(2.5, 2.45, 10.4, 0, 1.72, 0, c);
    B.box(2.54, 0.5, 10.4, 0, 1.0, 0, '#e8e4d8');
    B.box(2.54, 0.08, 10.4, 0, 1.32, 0, '#f0c23a');
    B.box(2.56, 0.72, 9.4, 0, 2.24, 0, GLASS);
    B.box(2.2, 0.9, 0.06, 0, 2.05, 5.24, GLASS);
    B.box(2.3, 0.2, 0.14, 0, 0.56, 5.22, DARK);
    B.box(2.3, 0.2, 0.14, 0, 0.56, -5.22, DARK);
    B.box(1.4, 0.3, 0.08, 0, 2.75, 5.2, '#1a1a1a');
    wheelSpots = [[-1.18, 0.5, 3.2, 0.5, 0.3, true], [1.18, 0.5, 3.2, 0.5, 0.3, true], [-1.18, 0.5, -3.0, 0.5, 0.3], [1.18, 0.5, -3.0, 0.5, 0.3]];
    headPos = [[-0.82, 0.86, 5.26], [0.82, 0.86, 5.26]]; headR = 0.14;
    tailPos = [[-0.92, 1.0, -5.24], [0.92, 1.0, -5.24]]; tailSize = [0.22, 0.26, 0.06];
    halfW = 1.27; halfL = 5.25; seatH = 1.2;
  } else if (type === 'truck') {
    const c = color || '#c85a2c';
    B.box(2.3, 2.2, 2.1, 0, 1.55, 2.9, c);
    B.box(2.2, 0.7, 0.06, 0, 2.1, 3.96, GLASS);
    B.box(2.34, 1.1, 5.7, 0, 1.75, -1.05, '#d9d2c0');
    B.box(2.4, 0.2, 8.2, 0, 0.72, 0, DARK);
    B.box(1.8, 0.2, 0.14, 0, 0.8, 4.05, CHROME);
    wheelSpots = [[-1.14, 0.5, 3.1, 0.5, 0.3, true], [1.14, 0.5, 3.1, 0.5, 0.3, true], [-1.14, 0.5, -1.7, 0.5, 0.3], [1.14, 0.5, -1.7, 0.5, 0.3], [-1.14, 0.5, -2.7, 0.5, 0.3], [1.14, 0.5, -2.7, 0.5, 0.3]];
    headPos = [[-0.78, 0.95, 4.02], [0.78, 0.95, 4.02]]; headR = 0.12;
    tailPos = [[-0.9, 1.0, -3.92], [0.9, 1.0, -3.92]]; tailSize = [0.2, 0.14, 0.06];
    halfW = 1.28; halfL = 4.3; seatH = 1.4;
  } else {
    // fallback sedan
    const c = color || '#e9e7e1';
    B.box(1.8, 0.5, 4.2, 0, 0.65, 0, c);
    B.box(1.6, 0.55, 2.1, 0, 1.12, -0.2, GLASS);
    wheelSpots = [[-0.82, 0.34, 1.3, 0.34, 0.22, true], [0.82, 0.34, 1.3, 0.34, 0.22, true], [-0.82, 0.34, -1.3, 0.34, 0.22], [0.82, 0.34, -1.3, 0.34, 0.22]];
  }

  const group = new THREE.Group();
  const body = new THREE.Mesh(B.build(), STATIC_MAT);
  group.add(body);

  for (const [wx, wy, wz, wr, ww] of wheelSpots) {
    const w = new THREE.Mesh(wheelGeo(wr, ww), WHEEL_MAT);
    w.position.set(wx, wy, wz);
    group.add(w); wheels.push(w);
  }

  // lights
  const headMat = new THREE.MeshLambertMaterial({ color: '#fff2cf', emissive: new THREE.Color('#ffd98f'), emissiveIntensity: 0.25 });
  const tailMat = new THREE.MeshLambertMaterial({ color: '#c93a32', emissive: new THREE.Color('#ff2a1c'), emissiveIntensity: 0.3 });
  const headGeo = new THREE.BoxGeometry(headR * 2.2, headR * 1.5, 0.06);
  for (const [hx, hy, hz] of headPos) {
    const m = new THREE.Mesh(headGeo, headMat); m.position.set(hx, hy, hz + 0.06); group.add(m);
  }
  const tailGeo = new THREE.BoxGeometry(tailSize[0], tailSize[1], tailSize[2]);
  for (const [tx, ty, tz] of tailPos) {
    const m = new THREE.Mesh(tailGeo, tailMat); m.position.set(tx, ty, tz - 0.03); group.add(m);
  }
  group.userData.type = type;
  return { group, wheels, headMat, tailMat, dims: { halfW, halfL, seatH } };
}

function shadeHex(hex, amt) {
  const c = new THREE.Color(hex); const hsl = { h: 0, s: 0, l: 0 }; c.getHSL(hsl);
  c.setHSL(hsl.h, hsl.s, Math.max(0.02, Math.min(0.97, hsl.l + amt)));
  return '#' + c.getHexString();
}
