// Life systems: public-building interiors, auto-rickshaw rides with real road routing, combat,
// crime/wanted/FIR/bail/court/jail, skills & training, the Patna Techworks interview, and the story arc.
import * as THREE from 'three';
import {
  PUBLIC_BUILDINGS, BUILDING_BY_ID, AUTO_DESTS, autoFare, TRAININGS, INTERVIEW, STORY, storyState, skillLevel,
} from '../core/lifecontent.js';
import { isOpen } from '../core/state.js';
import { JOB_BY_ID } from '../core/content.js';
import { L, t } from '../core/i18n.js';
import { clamp, damp, dampAngle } from '../core/util.js';
import { pointAtDistance } from '../world/geo.js';
import { buildHumanoid, makeLabelSprite } from './avatar.js';

export const JAIL_BUILDING = {
  id: 'jail', kind: 'jail', icon: '🔒',
  name: { en: 'Patna Camp Jail — Lock-up', hi: 'पटना कैंप जेल — लॉकअप' },
  door: { en: 'Lock-up', hi: 'लॉकअप' },
  hours: [0, 24],
};

class MinHeap {
  constructor() { this.a = []; }
  get size() { return this.a.length; }
  push(it) {
    const a = this.a; a.push(it); let i = a.length - 1;
    while (i > 0) { const p = (i - 1) >> 1; if (a[p][0] <= a[i][0]) break; [a[p], a[i]] = [a[i], a[p]]; i = p; }
  }
  pop() {
    const a = this.a, top = a[0], last = a.pop();
    if (a.length) {
      a[0] = last; let i = 0;
      for (;;) {
        let l = i * 2 + 1, r = l + 1, m = i;
        if (l < a.length && a[l][0] < a[m][0]) m = l;
        if (r < a.length && a[r][0] < a[m][0]) m = r;
        if (m === i) break;
        [a[m], a[i]] = [a[i], a[m]]; i = m;
      }
    }
    return top;
  }
}

const SKIP_CLASSES = new Set(['footway', 'path', 'steps', 'cycleway', 'pedestrian', 'bridleway', 'corridor', 'construction', 'proposed']);

export class LifeSystem {
  constructor(game) {
    this.game = game;
    this.ride = null;
    this.autoState = null;
    this.interview = null;
    this.graph = null;
    this._tick = 0; this._storyT = 0;
    this._arresting = 0; this._arrestWarnAt = 0;
    this.trainRide = null;
    this._cop = null; this._copCatch = 0; this._copWarnAt = 0;
    this._parentsKey = null; this._maa = null; this._papa = null;
    this._lastDone = -1;
    this.training = {};
    this.doors = {};
    this._placeDoors();
  }

  // ------------------------------------------------------------------ placement
  _placeDoors() {
    const geo = this.game.geo;
    for (const b of PUBLIC_BUILDINGS) {
      const p = geo?.randomOpenNear ? (geo.randomOpenNear(b.near[0], b.near[1], Math.max(2.5, b.radius * 0.7), Math.random, 80, true) || b.near) : b.near;
      this.doors[b.id] = [p[0], p[1]];
    }
    // training corners on Gandhi Maidan (open ground, validated)
    const mk = (x, z) => { const p = geo?.randomOpenNear ? (geo.randomOpenNear(x, z, 14, Math.random, 60, true) || [x, z]) : [x, z]; return { x: p[0], z: p[1] }; };
    this.training.fitness = mk(-566, -405);
    this.training.combat = mk(-530, -438);
    this.electronicsDoor = this.doors.company ? [this.doors.company[0] + 2.2, this.doors.company[1]] : [0, 0];
    // keep the Patna Techworks office job target on the real office doorstep
    try {
      const oj = JOB_BY_ID.office_associate || null;
      if (oj && this.doors.company) { oj.pos = [this.doors.company[0], this.doors.company[1]]; oj.targetRadius = 8.5; }
    } catch { /* ignore */ }
  }

  // ------------------------------------------------------------------ helpers
  _toast(msg, kind = '', dur) { this.game.toast(msg, kind, dur); }
  get _pl() { return this.game.player; }

  // ------------------------------------------------------------------ road routing (for auto rides)
  _buildGraph() {
    const geo = this.game.geo;
    const nodes = new Map();
    const keyOf = (x, z) => Math.round(x / 9) + ',' + Math.round(z / 9);
    const getNode = (x, z) => {
      const k = keyOf(x, z);
      let n = nodes.get(k);
      if (!n) { n = { k, x, z, edges: [] }; nodes.set(k, n); }
      return n;
    };
    for (const w of geo.roadWays) {
      if (SKIP_CLASSES.has(w.c) || w.len < 5) continue;
      const p = w.p; if (!p || p.length < 4) continue;
      const ax = p[0], az = p[1], bx = p[p.length - 2], bz = p[p.length - 1];
      if (Math.abs(ax - bx) + Math.abs(az - bz) < 3) continue;
      const na = getNode(ax, az), nb = getNode(bx, bz);
      if (na === nb) continue;
      const pts = [];
      for (let i = 0; i < p.length; i += 2) pts.push([p[i], p[i + 1]]);
      na.edges.push({ to: nb.k, pts, len: w.len });
      nb.edges.push({ to: na.k, pts: pts.slice().reverse(), len: w.len });
    }
    this.graph = { nodes, list: Array.from(nodes.values()) };
  }

  _nearestNode(x, z) {
    if (!this.graph) this._buildGraph();
    let best = null, bd = Infinity;
    for (const n of this.graph.list) {
      const d = (n.x - x) * (n.x - x) + (n.z - z) * (n.z - z);
      if (d < bd) { bd = d; best = n; }
    }
    return best;
  }

  routeOnRoads(from, to) {
    try {
      if (!this.graph) this._buildGraph();
      const nodes = this.graph.nodes;
      const s = this._nearestNode(from.x, from.z), t = this._nearestNode(to.x, to.z);
      if (!s || !t) return this._fallbackPath(from, to);
      if (s.k === t.k) return [[from.x, from.z], [s.x, s.z], [to.x, to.z]];
      const gScore = new Map([[s.k, 0]]);
      const came = new Map();
      const open = new MinHeap();
      const h = (n) => Math.hypot(n.x - t.x, n.z - t.z);
      open.push([h(s), s.k, s]);
      let iter = 0, found = false;
      while (open.size && iter++ < 60000) {
        const [, k, n] = open.pop();
        if (k === t.k) { found = true; break; }
        const gk = gScore.get(k) || 0;
        for (const e of n.edges) {
          const ng = gk + e.len;
          if (ng < (gScore.get(e.to) ?? Infinity)) {
            gScore.set(e.to, ng);
            came.set(e.to, { from: k, pts: e.pts });
            const nn = nodes.get(e.to);
            if (nn) open.push([ng + h(nn), e.to, nn]);
          }
        }
      }
      if (!found) return this._fallbackPath(from, to);
      const chunks = [];
      let cur = t.k, guard = 0;
      while (cur !== s.k && came.has(cur) && guard++ < 5000) {
        const c = came.get(cur);
        chunks.unshift(c.pts);
        cur = c.from;
      }
      const pts = [[from.x, from.z]];
      for (const ch of chunks) {
        for (let i = 0; i < ch.length; i++) {
          const p = ch[i], last = pts[pts.length - 1];
          if (i === 0 && Math.hypot(p[0] - last[0], p[1] - last[1]) < 3) continue;
          if (i === ch.length - 1 && Math.hypot(p[0] - last[0], p[1] - last[1]) < 1.2) continue;
          pts.push(p);
        }
      }
      pts.push([to.x, to.z]);
      return pts;
    } catch (err) {
      console.warn('route failed', err);
      return this._fallbackPath(from, to);
    }
  }

  _fallbackPath(from, to) {
    const mx = (from.x + to.x) / 2, mz = (from.z + to.z) / 2;
    const dx = to.x - from.x, dz = to.z - from.z, len = Math.hypot(dx, dz) || 1;
    const off = Math.min(60, len * 0.18);
    return [[from.x, from.z], [mx - (dz / len) * off, mz + (dx / len) * off], [to.x, to.z]];
  }

  _pathLength(pts) {
    let L2 = 0;
    for (let i = 1; i < pts.length; i++) {
      const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      if (Number.isFinite(d)) L2 += d;
    }
    return L2;
  }

  // ------------------------------------------------------------------ auto rides
  _taxi() {
    const vs = this.game.vehicleSys;
    return vs.vehicles.find((v) => v.type === 'taxi_auto' && v.kind !== 'traffic') || vs.vehicles.find((v) => v.kind === 'parked' && (v.type === 'taxi_auto' || v.type === 'auto')) || null;
  }

  openAuto() {
    const g = this.game, p = g.profile, pl = this._pl;
    if (p.justice.inJail) { this._toast(t('inJail'), 'bad'); return; }
    if (this.ride) return;
    const taxi = this._taxi();
    const from = { x: taxi ? taxi.x : pl.x, z: taxi ? taxi.z : pl.z };
    const hour = p.clock.minutes / 60;
    const dests = AUTO_DESTS.map((d) => {
      const straight = Math.hypot(d.pos[0] - from.x, d.pos[1] - from.z);
      const dist = Math.round(straight * 1.34);
      return { ...d, dist, fare: autoFare(dist, Math.max(0, hour)) };
    }).sort((a, b) => a.dist - b.dist);
    this.autoState = { from, dests, confirm: null, payResult: null };
    g.audio?.click();
    g.ui.openModal({ kind: 'auto' });
  }

