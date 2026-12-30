// Geometry helpers, spatial collision index, road-name lookup and landmark detection.
import { LANDMARKS, WORLD } from '../core/content.js';

export function segDist(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az;
  const den = dx * dx + dz * dz;
  if (den < 1e-9) return { d: Math.hypot(px - ax, pz - az), t: 0, x: ax, z: az };
  let t = ((px - ax) * dx + (pz - az) * dz) / den;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  const x = ax + dx * t, z = az + dz * t;
  return { d: Math.hypot(px - x, pz - z), t, x, z };
}

export function pointInPoly(poly, x, z) {
  let inside = false;
  const n = poly.length >> 1;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const xi = poly[2 * i], zi = poly[2 * i + 1];
    const xj = poly[2 * j], zj = poly[2 * j + 1];
    if (((zi > z) !== (zj > z)) && (x < (xj - xi) * (z - zi) / (zj - zi) + xi)) inside = !inside;
  }
  return inside;
}

export function polyBBox(poly) {
  let minX = Infinity, minZ = Infinity, maxX = -Infinity, maxZ = -Infinity;
  for (let i = 0; i < poly.length; i += 2) {
    const x = poly[i], z = poly[i + 1];
    if (x < minX) minX = x; if (x > maxX) maxX = x;
    if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
  }
  return { minX, minZ, maxX, maxZ, cx: (minX + maxX) / 2, cz: (minZ + maxZ) / 2 };
}

export function polylineLength(pts) {
  let len = 0;
  for (let i = 2; i < pts.length; i += 2) len += Math.hypot(pts[i] - pts[i - 2], pts[i + 1] - pts[i - 1]);
  return len;
}

export function pointAtDistance(pts, dist) {
  let left = dist;
  for (let i = 2; i < pts.length; i += 2) {
    const dx = pts[i] - pts[i - 2], dz = pts[i + 1] - pts[i - 1];
    const seg = Math.hypot(dx, dz);
    if (left <= seg || i === pts.length - 2) {
      const t = seg > 1e-6 ? Math.max(0, Math.min(1, left / seg)) : 0;
      return { x: pts[i - 2] + dx * t, z: pts[i - 1] + dz * t, angle: Math.atan2(dx, dz) };
    }
    left -= seg;
  }
  return { x: pts[0], z: pts[1], angle: 0 };
}

export function projectLL(lat, lon) {
  return [(lon - WORLD.lon0) * WORLD.mLon, -(lat - WORLD.lat0) * WORLD.mLat];
}
export function unprojectLL(x, z) {
  return [WORLD.lat0 - z / WORLD.mLat, WORLD.lon0 + x / WORLD.mLon];
}

/** Full carriageway width (m) by OSM highway class, used for road-corridor clearance checks. */
export const ROAD_FULL_W = {
  motorway: 13.5, trunk: 13, primary: 11, secondary: 9.4, tertiary: 8.2, residential: 6.4, unclassified: 6.0,
  living_street: 5.2, service: 4.2, pedestrian: 4.2, motorway_link: 6.5, trunk_link: 6.5, primary_link: 6,
  secondary_link: 5.4, tertiary_link: 5, track: 3.4,
};

export class GeoIndex {
  constructor(data, opts = {}) {
    this.data = data;
    this.cell = 32;
    this.grid = new Map();
    this.waterGrid = new Map();
    this.extraGrid = new Map();
    this.extraCell = 16;
    this.roadCell = 40;
    this.roadGrid = new Map();
    this.buildings = [];
    this.waters = [];
    this.skipHeroZones = opts.skipHeroZones || [];
    this._buildCollision();
    this._buildRoads();
  }

  _key(cx, cz) { return cx + ',' + cz; }

  _insert(map, cx, cz, id) {
    const k = this._key(cx, cz);
    let arr = map.get(k);
    if (!arr) { arr = []; map.set(k, arr); }
    if (arr[arr.length - 1] !== id) arr.push(id);
  }

