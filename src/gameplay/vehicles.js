// Vehicle system: parked & owned vehicles, drivable arcade physics, horn/headlights,
// and ambient traffic driving along real OSM road polylines.
import * as THREE from 'three';
import { VEHICLE_SPECS } from '../core/content.js';
import { buildVehicleModel } from './vehicleModels.js';
import { clamp, damp, makeRng, angleDelta } from '../core/util.js';
import { pointAtDistance } from '../world/geo.js';

const TRAFFIC_TYPES = [
  ['auto', 6, ['#e3b22c', '#e3b22c', '#2f8f5a']], ['sedan', 4, ['#e9e7e1', '#c7ccd2', '#7b8ea6', '#b84a3e']],
  ['scooter', 4, ['#c63f3f', '#2f6fb5', '#e8e2d2', '#3a3d40']], ['bike', 2, ['#22262b', '#7a2f2f']],
  ['cycle', 2, ['#2f7f6e', '#3a3d40']], ['erickshaw', 3, ['#2f8f5a', '#2f8f5a', '#3a6fb0']], ['bus', 1, ['#2f6fb5', '#2f8f5a']],
];
const COLOR_OVERRIDE = { auto_vehicle: '#e3b22c', sedan_vehicle: '#ecebe6', scooter: '#2f7f8f', cycle: '#2f7f6e' };
// Where the rider sits on each vehicle model (local x, y, z; vehicle faces +z, origin on the ground).
const SEAT = {
  auto: [0, 0.30, 0.42], taxi_auto: [0, 0.30, 0.42], erickshaw: [0, 0.16, 0.42], sedan: [0, -0.04, 0.0],
  scooter: [0, 0.14, -0.34], bike: [0, 0.10, -0.34], cycle: [0, 0.12, -0.44], bus: [0, 0.30, 3.75], truck: [0, 0.75, 2.55],
};
const PASSENGER = {
  auto: [0.34, 0.28, -0.72], taxi_auto: [0.34, 0.28, -0.72], erickshaw: [0.34, 0.16, -0.74], sedan: [0.36, -0.04, -0.55],
  bus: [0.4, 0.3, 1.2], truck: [0, 0.75, 2.55], scooter: [0, 0.14, -0.44], bike: [0, 0.10, -0.44], cycle: [0, 0.12, -0.44],
};

export class VehicleSystem {
  constructor(game) {
    this.game = game;
    this.scene = game.scene;
    this.vehicles = [];
    this.traffic = [];
    this.remote = new Map();
    this.driving = null;
    this.nextId = 1;
    this.rng = makeRng(777);
    this.trafficWays = [];
    this.endGrid = new Map();
    this.spawnedOwned = new Set();
    this.workVehicle = null;
    this._camPos = new THREE.Vector3(-624, 3, -350);
    this._camLook = new THREE.Vector3();
    this._spot = null;
    this._tmpA = new THREE.Vector3();
    this.roadHintCooldown = 0;
  }

  // ------------------------------------------------------------------ init
  init() {
    // road graph for ambient traffic (long main roads within the city)
    const cls = new Set(['trunk', 'primary', 'secondary', 'tertiary']);
    this.trafficWays = this.game.geo.roadWays.filter((w) => cls.has(w.c) && w.len > 85 && w.bb.maxX > -6800 && w.bb.minX < 8800 && w.bb.maxZ > -1700 && w.bb.minZ < 3400);
    for (const w of this.trafficWays) {
      for (const end of [0, 1]) {
        const k = this._cell(end === 0 ? w.p[0] : w.p[w.p.length - 2], end === 0 ? w.p[1] : w.p[w.p.length - 1]);
        let arr = this.endGrid.get(k); if (!arr) { arr = []; this.endGrid.set(k, arr); }
        arr.push({ way: w, end });
      }
    }
    // parked vehicles near spawn (all OSM-validated open spots)
    this.addParked('auto', -624, -371, 1.85);
    this.addParked('scooter', -615.5, -359, 1.95);
    this.addParked('cycle', -606, -374, 1.3);
    this.addParked('sedan', -642, -381, 1.75);
    this.addParked('taxi_auto', -1206, 1143, 0.4);
    this.addParked('auto', 478, 1931, 2.8); // outside Kankarbagh Niwas
    this.addParked('scooter', 1355, 947, 2.2);
    this.addParked('auto', 7894, 1790, 1.9);
    // owned vehicles from saved profile
    for (const ov of (this.game.profile?.ownedVehicles || [])) this.spawnOwned(ov.uid, ov.type, ov.fuel, ov.damage);
    // shared headlight spot
    const spot = new THREE.SpotLight(0xfff0cc, 0, 68, 0.52, 0.55, 1.3);
    spot.position.set(0, 1, 0); spot.visible = false;
    this.scene.add(spot, spot.target);
    this._spot = spot;
  }