  chooseAutoDest(i) {
    if (!this.autoState) return;
    this.autoState.confirm = i; this.autoState.payResult = null;
    this.game.audio?.click();
    this.game.ui.refreshOverlay();
  }

  autoBack() {
    if (!this.autoState) return;
    this.autoState.confirm = null;
    this.game.audio?.click();
    this.game.ui.refreshOverlay();
  }

  confirmAuto(pay) {
    const g = this.game, p = g.profile, st = this.autoState;
    if (!st || st.confirm == null) return;
    const d = st.dests[st.confirm];
    if (!pay) {
      g.audio?.click(); g.ui.closeOverlay();
      this._toast(g.lang === 'hi' ? 'ऑटो भैया: “पैसे नहीं तो पैदल चलो भैया!” — किराया मना किया' : "Auto bhai: 'No money? Walk it then, bhaiya!' — fare denied", '', 3600);
      this.autoState = null;
      return;
    }
    const res = g.applyAction({ type: 'payFare', amount: d.fare });
    if (!res.ok) { g.audio?.error(); g.ui.refreshOverlay(); return; }
    g.audio?.cash();
    g.ui.closeOverlay();
    this.autoState = null;
    this.startRide(d, d.fare);
  }

  startRide(dest, fare) {
    const g = this.game, pl = this._pl, taxi = this._taxi();
    if (!taxi) { this._toast(t('notNow'), 'bad'); return; }
    const vs = g.vehicleSys;
    if (vs && vs.driving) vs.exit(true);
    const pts = this.routeOnRoads({ x: taxi.x, z: taxi.z }, { x: dest.pos[0], z: dest.pos[1] });
    const total = this._pathLength(pts);
    this.ride = {
      v: taxi, pts, seg: 0, t: 0, total, done: 0, speed: 0, vmax: 11.5, accel: 4.2, brake: 5.2,
      hold: 0, dest, fare, heading: taxi.heading,
    };
    taxi.speed = 0; taxi.steer = 0; taxi.driver = 'taxi';
    pl.frozen = true; pl.sitting = true;
    pl.x = taxi.x; pl.z = taxi.z; pl.camYaw = taxi.heading; pl.heading = taxi.heading;
    if (vs && vs.mountRider) vs.mountRider(taxi, true);
    this._toast((g.lang === 'hi' ? 'ऑटो चल पड़ा — ' : 'Auto set off for ') + L(dest.name) + (g.lang === 'hi' ? ` · किराया ₹${fare}` : ` · fare ₹${fare}`), '', 3200);
  }

  _rideRemaining(r) {
    if (r.seg >= r.pts.length - 1) return 0;
    const a = r.pts[r.seg], b = r.pts[r.seg + 1];
    let rem = (Math.hypot(b[0] - a[0], b[1] - a[1]) || 0) * (1 - r.t);
    for (let i = r.seg + 1; i < r.pts.length - 1; i++) {
      const p = r.pts[i], q = r.pts[i + 1];
      rem += Math.hypot(q[0] - p[0], q[1] - p[1]) || 0;
    }
    return rem;
  }

  _advanceRide(dt) {
    const r = this.ride, pl = this._pl, v = r.v, g = this.game;
    if (!r) return;
    // stopped at the destination: hold briefly with brake lights, then get out
    if (r.hold > 0) {
      r.hold -= dt;
      v.speed = 0;
      if (v.model && v.model.tailMat) v.model.tailMat.emissiveIntensity = 1.8;
      if (r.hold <= 0) this._finishRide();
      return;
    }
    let remaining = this._rideRemaining(r);
    if (remaining <= 0.45) { // close enough: settle at the drop point instead of creeping the last centimetres
      // final stop
      const last = r.pts[r.pts.length - 1];
      v.x = last[0]; v.z = last[1]; r.speed = 0; v.speed = 0;
      v.group.position.set(last[0], 0.015, last[1]);
      if (v.model && v.model.tailMat) v.model.tailMat.emissiveIntensity = 1.8;
      r.hold = 0.7;
      return;
    }
    // accelerate up to cruise, then brake so the auto comes to rest exactly at the drop point
    const brakeDist = (r.speed * r.speed) / (2 * r.brake);
    const target = Math.min(r.vmax, Math.sqrt(2 * r.brake * Math.max(0, remaining - 0.08)));
    if (brakeDist >= remaining - 0.08) r.speed = Math.max(0.4, target);
    else r.speed = Math.min(target + r.vmax, r.speed + r.accel * dt);
    if (r.speed > r.vmax) r.speed = r.vmax;
    let move = Math.min(r.speed * dt, remaining);
    const prevX = v.x, prevZ = v.z;
    while (move > 0 && r.seg < r.pts.length - 1) {
      const a = r.pts[r.seg], b = r.pts[r.seg + 1];
      const segLen = Math.hypot(b[0] - a[0], b[1] - a[1]) || 0.001;
      const left = segLen * (1 - r.t);
      if (move < left) { r.t += move / segLen; move = 0; }
      else { move -= left; r.seg += 1; r.t = 0; }
    }
    if (r.seg >= r.pts.length - 1) {
      const last = r.pts[r.pts.length - 1];
      v.x = last[0]; v.z = last[1]; v.speed = 0; r.speed = 0;
      v.group.position.set(last[0], 0.015, last[1]);
      if (v.model && v.model.tailMat) v.model.tailMat.emissiveIntensity = 1.8;
      r.hold = 0.7;
      pl.x = last[0]; pl.z = last[1];
      return;
    }
    const a = r.pts[r.seg], b = r.pts[r.seg + 1];
    const x = a[0] + (b[0] - a[0]) * r.t, z = a[1] + (b[1] - a[1]) * r.t;
    const dx = b[0] - a[0], dz = b[1] - a[1];
    const want = Math.atan2(dx, dz);
    r.heading = dampAngle(r.heading, want, 6, dt);
    v.x = x; v.z = z; v.heading = r.heading; v.speed = r.speed;
    const braking = brakeDist >= remaining - 0.5;
    v.group.position.set(x, 0.015 + Math.sin(r.done * 9.5) * 0.008, z);
    v.group.rotation.y = r.heading;
    if (v.model) {
      if (v.model.tailMat) v.model.tailMat.emissiveIntensity = braking ? 1.8 : 0.4;
      if (v.model.headMat) v.model.headMat.emissiveIntensity = 0.6;
    }
    if (v.model && v.model.wheels) {
      v.wheelRoll = (v.wheelRoll || 0) + (Math.hypot(x - prevX, z - prevZ) / 0.33);
      for (const w of v.model.wheels) w.rotation.x = -v.wheelRoll;
    }
    // subtle body roll on turns + brake dive
    v.group.rotation.z = damp(v.group.rotation.z, 0, 6, dt);
    v.group.rotation.x = damp(v.group.rotation.x, braking ? 0.035 : 0, 6, dt);
    r.done += dt;
    pl.x = x; pl.z = z; pl.heading = r.heading;
    pl.camYaw = dampAngle(pl.camYaw, r.heading, 3.2, dt);
    if (pl.avatar) pl.avatar.group.visible = true;
  }

  _finishRide() {
    const r = this.ride, pl = this._pl, g = this.game, v = r.v, vs = g.vehicleSys;
    if (!r) return;
    this.ride = null;
    const x = r.dest.pos[0], z = r.dest.pos[1];
    // settle the taxi exactly at the drop point, upright
    v.x = x; v.z = z; v.speed = 0; v.steer = 0; v.driver = null;
    v.heading = r.heading;
    v.group.position.set(x, 0.015, z);
    v.group.rotation.set(0, r.heading, 0);
    if (v.model && v.model.tailMat) v.model.tailMat.emissiveIntensity = 0.35;
    if (vs && vs.unmountRider) vs.unmountRider(v);
    // step out on the left side of the auto (kerb side)
    const fx = Math.sin(r.heading), fz = Math.cos(r.heading);
    const lx = fz, lz = -fx;
    let ox = x + lx * (v.halfW + 0.95), oz = z + lz * (v.halfW + 0.95);
    if (g.geo.blocked(ox, oz, 0.38, true)) { ox = x - lx * (v.halfW + 0.95); oz = z - lz * (v.halfW + 0.95); }
    if (g.geo.blocked(ox, oz, 0.38, true)) { ox = x - fx * (v.halfL + 0.9); oz = z - fz * (v.halfL + 0.9); }
    pl.frozen = false; pl.sitting = false;
    pl.x = ox; pl.z = oz; pl.heading = r.heading; pl.camYaw = r.heading;
    pl.syncGroup?.();
    if (pl.avatar) pl.avatar.group.visible = true;
    g.audio?.horn('auto');
    this._toast((g.lang === 'hi' ? 'पहुँच गए: ' : 'Reached ') + L(r.dest.name) + (g.lang === 'hi' ? ` · ₹${r.fare} चुकाए` : ` · ₹${r.fare} paid`), 'gold', 3600);
    g.save?.();
  }

  _abortRide() {
    if (!this.ride) return;
    const r = this.ride, pl = this._pl, vs = this.game.vehicleSys;
    this.ride = null;
    pl.frozen = false; pl.sitting = false;
    if (vs && vs.unmountRider) vs.unmountRider(r.v);
    if (pl.avatar) pl.avatar.group.visible = true;
    r.v.speed = 0; r.v.driver = null;
    pl.syncGroup?.();
  }