  _buildCollision() {
    const C = this.cell;
    let id = 0;
    for (const b of this.data.buildings) {
      const bb = polyBBox(b.p);
      if (this.skipHeroZones.some((z) => Math.hypot(bb.cx - z.x, bb.cz - z.z) < z.r)) continue;
      const rec = { id: id++, p: b.p, bb, h: b.h, name: b.n, area: b.area, ref: b };
      this.buildings.push(rec);
      const x0 = Math.floor(bb.minX / C), x1 = Math.floor(bb.maxX / C);
      const z0 = Math.floor(bb.minZ / C), z1 = Math.floor(bb.maxZ / C);
      for (let cx = x0; cx <= x1; cx++) for (let cz = z0; cz <= z1; cz++) this._insert(this.grid, cx, cz, rec.id);
    }
    let wid = 0;
    for (const w of this.data.water) {
      const bb = polyBBox(w.p);
      if (bb.maxX - bb.minX > 30000 || bb.maxZ - bb.minZ > 30000) continue;
      const rec = { id: wid++, p: w.p, bb, name: w.n, ganga: w.ganga };
      this.waters.push(rec);
      const x0 = Math.floor(bb.minX / C), x1 = Math.floor(bb.maxX / C);
      const z0 = Math.floor(bb.minZ / C), z1 = Math.floor(bb.maxZ / C);
      for (let cx = x0; cx <= x1; cx++) for (let cz = z0; cz <= z1; cz++) this._insert(this.waterGrid, cx, cz, rec.id);
    }
    // extra solid props (heroes, trees, transformers, kiosks) registered later by the world
    this.extra = [];
  }

  addBlocker(x, z, r) {
    const id = this.extra.length;
    this.extra.push({ x, z, r });
    const C = this.extraCell, pad = r + 2.5;
    const x0 = Math.floor((x - pad) / C), x1 = Math.floor((x + pad) / C);
    const z0 = Math.floor((z - pad) / C), z1 = Math.floor((z + pad) / C);
    for (let cx = x0; cx <= x1; cx++) for (let cz = z0; cz <= z1; cz++) this._insert(this.extraGrid, cx, cz, id);
  }

  _blockedExtra(x, z, radius) {
    const C = this.extraCell;
    const cx0 = Math.floor(x / C), cz0 = Math.floor(z / C);
    for (let cx = cx0 - 1; cx <= cx0 + 1; cx++) for (let cz = cz0 - 1; cz <= cz0 + 1; cz++) {
      const arr = this.extraGrid.get(this._key(cx, cz));
      if (!arr) continue;
      for (const id of arr) {
        const e = this.extra[id];
        const dx = x - e.x, dz = z - e.z, rr = e.r + radius * 0.6;
        if (dx * dx + dz * dz < rr * rr) return true;
      }
    }
    return false;
  }

  /** Register a procedurally added building polygon so walkers/vehicles collide with it too. */
  addBuilding(poly, h = 4) {
    const bb = polyBBox(poly);
    const rec = { id: this.buildings.length, p: poly, bb, h, name: '', area: 0, ref: null };
    this.buildings.push(rec);
    const C = this.cell;
    const x0 = Math.floor(bb.minX / C), x1 = Math.floor(bb.maxX / C);
    const z0 = Math.floor(bb.minZ / C), z1 = Math.floor(bb.maxZ / C);
    for (let cx = x0; cx <= x1; cx++) for (let cz = z0; cz <= z1; cz++) this._insert(this.grid, cx, cz, rec.id);
    return rec;
  }

  _hitPolys(grid, polys, x, z, radius, pad = 0) {
    const C = this.cell;
    const x0 = Math.floor((x - radius) / C), x1 = Math.floor((x + radius) / C);
    const z0 = Math.floor((z - radius) / C), z1 = Math.floor((z + radius) / C);
    const seen = new Set();
    for (let cx = x0; cx <= x1; cx++) {
      for (let cz = z0; cz <= z1; cz++) {
        const arr = grid.get(this._key(cx, cz));
        if (!arr) continue;
        for (const id of arr) {
          if (seen.has(id)) continue;
          seen.add(id);
          const rec = polys[id];
          if (!rec) continue;
          const bb = rec.bb;
          if (x + radius + pad < bb.minX || x - radius - pad > bb.maxX || z + radius + pad < bb.minZ || z - radius - pad > bb.maxZ) continue;
          if (radius <= 0.01) {
            if (pointInPoly(rec.p, x, z)) return rec;
            continue;
          }
          // circle approximated by 5 sample points (center + 4 compass)
          if (pointInPoly(rec.p, x, z) || pointInPoly(rec.p, x + radius, z) || pointInPoly(rec.p, x - radius, z) || pointInPoly(rec.p, x, z + radius) || pointInPoly(rec.p, x, z - radius)) return rec;
        }
      }
    }
    return null;
  }

  buildingAt(x, z, radius = 0.38) { return this._hitPolys(this.grid, this.buildings, x, z, radius); }

  waterAt(x, z, radius = 0.2) { return this._hitPolys(this.waterGrid, this.waters, x, z, radius, 0.5); }