  _cell(x, z) { return Math.round(x / 30) + ',' + Math.round(z / 30); }

  setTrafficCount(n) {
    // add or remove traffic vehicles to match n
    while (this.traffic.length > n) {
      const t = this.traffic.pop();
      this.scene.remove(t.model.group);
      this._removeVehicle(t);
    }
    while (this.traffic.length < n) {
      const v = this._makeTrafficVehicle();
      if (v) this.traffic.push(v);
    }
  }

  _makeTrafficVehicle() {
    if (!this.trafficWays.length) return null;
    const pick = (arr) => arr[Math.floor(this.rng() * arr.length)];
    // weighted type
    const pool = []; for (const [t, w, cols] of TRAFFIC_TYPES) for (let i = 0; i < w; i++) pool.push([t, cols]);
    const [type, cols] = pick(pool);
    const way = pick(this.trafficWays);
    const dir = this.rng() < 0.5 ? 1 : -1;
    const s = 10 + this.rng() * Math.max(1, way.len - 20);
    const color = pick(cols);
    const v = this.addVehicle(type, 0, 0, 0, { kind: 'traffic', color, persist: false });
    v.way = way; v.s = s; v.dir = dir;
    v.cruise = (type === 'cycle' ? 4.2 : type === 'bus' ? 8.5 : 8.5 + this.rng() * 3.5);
    v.speed = v.cruise * 0.7;
    v.lane = type === 'bus' ? 2.6 : type === 'cycle' || type === 'scooter' || type === 'bike' ? 2.6 : 2.1;
    const pose = this._trafficPose(v);
    v.x = pose.x; v.z = pose.z; v.heading = pose.heading;
    v.model.group.position.set(v.x, 0, v.z);
    v.model.group.rotation.y = v.heading;
    return v;
  }

  _trafficPose(v) {
    const pt = pointAtDistance(v.way.p, clamp(v.s, 0, v.way.len));
    const tx = Math.sin(pt.angle), tz = Math.cos(pt.angle);
    const dir = v.dir;
    const dx = tx * dir, dz = tz * dir;
    const lx = tz * dir, lz = -tx * dir; // left of travel
    const heading = Math.atan2(dx, dz);
    return { x: pt.x + lx * v.lane, z: pt.z + lz * v.lane, heading, dx, dz };
  }

  // ------------------------------------------------------------ creation
  addVehicle(type, x, z, heading, opts = {}) {
    const spec = VEHICLE_SPECS[type] || VEHICLE_SPECS.sedan;
    const color = opts.color || COLOR_OVERRIDE[type] || null;
    const model = buildVehicleModel(type, color);
    const group = model.group;
    group.position.set(x, 0, z);
    group.rotation.y = heading;
    this.scene.add(group);
    const v = {
      id: 'veh' + (this.nextId++), type, spec, model, group,
      x, z, y: 0, heading, speed: 0, steer: 0, wheelRoll: 0,
      fuel: opts.fuel != null ? opts.fuel : (spec.fuelCap || 0),
      damage: opts.damage || 0,
      kind: opts.kind || 'parked', ownedUid: opts.ownedUid || null, persistent: opts.persist !== false,
      color, headlights: false, fuelWarned: false, driver: null,
      cruise: 0, way: null, s: 0, dir: 1, lane: 2.0, hornCooldown: 0,
      halfW: model.dims.halfW, halfL: model.dims.halfL, seatH: model.dims.seatH,
      model_dims: model.dims,
    };
    this.vehicles.push(v);
    return v;
  }

  addParked(type, x, z, heading) { return this.addVehicle(type, x, z, heading, { kind: 'parked' }); }

  spawnOwned(uid, type, fuel, damage) {
    if (this.vehicles.some((v) => v.ownedUid === uid)) return null;
    const poses = this.game.profile.world.vehiclePoses || {};
    const pose = poses[uid];
    let x, z, heading;
    if (pose) { x = pose.x; z = pose.z; heading = pose.heading; }
    else {
      // delivered outside Bailey Road Auto Hub showroom
      const k = this.spawnedOwned.size;
      const c = this.game.geo.nearestRoadPoint(-2222, 872, { maxD: 80 });
      x = (c ? c.x : -2222) + (k % 2 ? 2.6 : -2.6); z = (c ? c.z : 872) + Math.floor(k / 2) * 5.2 + 1.5; heading = 0.3;
    }
    // validate spot, snap to road if needed
    if (this.game.geo.blocked(x, z, 1.2, true)) {
      const c = this.game.geo.nearestRoadPoint(x, z, { maxD: 120 });
      if (c) { x = c.x; z = c.z; }
    }
    const v = this.addVehicle(type, x, z, heading, {
      kind: 'owned', ownedUid: uid, fuel: pose && pose.fuel != null ? pose.fuel : (this.specFuel(type)), damage: pose && pose.damage != null ? pose.damage : 0,
    });
    this.spawnedOwned.add(uid);
    return v;
  }