  // ------------------------------------------------------------------ public building doors & spots
  enterPublic(id) {
    const g = this.game, p = g.profile, b = BUILDING_BY_ID[id];
    if (!b) return false;
    if (this.ride) { this._toast(t('notNow'), 'bad'); return false; }
    if (!isOpen(b.hours, p.clock.minutes)) { g.audio?.error(); this._toast(t('closedNow'), 'bad'); return false; }
    if (this._pl.inside) return false;
    if (b.kind === 'company' && g.lang && false) return false;
    g.audio?.uiOpen();
    return g.interior.enterPublic(b);
  }

  exitPublic() {
    const g = this.game;
    if (this.ride) return;
    g.interior.exit();
  }

  _jail() {
    const g = this.game, p = g.profile, j = p.justice;
    if (this.ride) return;
    const fromInside = this._pl.inside;
    const ret = fromInside ? null : { x: this._pl.x, z: this._pl.z, heading: this._pl.heading, camYaw: this._pl.camYaw };
    g.audio?.uiOpen();
    g.interior.enterPublic(JAIL_BUILDING, { keepReturn: fromInside });
    const door = this.doors.police || [-186, -339];
    g.interior.returnPos = ret && j.inJail && !j.openCase ? ret : { x: door[0], z: door[1], heading: Math.PI, camYaw: Math.PI };
    if (fromInside) g.interior.returnPos = { x: door[0], z: door[1], heading: Math.PI, camYaw: Math.PI };
  }

  _enterJailForArrest() {
    const g = this.game;
    if (this._pl.inside) g.interior.exit(); // silent street reset below
    this._jail();
    // _jail computed returnPos from player's last street pos; force police-station doorstep
    const door = this.doors.police || [-186, -339];
    g.interior.returnPos = { x: door[0], z: door[1], heading: Math.PI, camYaw: Math.PI };
  }

  publicInteractables() {
    const g = this.game, T = (k) => t(k), pub = g.interior.publicId;
    const b = BUILDING_BY_ID[pub] || (pub === 'jail' ? JAIL_BUILDING : null);
    if (!b) return [];
    const out = [];
    const add = (key, x, z, radius, text, action, prio = 1.35) => out.push({ id: 'pub:' + key, kind: 'interior', x, z, radius, text, action, prio });
    const spacing = g.interior.hz - 0.25;
    if (b.kind === 'jail') {
      for (const sp of g.interior.publicSpots) {
        const a = this._spotAction(b, sp.key); if (a) add(sp.key, sp.x, sp.z, sp.r, a.text, a.fn);
      }
    } else {
      add('exit', 0, spacing, 1.9, T('leaveBuilding'), () => this.exitPublic(), 1.2);
      for (const sp of g.interior.publicSpots) {
        const a = this._spotAction(b, sp.key); if (a) add(sp.key, sp.x, sp.z, sp.r, a.text, a.fn);
      }
    }
    let ni = 0;
    for (const sp of (g.interior.sitSpots || [])) {
      ni++;
      add('sit' + ni, sp.x, sp.z, 1.05, T('toggleSit') + ' · ' + sp.label, () => g.sitDown(sp.x, sp.z, sp.h, sp.label), 0.65);
    }
    return out;
  }

  _spotAction(b, key) {
    const g = this.game, p = g.profile, j = p.justice, hi = g.lang === 'hi';
    const T = (k) => t(k);
    const kind = b.kind;
    if (kind === 'station') {
      if (key === 'ticket') return { text: hi ? 'टिकट काउंटर · प्लेटफ़ॉर्म टिकट ₹10' : 'Ticket counter · Platform ticket ₹10', fn: () => { const r = g.applyAction({ type: 'buyTicket' }); if (r.ok) { g.audio?.bell(); this._toast(hi ? 'प्लेटफ़ॉर्म टिकट मिल गया — ₹10' : 'Platform ticket bought — ₹10', 'good'); } } };
      if (key === 'tea') return { text: hi ? 'चाय स्टॉल · कटिंग चाय ₹15' : 'Tea stall · Cutting chai ₹15', fn: () => { const r = g.applyAction({ type: 'buy', shopId: 'chai', itemId: 'chai' }); if (r.ok) this._toast(hi ? 'गरम चाय मिल गई ☕' : 'Hot chai in hand ☕', 'good'); } };
      if (key === 'train') return { text: hi ? '🚆 ट्रेन में चढ़ो · प्लेटफ़ॉर्म से अंदर बैठो (E उतरना)' : '🚆 Board the train · sit inside from the platform (E to alight)', fn: () => this.boardGayaTrain() };
    } else if (kind === 'police') {
      if (key === 'fir') return {
        text: j.wanted > 0 && !j.inJail ? (hi ? 'FIR / आत्मसमर्पण करो (wanted ★' + j.wanted + ')' : 'File FIR / Surrender (wanted ★' + j.wanted + ')') : (hi ? 'FIR काउंसिल · केस की स्थिति' : 'FIR counsel · case status'),
        fn: () => {
          if (j.inJail) { this._toast(T('inJail'), 'bad'); return; }
          if (j.wanted > 0) {
            const r = g.applyAction({ type: 'surrender', nowMs: performance.now() });
            if (!r.ok) return;
            g.audio?.bell();
            this._toast((hi ? 'FIR दर्ज: ' : 'FIR filed: ') + r.data.caseId + (hi ? ` · ज़मानत ₹${r.data.bail} · सज़ा ${r.data.jailLeft}s` : ` · bail ₹${r.data.bail} · sentence ${r.data.jailLeft}s`), 'gold', 5200);
            g.save(); this._jail();
          } else if (j.openCase && j.openCase.stage !== 'closed') {
            this._jail();
          } else {
            g.audio?.bell();
            this._toast(hi ? 'आपका रिकॉर्ड साफ़ है — कोई केस नहीं' : 'Your record is clean — no case against you', 'good', 3200);
          }
        },
      };
      if (key === 'lockup') return { text: hi ? 'लॉक-अप · हिरासत कक्ष' : 'Lock-up · holding cell', fn: () => {
        if (j.openCase && j.openCase.stage !== 'closed') this._jail();
        else this._toast(hi ? 'लॉक-अप सिर्फ़ आरोपियों के लिए है' : 'The lock-up is only for the accused', '');
      } };
    } else if (kind === 'hospital') {
      if (key === 'reception') {
        if (p.flags && p.flags.legBroken) return { text: hi ? 'इलाज · पैर का प्लास्टर (एक्सीडेंट — मुफ़्त)' : 'Treatment · leg plaster (accident — free)', fn: () => { p.flags.legBroken = false; p.health = Math.max(p.health || 0, 85); g.audio?.chime(); this._toast(hi ? 'प्लास्टर लग गया — पैर ठीक हो गया! 🩺' : 'Plaster done — leg healed! 🩺', 'good', 4200); g.save(); } };
        return { text: hi ? 'रिसेप्शन · इलाज ₹150 (health 100)' : 'Reception · Treatment ₹150 (health 100)', fn: () => { const r = g.applyAction({ type: 'hospital' }); if (r.ok) { g.audio?.chime(); this._toast(hi ? 'इलाज हो गया — सेहत पूरी (₹150)' : 'Treated — health restored (₹150)', 'good', 3600); g.save(); } } };
      }
    } else if (kind === 'college') {
      if (key === 'comms') return this._trainAction('comms');
      if (key === 'tech') return this._trainAction('tech');
    } else if (kind === 'court') {
      if (key === 'hearing') return { text: j.openCase && j.openCase.stage !== 'closed' ? (hi ? 'सुनवाई · जज के सामने पेशी' : 'Hearing · appear before the judge') : (hi ? 'अदालत · कोई लंबित केस नहीं' : 'Court · no pending case'), fn: () => {
        const r = g.applyAction({ type: 'courtHearing' });
        if (!r.ok) return;
        g.audio?.bell();
        this._toast((hi ? 'सुनवाई पूरी · जुर्माना ₹' : 'Hearing done · fine ₹') + r.data.fine + (hi ? ' — अब जुर्माना भरो या सज़ा काटो' : ' — pay the fine or serve the sentence'), 'gold', 4800);
        g.save();
      } };
    } else if (kind === 'company') {
      if (key === 'hr') return { text: p.career.interviewPassed ? (hi ? 'HR केबिन · नौकरी मिल चुकी है' : 'HR cabin · you are hired') : (hi ? 'HR इंटरव्यू · पटना टेकवर्क्स' : 'HR interview · Patna Techworks'), fn: () => {
        if (p.career.interviewPassed) {
          if (!p.job.active) { this.exitPublic(); const r = g.startShift('office_associate'); if (!r.ok) this._jobFail(r); }
          else this._toast(hi ? 'आपकी शिफ्ट चल रही है — काम पूरा करो' : 'Your shift is active — finish the tasks', '');
        } else this.openInterview();
      } };
      if (key === 'work') return { text: hi ? 'ऑफिस डेस्क · शिफ्ट शुरू करो' : 'Office desk · start your shift', fn: () => {
        if (!p.career.interviewPassed) { g.audio?.error(); this._toast(hi ? 'पहले HR इंटरव्यू पास करो' : 'Clear the HR interview first', 'bad', 3600); this.openInterview(); return; }
        if (!p.job.active) { this.exitPublic(); const r = g.startShift('office_associate'); if (!r.ok) this._jobFail(r); }
        else this._toast(hi ? 'शिफ्ट चालू है — टास्क पूरे करो' : 'Shift already active — finish the tasks', '');
      } };
      if (key === 'laptop') return { text: hi ? 'लैपटॉप · फ्रीलांस काम (तकनीक +XP, पैसे)' : 'Laptop · freelance task (tech XP + pay)', fn: () => this.laptopWork() };
    } else if (kind === 'dhaba') {
      if (key === 'meal') return { text: hi ? 'रसोई · लिट्टी-चोखा थाली ₹120 (+60 ऊर्जा)' : 'Kitchen · Litti-chokha thali ₹120 (+60 energy)', fn: () => { const r = g.applyAction({ type: 'orderMeal' }); if (r.ok) { g.audio?.chime(); this._toast(hi ? 'गरम लिट्टी-चोखा थाली आ गई! (+60 ऊर्जा)' : 'Hot litti-chokha thali served! (+60 energy)', 'good', 3600); g.save(); } } };
    } else if (kind === 'mall') {
      if (key === 'clothing') return { text: hi ? 'कपड़ों की दुकान · शॉपिंग' : 'Fashion store · browse', fn: () => { g.audio?.bell(); g.ui.openShop('clothing'); } };
      if (key === 'electronics') return { text: hi ? 'इलेक्ट्रॉनिक्स · शॉपिंग' : 'Electronics store · browse', fn: () => { g.audio?.bell(); g.ui.openShop('electronics'); } };
    } else if (kind === 'jail') {
      if (key === 'jail_gate') {
        const canServe = !!(j.openCase && j.openCase.decided === true);
        return {
        text: (j.jailLeft > 0 && !canServe) ? (hi ? `गेट बंद है · सज़ा बाकी ${Math.ceil(j.jailLeft)}s` : `Gate locked · ${Math.ceil(j.jailLeft)}s left`) : (hi ? 'गेट खोलो · सज़ा पूरी करके रिहा होओ' : 'Open gate · finish sentence & release'),
        fn: () => {
          if (j.inJail && j.jailLeft > 0 && !canServe) { g.audio?.error(); this._toast((hi ? `सज़ा बाकी है: ${Math.ceil(j.jailLeft)} सेकंड` : `Sentence remaining: ${Math.ceil(j.jailLeft)}s`) + (hi ? ' — फोन से ज़मानत भरो या इंतज़ार करो' : ' — pay bail from the phone or wait'), '', 3600); return; }
          const r = g.applyAction({ type: 'serveJail' });
          if (!r.ok) { g.audio?.error(); this._toast(T(r.key, r.key), 'bad'); return; }
          g.audio?.bell();
          this._toast(hi ? 'सज़ा पूरी — रिहा! रिकॉर्ड में दर्ज हुआ' : 'Sentence served — released! Record updated', 'gold', 4000);
          g.interior.exit(); g.save();
        },
      }; }
      if (key === 'jail_bail') return {
        text: j.openCase && j.openCase.stage !== 'closed' ? (hi ? `ज़मानत काउंटर · ₹${j.openCase.bail} भरो` : `Bail counter · pay ₹${j.openCase.bail}`) : (hi ? 'ज़मानत काउंटर · कोई केस नहीं' : 'Bail counter · no open case'),
        fn: () => {
          const r = g.applyAction({ type: 'bail' });
          if (!r.ok) return;
          g.audio?.cash();
          this._toast((hi ? 'ज़मानत मंज़ूर — ₹' : 'Bail granted — ₹') + r.data.paid + (hi ? ' · रिहा' : ' paid · released'), 'gold', 4000);
          g.interior.exit(); g.save();
        },
      };
    }
    return null;
  }

