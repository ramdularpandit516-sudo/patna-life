// Spatial chunking helpers: split giant merged meshes / instanced batches into ~cell-sized pieces
// so the renderer can frustum-cull most of the city (big FPS win on integrated GPUs).
import * as THREE from 'three';

/** Split one merged BufferGeometry into per-cell geometries (triangles assigned by centroid). */
export function splitByCell(geo, cell = 280) {
  const pos = geo.attributes.position, nor = geo.attributes.normal, uv = geo.attributes.uv, col = geo.attributes.color;
  const idx = geo.index ? geo.index.array : null;
  const triCount = (idx ? idx.length : pos.count) / 3;
  const cells = new Map();
  for (let t = 0; t < triCount; t++) {
    const i0 = idx ? idx[t * 3] : t * 3, i1 = idx ? idx[t * 3 + 1] : t * 3 + 1, i2 = idx ? idx[t * 3 + 2] : t * 3 + 2;
    const cx = (pos.getX(i0) + pos.getX(i1) + pos.getX(i2)) / 3, cz = (pos.getZ(i0) + pos.getZ(i1) + pos.getZ(i2)) / 3;
    const key = Math.floor(cx / cell) + ':' + Math.floor(cz / cell);
    let b = cells.get(key);
    if (!b) { b = { pos: [], nor: [], uv: [], col: [], idx: [], map: new Map(), n: 0 }; cells.set(key, b); }
    for (let k = 0; k < 3; k++) {
      const oi = k === 0 ? i0 : k === 1 ? i1 : i2;
      let ni = b.map.get(oi);
      if (ni === undefined) {
        ni = b.n++; b.map.set(oi, ni);
        b.pos.push(pos.getX(oi), pos.getY(oi), pos.getZ(oi));
        if (nor) b.nor.push(nor.getX(oi), nor.getY(oi), nor.getZ(oi));
        if (uv) b.uv.push(uv.getX(oi), uv.getY(oi));
        if (col) b.col.push(col.getX(oi), col.getY(oi), col.getZ(oi));
      }
      b.idx.push(ni);
    }
  }
  const out = [];
  for (const b of cells.values()) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3));
    if (b.nor.length) g.setAttribute('normal', new THREE.Float32BufferAttribute(b.nor, 3));
    if (b.uv.length) g.setAttribute('uv', new THREE.Float32BufferAttribute(b.uv, 2));
    if (b.col.length) g.setAttribute('color', new THREE.Float32BufferAttribute(b.col, 3));
    g.setIndex(b.idx);
    g.computeBoundingSphere();
    out.push(g);
  }
  return out;
}

/** Add a merged geometry to `group` as per-cell meshes sharing one material. */
export function addChunked(group, geo, mat, cell = 280) {
  const list = splitByCell(geo, cell);
  for (const g of list) group.add(new THREE.Mesh(g, mat));
  return list;
}

export function cellKey(x, z, cell) { return Math.floor(x / cell) + ':' + Math.floor(z / cell); }