  specFuel(type) { return (VEHICLE_SPECS[type] || VEHICLE_SPECS.sedan).fuelCap || 0; }

  spawnWork(type, x, z, heading) {
    this.removeWork();
    const v = this.addVehicle(type, x, z, heading, { kind: 'work', persist: false, fuel: this.specFuel(type) });
    this.workVehicle = v;
    return v;
  }

  removeWork() {
    if (!this.workVehicle) return;
    if (this.driving === this.workVehicle) this.exit(true);
    this.scene.remove(this.workVehicle.model.group);
    this._removeVehicle(this.workVehicle);
    this.workVehicle = null;
  }

  removeOwnedByUid(uid) {
    const v = this.vehicles.find((x) => x.ownedUid === uid);
    if (!v) return;
    if (this.driving === v) this.exit(true, true);
    this.scene.remove(v.group);
    this._removeVehicle(v);
  }

  _removeVehicle(v) {
    const i = this.vehicles.indexOf(v); if (i >= 0) this.vehicles.splice(i, 1);
    const j = this.traffic.indexOf(v); if (j >= 0) this.traffic.splice(j, 1);
    if (this.workVehicle === v) this.workVehicle = null;
  }

  // ------------------------------------------------------------ remote players' rides
  setRemoteVehicle(id, type, x, z, heading) {
    let r = this.remote.get(id);
    if (r && r.type !== type) { this.scene.remove(r.group); this.remote.delete(id); r = null; }
    if (!r) {
      const model = buildVehicleModel(type || 'auto', null);
      this.scene.add(model.group);
      r = { type, model, group: model.group, x, z, heading, tx: x, tz: z, th: heading };
      this.remote.set(id, r);
    }
    r.tx = x; r.tz = z; r.th = heading;
  }
  updateRemoteVehicle(id, x, z, heading) {
    const r = this.remote.get(id); if (!r) return;
    r.tx = x; r.tz = z; r.th = heading;
  }
  removeRemoteVehicle(id) {
    const r = this.remote.get(id); if (!r) return;
    this.scene.remove(r.group); this.remote.delete(id);
  }

  // ------------------------------------------------------------ interactions
  findNearest(x, z, maxD = 3.4) {
    let best = null, bd = maxD;
    for (const v of this.vehicles) {
      if (v.kind === 'traffic') continue;
      const d = Math.hypot(v.x - x, v.z - z) - Math.max(0, v.halfL - 1.2) * 0.45;
      if (d < bd) { bd = d; best = v; }
    }
    return best;
  }

  canEnter(v, silent = false) {
    const g = this.game;
    if (v.kind === 'work' && g.profile.job.active) {
      // work vehicles are only for the active job
      return true;
    }
    if (v.kind === 'owned' && v.ownedUid && !g.profile.ownedVehicles.some((o) => o.uid === v.ownedUid) && v !== this.workVehicle) {
      if (!silent) g.toast(g.t('notNow'), 'bad');
      return false;
    }
    return true;
  }

  enter(v) {
    if (!v || this.driving) return false;
    if (!this.canEnter(v)) return false;
    this.driving = v;
    v.driver = 'player';
    v.speed = 0; v.steer = 0;
    this._camPos.set(v.x - Math.sin(v.heading) * 7, 4.2, v.z - Math.cos(v.heading) * 7);
    this._mountPlayer(v);
    const g = this.game;
    if (g.audio) g.audio.engineStart();
    if (v.fuel <= 0 && (v.spec.fuelCap || 0) > 0 && !v.fuelWarned) { v.fuelWarned = true; g.toast(g.t('engineOff'), 'bad'); }
    return true;
  }