  _trainAction(skill) {
    const g = this.game, p = g.profile, hi = g.lang === 'hi', tr = TRAININGS[skill];
    const lvl = skillLevel(p.skills[skill] || 0);
    return {
      text: `${tr.icon} ${L(tr.name)} · ₹${tr.cost} (+${tr.xp} XP · Lv ${lvl})`,
      fn: () => this.train(skill),
    };
  }

  train(skill) {
    const g = this.game, p = g.profile, hi = g.lang === 'hi', tr = TRAININGS[skill];
    if (!tr) return;
    const before = skillLevel(p.skills[skill] || 0);
    const r = g.applyAction({ type: 'train', skill, nowMs: performance.now() });
    if (!r.ok) return;
    g.audio?.chime();
    const up = r.data.level > before;
    this._toast(`${L(tr.name)} ${hi ? 'पूरी' : 'done'} · +${tr.xp} XP` + (up ? ` · ${hi ? 'लेवल अप! Lv' : 'LEVEL UP! Lv'} ${r.data.level}` : ` · Lv ${r.data.level}`), up ? 'gold' : 'good', 3600);
    g.save();
  }

  laptopWork() {
    const g = this.game, hi = g.lang === 'hi';
    const r = g.applyAction({ type: 'laptopWork', nowMs: performance.now() });
    if (!r.ok) return;
    g.audio?.cash();
    this._toast((hi ? `फ्रीलांस टास्क पूरा · +₹${r.data.pay} · तकनीक Lv ${r.data.level}` : `Freelance task done · +₹${r.data.pay} · tech Lv ${r.data.level}`), 'good', 3400);
  }

  _jobFail(r) {
    const g = this.game, hi = g.lang === 'hi';
    g.audio?.error();
    const msg = r.key === 'need_interview' ? (hi ? 'पहले पटना टेकवर्क्स का HR इंटरव्यू पास करो' : 'Clear the Patna Techworks HR interview first')
      : r.key === 'outside_workplace' || r.reason === 'outside_workplace' ? (hi ? 'कंपनी ऑफिस (बोरिंग रोड) के पास जाओ' : 'Go to the Patna Techworks office on Boring Road')
      : r.key === 'shift_active' ? (hi ? 'पहले चालू शिफ्ट खत्म करो' : 'Finish your active shift first')
      : t(r.key || 'notNow', r.key || '');
    this._toast(msg, 'bad', 3600);
  }

  // ------------------------------------------------------------------ interview
  openInterview() {
    const g = this.game, p = g.profile, hi = g.lang === 'hi';
    if (p.career.interviewPassed) { this._toast(hi ? 'आप पहले से नियुक्त हो' : 'You are already hired', 'good'); return; }
    if (p.job.active) { g.audio?.error(); this._toast(hi ? 'इंटरव्यू से पहले चालू शिफ्ट खत्म करो' : 'Finish your active shift before the interview', 'bad', 3600); return; }
    this.interview = { qIdx: 0, answers: [], result: null, lastScore: 0 };
    g.audio?.uiOpen();
    g.ui.openModal({ kind: 'interview' });
  }

  answerInterview(i) {
    const g = this.game, p = g.profile, iv = this.interview;
    if (!iv || iv.result) return;
    iv.answers.push(i);
    if (iv.qIdx < INTERVIEW.questions.length - 1) { iv.qIdx += 1; g.audio?.click(); g.ui.refreshOverlay(); return; }
    const r = g.applyAction({ type: 'interview', answers: iv.answers.slice() });
    g.audio?.[r.ok && r.key === 'hired' ? 'chime' : 'error']?.();
    iv.result = r.key; iv.lastScore = r.data?.score || 0;
    g.save();
    g.ui.refreshOverlay();
  }

  closeInterview() {
    this.interview = null;
    this.game.ui.closeOverlay();
  }

  // ------------------------------------------------------------------ combat / crime
  attack() {
    const g = this.game, pl = this._pl, p = g.profile, hi = g.lang === 'hi';
    if (g.state !== 'playing' || g.cinematic || g.ui.overlayOpen() || pl.inside || g.vehicleSys.driving || this.ride || pl.frozen || pl.sitting) return;
    const now = performance.now();
    if (now < (this._nextPunch || 0)) return;
    this._nextPunch = now + 430;
    g.audio?.click();
    const fx = Math.sin(pl.heading), fz = Math.cos(pl.heading);
    let target = null, best = 2.7;
    const consider = (x, z, name, kind, ref) => {
      const dx = x - pl.x, dz = z - pl.z, d = Math.hypot(dx, dz);
      if (d > 2.7) return;
      if (d > 0.7 && (dx * fx + dz * fz) / d < 0.1) return;
      if (d < best) { best = d; target = { x, z, name, kind, ref }; }
    };
    for (const npc of g.npcs.named) {
      if (!g.npcs.isNamedActive(npc, p.clock.minutes)) continue;
      consider(npc.x, npc.z, L(npc.def.name), 'named', npc);
    }
    const amb = g.npcs.nearestAmbient ? g.npcs.nearestAmbient(pl.x, pl.z, 2.7) : null;
    if (amb) consider(amb.x, amb.z, amb.name, 'ambient', amb);
    if (!target) {
      if (now > (this._missToast || 0)) { this._missToast = now + 1400; this._toast(hi ? 'हवा में घूँसा — कोई पास नहीं' : 'Punched air — nobody in reach', '', 1600); }
      return;
    }
    g.shake = 0.45;
    const lvl = skillLevel(p.skills.combat || 0);
    const dmg = 16 + lvl * 5 + Math.floor(Math.random() * 6);
    if (target.kind === 'ambient') {
      const a = target.ref;
      const dx = a.x - pl.x, dz = a.z - pl.z, dd = Math.hypot(dx, dz) || 1;
      a.state = 'walk'; a.timer = 22; a.tx = a.x + (dx / dd) * 9; a.tz = a.z + (dz / dd) * 9;
    }
    const before = lvl;
    p.skills.combat = (p.skills.combat || 0) + 4;
    const r = g.applyAction({ type: 'assault', nowMs: performance.now() });
    if (!r.ok) { this._toast(t(r.key || 'notNow', r.key || ''), 'bad'); return; }
    const nowLv = skillLevel(p.skills.combat);
    this._toast((hi ? `${target.name} पर वार! ${dmg} नुकसान · मारपीट दर्ज · wanted ★${r.data.wanted}` : `Hit ${target.name}! ${dmg} dmg · assault recorded · wanted ★${r.data.wanted}`) + (nowLv > before ? (hi ? ' · दंगल Lv अप!' : ' · Combat level up!') : ''), 'bad', 4000);
    g.save();
  }

