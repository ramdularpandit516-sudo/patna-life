// Work shifts: local tasks at a job site, and waypoint routes (delivery, taxi, police)
// using real Patna landmarks and a company work vehicle. Every completed step goes through
// applyAction('shiftTask') so the server-side rate limit / pay rules stay authoritative.
import * as THREE from 'three';
import { JOBS, JOB_BY_ID, LANDMARKS } from '../core/content.js';

export class JobSystem {
  constructor(game) {
    this.game = game;
    this.progress = 0;       // 0 = not started, >0 seconds elapsed on current task
    this.progressTotal = 0;
    this.beacon = null;
    this.beaconRing = null;
    this.target = null;      // {x, z, radius, name}
    this.hint = '';
    this._t = 0;
  }

  init() {
    const g = new THREE.Group(); g.name = 'jobBeacon'; g.visible = false;
    const geo = new THREE.CylinderGeometry(0.55, 1.0, 26, 16, 1, true);
    const mat = new THREE.MeshBasicMaterial({ color: 0x38d6c0, transparent: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide, fog: false });
    const beam = new THREE.Mesh(geo, mat); beam.position.y = 13; g.add(beam);
    const ringGeo = new THREE.RingGeometry(1.5, 2.05, 32); ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0x5ff2dc, transparent: true, opacity: 0.75, depthWrite: false, side: THREE.DoubleSide, fog: false });
    const ring = new THREE.Mesh(ringGeo, ringMat); ring.position.y = 0.22; g.add(ring);
    // downward chevron
    const chev = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.9, 4), new THREE.MeshBasicMaterial({ color: 0x8ffff0, fog: false })); chev.rotation.x = Math.PI; chev.position.y = 3.1; g.add(chev);
    this.beacon = g; this.beam = beam; this.ring = ring; this.chev = chev;
    this.game.scene.add(g);
  }

  get active() { return this.game.profile?.job?.active || null; }
  get job() { const a = this.active; return a ? JOB_BY_ID[a.jobId] : null; }
  get isWorkJob() { return !!(this.job && this.job.workVehicle); }

  /** Call after applyAction('startShift') succeeded. */
  onShiftStarted(jobId) {
    const job = JOB_BY_ID[jobId];
    if (!job) return;
    this.progress = 0; this.progressTotal = 0;
    const g = this.game;
    if (job.workVehicle) {
      // spawn the company vehicle on the nearest clear road spot beside the pickup point
      let x = job.pos[0], z = job.pos[1];
      const geoIdx = g.geo;
      let ok = false;
      const near = geoIdx.nearestRoadPoint(job.pos[0], job.pos[1], { maxD: 45 });
      if (near) { x = near.x; z = near.z; ok = !geoIdx.blocked(x, z, 1.5, true); }
      if (!ok) {
        const spot = geoIdx.randomOpenNear(job.pos[0], job.pos[1], 16, Math.random, 80, true);
        if (spot) { x = spot[0]; z = spot[1]; }
        else if (near) { x = near.x; z = near.z; }
      }
      const heading = near ? Math.atan2((near.tx || 0), (near.tz || 1)) : 0;
      g.vehicleSys.spawnWork(job.workVehicle, x, z, isFinite(heading) ? heading : 0);
    }
    this.syncTarget();
  }

  /** Recompute current objective from profile.job.active. */
  syncTarget() {
    const g = this.game, a = this.active, job = this.job;
    this.progress = 0; this.progressTotal = 0;
    if (!a || !job) { this.target = null; if (this.beacon) this.beacon.visible = false; return; }
    if (job.type === 'local' || a.step === 0) {
      this.target = { x: job.pos[0], z: job.pos[1], radius: job.type === 'local' ? (job.targetRadius || 2.6) : 3.2, name: job.type === 'local' ? job.site : { en: 'Pickup point', hi: 'पिकअप पॉइंट' } };
    } else {
      const stop = job.stops[Math.min(job.stops.length - 1, a.step - 1)];
      const label = stop.name;
      const lm = LANDMARKS.find((l) => Math.hypot(l.pos[0] - stop.pos[0], l.pos[1] - stop.pos[1]) < Math.max(l.radius, 60));
      const name = lm && lm.id !== 'patna_junction' && lm.id !== 'gandhi_maidan' && lm.id !== 'rajendra_nagar' ? null : label;
      this.target = { x: stop.pos[0], z: stop.pos[1], radius: job.stopRadius || 12, name: label };
    }
    if (this.beacon) { this.beacon.visible = true; this.beacon.position.set(this.target.x, 0, this.target.z); }
  }

  /** Interactable for the current task (if the player is in position). */
  interactables() {
    const g = this.game, a = this.active, job = this.job;
    if (!a || !job || !this.target) return [];
    const T = (o) => g.L(o);
    const driving = g.vehicleSys.driving;
    const inWorkVeh = !!(job.workVehicle && driving && driving === g.vehicleSys.workVehicle);
    if (job.type === 'local' || a.step === 0) {
      const verb = a.step === 0 && job.pickVerb ? job.pickVerb : job.verb;
      return [{
        kind: 'job', id: 'job:task', x: this.target.x, z: this.target.z, radius: this.target.radius,
        label: verb, sub: T(job.title), action: () => this.beginTask(),
      }];
    }
    // waypoint drop-off
    if (job.workVehicle) {
      // delivery & taxi: must arrive in the company vehicle
      if (!inWorkVeh) return [];
      return [{
        kind: 'job', id: 'job:drop', x: this.target.x, z: this.target.z, radius: this.target.radius + 1.5,
        label: job.dropVerb, sub: T(this.target.name), action: () => this.beginTask(),
      }];
    }
    // police patrol on foot
    return [{
      kind: 'job', id: 'job:patrol', x: this.target.x, z: this.target.z, radius: 4.2,
      label: job.pickVerb || job.verb, sub: T(this.target.name), action: () => this.beginTask(),
    }];
  }

  beginTask() {
    const job = this.job; if (!job) return;
    if (this.progress > 0) return;          // already working
    this.progress = 0.0001;
    this.progressTotal = job.taskSec;
    this.game.audio?.click();
  }

  cancelTask() { this.progress = 0; }

  update(dt, playerPos) {
    const g = this.game, a = this.active, job = this.job;
    this._t += dt;
    if (this.beacon) {
      if (this.beacon.visible) {
        this.beacon.rotation.y += dt * 0.6;
        this.beam.material.opacity = 0.14 + Math.sin(this._t * 2.6) * 0.06;
        this.beaconRing = this.ring; this.ring.scale.setScalar(1 + Math.sin(this._t * 2.6) * 0.08);
        this.chev.position.y = 3.1 + Math.sin(this._t * 2.2) * 0.35; this.chev.rotation.y += dt * 1.5;
      }
    }
    if (!a || !job) { this.hint = ''; return; }
    if (!this.target) this.syncTarget();
    // keep beacon synced to target
    if (this.beacon && this.target) { this.beacon.visible = true; this.beacon.position.set(this.target.x, 0, this.target.z); }

    // verify player is still at the task spot (driving uses vehicle position)
    const px = g.player.x, pz = g.player.z;
    const dist = Math.hypot(px - this.target.x, pz - this.target.z);
    const driving = g.vehicleSys.driving;
    const inWork = !!(job.workVehicle && driving && driving === g.vehicleSys.workVehicle);
    const isDrop = job.type === 'waypoints' && a.step > 0;
    let inRange = dist <= this.target.radius + 0.8;
    if (isDrop && job.workVehicle) inRange = inWork && dist <= this.target.radius + 2.5;

    if (this.progress > 0) {
      if (!inRange) { this.progress = 0; g.toast(g.lang === 'hi' ? 'काम रुक गया — वापस जाओ' : 'Task interrupted — get back to the spot', 'bad'); }
      else {
        this.progress += dt;
        if (this.progress >= this.progressTotal) {
          this.progress = 0;
          this._finishStep();
          // the shift may have just completed: active job & target are cleared, stop here
          if (!this.active || !this.job || !this.target) { this.hint = ''; return; }
        }
      }
    }
    // contextual hint
    if (job.type === 'waypoints' && a.step > 0 && job.workVehicle && !inWork) {
      this.hint = g.lang === 'hi'
        ? `कंपनी की ${g.L(VEHICLE_NAME[job.workVehicle] || '').toLowerCase()} चलाकर ${g.L(this.target.name)} पहुँचो`
        : `Drive the company ${VEHICLE_NAME[job.workVehicle]} to ${g.L(this.target.name)}`;
    } else if (job.type === 'waypoints' && a.step > 0 && dist > this.target.radius + 1) {
      this.hint = g.lang === 'hi' ? `${g.L(this.target.name)} जाओ` : `Head to ${g.L(this.target.name)}`;
    } else if (dist > this.target.radius + 6) {
      this.hint = g.lang === 'hi' ? `${g.L(this.target.name || job.site)} जाओ` : `Go to ${g.L(this.target.name || job.site)}`;
    } else if (this.progress > 0) {
      this.hint = `${g.L(job.verb)}…`;
    } else {
      this.hint = g.t('pressEDeliver');
    }
  }

  _finishStep() {
    const g = this.game, job = this.job; if (!job) return;
    const a = this.active;
    const res = g.applyAction({ type: 'shiftTask' });
    if (!res.ok) { g.toast(g.t(res.key || 'notNow'), 'bad'); return; }
    if (res.data && res.data.completed) {
      g.audio?.cash();
      g.toast(`${g.t('shiftDone')}: ${g.L(job.title)} +₹${res.data.pay}${res.data.bonus ? ` (${g.lang === 'hi' ? 'बोनस' : 'bonus'} ₹${res.data.bonus})` : ''}`, 'gold');
      this._cleanupWork();
      this.target = null;
      if (this.beacon) this.beacon.visible = false;
      g.onShiftFinished(job.id, res.data);
    } else {
      g.audio?.click();
      const done = res.data.step;
      g.toast(`${g.L(job.type === 'waypoints' && done > 1 ? job.dropVerb : job.verb)} ✓ (${done}/${job.steps})`, 'good');
      this.progress = 0; this.progressTotal = 0;
      this.syncTarget();
    }
  }

  _cleanupWork() {
    const g = this.game;
    if (g.vehicleSys.workVehicle) {
      if (g.vehicleSys.driving === g.vehicleSys.workVehicle) {
        // park politely: step out, then remove the work vehicle
        g.vehicleSys.exit(true);
        g.toast(g.lang === 'hi' ? 'कंपनी की गाड़ी वापस स्टैंड पर' : 'Company vehicle returned', '');
      }
      g.vehicleSys.removeWork();
    }
  }

  /** Abandon active shift. */
  abandon() {
    const res = this.game.applyAction({ type: 'abandonShift' });
    if (res.ok) {
      this._cleanupWork();
      this.progress = 0; this.target = null;
      if (this.beacon) this.beacon.visible = false;
      this.game.toast(this.game.lang === 'hi' ? 'शिफ्ट छोड़ दी' : 'Shift abandoned', '');
    }
    return res;
  }

  /** Objective text for the HUD quest card. */
  hudInfo() {
    const g = this.game, a = this.active, job = this.job;
    if (!a || !job) return null;
    const step = Math.min(a.step, job.steps);
    // which verb for this step
    let verb = job.verb;
    if (job.type === 'waypoints' && a.step > 0) verb = job.dropVerb || job.verb;
    else if (a.step === 0 && job.pickVerb) verb = job.pickVerb;
    let where = job.site;
    if (job.type === 'waypoints' && a.step > 0) where = this.target?.name || job.site;
    return {
      jobId: job.id, icon: job.icon, title: g.L(job.title), verb: g.L(verb), where: g.L(where),
      step: a.step, total: job.steps, progress: this.progressTotal > 0 ? Math.min(1, this.progress / this.progressTotal) : 0,
      hint: this.hint, pay: job.pay,
    };
  }
}

const VEHICLE_NAME = { auto: 'auto', taxi_auto: 'taxi auto', erickshaw: 'e-rickshaw', sedan: 'car', scooter: 'scooter', bike: 'bike', cycle: 'cycle', bus: 'bus', truck: 'truck' };