  exit(silent = false, force = false) {
    const v = this.driving;
    if (!v) return;
    this.driving = null;
    v.driver = null;
    v.speed = 0; v.steer = 0;
    this._dismountPlayer(v);
    const g = this.game;
    if (this._spot) { this._spot.visible = false; this._spot.intensity = 0; }
    if (g.audio) g.audio.engineStop();
    if (!force) {
      // step out on the left side (or right/back if blocked)
      const fx = Math.sin(v.heading), fz = Math.cos(v.heading);
      const lx = fz, lz = -fx;
      const tries = [[lx * (v.halfW + 0.9), lz * (v.halfW + 0.9)], [-lx * (v.halfW + 0.9), -lz * (v.halfW + 0.9)], [-fx * (v.halfL + 0.8), -fz * (v.halfL + 0.8)], [fx * (v.halfL + 0.8), fz * (v.halfL + 0.8)]];
      let ok = false;
      for (const [ox, oz] of tries) {
        const px = v.x + ox, pz = v.z + oz;
        if (!g.geo.blocked(px, pz, 0.38, true)) { g.player.teleport(px, pz, v.heading); ok = true; break; }
      }
      if (!ok) g.player.teleport(v.x, v.z + 1, v.heading);
    }
    if (v.kind === 'owned' && v.ownedUid) this._savePose(v);
    if (!silent) g.toast(g.lang === 'hi' ? 'गाड़ी से उतर गए' : 'Stepped out', '');
  }

  _savePose(v) {
    if (!v.ownedUid) return;
    const p = this.game.profile;
    p.world.vehiclePoses = p.world.vehiclePoses || {};
    p.world.vehiclePoses[v.ownedUid] = { x: +v.x.toFixed(2), z: +v.z.toFixed(2), heading: +v.heading.toFixed(3), fuel: +v.fuel.toFixed(1), damage: +v.damage.toFixed(1) };
    const rec = p.ownedVehicles.find((o) => o.uid === v.ownedUid);
    if (rec) { rec.fuel = +v.fuel.toFixed(1); rec.damage = +v.damage.toFixed(1); }
  }

  // ------------------------------------------------------------ rider mounting (player visible on the seat)
  _seatParent(v, ag) {
    if (ag.parent !== v.group) v.group.add(ag);
  }
  _mountPlayer(v) {
    const pl = this.game.player;
    if (!pl || !pl.avatar || !pl.avatar.group) return;
    const ag = pl.avatar.group;
    this._seatParent(v, ag);
    const s = SEAT[v.type] || SEAT.sedan;
    ag.position.set(s[0], s[1], s[2]);
    ag.rotation.set(0, 0, 0);
    ag.visible = true;
    pl._ridingOn = v;
    pl.avatar.animate(0.016, 0, { driving: true });
  }
  _dismountPlayer(v) {
    const pl = this.game.player;
    if (!pl || !pl.avatar || !pl.avatar.group) return;
    const ag = pl.avatar.group;
    if (ag.parent === v.group) pl.group.add(ag);
    ag.position.set(0, 0, 0);
    ag.rotation.set(0, 0, 0);
    ag.visible = true;
    pl._ridingOn = null;
    pl.avatar.animate(0.016, 0, { sitting: false });
  }
  /** Put the player on a vehicle as a seated passenger (used by the auto-rickshaw ride). */
  mountRider(v, passenger = true) {
    const pl = this.game.player;
    if (!pl || !pl.avatar || !pl.avatar.group || !v) return;
    const ag = pl.avatar.group;
    this._seatParent(v, ag);
    const s = passenger ? (PASSENGER[v.type] || PASSENGER.auto) : (SEAT[v.type] || SEAT.sedan);
    ag.position.set(s[0], s[1], s[2]);
    ag.rotation.set(0, 0, 0);
    ag.visible = true;
    pl._ridingOn = v;
    pl.avatar.animate(0.016, 0, { sitting: true });
  }
  unmountRider(v) {
    const pl = this.game.player;
    if (!pl || !pl.avatar || !pl.avatar.group) return;
    const ag = pl.avatar.group;
    if (v && ag.parent === v.group) pl.group.add(ag);
    ag.position.set(0, 0, 0);
    ag.rotation.set(0, 0, 0);
    ag.visible = true;
    pl._ridingOn = null;
    pl.avatar.animate(0.016, 0, { sitting: false });
  }