  rob(shopId) {
    const g = this.game, hi = g.lang === 'hi';
    const r = g.applyAction({ type: 'steal', shopId, nowMs: performance.now() });
    if (!r.ok) { g.audio?.error(); this._toast(t(r.key || 'notNow', r.key || ''), 'bad', 3200); return r; }
    g.audio?.cash();
    this._toast((hi ? `चोरी! +₹${r.data.loot} · मालिक ने देख लिया — wanted ★${r.data.wanted}` : `Theft! +₹${r.data.loot} · the owner noticed — wanted ★${r.data.wanted}`), 'bad', 4200);
    g.save();
    return r;
  }

  _policePos() {
    const g = this.game, npc = g.npcs.named.find((n) => n.id === 'thana_incharge') || g.npcs.named.find((n) => n.def.uniform);
    if (npc) return { x: npc.x, z: npc.z };
    return { x: this.doors.police?.[0] ?? -186, z: this.doors.police?.[1] ?? -339 };
  }

  _checkArrest(dt) {
    const g = this.game, p = g.profile, j = p.justice, pl = this._pl, now = performance.now();
    if (j.wanted <= 0 || j.inJail || pl.inside || this.ride || pl.frozen) { this._arresting = 0; return; }
    const pp = this._policePos();
    const d = Math.hypot(pl.x - pp.x, pl.z - pp.z);
    const nearCourt = Math.hypot(pl.x - (this.doors.court?.[0] ?? -1120), pl.z - (this.doors.court?.[1] ?? 1330)) < 8 && isOpen([10, 17], p.clock.minutes);
    if (d < 13.5 || nearCourt) {
      this._arresting += dt;
      if (now > this._arrestWarnAt) {
        this._arrestWarnAt = now + 5000;
        this._toast(g.lang === 'hi' ? '🚨 पुलिस आपको घूर रही है — भागो या थाने में आत्मसमर्पण करो!' : '🚨 Police have spotted you — run, or surrender at the thana!', 'bad', 3600);
      }
      if (this._arresting >= 2.2) {
        this._arresting = 0;
        const r = g.applyAction({ type: 'arrest', nowMs: now });
        if (r.ok) {
          g.audio?.bell();
          this._toast((g.lang === 'hi' ? 'गिरफ्तार! केस ' : 'Arrested! Case ') + r.data.caseId + (g.lang === 'hi' ? ` · ज़मानत ₹${r.data.bail} · सज़ा ${r.data.jailLeft}s` : ` · bail ₹${r.data.bail} · sentence ${r.data.jailLeft}s`), 'bad', 5200);
          g.save();
          this._enterJailForArrest();
        }
      }
    } else this._arresting = Math.max(0, this._arresting - dt * 0.5);
  }

  // ------------------------------------------------------------------ train travel
  _trainCoachPose(tr, k) {
    const d0 = tr.s - tr.dir * k * (tr.gap || 16.4);
    // linear corridor (Patna–Gaya): clamp at the termini instead of wrapping to the far end
    const d = tr.linear ? clamp(d0, 0, tr.len) : ((d0 % tr.len) + tr.len) % tr.len;
    const pt = pointAtDistance(tr.way.p, d);
    const h = pt.angle + (tr.dir < 0 ? Math.PI : 0);
    return { x: pt.x, z: pt.z, h, px: Math.cos(h), pz: -Math.sin(h) };
  }

  _gayaTrain() {
    return this.game.world?.street?.gayaTrain || null;
  }

  trainInfo() {
    const tr = this._gayaTrain();
    if (!tr) return null;
    const cruise = tr.cruise || 34;
    const rows = tr.stops.map((st, i) => {
      let eta = null, status = '';
      const ahead = tr.dir > 0 ? st.s - tr.s : tr.s - st.s;
      if (tr.stopped && i === tr.stopIdx) { eta = 0; status = 'yahan hai'; }
      else if (ahead > 0) {
        eta = (tr.dwell || 0) + ahead / cruise / (tr.speedMul || 1);
        let idxWalk = tr.nextIdx, guard = 0;
        while (idxWalk !== i && guard++ < 40) {
          eta += 6;
          idxWalk += tr.dir;
          if (idxWalk < 0 || idxWalk >= tr.stops.length) break;
        }
        status = i === tr.nextIdx ? 'agla station' : 'aa raha hai';
      }
      return { name: st.name, code: st.code, km: st.km, etaSec: eta == null ? null : Math.max(0, Math.round(eta)), status };
    });
    return {
      name: '63245 Patna–Gaya MEMU',
      speedKmh: Math.round((tr.speed || 0) * 3.6),
      atStation: tr.stopped ? (tr.atStation ? tr.atStation.name : null) : null,
      nextName: tr.stops[tr.nextIdx] ? tr.stops[tr.nextIdx].name : null,
      dirToGaya: tr.dir > 0,
      stations: rows,
    };
  }

  boardGayaTrain() {
    const g = this.game, pl = this._pl, hi = g.lang === 'hi';
    const tr = this._gayaTrain();
    if (this.trainRide || this.ride) return;
    if (!tr) { this._toast(hi ? 'ट्रेन लाइन पर कोई ट्रेन नहीं' : 'No train on the line', 'bad'); return; }
    if (!tr.stopped) {
      const info = this.trainInfo();
      this._toast((hi ? '🚆 ट्रेन अभी स्टेशन पर नहीं रुकी — अगला स्टेशन: ' : '🚆 Train is not at a station right now — next: ') + (info?.nextName || ''), 'bad', 4200);
      return;
    }
    // must actually be near the rake's coach door
    const pose = this._trainCoachPose(tr, 1);
    const stn = tr.stops[tr.stopIdx];
    const pf = { x: Math.cos(stn.angle), z: -Math.sin(stn.angle) };
    const door = { x: pose.x + pf.x * 2.2, z: pose.z + pf.z * 2.2 };
    if (pl.inside || Math.hypot(pl.x - door.x, pl.z - door.z) > 16) {
      this._toast(hi ? '🚆 ट्रेन के दरवाज़े के पास जाओ (प्लेटफ़ॉर्म पर E दबाओ)' : '🚆 Go to the coach door on the platform and press E', 'bad', 3600);
      return;
    }
    this.trainRide = { tr, k: 1, mode: 'seat', dist: 0, ticketPaid: false, tteDone: false, prevMode: pl.mode || 'third', first: true, clickAcc: 0, t: 0 };
    pl.frozen = true; pl.sitting = false;
    pl.mode = 'first';
    this._advanceTrainRide(0);
    g.audio?.init(); g.audio?.startTrainRumble();
    g.audio?.bell();
    this._toast(hi ? '🚆 ट्रेन में बैठ गए! सीट पकड़ो — अंदर से 🎫 टिकट लो ₹60, TTE आने वाला है! उतरने के लिए E' : '🚆 Aboard! Grab a seat — buy a 🎫 ticket for ₹60 inside before the TTE comes! E to alight', 'good', 5600);
    g.speakText?.(hi ? 'ट्रेन चल पड़ी है। कृपया बैठ जाएँ।' : 'Train chal padi hai. Kripya baith jayein.');
  }

