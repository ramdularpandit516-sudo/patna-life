// Player controller: on-foot movement, collision, jump, first/third person camera, avatar animation.
import * as THREE from 'three';
import { clamp, damp, dampAngle } from '../core/util.js';
import { buildHumanoid, DEFAULT_LOOK } from './avatar.js';
import { COLORS } from '../core/content.js';

export const WALK = 3.8, SPRINT = 6.9;
const GRAVITY = 15.5, JUMP_V = 4.9;

export function lookFromProfile(p) {
  const pr = p.profile;
  const female = pr.gender === 'f';
  return {
    gender: female ? 'f' : 'm',
    skin: COLORS.skin[pr.skin % COLORS.skin.length],
    outfit: COLORS.outfit[pr.outfit % COLORS.outfit.length],
    hair: COLORS.hair[pr.hair % COLORS.hair.length],
    moustache: !female,
    gamcha: female ? null : '#1f8c7e',
    dupatta: female ? '#f0c24a' : null,
    scale: 1,
  };
}

export class Player {
  constructor(game) {
    this.game = game;
    this.x = -610; this.z = -365; this.y = 0; this.vy = 0;
    this.heading = Math.PI * 0.92;     // body facing
    this.camYaw = Math.PI * 0.92;      // camera look yaw
    this.camPitch = 0.2;               // camera elevation
    this.mode = 'third';
    this.speed = 0; this.moving = 0;
    this.onGround = true;
    this.sitting = false;
    this.inside = false;
    this.roomOrigin = new THREE.Vector3(0, 320, 0);
    this.inVehicle = false;
    this.frozen = false;
    this.flyMode = false; // Purav Mode (creative fly) — set from main loop, Purav-name gated there
    this.stepAcc = 0;
    this.avatar = null;
    this.group = new THREE.Group();
    this.group.name = 'player';
  }

  attach(scene) { scene.add(this.group); }

  buildAvatar() {
    if (this.avatar) { this.group.remove(this.avatar.group); this.avatar = null; }
    const spec = lookFromProfile(this.game.profile);
    // reflect purchased clothing? (cosmetic: wearing a bought kurta just changes outfit colour already customisable)
    this.avatar = buildHumanoid(spec);
    this._shadowMesh = null;
    this.avatar.group.traverse((o) => { if (o.userData && o.userData.isShadow) this._shadowMesh = o; });
    this.group.add(this.avatar.group);
  }

  teleport(x, z, heading) {
    this.x = x; this.z = z; this.y = 0; this.vy = 0;
    if (heading != null) { this.heading = heading; this.camYaw = heading; }
    this.onGround = true;
    this.syncGroup();
  }

  syncGroup() {
    const o = this.inside ? this.roomOrigin : null;
    if (o) this.group.position.set(o.x + this.x, o.y + this.y, o.z + this.z);
    else this.group.position.set(this.x, this.y, this.z);
    this.group.rotation.y = this.heading;
  }

  /** Read saved world position into runtime. */
  loadFromProfile() {
    const w = this.game.profile.world;
    this.x = w.playerPos[0]; this.z = w.playerPos[1];
    this.heading = w.playerHeading != null ? w.playerHeading : Math.PI * 0.92;
    this.camYaw = this.heading; this.camPitch = 0.2;
    this.mode = w.cameraMode === 'first' ? 'first' : 'third';
    this.y = 0; this.vy = 0; this.sitting = false; this.inside = false;
    this.inVehicle = false;
    this.buildAvatar();
    // if the saved spot is somehow blocked (e.g. data changed), fall back to spawn
    if (this.game.geo.blocked(this.x, this.z, 0.38, true)) this.teleport(-610, -365, Math.PI * 0.92);
    this.syncGroup();
  }

  saveToProfile() {
    if (this.inside || this.inVehicle) return;
    const w = this.game.profile.world;
    w.playerPos = [+this.x.toFixed(2), +this.z.toFixed(2)];
    w.playerHeading = +this.heading.toFixed(3);
    w.cameraMode = this.mode;
  }

  toggleCamera() {
    this.mode = this.mode === 'third' ? 'first' : 'third';
    return this.mode;
  }

  standUp() {
    if (!this.sitting) return false;
    this.sitting = false;
    return true;
  }