  // ------------------------------------------------------------ collision shapes
  _vehCircles(x, z, h, hw, hl, out) {
    const r = Math.min(hw, 1.18) * 0.98;
    const span = Math.max(0, hl - r * 0.92);
    const n = span < 0.45 ? 1 : Math.min(4, Math.ceil((span * 2) / (r * 1.45)) + 1);
    const fx = Math.sin(h), fz = Math.cos(h);
    out.length = 0;
    for (let i = 0; i < n; i++) {
      const t = n === 1 ? 0 : (i / (n - 1)) * 2 - 1;
      out.push(x + fx * t * span, z + fz * t * span, r);
    }
    return out;
  }
  /** True when a vehicle placed at (nx,nz,heading) would overlap another vehicle, an NPC or a traffic car. */
  _hitActors(v, nx, nz, heading) {
    const A = this._ca || (this._ca = []), B = this._cb || (this._cb = []);
    this._vehCircles(nx, nz, heading, v.halfW, v.halfL, A);
    const test = (b) => {
      for (let i = 0; i < A.length; i += 3) {
        for (let j = 0; j < b.length; j += 3) {
          const dx = A[i] - b[j], dz = A[i + 1] - b[j + 1], rr = A[i + 2] + b[j + 2];
          if (dx * dx + dz * dz < rr * rr) return true;
        }
      }
      return false;
    };
    for (const o of this.vehicles) {
      if (o === v) continue;
      if (Math.abs(o.x - nx) > v.halfL + o.halfL + 1 || Math.abs(o.z - nz) > v.halfL + o.halfL + 1) continue;
      this._vehCircles(o.x, o.z, o.heading, o.halfW, o.halfL, B);
      if (test(B)) return true;
    }
    for (const t of this.traffic) {
      if (Math.abs(t.x - nx) > v.halfL + t.halfL + 1 || Math.abs(t.z - nz) > v.halfL + t.halfL + 1) continue;
      this._vehCircles(t.x, t.z, t.heading, t.halfW, t.halfL, B);
      if (test(B)) return true;
    }
    const npcs = this.game.npcs;
    if (npcs) {
      const testN = (x, z, rad) => {
        const dx = x - nx, dz = z - nz;
        const reach = v.halfL + 1.6;
        if (dx * dx + dz * dz > reach * reach) return false;
        for (let i = 0; i < A.length; i += 3) {
          const ex = A[i] - x, ez = A[i + 1] - z, rr = A[i + 2] + rad;
          if (ex * ex + ez * ez < rr * rr) return true;
        }
        return false;
      };
      for (const n of npcs.named) if (n.visible && testN(n.x, n.z, 0.36)) return true;
      for (const a of npcs.ambient) if (a.visible && testN(a.x, a.z, 0.34)) return true;
    }
    return false;
  }
  /** On-foot actor collision: push the player out of parked/owned/traffic vehicles. Returns [x, z]. */
  resolvePlayer(px, pz, nx, nz, pr = 0.36) {
    const C = this._cc || (this._cc = []);
    for (let pass = 0; pass < 2; pass++) {
      let moved = false;
      for (let k = 0; k < this.vehicles.length + this.traffic.length; k++) {
        const o = k < this.vehicles.length ? this.vehicles[k] : this.traffic[k - this.vehicles.length];
        if (o === this.driving) continue;
        if (Math.abs(o.x - nx) > o.halfL + 2.2 || Math.abs(o.z - nz) > o.halfL + 2.2) continue;
        this._vehCircles(o.x, o.z, o.heading, o.halfW, o.halfL, C);
        for (let i = 0; i < C.length; i += 3) {
          const dx = nx - C[i], dz = nz - C[i + 1], d = Math.hypot(dx, dz), R = C[i + 2] + pr;
          if (d < R) { const kk = (R - d + 0.002) / (d || 0.001); nx += dx * kk; nz += dz * kk; moved = true; }
        }
      }
      if (!moved) break;
    }
    return [nx, nz];
  }

  horn(v) {
    if (!v || v.hornCooldown > 0) return;
    v.hornCooldown = 0.55;
    this.game.audio?.horn(v.spec.horn || 'car');
    // scare / notify nearby ambient NPCs
    this.game.npcs?.onHorn(v.x, v.z);
  }

  toggleHeadlights() {
    const v = this.driving; if (!v) return;
    v.headlights = !v.headlights;
    this.game.audio?.click?.();
    return v.headlights;
  }

  roadsideHelp() {
    const v = this.driving; if (!v) return;
    const res = this.game.applyAction({ type: 'roadside' });
    if (!res.ok) { this.game.toast(this.game.t('insufficient'), 'bad'); return; }
    v.fuel = v.spec.fuelCap || 0; v.fuelWarned = false; v.damage = Math.max(0, v.damage - 15);
    // snap to nearest drivable road point
    const c = this.game.geo.nearestRoadPoint(v.x, v.z, { maxD: 600 });
    if (c) { v.x = c.x; v.z = c.z; v.y = 0; v.speed = 0; v.steer = 0; }
    v.group.position.set(v.x, 0.02, v.z);
    this.game.toast(this.game.lang === 'hi' ? 'सड़क सहायता: ईंधन भरा, गाड़ी सड़क पर (₹100)' : 'Roadside help: refuelled & back on the road (₹100)', 'gold');
  }

