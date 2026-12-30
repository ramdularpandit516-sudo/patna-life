// Enterable, furnished room used by every property. Hidden 320 m above the city so it never
// interferes with the outdoor world. Furniture, switches, TV, fridge, fan, bed and storage are real.
import * as THREE from 'three';
import { PROPERTY_BY_ID, DECOR } from '../core/content.js';
import { makeSignTexture } from '../world/signs.js';
import { buildPublicRoom } from './publicrooms.js';

export const ROOM_ORIGIN = new THREE.Vector3(0, 320, 0);
const W = 8.4, D = 7.4, H = 2.92; // width x, depth z, height
const HX = W / 2, HZ = D / 2;

function makeTVTexture() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 288; const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 512, 288); g.addColorStop(0, '#0c2b4a'); g.addColorStop(0.5, '#155a7a'); g.addColorStop(1, '#0a1a33');
  x.fillStyle = g; x.fillRect(0, 0, 512, 288);
  // stylised Patna skyline + sun
  x.fillStyle = '#ffb14a'; x.beginPath(); x.arc(392, 82, 40, 0, 6.283); x.fill();
  x.fillStyle = '#0a2238';
  for (let i = 0; i < 12; i++) { const h = 30 + ((i * 37) % 90); x.fillRect(20 + i * 40, 210 - h, 34, h); }
  x.fillStyle = '#0e3350'; x.fillRect(0, 210, 512, 78);
  x.fillStyle = '#d6e8f2'; x.fillRect(0, 0, 512, 44);
  x.fillStyle = '#b3261e'; x.font = '900 28px "Segoe UI", sans-serif'; x.textBaseline = 'middle';
  x.fillText('PATNA LIVE', 16, 23);
  x.fillStyle = '#b3261e'; x.fillRect(0, 250, 512, 38);
  x.fillStyle = '#fff'; x.font = '700 20px "Nirmala UI", "Segoe UI", sans-serif';
  x.fillText('आज का मौसम सुहाना · गंगा किनारे शाम की सैर · लिट्टी चोखा सबसे पसंदीदा', 12, 270);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function makePCRTexture() {
  const c = document.createElement('canvas'); c.width = 384; c.height = 240; const x = c.getContext('2d');
  x.fillStyle = '#0d2236'; x.fillRect(0, 0, 384, 240);
  x.fillStyle = '#1f4a6b'; x.fillRect(0, 0, 384, 26);
  x.fillStyle = '#9fd8ff'; x.font = '700 14px monospace'; x.fillText('PatnaLife OS — Study', 10, 18);
  const cols = ['#7fe0c3', '#ffd479', '#9fc6ff', '#f0a1c0'];
  for (let i = 0; i < 11; i++) { x.fillStyle = cols[i % 4]; x.fillRect(16, 44 + i * 16, 60 + ((i * 53) % 200), 6); }
  x.fillStyle = '#071522'; x.fillRect(0, 208, 384, 32);
  x.fillStyle = '#58c9b0'; x.font = '12px monospace'; x.fillText('> padho, aage badho…', 12, 228);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export class InteriorSystem {
  constructor(game) {
    this.game = game;
    this.root = new THREE.Group();
    this.root.name = 'interior';
    this.game.scene.add(this.root);
    this.room = null;
    this.propId = null;
    this.state = { lightOn: true, fanOn: false, tvOn: false, fridgeOpen: false, doorOpen: false };
    this.fanAngle = 0;
    this.decorBuilt = '';
    this.rects = [];
    this.returnPos = null;
    this.publicId = null;
    this.publicKind = null;
    this.publicSpots = [];
    this.sitSpots = [];
    this.hx = HX; this.hz = HZ;
    this.camHalf = { x: 3.55, z: 3.25, y: 2.72 };
    this.camDist = 3.9;
  }

  _mat(color, opts = {}) { return new THREE.MeshLambertMaterial({ color, ...opts }); }

  _clear() {
    if (!this.room) return;
    this.root.remove(this.room.group);
    this.room.group.traverse((o) => {
      if (o.isMesh) { o.geometry?.dispose?.(); if (o.material && !o.material.userData?.keep) o.material.dispose?.(); }
    });
    this.room = null;
    this.publicId = null; this.publicKind = null; this.publicSpots = [];
  }

  build(prop) {
    this._clear();
    this.hx = HX; this.hz = HZ;
    this.camHalf = { x: 3.55, z: 3.25, y: 2.72 };
    this.camDist = 3.9;
    const th = prop.theme;
    const group = new THREE.Group();
    group.position.copy(ROOM_ORIGIN);
    const M = (c, o) => this._mat(c, o);
    const add = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); group.add(m); return m; };
    const box = (w, h, d, mat, x, y, z, rx = 0, ry = 0, rz = 0) => add(new THREE.BoxGeometry(w, h, d), mat, x, y, z, rx, ry, rz);

    const wall = M(th.wall), wall2 = M(th.wall2), floor = M(th.floor), trim = M(th.trim), ceil = M('#efe9dd');
    const t = 0.16;
    // floor & ceiling
    const fl = add(new THREE.PlaneGeometry(W, D), floor, 0, 0, 0, -Math.PI / 2);
    add(new THREE.PlaneGeometry(W, D), ceil, 0, H, 0, Math.PI / 2);
    // walls: north (z=-HZ), west, east, south with door gap at x∈[-0.58,0.58]
    box(W, H, t, wall, 0, H / 2, -HZ - t / 2);
    box(t, H, D + t * 2, wall, -HX - t / 2, H / 2, 0);
    box(t, H, D + t * 2, wall, HX + t / 2, H / 2, 0);
    box(HX - 0.58, H, t, wall, -(HX + 0.58) / 2, H / 2, HZ + t / 2);
    box(HX - 0.58, H, t, wall, (HX + 0.58) / 2, H / 2, HZ + t / 2);
    box(1.16, H - 2.18, t, wall, 0, 2.18 + (H - 2.18) / 2, HZ + t / 2);
    // wainscot (lower wall band) on interior faces
    box(W - 0.04, 0.86, 0.03, wall2, 0, 0.43, -HZ + 0.02);
    box(0.03, 0.86, D - 0.04, wall2, -HX + 0.02, 0.43, 0);
    box(0.03, 0.86, D - 0.04, wall2, HX - 0.02, 0.43, 0);
    box(HX - 0.6, 0.86, 0.03, wall2, -(HX + 0.6) / 2, 0.43, HZ - 0.02);
    box(HX - 0.6, 0.86, 0.03, wall2, (HX + 0.6) / 2, 0.43, HZ - 0.02);
    // skirting
    box(W, 0.12, 0.05, trim, 0, 0.06, -HZ + 0.03);
    box(0.05, 0.12, D, trim, -HX + 0.03, 0.06, 0);
    box(0.05, 0.12, D, trim, HX - 0.03, 0.06, 0);

    // door frame + door (pivot at left edge)
    const frameMat = M(th.trim);
    box(0.1, 2.24, 0.3, frameMat, -0.61, 1.12, HZ);
    box(0.1, 2.24, 0.3, frameMat, 0.61, 1.12, HZ);
    box(1.3, 0.1, 0.3, frameMat, 0, 2.23, HZ);
    const doorPivot = new THREE.Group(); doorPivot.position.set(-0.56, 0, HZ - 0.02); group.add(doorPivot);
    const doorMesh = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.16, 0.07), M('#7a4a2c')); doorMesh.position.set(0.55, 1.09, 0); doorPivot.add(doorMesh);
    const panel = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.78, 0.02), M('#8d5a36')); panel.position.set(0.55, 1.5, -0.045); doorPivot.add(panel);
    const panel2 = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.68, 0.02), M('#8d5a36')); panel2.position.set(0.55, 0.66, -0.045); doorPivot.add(panel2);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), M('#d9b45a')); knob.position.set(1.0, 1.05, -0.07); doorPivot.add(knob);

    // windows (north wall)
    const windowMats = [];
    for (const wx of [-2.3, 2.1]) {
      box(1.62, 1.42, 0.06, frameMat, wx, 1.72, -HZ + 0.03);
      const gm = new THREE.MeshBasicMaterial({ color: '#bfe2f7' });
      const glass = add(new THREE.PlaneGeometry(1.42, 1.22), gm, wx, 1.72, -HZ + 0.07);
      box(0.04, 1.22, 0.05, frameMat, wx, 1.72, -HZ + 0.09);
      box(1.42, 0.04, 0.05, frameMat, wx, 1.72, -HZ + 0.09);
      box(1.7, 0.07, 0.18, frameMat, wx, 0.98, -HZ + 0.1);
      windowMats.push(gm);
    }
    // curtains on north wall
    for (const cx of [-3.2, -1.42, 1.0, 3.2]) box(0.36, 1.95, 0.08, M(th.accent), cx, 1.72, -HZ + 0.14);

    // ---------- bed (left / north-west) ----------
    const bedX = -2.62, bedZ = -1.62;
    box(1.42, 0.3, 2.05, M(th.trim), bedX, 0.15, bedZ);
    box(1.42, 0.62, 0.08, M(th.trim), bedX, 0.5, bedZ - 1.04);
    box(1.32, 0.2, 1.95, M('#f1eadc'), bedX, 0.4, bedZ);
    box(0.72, 0.12, 0.42, M('#fffaf0'), bedX + 0.12, 0.56, bedZ - 0.72, 0, 0.1);
    box(1.34, 0.07, 1.25, M(th.accent), bedX, 0.53, bedZ + 0.3);
    box(1.34, 0.26, 0.06, M(th.accent), bedX, 0.42, bedZ - 0.36);
    this.rects.push({ minX: bedX - 0.76, maxX: bedX + 0.76, minZ: bedZ - 1.1, maxZ: bedZ + 1.06 });

    // ---------- ceiling fan ----------
    const fanGroup = new THREE.Group(); fanGroup.position.set(0.25, 2.6, -0.15); group.add(fanGroup);
    const fanRod = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.3, 6), M('#4a4d52')); fanRod.position.y = 0.15; fanGroup.add(fanRod);
    const fanBody = new THREE.Group(); fanBody.position.y = 0; fanGroup.add(fanBody);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.12, 10), M('#ded8ca')); fanBody.add(hub);
    for (let i = 0; i < 3; i++) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.02, 0.16), M('#e9e2d2'));
      blade.position.set(Math.cos(i * 2.094) * 0.48, -0.03, Math.sin(i * 2.094) * 0.48); blade.rotation.y = -i * 2.094;
      fanBody.add(blade);
    }

    // ---------- TV ----------
    box(1.7, 0.46, 0.42, M('#3d2c22'), -0.3, 0.23, -HZ + 0.28);
    box(1.3, 0.72, 0.07, M('#111418'), -0.3, 1.0, -HZ + 0.26);
    const tvMat = new THREE.MeshBasicMaterial({ color: '#06090c' });
    this.tvTexture = this.tvTexture || makeTVTexture();
    const tvScreen = add(new THREE.PlaneGeometry(1.2, 0.64), tvMat, -0.3, 1.0, -HZ + 0.3);
    const setup = box(0.34, 0.08, 0.24, M('#0c0e11'), -0.3, 0.62, -HZ + 0.26);

    // ---------- fridge ----------
    box(0.68, 1.72, 0.66, M('#e3e6e8'), -HX + 0.4, 0.86, -0.45);
    box(0.69, 0.02, 0.67, M('#9aa0a5'), -HX + 0.4, 1.22, -0.45);
    box(0.04, 0.34, 0.05, M('#9aa0a5'), -HX + 0.74, 1.45, -0.62);
    box(0.04, 0.3, 0.05, M('#9aa0a5'), -HX + 0.74, 0.9, -0.62);
    const fridgeDoorPivot = new THREE.Group(); fridgeDoorPivot.position.set(-HX + 0.745, 0, -0.79); group.add(fridgeDoorPivot);
    const fd = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.68, 0.64), M('#eef0f1')); fd.position.set(0, 0.86, 0.32); fridgeDoorPivot.add(fd);
    this.rects.push({ minX: -HX, maxX: -HX + 0.8, minZ: -0.9, maxZ: 0.0 });

    // ---------- kitchen counter along west wall ----------
    const counterMat = M('#c9c2b4'), cabMat = M(th.wall2);
    box(0.64, 0.84, 2.7, cabMat, -HX + 0.36, 0.42, 1.72);
    box(0.68, 0.07, 2.76, counterMat, -HX + 0.38, 0.875, 1.72);
    // cabinet doors lines
    for (const cz of [0.78, 1.5, 2.22, 2.7]) box(0.03, 0.72, 0.04, M(th.trim), -HX + 0.7, 0.44, cz);
    // stove
    box(0.5, 0.05, 0.6, M('#2c3034'), -HX + 0.38, 0.93, 1.15);
    for (const [dx, dz] of [[-0.11, -0.14], [0.11, -0.14], [-0.11, 0.16], [0.11, 0.16]]) {
      add(new THREE.CylinderGeometry(0.07, 0.07, 0.02, 10), M('#111417'), -HX + 0.38 + dx, 0.965, 1.15 + dz);
    }
    add(new THREE.CylinderGeometry(0.13, 0.11, 0.12, 12), M('#b9b3a8'), -HX + 0.38, 1.05, 1.01);
    add(new THREE.SphereGeometry(0.135, 10, 6, 0, 6.283, 0, 1.1), M('#cfc8ba'), -HX + 0.38, 1.16, 1.01);
    // pressure cooker & bottles / jars on counter
    add(new THREE.CylinderGeometry(0.11, 0.11, 0.16, 12), M('#b9bec2'), -HX + 0.38, 1.0, 2.0);
    add(new THREE.CylinderGeometry(0.06, 0.06, 0.22, 8), M('#7fa7c9'), -HX + 0.38, 1.02, 2.45);
    add(new THREE.CylinderGeometry(0.055, 0.055, 0.2, 8), M('#d9a04a'), -HX + 0.32, 1.01, 2.62);
    // wall shelf above counter
    box(0.28, 0.05, 1.6, M(th.trim), -HX + 0.18, 1.95, 1.9);
    for (const sz of [1.3, 1.7, 2.1, 2.45]) add(new THREE.CylinderGeometry(0.07, 0.07, 0.2, 8), M(['#d9a04a', '#9a5b3c', '#e6e0d0', '#6f8f5a'][Math.round(sz * 10) % 4]), -HX + 0.2, 2.08, sz);
    this.rects.push({ minX: -HX, maxX: -HX + 0.76, minZ: 0.3, maxZ: 3.12 });

    // ---------- study desk + computer ----------
    const deskX = 2.05, deskZ = -HZ + 0.48;
    box(1.6, 0.06, 0.68, M(th.trim), deskX, 0.76, deskZ);
    for (const lx of [-0.72, 0.72]) for (const lz of [-0.28, 0.28]) box(0.07, 0.74, 0.07, M(th.trim), deskX + lx, 0.37, deskZ + lz);
    box(0.62, 0.4, 0.04, M('#16191d'), deskX, 1.08, deskZ - 0.22);
    this.pcTexture = this.pcTexture || makePCRTexture();
    const pcMat = new THREE.MeshBasicMaterial({ color: '#0a1119' });
    this.pcMat = pcMat;
    add(new THREE.PlaneGeometry(0.56, 0.34), pcMat, deskX, 1.08, deskZ - 0.195);
    box(0.44, 0.03, 0.15, M('#2b2f34'), deskX, 0.805, deskZ + 0.1);
    // desk lamp + books
    add(new THREE.CylinderGeometry(0.07, 0.09, 0.03, 10), M('#2c3034'), deskX - 0.6, 0.805, deskZ - 0.12);
    add(new THREE.CylinderGeometry(0.02, 0.02, 0.3, 6), M('#2c3034'), deskX - 0.6, 0.95, deskZ - 0.12);
    add(new THREE.ConeGeometry(0.11, 0.14, 10), M('#e8b04a'), deskX - 0.6, 1.13, deskZ - 0.08);
    for (let i = 0; i < 3; i++) box(0.26 - i * 0.02, 0.045, 0.2, M(['#b34a3c', '#3f7f8f', '#d9a635'][i]), deskX + 0.52, 0.815 + i * 0.045, deskZ - 0.12, 0, 0.1 * i);
    // chair
    const chairX = deskX, chairZ = deskZ + 0.62;
    box(0.46, 0.07, 0.44, M('#6f4b30'), chairX, 0.46, chairZ);
    box(0.46, 0.5, 0.06, M('#6f4b30'), chairX, 0.78, chairZ + 0.21);
    for (const [dx, dz] of [[-0.19, -0.18], [0.19, -0.18], [-0.19, 0.18], [0.19, 0.18]]) box(0.05, 0.44, 0.05, M('#3a2c22'), chairX + dx, 0.22, chairZ + dz);
    this.chairPos = { x: chairX, z: chairZ };
    this.rects.push({ minX: deskX - 0.85, maxX: deskX + 0.85, minZ: -HZ, maxZ: -HZ + 0.85 });

    // ---------- cupboard (east wall) ----------
    const cupX = HX - 0.34, cupZ = 1.25;
    box(0.62, 2.08, 1.55, M(th.trim), cupX, 1.04, cupZ);
    box(0.02, 2.0, 0.02, M('#2a1e16'), cupX - 0.32, 1.04, cupZ);
    for (const dz of [-0.42, 0.42]) {
      box(0.03, 1.78, 0.6, M(th.accent), cupX - 0.325, 1.12, cupZ + dz);
      add(new THREE.BoxGeometry(0.02, 1.2, 0.46), M('#d8e6ee', { emissive: new THREE.Color('#9fc2d8'), emissiveIntensity: 0.12 }), cupX - 0.345, 1.25, cupZ + dz);
      box(0.04, 0.22, 0.04, M('#d9b45a'), cupX - 0.35, 1.05, cupZ + dz * 0.12);
    }
    box(0.05, 0.3, 1.5, M('#4a3626'), cupX, 2.12, cupZ); // loft
    this.rects.push({ minX: HX - 0.7, maxX: HX, minZ: cupZ - 0.82, maxZ: cupZ + 0.82 });

    // switch board near door on south wall
    box(0.42, 0.24, 0.03, M('#f0eadc'), 1.05, 1.32, HZ - 0.03);
    const swMat = M('#f7f3ea');
    const sw1 = box(0.1, 0.14, 0.04, swMat, 0.93, 1.32, HZ - 0.045);
    const sw2 = box(0.1, 0.14, 0.04, swMat, 1.17, 1.32, HZ - 0.045);

    // bulb
    const bulbMat = new THREE.MeshBasicMaterial({ color: '#fff0cf' });
    add(new THREE.SphereGeometry(0.11, 10, 8), bulbMat, 0, 2.58, -0.15);
    add(new THREE.CylinderGeometry(0.012, 0.012, 0.24, 6), M('#444'), 0, 2.74, -0.15);

    // light
    const light = new THREE.PointLight(0xffd9a6, 0, 13, 1.6);
    light.position.set(0, 2.45, 0);
    group.add(light);

    this.root.add(group);
    this.room = {
      group, light, bulbMat, windowMats, tvMat, tvScreen, pcMat, fanBody, doorPivot, fridgeDoorPivot, sw1, sw2, bedX, bedZ,
      propId: prop.id, theme: th,
    };
    this.propId = prop.id;
    this.decorBuilt = '';
    this.buildDecor(prop.id);
    this.refreshVisual();
  }

  buildDecor(propId) {
    const p = this.game.profile;
    const list = (p?.properties.decor?.[propId] || []).slice().sort();
    const key = list.join(',');
    if (key === this.decorBuilt || !this.room) return;
    this.decorBuilt = key;
    // remove old decor group
    if (this.room.decorGroup) {
      this.room.group.remove(this.room.decorGroup);
      this.room.decorGroup.traverse((o) => { if (o.isMesh) { o.geometry?.dispose?.(); o.material?.dispose?.(); } });
    }
    // reset rects & static sit spots to base
    this.rects = this.rects.filter((r) => !r.decor).slice();
    // recompute base rects: simplest is to store baseRects when room is built
    if (!this.baseRects) this.baseRects = this.rects.slice();
    this.rects = this.baseRects.slice();
    const dg = new THREE.Group(); this.room.group.add(dg); this.room.decorGroup = dg;
    const M = (c) => new THREE.MeshLambertMaterial({ color: c });
    const add = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); dg.add(m); return m; };
    this.sitSpots = [{ x: this.chairPos.x, z: this.chairPos.z, label: 'chair', h: 0.5 }];
    const addDecor = (id, x, z, ry = 0) => {
      if (id === 'plant') {
        add(new THREE.CylinderGeometry(0.2, 0.15, 0.32, 10), M('#b5653a'), 3.55, 0.16, -3.0);
        for (let i = 0; i < 7; i++) {
          const a = i * 0.9;
          add(new THREE.SphereGeometry(0.11, 6, 5), M(i % 2 ? '#3f8f4f' : '#57a35c'), 3.55 + Math.cos(a) * 0.17, 0.5 + (i % 3) * 0.16, -3.0 + Math.sin(a) * 0.17, 0, 0, Math.cos(a) * 0.5);
        }
        add(new THREE.CylinderGeometry(0.02, 0.02, 0.5, 5), M('#4f7a3c'), 3.55, 0.42, -3.0);
        this.rects.push({ minX: 3.3, maxX: 3.8, minZ: -3.25, maxZ: -2.75, decor: true });
      } else if (id === 'sofa') {
        const c = '#7b4f8f', c2 = '#8f62a3';
        add(new THREE.BoxGeometry(2.0, 0.42, 0.85), M(c), 1.15, 0.3, 2.15);
        add(new THREE.BoxGeometry(2.0, 0.62, 0.24), M(c2), 1.15, 0.76, 2.48);
        add(new THREE.BoxGeometry(0.22, 0.5, 0.85), M(c2), 0.2, 0.58, 2.15);
        add(new THREE.BoxGeometry(0.22, 0.5, 0.85), M(c2), 2.1, 0.58, 2.15);
        add(new THREE.BoxGeometry(0.82, 0.14, 0.68), M('#e7d6a8'), 0.68, 0.57, 2.12);
        add(new THREE.BoxGeometry(0.82, 0.14, 0.68), M('#e7d6a8'), 1.62, 0.57, 2.12);
        this.rects.push({ minX: 0.05, maxX: 2.25, minZ: 1.68, maxZ: 2.65, decor: true });
        this.sitSpots.push({ x: 1.15, z: 2.0, label: 'sofa', h: 0.55 });
      } else if (id === 'shelf') {
        add(new THREE.BoxGeometry(0.36, 1.9, 1.1), M('#5c402c'), HX - 0.42, 0.95, -1.55);
        for (let s = 0; s < 4; s++) {
          add(new THREE.BoxGeometry(0.3, 0.04, 1.0), M('#7a583c'), HX - 0.38, 0.32 + s * 0.44, -1.55);
          for (let b = 0; b < 7; b++) add(new THREE.BoxGeometry(0.2, 0.28, 0.08), M(['#b34a3c', '#3f7f8f', '#d9a635', '#4f8a4f', '#7b4fa0'][(b + s) % 5]), HX - 0.36, 0.5 + s * 0.44, -2.0 + b * 0.13);
        }
        this.rects.push({ minX: HX - 0.66, maxX: HX, minZ: -2.15, maxZ: -0.95, decor: true });
      } else if (id === 'cooler') {
        add(new THREE.BoxGeometry(0.72, 1.15, 0.62), M('#dfe6ea'), 3.82, 0.58, 0.45);
        add(new THREE.BoxGeometry(0.74, 0.5, 0.04), M('#2a3a4a'), 3.82, 0.85, 0.77);
        for (let i = 0; i < 5; i++) add(new THREE.BoxGeometry(0.62, 0.03, 0.03), M('#9fb6c6'), 3.82, 0.66 + i * 0.09, 0.79);
        add(new THREE.BoxGeometry(0.78, 0.12, 0.68), M('#f2f4f5'), 3.82, 1.2, 0.45);
        this.rects.push({ minX: HX - 0.78, maxX: HX, minZ: 0.08, maxZ: 0.82, decor: true });
      } else if (id === 'charpai') {
        add(new THREE.BoxGeometry(1.95, 0.1, 0.98), M('#c9a86e'), -0.2, 0.44, 1.05);
        for (const [dx, dz] of [[-0.9, -0.42], [0.9, -0.42], [-0.9, 0.42], [0.9, 0.42]]) add(new THREE.BoxGeometry(0.09, 0.42, 0.09), M('#6b4a2f'), -0.2 + dx, 0.21, 1.05 + dz);
        for (let i = 0; i < 7; i++) add(new THREE.BoxGeometry(0.05, 0.02, 0.96), M('#8f6a44'), -1.02 + i * 0.27, 0.5, 1.05);
        this.rects.push({ minX: -1.2, maxX: 0.8, minZ: 0.5, maxZ: 1.6, decor: true });
        this.sitSpots.push({ x: -0.2, z: 1.05, label: 'charpai', h: 0.55 });
      } else if (id === 'art') {
        add(new THREE.BoxGeometry(0.9, 1.2, 0.05), M('#5a3a22'), HX - 0.12, 1.75, 0.0);
        const artMat = new THREE.MeshBasicMaterial({ color: '#e8b34a' });
        add(new THREE.PlaneGeometry(0.76, 1.06), artMat, HX - 0.15, 1.75, 0.0, 0, -Math.PI / 2, 0);
        add(new THREE.PlaneGeometry(0.5, 0.34), new THREE.MeshBasicMaterial({ color: '#b8452e' }), HX - 0.16, 1.86, 0.0, 0, -Math.PI / 2, 0);
        add(new THREE.PlaneGeometry(0.4, 0.3), new THREE.MeshBasicMaterial({ color: '#2f7f6a' }), HX - 0.16, 1.62, -0.08, 0, -Math.PI / 2, 0);
        add(new THREE.PlaneGeometry(0.3, 0.3), new THREE.MeshBasicMaterial({ color: '#1e2a4a' }), HX - 0.16, 1.64, 0.12, 0, -Math.PI / 2, 0);
      }
    };
    for (const id of list) addDecor(id, 0, 0);
    if (list.length) this.game.toastOnce?.(this.game.lang === 'hi' ? 'सजावट लगा दी गई' : 'Decor placed in your room', 'good');
  }

  resolveMove(x0, z0, x1, z1, r) {
    const hx = this.hx || HX, hz = this.hz || HZ;
    const minX = -hx + r + 0.04, maxX = hx - r - 0.04, minZ = -hz + r + 0.04, maxZ = hz - r - 0.04;
    const hit = (x, z) => this.rects.some((rc) => x > rc.minX - r && x < rc.maxX + r && z > rc.minZ - r && z < rc.maxZ + r);
    let nx = Math.max(minX, Math.min(maxX, x1)), nz = Math.max(minZ, Math.min(maxZ, z1));
    if (!hit(nx, nz)) return [nx, nz];
    if (!hit(nx, z0)) return [nx, Math.max(minZ, Math.min(maxZ, z0))];
    if (!hit(x0, nz)) return [Math.max(minX, Math.min(maxX, x0)), nz];
    return [x0, z0];
  }

  /** Build and enter a public building interior (station, thana, hospital, college, court, company, dhaba, mall, jail). */
  enterPublic(b, opts = {}) {
    const g = this.game;
    if (!b) return false;
    this._clear();
    const built = buildPublicRoom(this, b, ROOM_ORIGIN);
    this.room = built.room;
    this.root.add(built.room.group);
    this.rects = built.rects;
    this.sitSpots = built.sitSpots;
    this.publicSpots = built.spots;
    this.publicId = b.id;
    this.publicKind = b.kind;
    this.hx = built.hx; this.hz = built.hz;
    this.camHalf = built.camHalf; this.camDist = built.camDist;
    this.baseRects = null;
    if (!opts.keepReturn) {
      this.returnPos = { x: g.player.x, z: g.player.z, heading: g.player.heading, camYaw: g.player.camYaw };
    }
    const pl = g.player;
    pl.inside = true; pl.roomOrigin.copy(ROOM_ORIGIN);
    pl.x = 0; pl.z = this.hz - 1.25; pl.y = 0; pl.vy = 0;
    pl.heading = Math.PI; pl.camYaw = Math.PI; pl.camPitch = 0.12; pl.speed = 0; pl.moving = 0;
    pl.sitting = false; pl.frozen = false;
    this.state.lightOn = true; this.state.fanOn = false; this.state.tvOn = false; this.state.fridgeOpen = false; this.state.doorOpen = false;
    if (g.vehicleSys && g.vehicleSys.driving) g.vehicleSys.exit(true, true);
    g.onEnteredInterior(null, b);
    return true;
  }

  enter(propId) {
    const prop = PROPERTY_BY_ID[propId];
    if (!prop) return false;
    const g = this.game;
    const p = g.profile;
    const lock = !!p.properties.locks[propId];
    if (lock) { g.toast(g.t('propertyLocked'), 'bad'); return false; }
    this.returnPos = { x: g.player.x, z: g.player.z, heading: g.player.heading, camYaw: g.player.camYaw };
    this.baseRects = null;
    this.build(prop);
    const pl = g.player;
    pl.inside = true; pl.roomOrigin.copy(ROOM_ORIGIN);
    pl.x = 0; pl.z = 2.2; pl.y = 0; pl.vy = 0; pl.heading = Math.PI; pl.camYaw = Math.PI; pl.camPitch = 0.14; pl.speed = 0;
    pl.sitting = false;
    this.state.lightOn = g.clock.minutes < 6 * 60 + 30 || g.clock.minutes > 17 * 60 + 45;
    this.state.fanOn = false; this.state.tvOn = false; this.state.fridgeOpen = false; this.state.doorOpen = false;
    if (g.vehicleSys.driving) g.vehicleSys.exit(true);
    g.onEnteredInterior(propId);
    return true;
  }

  exit() {
    const g = this.game;
    if (!g.player.inside) return;
    g.player.inside = false; g.player.sitting = false;
    if (this.returnPos) {
      g.player.teleport(this.returnPos.x, this.returnPos.z, this.returnPos.heading);
      g.player.camYaw = this.returnPos.camYaw ?? this.returnPos.heading;
    }
    const wasPublic = this.publicId;
    g.onExitedInterior(wasPublic);
    if (wasPublic) { this._clear(); this.rects = []; this.sitSpots = []; this.publicSpots = []; this.hx = HX; this.hz = HZ; }
  }

  refreshVisual() {
    const r = this.room; if (!r) return;
    const s = this.state;
    if (this.publicId && !this.publicKind?.startsWith('jail')) {
      r.light.intensity = s.lightOn ? 62 : 0;
      return;
    }
    r.light.intensity = s.lightOn ? 42 : 0;
    r.bulbMat.color.set(s.lightOn ? '#fff3d6' : '#9a968c');
    r.tvMat.color.set(s.tvOn ? '#ffffff' : '#06090c');
    r.tvMat.map = s.tvOn ? this.tvTexture : null; r.tvMat.needsUpdate = true;
    r.pcMat.color.set('#ffffff'); r.pcMat.map = this.pcTexture || null; r.pcMat.needsUpdate = true;
    r.sw1.position.z = HZ - 0.045 - (s.lightOn ? 0.012 : 0);
    r.sw2.position.z = HZ - 0.045 - (s.fanOn ? 0.012 : 0);
    if (this.chairPos) {
      // pc screen glows more when TV/PC on – always visible PC is fine
    }
  }

  interactables() {
    const g = this.game;
    if (this.publicId) return g.life ? g.life.publicInteractables() : [];
    const T = (k) => g.t(k);
    const out = [];
    const add = (id, x, z, radius, text, action) => out.push({ id, kind: 'interior', x, z, radius, text, action });
    add('door', 0, 3.15, 1.5, T('exitHome'), () => this.exit());
    add('bed', this.room.bedX, this.room.bedZ + 0.55, 1.35, T('sleep'), () => g.sleepInBed());
    add('switch_light', 0.93, 3.25, 1.15, T('toggleLights'), () => { this.state.lightOn = !this.state.lightOn; this.refreshVisual(); g.audio?.click(); g.toast(this.state.lightOn ? T('lightsOn') : T('lightsOff'), ''); });
    add('switch_fan', 1.17, 3.25, 1.15, T('toggleFan'), () => { this.state.fanOn = !this.state.fanOn; this.refreshVisual(); g.audio?.click(); g.toast(this.state.fanOn ? T('fanOn') : T('fanOff'), ''); });
    add('tv', -0.3, -2.9, 1.45, T('toggleTV'), () => { this.state.tvOn = !this.state.tvOn; this.refreshVisual(); g.audio?.click(); g.toast(this.state.tvOn ? T('tvOn') : T('tvOff'), ''); });
    add('fridge', -3.2, -0.45, 1.35, T('useFridge'), () => this.openFridge());
    add('computer', 2.05, -2.95, 1.35, T('useComputer'), () => { g.useComputer(); });
    add('cupboard', 3.35, 1.25, 1.35, T('useCupboard'), () => g.openStorage());
    add('kitchen', -3.1, 1.55, 1.45, T('cook'), () => g.cookFood());
    // family at home: Maa in the kitchen corner, Papa by the TV
    if (g.life) {
      const hi = g.lang === 'hi';
      add('maa', -2.55, 2.05, 1.7, hi ? '👩 माँ से बात करो · घर का खाना' : '👩 Talk to Maa · home food', () => g.life.familyTalk('maa'));
      add('papa', -1.15, -2.35, 1.7, hi ? '👨 पापा से बात करो' : '👨 Talk to Papa', () => g.life.familyTalk('papa'));
    }
    for (const sp of (this.sitSpots || [])) {
      add('sit_' + sp.label, sp.x, sp.z, 1.05, T('toggleSit'), () => g.sitDown(sp.x, sp.z, sp.h, sp.label));
    }
    return out;
  }

  openFridge() {
    const g = this.game;
    this.state.fridgeOpen = !this.state.fridgeOpen;
    g.audio?.click();
    if (this.state.fridgeOpen) g.fridgeSnack(); else g.toast(g.t('fridgeClosed'), '');
  }

  onExited() { /* reserved */ }

  update(dt, env) {
    const r = this.room; if (!r) return;
    const g = this.game;
    // fan spin
    const targetSpeed = this.state.fanOn ? 13 : 0;
    this.fanSpeed = (this.fanSpeed || 0) + (targetSpeed - (this.fanSpeed || 0)) * Math.min(1, dt * 2.2);
    this.fanAngle += this.fanSpeed * dt;
    if (r.fanBody) r.fanBody.rotation.y = this.fanAngle;
    // door open when player close
    const doorZ = (this.hz || HZ) - 0.3;
    const wantOpen = g.player.inside && Math.hypot(g.player.x - 0, g.player.z - doorZ) < 1.7;
    r.doorPivot.rotation.y = (r.doorPivot.rotation.y || 0) + ((wantOpen ? (this.publicId ? 1.35 : 1.15) : 0) - (r.doorPivot.rotation.y || 0)) * Math.min(1, dt * 6);
    // fridge door
    if (r.fridgeDoorPivot) r.fridgeDoorPivot.rotation.y = (r.fridgeDoorPivot.rotation.y || 0) + ((this.state.fridgeOpen ? -1.5 : 0) - (r.fridgeDoorPivot.rotation.y || 0)) * Math.min(1, dt * 8);
    // windows reflect time of day
    const night = env.nightFactor;
    for (const wm of r.windowMats) {
      const day = 1 - night;
      wm.color.setRGB(
        0.16 + day * 0.58, 0.2 + day * 0.68, 0.34 + day * 0.62
      );
    }
    // extra lamp flicker when TV is on
    if (this.state.tvOn) r.tvMat.color.setRGB(1, 1, 1);
    // fridge interior glow
  }
}