  /**
   * On-foot update.
   * @param input {f, r, shift, jump}
   */
  update(dt, input, env) {
    const g = this.game;
    if (this.inVehicle || this.frozen) { this.moving = 0; this.avatar?.animate(dt, 0, { sitting: this.sitting }); return; }
    // ---- Purav Mode: creative fly (no gravity, no collision, Space up / Ctrl-C down, Shift boost) ----
    if (this.flyMode && !this.inside && !this.inVehicle) {
      let ix = input.r || 0, iz = input.f || 0;
      const il2 = Math.hypot(ix, iz);
      if (il2 > 1) { ix /= il2; iz /= il2; }
      const fx0 = Math.sin(this.camYaw), fz0 = Math.cos(this.camYaw);
      const rx0 = -fz0, rz0 = fx0;
      const mx0 = fx0 * iz + rx0 * ix, mz0 = fz0 * iz + rz0 * ix;
      const ml0 = Math.hypot(mx0, mz0);
      const moving0 = ml0 > 0.01;
      const spd = input.shift ? 92 : 27; // Purav Mode: fast enough to cross the whole Patna–Gaya corridor
      this.speed = damp(this.speed, moving0 ? spd : 0, 5, dt);
      if (moving0) {
        this.heading = dampAngle(this.heading, Math.atan2(mx0, mz0), 10, dt);
        this.x = clamp(this.x + (mx0 / (ml0 || 1)) * this.speed * dt, -16000, 10000);
        this.z = clamp(this.z + (mz0 / (ml0 || 1)) * this.speed * dt, -8000, 32000); // Purav Mode can fly the whole Patna–Gaya corridor
        g.profile.stats.distance = (g.profile.stats.distance || 0) + this.speed * dt;
      }
      const vyT = (input.jump ? 13 : 0) - (input.down ? 13 : 0);
      this._flyVy = damp(this._flyVy || 0, vyT, 8, dt);
      this.y = clamp(this.y + this._flyVy * dt, 0, 300);
      this.vy = 0; this.onGround = this.y <= 0;
      this.moving = damp(this.moving, moving0 ? 0.8 : 0, 10, dt);
      g.profile.energy = clamp(g.profile.energy + 2 * dt, 0, 100);
      if (this._shadowMesh) this._shadowMesh.visible = false; // no floating disc while flying
      this.avatar?.animate(dt, this.moving, { speed: 0.35, sitting: false });
      if (this.avatar && this.mode === 'first' && !g.cinematic) this.avatar.group.visible = false;
      else if (this.avatar) this.avatar.group.visible = true;
      this.syncGroup();
      return;
    }
    if (this.sitting) {
      this.moving = 0; this.speed = 0;
      if (input.jump || input.f || input.r) { this.sitting = false; g.toast(g.t('stoodUp'), ''); }
      this.avatar?.animate(dt, 0, { sitting: true });
      this.syncGroup();
      return;
    }
    // input vector in camera space
    let ix = input.r || 0, iz = input.f || 0;
    const il = Math.hypot(ix, iz);
    if (il > 1) { ix /= il; iz /= il; }
    const fx = Math.sin(this.camYaw), fz = Math.cos(this.camYaw);
    // right vector = (-cos yaw, sin yaw)
    const rx = -fz, rz = fx;
    let mx = fx * iz + rx * ix, mz = fz * iz + rz * ix;
    const ml = Math.hypot(mx, mz);
    const moving = ml > 0.01;
    const energy = g.profile.energy;
    const canSprint = input.shift && energy > 4 && moving;
    const brokenSlow = g.profile.flags && g.profile.flags.legBroken ? 0.45 : 1; // fractured leg: hobble until hospital treats it
    const targetSpeed = moving ? (canSprint ? SPRINT : WALK) * brokenSlow : 0;
    this.speed = damp(this.speed, targetSpeed, targetSpeed > this.speed ? 9 : 12, dt);
    if (moving) {
      const targetHeading = Math.atan2(mx, mz);
      this.heading = dampAngle(this.heading, targetHeading, 12, dt);
    }
    this.moving = damp(this.moving, moving ? clamp(this.speed / WALK, 0, 1.8) : 0, 10, dt);
    if (this.speed > 0.02 && moving) {
      const dx = (mx / (ml || 1)) * this.speed * dt, dz = (mz / (ml || 1)) * this.speed * dt;
      let nx = this.x + dx, nz = this.z + dz;
      if (this.inside) {
        [nx, nz] = g.interior.resolveMove(this.x, this.z, nx, nz, 0.3);
      } else {
        [nx, nz] = g.geo.slide(this.x, this.z, nx, nz, 0.36, true);
        if (g.vehicleSys && g.vehicleSys.resolvePlayer) [nx, nz] = g.vehicleSys.resolvePlayer(this.x, this.z, nx, nz, 0.36);
        if (g.npcs && g.npcs.resolvePlayer) [nx, nz] = g.npcs.resolvePlayer(nx, nz, 0.36);
        nx = clamp(nx, -6900, 9000); nz = clamp(nz, -5200, 5400);
      }
      const moved = Math.hypot(nx - this.x, nz - this.z);
      this.x = nx; this.z = nz;
      // footsteps + distance tracking
      this.stepAcc += moved;
      const stride = canSprint ? 2.15 : 1.55;
      if (this.stepAcc > stride) { this.stepAcc = 0; g.audio?.footstep(canSprint, this.inside); }
      if (!this.inside) g.profile.stats.distance = (g.profile.stats.distance || 0) + moved;
    }
    // sprint energy drain / regen
    if (canSprint && this.speed > 4.5) g.profile.energy = clamp(energy - 1.5 * dt, 0, 100);
    else g.profile.energy = clamp(energy + 0.65 * dt, 0, 100);
    // jump / gravity
    if (input.jump && this.onGround) { this.vy = JUMP_V; this.onGround = false; }
    if (!this.onGround || this.y > 0) {
      this.vy -= GRAVITY * dt;
      this.y += this.vy * dt;
      if (this.y <= 0) { this.y = 0; this.vy = 0; this.onGround = true; g.audio?.footstep(false, this.inside); }
    }
    if (this.avatar) this.avatar.animate(dt, this.moving, { speed: this.speed / WALK, sitting: false });
    if (this._shadowMesh) this._shadowMesh.visible = this.y < 1.5;
    if (this.avatar && this.mode === 'first' && !g.cinematic) this.avatar.group.visible = false;
    else if (this.avatar) this.avatar.group.visible = true;
    this.syncGroup();
  }