  // ------------------------------------------------------------ driving physics
  updateDriving(dt, inp, env) {
    const v = this.driving; if (!v) return;
    const g = this.game, spec = v.spec, geo = g.geo;
    const maxS = spec.maxSpeed;
    const hasFuel = (spec.fuelCap || 0) === 0 || v.fuel > 0.001;
    const f = inp.f || 0, steerIn = inp.steer || 0;
    if (f > 0 && hasFuel) {
      const accel = spec.accel * (v.speed < 0 ? 2.4 : 1);
      v.speed += accel * dt * Math.max(0.12, 1 - Math.max(0, v.speed) / (maxS * 1.08));
    } else if (f < 0) {
      if (v.speed > 0.5) v.speed -= spec.accel * 2.1 * dt;
      else if (hasFuel) v.speed -= spec.accel * 0.6 * dt;
    }
    if (inp.brake) {
      const b = spec.accel * 2.8 * dt;
      if (Math.abs(v.speed) <= b) v.speed = 0; else v.speed -= Math.sign(v.speed) * b;
    }
    if (!hasFuel) {
      const d = 2.4 * dt; if (Math.abs(v.speed) <= d) v.speed = 0; else v.speed -= Math.sign(v.speed) * d;
      if (!v.fuelWarned) { v.fuelWarned = true; g.toast(g.t('engineOff'), 'bad'); }
    }
    // rolling / air drag: light while on throttle, strong while coasting so the vehicle actually rolls to rest
    const coasting = f === 0 && !inp.brake;
    v.speed -= v.speed * (coasting ? 0.62 : 0.03) * dt;
    if (Math.abs(v.speed) < 0.08 && !f) v.speed = 0;
    v.speed = clamp(v.speed, -maxS * 0.34, maxS);
    if (hasFuel && spec.fuelCap > 0) {
      const use = spec.fuelUse * (0.35 + Math.abs(v.speed) / maxS) * (Math.abs(v.speed) > 0.2 ? 1.7 : 0.6) * dt;
      v.fuel = Math.max(0, v.fuel - use);
    }
    // steering: screen-right (D / →) turns clockwise from above, which is a DECREASING heading in this world
    const speedN = clamp(Math.abs(v.speed) / maxS, 0, 1);
    const target = steerIn * (1 - 0.42 * speedN);
    v.steer = damp(v.steer, target, 7, dt);
    const spFactor = clamp(v.speed / 3.0, -1, 1);
    if (Math.abs(v.speed) > 0.05) v.heading -= v.steer * spec.turn * spFactor * dt;
    // move + collision
    const fx = Math.sin(v.heading), fz = Math.cos(v.heading);
    const nx = v.x + fx * v.speed * dt, nz = v.z + fz * v.speed * dt;
    const hw = v.halfW * 0.82;
    const hitAt = (px, pz, heading) => {
      const sx = Math.sin(heading), sz = Math.cos(heading);
      const pts = [[px + sx * v.halfL, pz + sz * v.halfL], [px - sx * v.halfL, pz - sz * v.halfL], [px, pz]];
      if (v.halfL > 3) pts.push([px + sx * v.halfL * 0.5, pz + sz * v.halfL * 0.5], [px - sx * v.halfL * 0.5, pz - sz * v.halfL * 0.5]);
      for (const [qx, qz] of pts) if (geo.blocked(qx, qz, hw, true)) return true;
      return false;
    };
    let crashed = 0;
    const hitWorld = Math.abs(v.speed) > 0.01 && hitAt(nx, nz, v.heading);
    const hitActor = !hitWorld && Math.abs(v.speed) > 0.05 && this._hitActors(v, nx, nz, v.heading);
    if (hitWorld || hitActor) {
      crashed = Math.abs(v.speed);
      v.speed = -v.speed * (hitActor ? 0.08 : 0.22);
      v.damage = Math.min(100, v.damage + clamp(crashed * (hitActor ? 0.35 : 1.1), 0.2, 9));
      v.x += -fx * 0.05; v.z += -fz * 0.05;
    } else { v.x = nx; v.z = nz; }
    if (crashed > 2.2) { g.audio?.crash(clamp(crashed / 12, 0.25, 1)); g.shake = Math.min(1, (g.shake || 0) + 0.35); }
    else if (hitActor && crashed > 0.8) { g.audio?.crash(0.25); g.shake = Math.min(1, (g.shake || 0) + 0.12); }
    // keep on the map grid
    v.x = clamp(v.x, -6900, 9000); v.z = clamp(v.z, -5200, 5400);
    // wheels
    const wr = 0.33;
    v.wheelRoll += (v.speed * dt) / wr;
    for (const w of v.model.wheels) w.rotation.x = -v.wheelRoll;
    // steering visual: front wheels yaw toward the turn (right turn = negative yaw around +y)
    if (v.model.wheels.length) {
      for (let i = 0; i < v.model.wheels.length; i++) {
        const w = v.model.wheels[i];
        if (i < 2) w.rotation.y = -v.steer * 0.42;
      }
    }
    // body roll/pitch: bikes lean into the turn, cars lean gently outward
    const lean = (v.type === 'bike' || v.type === 'scooter' || v.type === 'cycle' ? 0.30 : -0.07);
    v.group.rotation.z = damp(v.group.rotation.z, v.steer * clamp(Math.abs(v.speed) / maxS, 0, 1) * lean, 6, dt);
    v.group.rotation.x = damp(v.group.rotation.x, -clamp((inp.f > 0 ? 1 : 0) * 0.02 - (inp.brake ? 0.04 : 0), -0.05, 0.03), 6, dt);
    v.group.position.set(v.x, 0.015, v.z);
    v.group.rotation.y = v.heading;
    // lights
    const night = env.nightFactor;
    if (v.headlights) {
      v.model.headMat.emissiveIntensity = 1.8;
      v.model.tailMat.emissiveIntensity = 1.2;
    } else {
      v.model.headMat.emissiveIntensity = 0.2 + night * 0.2;
      v.model.tailMat.emissiveIntensity = inp.brake || inp.f < 0 ? 1.6 : 0.35;
    }
    // shared spot light for actual road illumination at night
    const spot = this._spot;
    if (spot) {
      if (v.headlights && night > 0.15) {
        spot.visible = true;
        spot.intensity = 35 + night * 210;
        spot.position.set(v.x + fx * (v.halfL + 0.2), 1.05, v.z + fz * (v.halfL + 0.2));
        spot.target.position.set(v.x + fx * (v.halfL + 26), -2.5, v.z + fz * (v.halfL + 26));
        spot.target.updateMatrixWorld();
      } else { spot.visible = false; spot.intensity = 0; }
    }
    // chase camera
    const cam = g.camera;
    const dist = 6.6 + Math.min(3.2, Math.abs(v.speed) * 0.16) + (v.halfL > 3 ? 4.2 : 0);
    const height = 2.9 + (v.halfL > 3 ? 1.6 : 0) + Math.min(1.0, Math.abs(v.speed) * 0.04);
    const desired = this._tmpA.set(v.x - fx * dist, height, v.z - fz * dist);
    // keep camera out of buildings/water? pull closer if blocked
    if (geo.blocked(desired.x, desired.z, 0.6, false)) { desired.x = v.x - fx * (dist * 0.45); desired.z = v.z - fz * (dist * 0.45); desired.y = height + 0.4; }
    this._camPos.x = damp(this._camPos.x, desired.x, 5.5, dt);
    this._camPos.y = damp(this._camPos.y, desired.y, 5.5, dt);
    this._camPos.z = damp(this._camPos.z, desired.z, 5.5, dt);
    cam.position.copy(this._camPos);
    cam.lookAt(v.x + fx * 3.2, 1.45 + (v.halfL > 3 ? 1.2 : 0), v.z + fz * 3.2);
    if (g.audio) g.audio.setEngine(true, Math.abs(v.speed) / maxS, inp.f || 0);
    return { speedKmh: Math.abs(v.speed) * 3.6, fuelPct: spec.fuelCap ? v.fuel / spec.fuelCap : 1, damage: v.damage };
  }