  _advanceTrainRide(dt) {
    const g = this.game, pl = this._pl;
    const ride = this.trainRide;
    if (!ride) return;
    const tr = ride.tr;
    tr.speedMul = (g.input?.keys?.ShiftLeft || g.input?.keys?.ShiftRight) ? 3 : 1;
    const pose = this._trainCoachPose(tr, ride.k);
    const fx = Math.sin(pose.h), fz = Math.cos(pose.h);
    if (ride.mode === 'door') {
      // standing at the open doorway of a passing rake (decorative trains)
      pl.x = pose.x + pose.px * 2.05 + fx * 1.2;
      pl.z = pose.z + pose.pz * 2.05 + fz * 1.2;
      pl.y = 0.32;
    } else {
      // seated on the window seat (row at local z +1.55): eye above the seat backs, aisle + window in view
      pl.x = pose.x - pose.px * 0.95 + fx * 1.55;
      pl.z = pose.z - pose.pz * 0.95 + fz * 1.55;
      pl.y = 0.45;
    }
    pl.heading = pose.h;
    if (ride.first) { pl.camYaw = pose.h; pl.camPitch = 0.04; ride.first = false; }
    pl.vy = 0;
    ride.dist += (tr.speed || 0) * dt;
    ride.t += dt;
    ride.clickAcc += (tr.speed || 0) * dt;
    if (ride.clickAcc > 25) { ride.clickAcc -= 25; g.audio?.trainClick(Math.min(1, (tr.speed || 0) / 34)); }
    if (ride.t > 0.25) { ride.t = 0; g.audio?.setTrainSpeed((tr.speed || 0) / (34 * (tr.speedMul || 1))); }
    if (!ride.tteDone && ride.mode !== 'door' && ride.dist > 260) { ride.tteDone = true; this._tteCheck(); }
    // chai/nashta vendor walks through the coach every so often
    if (ride.mode === 'seat') {
      const hi = g.lang === 'hi';
      if (ride.nextVendorAt == null) ride.nextVendorAt = 420 + Math.random() * 300;
      if (!ride.vendor && ride.dist > ride.nextVendorAt) {
        ride.vendor = true; ride.vendorUntil = ride.dist + 140;
        const lines = ['Chai garam chai!', 'Samosa garam, samosa!', 'Thanda paani, bottle paani!', 'Litti garam hai, litti!'];
        ride.vendorLine = lines[Math.floor(Math.random() * lines.length)];
        g.speakText?.(ride.vendorLine);
        this._toast('🧑 ' + ride.vendorLine + (hi ? ' — E dabao, khareedo!' : ' — press E to buy!'), '', 3600);
      }
      if (ride.vendor && ride.dist > ride.vendorUntil) { ride.vendor = false; ride.nextVendorAt = ride.dist + 500 + Math.random() * 500; }
    }
  }

  boardDecorTrain(tr) {
    const g = this.game, pl = this._pl, hi = g.lang === 'hi';
    if (this.trainRide || this.ride || pl.inside) return;
    this.trainRide = { tr, k: 1, mode: 'door', dist: 0, ticketPaid: true, tteDone: true, prevMode: pl.mode || 'third', first: true, clickAcc: 0, t: 0 };
    pl.frozen = true; pl.sitting = false;
    pl.mode = 'first';
    this._advanceTrainRide(0);
    g.audio?.init(); g.audio?.startTrainRumble();
    g.audio?.bell();
    this._toast(hi ? '🚆 Train me chadh gaye! Darwaze par khade ho — E dabao utarne ke liye' : '🚆 Aboard! Standing at the door — press E to alight', 'good', 4200);
  }

  buyTrainChai() {
    const g = this.game, hi = g.lang === 'hi';
    const r = g.applyAction({ type: 'buy', shopId: 'chai', itemId: 'chai' });
    if (!r.ok) { g.audio?.error(); this._toast(hi ? 'पैसे नहीं हैं (₹15)' : 'Not enough money (₹15)', 'bad', 3000); return; }
    g.applyAction({ type: 'use', itemId: 'chai' });
    g.audio?.cash();
    this._toast(hi ? '☕ गरम चाय पी ली — ऊर्जा मिली!' : '☕ Hot chai sipped — energy up!', 'good', 3000);
    g.save();
  }

  // ---- train accident: hit by a moving rake -> broken leg -> Maa-Papa take you to hospital ----
  _checkTrainHit(dt) {
    const g = this.game, pl = this._pl, p = g.profile;
    if (!p || pl.inside || this.trainRide || this.ride || g.vehicleSys.driving || pl.frozen || g.state !== 'playing' || g.cinematic) return;
    const now = performance.now();
    if (now < (this._hitCd || 0)) return;
    const trains = [];
    const gt = this._gayaTrain(); if (gt) trains.push(gt);
    for (const t of (g.world.street.trains || [])) trains.push(t);
    for (const tr of trains) {
      const sp = tr.speed || 0;
      if (sp < 3) continue;
      const cars = tr === gt ? 5 : (tr.cars || 6);
      for (let k = 0; k < cars; k++) {
        const pose = this._trainCoachPose(tr, k);
        const fx = Math.sin(pose.h), fz = Math.cos(pose.h);
        const rx = pl.x - pose.x, rz = pl.z - pose.z;
        const along = rx * fx + rz * fz, lat = rx * pose.px + rz * pose.pz;
        if (Math.abs(along) < 8.6 && Math.abs(lat) < 2.1) { this._trainAccident(tr); return; }
      }
    }
  }

  _trainAccident(tr) {
    const g = this.game, p = g.profile, pl = this._pl, hi = g.lang === 'hi';
    this._hitCd = performance.now() + 10000;
    p.flags = p.flags || {};
    p.flags.legBroken = true;
    p.health = Math.max(5, (p.health || 100) - 35);
    g.shake = 1.3;
    g.audio?.crash(1);
    g.audio?.trainHorn(true, 1);
    this._spawnParentsStreet(pl.x, pl.z);
    this._toast(hi ? '🚆💥 ट्रेन से टक्कर! पैर टूट गया — माँ-पापा आ गए हैं, E दबाकर अस्पताल चलो!' : '🚆💥 Hit by the train! Broken leg — Maa & Papa are here, press E to go to hospital!', 'bad', 6500);
    g.speakText?.('Beta! Train se takkar lag gayi? Ghabrao mat, hospital le chalte hain!');
    g.save();
  }

  _spawnParentsStreet(x, z) {
    this._despawnParentsStreet();
    const g = this.game;
    const mk = (spec, labelText, offx, offz) => {
      const av = buildHumanoid(spec);
      av.group.position.set(x + offx, 0, z + offz);
      av.group.rotation.y = Math.atan2(x - (x + offx), z - (z + offz));
      const lab = makeLabelSprite(labelText, { scale: 0.85 });
      lab.position.set(0, 2.25, 0);
      av.group.add(lab);
      g.scene.add(av.group);
      return av;
    };
    const maa = mk({ gender: 'f', skin: '#b07a52', outfit: '#b83a5e', hair: '#8f8f8f', dupatta: '#f0c24a', scale: 0.97 }, g.lang === 'hi' ? 'माँ' : 'Maa', 1.7, 0.6);
    const papa = mk({ gender: 'm', skin: '#9a6742', outfit: '#d8d2c2', pants: '#4a4038', hair: '#6f6a63', moustache: true, gamcha: '#2f8f83', scale: 1.0 }, g.lang === 'hi' ? 'पापा' : 'Papa', -1.7, -0.6);
    this._streetParents = [maa, papa];
  }

  _despawnParentsStreet() {
    if (!this._streetParents) return;
    const g = this.game;
    for (const av of this._streetParents) { try { g.scene.remove(av.group); } catch { /* already gone */ } }
    this._streetParents = null;
  }

  _announceTick(dt) {
    const g = this.game, pl = this._pl;
    this._announceT = (this._announceT ?? 18) - dt;
    if (this._announceT > 0) return;
    this._announceT = 38 + Math.random() * 26;
    if (!pl || pl.inside || this.trainRide || g.state !== 'playing') return;
    const tr = this._gayaTrain();
    if (!tr) return;
    let best = null, bd = 85;
    for (const st of tr.stops) {
      const d = Math.hypot(pl.x - st.x, pl.z - st.z);
      if (d < bd) { bd = d; best = st; }
    }
    if (!best) return;
    const lines = [
      `${best.name} station par yatriyon ka swagat hai.`,
      `Dhyan dein — ${best.name} se Gaya ki ore jaane wali train jald hi aayegi.`,
      `${best.name} station aa gaya hai. Kripa karke apna saaman sambhal kar utrein.`,
    ];
    g.audio?.bell();
    g.speakText?.(lines[Math.floor(Math.random() * lines.length)]);
  }

  _tteCheck() {
    const g = this.game, p = g.profile, hi = g.lang === 'hi', ride = this.trainRide;
    if (!ride) return;
    g.speakText?.('Ticket please! Ticket dikhaiye!');
    g.audio?.bell();
    if (ride.ticketPaid) {
      this._toast(hi ? '🎫 TTE: टिकट देख लिया — सब ठीक है, शुभ यात्रा!' : '🎫 TTE: Ticket checked — all good, shubh yatra!', 'good', 4200);
    } else {
      const fine = Math.min(200, Math.max(0, p.cash || 0));
      p.cash = (p.cash || 0) - fine;
      this._toast((hi ? '🎫 TTE: बिना टिकट! ₹' : '🎫 TTE: No ticket! ₹') + fine + (hi ? ' जुर्माना लगा — अंदर से टिकट ले लो!' : ' fine — buy a ticket inside!'), 'bad', 5200);
      g.audio?.error();
      g.save();
    }
  }

  buyTrainTicket() {
    const g = this.game, hi = g.lang === 'hi';
    if (!this.trainRide) return;
    const r = g.applyAction({ type: 'payFare', amount: 60 });
    if (!r.ok) { g.audio?.error(); this._toast(hi ? 'पैसे नहीं हैं टिकट के लिए (₹60)' : 'Not enough money for the ticket (₹60)', 'bad', 3200); return; }
    this.trainRide.ticketPaid = true;
    g.audio?.cash();
    this._toast(hi ? '🎫 टिकट मिल गया — TTE से बचे रहोगे!' : '🎫 Ticket bought — the TTE will leave you alone!', 'good', 3600);
    g.save();
  }