  updateCamera(dt, env) {
    const g = this.game, cam = g.camera;
    const o = this.inside ? this.roomOrigin : null;
    const px = (o ? o.x : 0) + this.x, py = (o ? o.y : 0) + this.y, pz = (o ? o.z : 0) + this.z;
    const shakeAmt = g.shake || 0;
    g.shake = Math.max(0, shakeAmt - dt * 2.2);
    const sx = shakeAmt > 0 ? (Math.random() - 0.5) * shakeAmt * 0.12 : 0, sy = shakeAmt > 0 ? (Math.random() - 0.5) * shakeAmt * 0.12 : 0;
    if (!this._camPos) { this._camPos = new THREE.Vector3(px, py + 3, pz + 5); this._camLook = new THREE.Vector3(px, py + 1.5, pz); }
    const cy = this.camYaw, pitch = this.camPitch;
    const fx = Math.sin(cy), fz = Math.cos(cy);
    if (this.mode === 'first') {
      const eyeY = py + 1.62 + (this.sitting ? -0.42 : 0);
      cam.position.set(px, eyeY, pz);
      const lp = -pitch;
      const lx = Math.sin(cy) * Math.cos(lp), ly = Math.sin(lp), lz = Math.cos(cy) * Math.cos(lp);
      cam.lookAt(px + lx, eyeY + ly, pz + lz);
      this._camPos.copy(cam.position);
      if (this.avatar) this.avatar.group.visible = false;
      return;
    }
    if (this.avatar) this.avatar.group.visible = !this.inVehicle;
    const ih = this.inside && g.interior ? g.interior.camHalf : null;
    const dist = this.inside ? ((g.interior && g.interior.camDist) || 3.9) : 5.4;
    const target = new THREE.Vector3(px, py + 1.55 + (this.sitting ? -0.35 : 0), pz);
    target.x += -fz * 0.35; target.z += fx * 0.35; // slight over-shoulder offset
    const cp = Math.cos(pitch), sp = Math.sin(pitch);
    let d = dist;
    const desired = new THREE.Vector3(target.x - fx * cp * d, target.y + sp * d, target.z - fz * cp * d);
    if (this.inside) {
      // keep camera inside room bounds (public halls are bigger than homes)
      const cxm = ih ? ih.x : 3.55, czm = ih ? ih.z : 3.25, cym = ih ? ih.y : 2.72;
      const lx = clamp(desired.x - o.x, -cxm, cxm), lz = clamp(desired.z - o.z, -czm, czm);
      const ly = clamp(desired.y - o.y, 0.35, cym);
      desired.set(o.x + lx, o.y + ly, o.z + lz);
    } else {
      // pull camera in when obstructed by buildings
      for (let i = 1; i <= 6; i++) {
        const t = i / 6;
        const qx = target.x + (desired.x - target.x) * t, qz = target.z + (desired.z - target.z) * t;
        if (g.geo.buildingAt(qx, qz, 0.45)) { d = Math.max(1.4, dist * (i - 1) / 6); break; }
      }
      desired.set(target.x - fx * cp * d, Math.max(0.55, target.y + sp * d), target.z - fz * cp * d);
    }
    const k = 1 - Math.exp(-14 * dt);
    this._camPos.lerp(desired, k);
    this._camLook.lerp(new THREE.Vector3(target.x + fx * 1.6, target.y + 0.15, target.z + fz * 1.6), k);
    cam.position.copy(this._camPos);
    cam.position.x += sx; cam.position.y += sy;
    cam.lookAt(this._camLook.x + sx, this._camLook.y + sy, this._camLook.z);
  }

  /** Menu / cinematic idle: cinematic handled separately; this keeps camera sane. */
  applyLook(dx, dy, sens = 0.0024) {
    this.camYaw -= dx * sens;
    this.camPitch = clamp(this.camPitch + dy * sens, -0.5, 1.05);
  }
}