  // ------------------------------------------------------------ per-frame ambient
  update(dt, env) {
    const night = env.nightFactor;
    // traffic (ambient cars brake / stop for the player standing or driving ahead)
    const pl = this.game.player;
    const hasActor = !!(this.driving || (pl && !pl.inside));
    const ax = this.driving ? this.driving.x : (pl ? pl.x : 0);
    const az = this.driving ? this.driving.z : (pl ? pl.z : 0);
    for (const v of this.traffic) {
      v.hornCooldown = Math.max(0, v.hornCooldown - dt);
      let want = v.cruise;
      if (hasActor) {
        const tfx = Math.sin(v.heading), tfz = Math.cos(v.heading);
        const dx = ax - v.x, dz = az - v.z;
        const ahead = dx * tfx + dz * tfz;
        const side = Math.abs(dx * tfz - dz * tfx);
        if (ahead > 0.5 && side < 2.1 && ahead < v.halfL + 10) {
          const safe = v.halfL + (this.driving ? this.driving.halfL : 0.6) + 1.6;
          want = ahead > safe + 1.2 ? v.cruise * 0.55 : 0;
        }
      }
      v.speed = damp(v.speed, Math.min(v.cruise, want), want < v.speed ? 4.0 : 0.9, dt);
      if (v.speed > 0.01) v.s += v.speed * v.dir * dt;
      if (v.s >= v.way.len || v.s <= 0) this._advanceTraffic(v);
      const pose = this._trafficPose(v);
      if (!isFinite(pose.x)) { this._respawnTraffic(v); continue; }
      const d = angleDelta(v.heading, pose.heading);
      v.heading += d * Math.min(1, dt * 7);
      v.x = pose.x; v.z = pose.z;
      v.wheelRoll += (v.speed * dt) / 0.33;
      for (const w of v.model.wheels) w.rotation.x = -v.wheelRoll;
      v.group.position.set(v.x, 0.015, v.z);
      v.group.rotation.y = v.heading;
      v.model.headMat.emissiveIntensity = night > 0.2 ? 1.6 : 0.25;
      v.model.tailMat.emissiveIntensity = night > 0.2 ? 1.0 : 0.3;
      // gentle body bounce
      v.group.position.y = 0.015 + Math.sin(v.wheelRoll * 1.7 + v.x * 0.1) * 0.012;
    }
    // parked/owned lights (off unless player driving)
    for (const v of this.vehicles) {
      if (v === this.driving || v.kind === 'traffic') continue;
      v.hornCooldown = Math.max(0, v.hornCooldown - dt);
      v.model.headMat.emissiveIntensity = 0.15;
      v.model.tailMat.emissiveIntensity = night > 0.25 ? 0.75 : 0.28;
      if (v.kind === 'owned' && v.damage > 60 && Math.random() < dt * 0.4) {
        // smoke puff
      }
    }
    // remote players' vehicles
    for (const r of this.remote.values()) {
      const k = Math.min(1, dt * 8);
      r.x += (r.tx - r.x) * k; r.z += (r.tz - r.z) * k;
      let dh = angleDelta(r.heading, r.th); r.heading += dh * k;
      r.group.position.set(r.x, 0.015, r.z); r.group.rotation.y = r.heading;
      const moving = Math.hypot(r.tx - r.x, r.tz - r.z);
      for (const w of r.model.wheels) w.rotation.x -= dt * 9;
      r.model.headMat.emissiveIntensity = night > 0.2 ? 1.6 : 0.25;
      r.model.tailMat.emissiveIntensity = night > 0.2 ? 1.0 : 0.3;
    }
  }