  alightTrain() {
    const g = this.game, pl = this._pl, hi = g.lang === 'hi';
    const ride = this.trainRide;
    if (!ride) return;
    const pose = this._trainCoachPose(ride.tr, ride.k);
    const fx = Math.sin(pose.h), fz = Math.cos(pose.h);
    const relSide = (pl.x - pose.x) * pose.px + (pl.z - pose.z) * pose.pz;
    const side = ride.mode === 'door' ? (relSide >= 0 ? 1 : -1) : -1;
    pl.frozen = false;
    pl.teleport(pose.x + pose.px * side * 3.6 + fx * 1.55, pose.z + pose.pz * side * 3.6 + fz * 1.55, Math.atan2(pose.px * side, pose.pz * side));
    pl.camYaw = pl.heading;
    if (ride.prevMode) pl.mode = ride.prevMode;
    g.audio?.stopTrainRumble();
    this.trainRide = null;
    this._toast(hi ? 'उतर गए — प्लेटफ़ॉर्म पर हो 🚆' : 'Alighted — welcome to the platform 🚆', 'good', 3000);
  }

  _drainTrainEvents() {
    const g = this.game, hi = g.lang === 'hi';
    const tr = this._gayaTrain();
    if (!tr || !tr.events.length) return;
    for (const ev of tr.events.splice(0)) {
      if (ev.type === 'arrive') {
        this._toast('🚉 ' + ev.name + (hi ? ' आ गया!' : ' — train arrived!'), this.trainRide ? 'gold' : '', 4200);
        if (this.trainRide) {
          g.speakText?.(ev.name + ' station aa gaya hai');
          g.audio?.bell();
        }
      } else if (ev.type === 'depart') {
        if (this.trainRide) g.audio?.trainHorn(false);
      }
    }
  }

  // ------------------------------------------------------------------ chasing police (wanted level)
  _despawnCop() {
    if (!this._cop) return;
    const g = this.game;
    g.scene.remove(this._cop.group);
    this._cop = null; this._copCatch = 0;
  }

  _spawnCop() {
    const g = this.game, pl = this._pl;
    const spot = g.geo.randomOpenNear(pl.x, pl.z, 27, Math.random, 46, true) || [pl.x + 20, pl.z + 14];
    const avatar = buildHumanoid({
      gender: 'm', skin: '#9a6742', outfit: '#a3915f', pants: '#5a5142', hair: '#15120f',
      cap: '#26355e', moustache: true, scale: 1.02,
    });
    const label = makeLabelSprite('', {}); label.visible = false;
    avatar.group.position.set(spot[0], 0, spot[1]);
    avatar.group.add(label);
    g.scene.add(avatar.group);
    this._cop = { avatar, group: avatar.group, label, x: spot[0], z: spot[1], heading: 0 };
    this._copCatch = 0;
    const hi = g.lang === 'hi';
    this._toast(hi ? '🚨 पुलिस पीछे पड़ गई है — भागो, गाड़ी पकड़ो या छुप जाओ!' : '🚨 The police are after you — run, grab a vehicle, or hide indoors!', 'bad', 5200);
    g.audio?.bell();
    g.playVoice?.('police', 0.8);
  }

  _updateCop(dt) {
    const g = this.game, p = g.profile, pl = this._pl, j = p?.justice;
    if (!p || !j || j.wanted <= 0 || j.inJail || pl.inside || g.vehicleSys.driving || this.ride || this.trainRide || pl.frozen || g.state !== 'playing' || g.cinematic) {
      if (this._cop) this._despawnCop();
      return;
    }
    if (!this._cop) { this._spawnCop(); return; }
    const cop = this._cop;
    const dx = pl.x - cop.x, dz = pl.z - cop.z, d = Math.hypot(dx, dz);
    if (d > 90) { this._despawnCop(); this._toast(g.lang === 'hi' ? 'पुलिस से बच निकले!' : 'You lost the police!', 'good', 3400); return; }
    const speed = 6.1;
    let nx = cop.x + (dx / (d || 1)) * speed * dt, nz = cop.z + (dz / (d || 1)) * speed * dt;
    if (g.geo.blocked(nx, nz, 0.38, true)) {
      const px2 = -dz / (d || 1), pz2 = dx / (d || 1);
      const ax2 = cop.x + px2 * speed * dt, az2 = cop.z + pz2 * speed * dt;
      const bx2 = cop.x - px2 * speed * dt, bz2 = cop.z - pz2 * speed * dt;
      if (!g.geo.blocked(ax2, az2, 0.38, true)) { nx = ax2; nz = az2; }
      else if (!g.geo.blocked(bx2, bz2, 0.38, true)) { nx = bx2; nz = bz2; }
      else { nx = cop.x; nz = cop.z; }
    }
    cop.x = nx; cop.z = nz;
    cop.heading = dampAngle(cop.heading, Math.atan2(dx, dz), 8, dt);
    cop.group.position.set(cop.x, Math.abs(Math.sin(performance.now() / 110)) * 0.04, cop.z);
    cop.group.rotation.y = cop.heading;
    cop.avatar.animate(dt, 1, { speed: 1.35 });
    cop.label.visible = d < 30;
    if (d < 1.55) {
      this._copCatch += dt;
      const now = performance.now();
      if (now > this._copWarnAt) {
        this._copWarnAt = now + 2600;
        this._toast(g.lang === 'hi' ? '🚨 पुलिस ने पकड़ लिया — भागो!' : '🚨 Police grabbing you — run!', 'bad', 2400);
      }
      if (this._copCatch >= 0.85) {
        this._despawnCop();
        const r = g.applyAction({ type: 'arrest', nowMs: now });
        if (r.ok) {
          g.audio?.bell();
          this._toast((g.lang === 'hi' ? 'गिरफ्तार! केस ' : 'Arrested! Case ') + r.data.caseId + (g.lang === 'hi' ? ` · ज़मानत ₹${r.data.bail}` : ` · bail ₹${r.data.bail}`), 'bad', 5200);
          g.save();
          this._enterJailForArrest();
        }
      }
    } else this._copCatch = Math.max(0, this._copCatch - dt * 1.5);
  }

  // ------------------------------------------------------------------ family at your own home (Maa & Papa)
  _ensureParents() {
    const g = this.game, pl = this._pl;
    const intr = g.interior;
    if (!pl.inside || !intr.propId || !intr.room?.group) {
      this._parentsKey = null; this._maa = null; this._papa = null;
      return;
    }
    if (this._parentsKey === intr.propId) return;
    this._parentsKey = intr.propId;
    const maa = buildHumanoid({ gender: 'f', skin: '#b07a52', outfit: '#b83a5e', hair: '#8f8f8f', dupatta: '#f0c24a', scale: 0.97 });
    maa.group.position.set(-2.55, 0, 2.05); maa.group.rotation.y = Math.PI / 2 + 0.4;
    const papa = buildHumanoid({ gender: 'm', skin: '#9a6742', outfit: '#d8d2c2', pants: '#4a4038', hair: '#6f6a63', moustache: true, gamcha: '#2f8f83', scale: 1.0 });
    papa.group.position.set(-1.15, 0, -2.35); papa.group.rotation.y = Math.PI + 0.3;
    intr.room.group.add(maa.group, papa.group);
    this._maa = maa; this._papa = papa;
  }

  familyTalk(kind) {
    const g = this.game, p = g.profile, hi = g.lang === 'hi', day = p.clock.day;
    g.audio?.click();
    g.playVoice?.(kind, 0.9);
    if (kind === 'maa') {
      if (p._maaDay === day) { this._toast(hi ? 'माँ: "बेटा, खाना खा लिया है — अराम कर।" ❤️' : 'Maa: "You already ate, beta — rest now." ❤️', '', 3600); return; }
      p._maaDay = day;
      p.energy = Math.min(100, (p.energy || 0) + 45);
      this._toast(hi ? 'माँ के हाथ का गरम खाना! (+45 ऊर्जा) 🍛' : "Maa's hot home food! (+45 energy) 🍛", 'good', 4200);
      p.stats.chats = (p.stats.chats || 0) + 1;
      g.save();
    } else {
      if (p._papaDay === day) { this._toast(hi ? 'पापा: "पढ़ाई-लिखाई में ध्यान रखो।" 🙏' : 'Papa: "Focus on your work, beta." 🙏', '', 3600); return; }
      p._papaDay = day;
      p.cash = (p.cash || 0) + 200;
      this._toast(hi ? 'पापा ने जेब-खर्च दिए ₹200 🙏' : 'Papa slipped you ₹200 pocket money 🙏', 'gold', 4200);
      p.stats.chats = (p.stats.chats || 0) + 1;
      g.save();
    }
  }