  /** True if a walker/vehicle centre cannot be here. */
  blocked(x, z, radius = 0.35, checkWater = true) {
    if (this.buildingAt(x, z, radius)) return true;
    if (checkWater && this.waterAt(x, z, radius)) return true;
    return this._blockedExtra(x, z, radius);
  }

  /** Try to slide movement: returns [newX,newZ]. Axis-separated fallback if blocked. */
  slide(x, z, nx, nz, radius = 0.38, checkWater = true) {
    if (!this.blocked(nx, nz, radius, checkWater)) return [nx, nz];
    if (!this.blocked(nx, z, radius, checkWater)) return [nx, z];
    if (!this.blocked(x, nz, radius, checkWater)) return [x, nz];
    return [x, z];
  }

  _buildRoads() {
    const drive = new Set(['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'residential', 'unclassified', 'living_street', 'service', 'pedestrian', 'track', 'motorway_link', 'trunk_link', 'primary_link', 'secondary_link', 'tertiary_link']);
    this.roadWays = [];
    this.namedRoads = [];
    let rid = 0;
    for (const r of this.data.roads) {
      const pts = r.p;
      const len = polylineLength(pts);
      const way = { id: rid++, n: r.n, c: r.c, p: pts, len, ow: r.ow, br: r.br, bb: polyBBox(pts) };
      this.roadWays.push(way);
      if (r.n && drive.has(r.c) && !['service', 'track', 'pedestrian'].includes(r.c) && len > 12) this.namedRoads.push(way);
    }
    // Spatial grid of carriageway segments for fast road-corridor checks (nothing solid on a road).
    const C = this.roadCell;
    for (const w of this.roadWays) {
      const fw = ROAD_FULL_W[w.c];
      if (!fw) continue;
      const hw = fw / 2, p = w.p;
      for (let i = 2; i < p.length; i += 2) {
        const ax = p[i - 2], az = p[i - 1], bx = p[i], bz = p[i + 1];
        if (Math.hypot(bx - ax, bz - az) < 0.05) continue;
        const seg = { ax, az, bx, bz, hw, wi: w.id, cls: w.c, n: w.n };
        const id = this._segCount = (this._segCount || 0);
        const rr = hw + 16;
        const x0 = Math.floor((Math.min(ax, bx) - rr) / C), x1 = Math.floor((Math.max(ax, bx) + rr) / C);
        const z0 = Math.floor((Math.min(az, bz) - rr) / C), z1 = Math.floor((Math.max(az, bz) + rr) / C);
        this._seg = this._seg || [];
        this._seg.push(seg);
        for (let cx = x0; cx <= x1; cx++) for (let cz = z0; cz <= z1; cz++) this._insert(this.roadGrid, cx, cz, id);
        this._segCount++;
      }
    }
  }

  /** Nearest carriageway info: { edge (m from carriageway edge, negative = on the road), dist, half, wi, cls, n, x, z }. */
  roadInfo(x, z, maxD = 30) {
    const C = this.roadCell, segs = this._seg || [];
    let best = null, bd = maxD;
    const cx0 = Math.floor(x / C), cz0 = Math.floor(z / C);
    const rng = Math.ceil((maxD + 8) / C);
    for (let cx = cx0 - rng; cx <= cx0 + rng; cx++) for (let cz = cz0 - rng; cz <= cz0 + rng; cz++) {
      const arr = this.roadGrid.get(this._key(cx, cz));
      if (!arr) continue;
      for (const id of arr) {
        const s = segs[id];
        if (!s) continue;
        const dx = s.bx - s.ax, dz = s.bz - s.az, l2 = dx * dx + dz * dz;
        let t = l2 > 1e-9 ? ((x - s.ax) * dx + (z - s.az) * dz) / l2 : 0;
        t = t < 0 ? 0 : t > 1 ? 1 : t;
        const qx = s.ax + dx * t, qz = s.az + dz * t;
        const d = Math.hypot(x - qx, z - qz);
        const edge = d - s.hw;
        if (edge < bd) { bd = edge; best = { edge, dist: d, half: s.hw, wi: s.wi, cls: s.cls, n: s.n, x: qx, z: qz }; }
      }
    }
    return best;
  }

  /** True if (x,z) is within `pad` metres of a carriageway edge (optionally ignoring one road way). */
  nearRoad(x, z, pad = 0, skipWi = -1, maxD = 34) {
    const info = this.roadInfo(x, z, Math.min(maxD, pad + 8.5));
    if (!info) return false;
    if (skipWi >= 0 && info.wi === skipWi) return false;
    return info.edge < pad;
  }

  nearestRoadName(x, z, maxD = 30) {
    let best = null, bd = maxD;
    for (const r of this.namedRoads) {
      const bb = r.bb;
      if (x < bb.minX - bd || x > bb.maxX + bd || z < bb.minZ - bd || z > bb.maxZ + bd) continue;
      const p = r.p;
      for (let i = 2; i < p.length; i += 2) {
        const dx = p[i] - p[i - 2], dz = p[i + 1] - p[i - 1];
        const l2 = dx * dx + dz * dz;
        if (l2 < 1e-9) continue;
        let t = ((x - p[i - 2]) * dx + (z - p[i - 1]) * dz) / l2;
        t = t < 0 ? 0 : t > 1 ? 1 : t;
        const qx = p[i - 2] + dx * t, qz = p[i - 1] + dz * t;
        const d = Math.hypot(x - qx, z - qz);
        if (d < bd) { bd = d; best = { name: r.n, cls: r.c, dist: d, x: qx, z: qz }; }
      }
    }
    return best;
  }

  /** All named road ways matching a case-insensitive substring, longest first. */
  findRoads(substr, minLen = 80) {
    const q = substr.toLowerCase();
    return this.roadWays.filter((r) => r.n && r.n.toLowerCase().includes(q) && r.len >= minLen).sort((a, b) => b.len - a.len);
  }

  /** Biggest non-water pond/park polygon nearby? Simple helper: nearest road point. */
  nearestRoadPoint(x, z, opts = {}) {
    const maxD = opts.maxD || 500;
    const allow = opts.classes || null;
    let best = null, bd = maxD;
    for (const r of this.roadWays) {
      if (allow && !allow.includes(r.c)) continue;
      if (!allow && ['footway', 'steps', 'path', 'track', 'service'].includes(r.c)) continue;
      const bb = r.bb;
      if (x < bb.minX - bd || x > bb.maxX + bd || z < bb.minZ - bd || z > bb.maxZ + bd) continue;
      const p = r.p;
      for (let i = 2; i < p.length; i += 2) {
        const dx = p[i] - p[i - 2], dz = p[i + 1] - p[i - 1];
        const l2 = dx * dx + dz * dz;
        if (l2 < 1e-9) continue;
        let t = ((x - p[i - 2]) * dx + (z - p[i - 1]) * dz) / l2;
        t = t < 0 ? 0 : t > 1 ? 1 : t;
        const qx = p[i - 2] + dx * t, qz = p[i - 1] + dz * t;
        const d = Math.hypot(x - qx, z - qz);
        if (d < bd) { bd = d; best = { x: qx, z: qz, dist: d, name: r.n, cls: r.c }; }
      }
    }
    return best;
  }

  /** Find an open spot on a road near (x,z). */
  randomOpenNear(x, z, radius, rng = Math.random, tries = 40, avoidWater = true) {
    for (let i = 0; i < tries; i++) {
      const a = rng() * Math.PI * 2, r = Math.sqrt(rng()) * radius;
      const px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r;
      if (!this.blocked(px, pz, 0.5, avoidWater)) return [px, pz];
    }
    return null;
  }
}

export function locate(x, z, geo) {
  let best = null, bestScore = 1.0;
  for (const lm of LANDMARKS) {
    const d = Math.hypot(x - lm.pos[0], z - lm.pos[1]);
    const s = d / lm.radius;
    if (s < bestScore) {
      // landmark priority slightly biases larger landmarks at edges
      const adj = s - (lm.prio === 1 ? 0.08 : 0);
      if (adj < bestScore) { bestScore = adj; best = { landmark: lm, d }; }
    }
  }
  const road = geo ? geo.nearestRoadName(x, z, 34) : null;
  let area = null;
  if (!best) {
    if (x > 6600) area = { en: 'Patna City', hi: 'पटना सिटी' };
    else if (x < -3000) area = { en: 'Boring Road', hi: 'बोरिंग रोड' };
    else if (z > 1150) area = { en: 'Kankarbagh', hi: 'कंकड़बाग' };
    else if (x > 650) area = { en: 'Rajendra Nagar · PMCH', hi: 'राजेंद्र नगर · पीएमसीएच' };
    else area = { en: 'Central Patna', hi: 'मध्य पटना' };
  }
  return { landmark: best ? best.landmark : null, area, road };
}

/** Format world position in real lat/lon for HUD/debug. */
export function formatLL(x, z) {
  const [lat, lon] = unprojectLL(x, z);
  return `${lat.toFixed(5)}° N, ${lon.toFixed(5)}° E`;
}