  _respawnTraffic(v) {
    const way = this.trafficWays[Math.floor(this.rng() * this.trafficWays.length)];
    if (!way) return;
    v.way = way; v.s = 10 + this.rng() * Math.max(1, way.len - 20); v.dir = this.rng() < 0.5 ? 1 : -1;
  }

  _advanceTraffic(v) {
    const incomingDir = v.dir;
    const fromEnd = incomingDir === 1; // reached end of way
    const pt = fromEnd ? { x: v.way.p[v.way.p.length - 2], z: v.way.p[v.way.p.length - 1] } : { x: v.way.p[0], z: v.way.p[1] };
    // incoming direction vector
    let inx, inz;
    const p = v.way.p, n = p.length;
    if (fromEnd) { const dx = p[n - 2] - p[n - 4], dz = p[n - 1] - p[n - 3]; const l = Math.hypot(dx, dz) || 1; inx = dx / l; inz = dz / l; }
    else { const dx = p[0] - p[2], dz = p[1] - p[3]; const l = Math.hypot(dx, dz) || 1; inx = dx / l; inz = dz / l; }
    const options = [];
    const cx = Math.round(pt.x / 30), cz = Math.round(pt.z / 30);
    for (let ox = -1; ox <= 1; ox++) for (let oz = -1; oz <= 1; oz++) {
      const arr = this.endGrid.get((cx + ox) + ',' + (cz + oz));
      if (!arr) continue;
      for (const e of arr) {
        if (e.way === v.way) continue;
        const q = e.way.p;
        const ex = e.end === 0 ? q[0] : q[q.length - 2], ez = e.end === 0 ? q[1] : q[q.length - 1];
        const dist = Math.hypot(ex - pt.x, ez - pt.z);
        if (dist > 34) continue;
        let dx, dz;
        if (e.end === 0) { dx = q[2] - q[0]; dz = q[3] - q[1]; } else { dx = q[q.length - 4] - q[q.length - 2]; dz = q[q.length - 3] - q[q.length - 1]; }
        const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
        const dot = dx * inx + dz * inz;
        if (dot > 0.25) options.push({ way: e.way, end: e.end, dot });
      }
    }
    if (options.length) {
      // prefer going fairly straight
      options.sort((a, b) => b.dot - a.dot);
      const pick = options[Math.floor(this.rng() * Math.min(options.length, 3))];
      v.way = pick.way;
      v.dir = pick.end === 0 ? 1 : -1;
      v.s = pick.end === 0 ? 0.1 : pick.way.len - 0.1;
    } else {
      // dead end: turn around
      v.dir = -v.dir;
      v.s = clamp(v.s, 0.2, v.way.len - 0.2);
    }
  }
}