  // ------------------------------------------------------------------ per-frame + outside interactables
  update(dt) {
    const g = this.game, p = g.profile, pl = this._pl;
    if (!p) return;
    if (this.ride) this._advanceRide(Math.min(dt, 0.1));
    if (this.trainRide) this._advanceTrainRide(Math.min(dt, 0.1));
    this._updateCop(Math.min(dt, 0.1));
    this._checkTrainHit(dt);
    this._announceTick(dt);
    if (this._streetParents) for (const av of this._streetParents) av.animate(dt, 0, {});
    this._drainTrainEvents();
    { // hold the rake at Patna Jn while the player is on the platform waiting to board
      const tr = this._gayaTrain();
      if (!this.trainRide && tr && tr.stopped && tr.stopIdx === 0 && Math.hypot(pl.x - tr.stops[0].x, pl.z - tr.stops[0].z) < 45) {
        tr.dwell = Math.max(tr.dwell, 3);
      }
    }
    this._ensureParents();
    if (this._maa) this._maa.animate(dt, 0, {});
    if (this._papa) this._papa.animate(dt, 0, {});
    // jail countdown
    const j = p.justice;
    if (j.inJail && j.jailLeft > 0) {
      j.jailLeft = Math.max(0, j.jailLeft - dt);
      if (j.jailLeft === 0) {
        this._toast(g.lang === 'hi' ? 'सज़ा का समय पूरा — अब गेट खुल सकता है' : 'Sentence time complete — the gate can open now', 'good', 3800);
        g.audio?.chime();
      }
    }
    this._tick += dt;
    if (this._tick > 0.2) {
      this._tick = 0;
      if (g.state === 'playing' && !this.cinematicBlocked()) {
        this._checkArrest(0.2);
        // story ending
        this._storyT += 0.2;
        if (this._storyT > 1.4) {
          this._storyT = 0;
          const st = storyState(p);
          if (this._lastDone < 0) this._lastDone = st.doneCount;
          if (st.doneCount > this._lastDone) {
            this._lastDone = st.doneCount;
            const done = st.chapters[st.doneCount - 1];
            if (done) this._toast((g.lang === 'hi' ? 'अध्याय पूरा: ' : 'Chapter complete: ') + L(done.title), 'gold', 4200);
            g.audio?.chime();
          }
          if (st.complete && !p.story.endingSeen && !g.ui.overlayOpen()) {
            p.story.endingSeen = true;
            g.save();
            g.audio?.chime();
            g.ui.openModal({ kind: 'ending' });
          }
        }
      }
    }
  }

  cinematicBlocked() { return !!this.game.cinematic; }

  interactables() {
    const g = this.game, p = g.profile, pl = this._pl, hi = g.lang === 'hi';
    const out = [];
    if (!p) return out;
    if (this.trainRide) {
      const trR = this.trainRide.tr;
      out.push({
        kind: 'life', id: 'train_alight', x: pl.x, z: pl.z, radius: 3.4, prio: 2.2,
        label: trR.stopped
          ? '🚆 उतरो · E — ' + (trR.atStation ? trR.atStation.name : 'Station') + ' (E)'
          : (hi ? '🚆 उतरो · E — चलती ट्रेन से मत उतरो, स्टेशन पर उतरो!' : '🚆 Get down · E — wait for a station!'),
        sub: hi ? 'ट्रैक किनारे / प्लेटफ़ॉर्म पर उतरोगे' : 'Step down by the tracks / platform',
        action: () => this.alightTrain(),
      });
      if (!this.trainRide.ticketPaid && this.trainRide.mode === 'seat') {
        out.push({
          kind: 'life', id: 'train_ticket', x: pl.x, z: pl.z, radius: 3.4, prio: 2.35,
          label: hi ? '🎫 टिकट लो ₹60 — TTE आने वाला है!' : '🎫 Buy ticket ₹60 — TTE is coming!',
          sub: hi ? 'बिना टिकट ₹200 जुर्माना लगेगा' : 'No ticket = ₹200 fine',
          action: () => this.buyTrainTicket(),
        });
      }
      if (this.trainRide.mode === 'seat' && this.trainRide.vendor && this.trainRide.dist < (this.trainRide.vendorUntil || 0)) {
        out.push({
          kind: 'life', id: 'train_vendor', x: pl.x, z: pl.z, radius: 3.4, prio: 2.3,
          label: hi ? '☕ गरम चाय लो ₹15 — vendor पास है!' : '☕ Hot chai ₹15 — vendor is here!',
          sub: this.trainRide.vendorLine || '',
          action: () => this.buyTrainChai(),
        });
      }
      return out;
    }
    if (pl.inside || g.vehicleSys.driving || this.ride) return out;
    const mins = p.clock.minutes;
    // public building doors
    for (const b of PUBLIC_BUILDINGS) {
      const d = this.doors[b.id]; if (!d) continue;
      const open = isOpen(b.hours, mins);
      out.push({
        kind: 'life', id: 'door_' + b.id, x: d[0], z: d[1], radius: b.radius + 0.6, prio: 1.5,
        label: `${b.icon} ${L(b.name)}`, sub: open ? L(b.door) : t('closedNow'),
        action: () => {
          if (!isOpen(b.hours, p.clock.minutes)) { g.audio?.error(); this._toast(t('closedNow') + (hi ? ` · खुलता है ${b.hours[0]}:00–${b.hours[1]}:00` : ` · open ${b.hours[0]}:00–${b.hours[1]}:00`), 'bad', 3200); return; }
          this.enterPublic(b.id);
        },
      });
    }
    // auto stand ride
    const taxi = this._taxi();
    if (taxi && !p.justice.inJail) {
      out.push({
        kind: 'life', id: 'auto_ride', x: taxi.x, z: taxi.z, radius: 4.0, prio: 1.7,
        label: hi ? '🛺 ऑटो राइड · ऑटो भैया (किराया मीटर से)' : '🛺 Auto ride · Auto Bhai (meter fare)', sub: hi ? 'गंतव्य चुनो · पैसे दो या मना करो' : 'Choose a destination · pay or refuse',
        action: () => this.openAuto(),
      });
    }
    // training corners on the Maidan
    const tr = (skill, pos, label) => out.push({
      kind: 'life', id: 'train_' + skill, x: pos.x, z: pos.z, radius: 3.0, prio: 0.9, label, sub: `Lv ${skillLevel(p.skills[skill] || 0)} · ₹${TRAININGS[skill].cost}`, action: () => this.train(skill),
    });
    tr('fitness', this.training.fitness, hi ? '🏃 मैदान फिटनेस ड्रिल (मुफ़्त)' : '🏃 Maidan fitness drill (free)');
    tr('combat', this.training.combat, hi ? '🥊 अखाड़ा दंगल · लड़ाई अभ्यास ₹100' : '🥊 Akhara sparring · combat practice ₹100');
    // Patna–Gaya MEMU: board with E whenever the rake is stopped at this platform
    {
      const tr = this._gayaTrain();
      if (tr && tr.stopped) {
        const pose = this._trainCoachPose(tr, 1);
        const stn = tr.stops[tr.stopIdx];
        const pf = { x: Math.cos(stn.angle), z: -Math.sin(stn.angle) };
        const door = { x: pose.x + pf.x * 2.2, z: pose.z + pf.z * 2.2 };
        out.push({
          kind: 'life', id: 'train_board', x: door.x, z: door.z, radius: 7.0, prio: 1.8,
          label: hi ? `🚆 E — ट्रेन में चढ़ो · ${stn.name}` : `🚆 E — Board the train · ${stn.name}`,
          sub: hi ? 'अंदर बैठो · टिकट अंदर ₹60 · E उतरना' : 'Sit inside · ticket ₹60 inside · E to alight',
          action: () => this.boardGayaTrain(),
        });
      }
    }
    // Patna Junction platform timetable prompt (when the rake is away)
    out.push({
      kind: 'life', id: 'train_board_info', x: -1254, z: 1097, radius: 9.0, prio: 1.5,
      label: hi ? '🚆 पटना–गया ट्रेन · E चढ़ो / M टाइम-टेबल' : '🚆 Patna–Gaya train · E to board / M timetable',
      sub: hi ? '19 स्टेशन · गया तक' : '19 stations · all the way to Gaya',
      action: () => {
        const tr = this._gayaTrain();
        if (tr && tr.stopped) this.boardGayaTrain();
        else g.ui.openPhone('map');
      },
    });
    // any rake halted at Patna Jn can be boarded at its door (E)
    for (const tr of (g.world.street.trains || [])) {
      if (!tr.stopped || !(tr.stopS >= 0)) continue;
      const pose = this._trainCoachPose(tr, 1);
      const dL = Math.hypot(pl.x - (pose.x + pose.px * 2.2), pl.z - (pose.z + pose.pz * 2.2));
      const dR = Math.hypot(pl.x - (pose.x - pose.px * 2.2), pl.z - (pose.z - pose.pz * 2.2));
      const door = dL <= dR ? { x: pose.x + pose.px * 2.2, z: pose.z + pose.pz * 2.2 } : { x: pose.x - pose.px * 2.2, z: pose.z - pose.pz * 2.2 };
      if (Math.min(dL, dR) < 9) {
        out.push({
          kind: 'life', id: 'train_board_decor', x: door.x, z: door.z, radius: 6.5, prio: 1.8,
          label: hi ? '🚆 E — ट्रेन में चढ़ो (दरवाज़े पर)' : '🚆 E — Board the train (at the door)',
          sub: hi ? 'पटना जंक्शन पर रुकी है' : 'Halted at Patna Junction',
          action: () => this.boardDecorTrain(tr),
        });
        break;
      }
    }
    // accident aftermath: Maa-Papa take you to hospital
    if (this._streetParents && p.flags && p.flags.legBroken) {
      out.push({
        kind: 'life', id: 'accident_hospital', x: pl.x, z: pl.z, radius: 5.0, prio: 2.4,
        label: hi ? '👨‍👩‍👦 माँ-पापा के साथ अस्पताल चलो · E' : '👨‍👩‍👦 Go to hospital with Maa-Papa · E',
        sub: hi ? 'पैर का इलाज मुफ़्त होगा' : 'Leg treatment will be free',
        action: () => { this._despawnParentsStreet(); this.enterPublic('hospital'); },
      });
    }
    return out;
  }
}
