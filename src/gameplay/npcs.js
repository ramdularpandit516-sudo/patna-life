// Named Patna personalities + ambient crowd with daily schedules, wander AI and dialogue hooks.
import * as THREE from 'three';
import { NPCS, AMBIENT_ANCHORS, AMBIENT_NAMES, AMBIENT_LINES, COLORS } from '../core/content.js';
import { buildHumanoid, buildStaticHumanoid, makeLabelSprite, DEFAULT_LOOK } from './avatar.js';
import { isOpen } from '../core/state.js';
import { dampAngle, hash1, makeRng, lerp } from '../core/util.js';

const SKINS = ['#9a6742', '#b07a52', '#c79168', '#8a5a38', '#d3a27c'];
const OUTFITS_M = ['#3d7f8f', '#b5563c', '#4f7f4f', '#7a5a9a', '#c79a35', '#5b6f8a', '#d8d2c2', '#8b4a3d', '#2f5d7c'];
const OUTFITS_F = ['#c8433f', '#d98a2b', '#2f8f83', '#7b4fa0', '#d65a8a', '#3d6fb4', '#e0b13a', '#4f8a4f'];
const HAIRS = COLORS.hair;

function specFor(npc, seed) {
  const h = (k) => hash1(seed * 13.77 + k * 7.31);
  return {
    gender: npc.gender === 'f' ? 'f' : 'm',
    skin: SKINS[Math.floor(h(1) * SKINS.length)],
    outfit: npc.outfit || (npc.gender === 'f' ? OUTFITS_F : OUTFITS_M)[Math.floor(h(2) * (npc.gender === 'f' ? OUTFITS_F.length : OUTFITS_M.length))],
    hair: HAIRS[Math.floor(h(3) * HAIRS.length)],
    turban: npc.turban || null,
    coat: !!npc.coat,
    cap: npc.uniform ? '#3f4a35' : null,
    moustache: npc.gender !== 'f' && (npc.age || 35) > 34 && h(4) < 0.75,
    beard: npc.gender !== 'f' && h(5) < 0.2,
    bag: ['delivery', 'student', 'shop_assistant'].includes(npc.job) ? '#6b4a2f' : null,
    scale: npc.id === 'baba' ? 0.96 : 1,
  };
}

export class NPCSystem {
  constructor(game) {
    this.game = game;
    this.scene = game.scene;
    this.root = new THREE.Group();
    this.root.name = 'npcs';
    this.scene.add(this.root);
    this.named = [];
    this.ambient = [];
    this.rng = makeRng(4242);
    this.time = 0;
    this.labelSprite = null;
    this.labelKey = '';
    this.ambientLabel = null;
    this.nearestAmbientNpc = null;
  }

  init() {
    // ---------------- named NPCs ----------------
    let idx = 0;
    for (const def of NPCS) {
      idx++;
      const spec = specFor(def, idx);
      const avatar = buildHumanoid(spec);
      avatar.group.position.set(def.pos[0], 0, def.pos[1]);
      avatar.group.rotation.y = def.heading || 0;
      this.root.add(avatar.group);
      const npc = {
        def, id: def.id, x: def.pos[0], z: def.pos[1], heading: def.heading || 0,
        avatar, visible: true, wave: 0, baseHeading: def.heading || 0, seed: idx,
      };
      this.named.push(npc);
    }
    this.refreshLabels();

    // ---------------- ambient crowd ----------------
    let nameIdx = 0;
    for (const anchor of AMBIENT_ANCHORS) {
      for (let i = 0; i < anchor.count; i++) {
        const r = this.rng;
        const nm = AMBIENT_NAMES[(nameIdx++) % AMBIENT_NAMES.length];
        const role = anchor.roles[i % anchor.roles.length];
        const female = r() < 0.42;
        const spec = {
          gender: female ? 'f' : 'm',
          skin: SKINS[Math.floor(r() * SKINS.length)],
          outfit: (female ? OUTFITS_F : OUTFITS_M)[Math.floor(r() * (female ? OUTFITS_F.length : OUTFITS_M.length))],
          hair: HAIRS[Math.floor(r() * HAIRS.length)],
          bag: r() < 0.25 ? '#6b4a2f' : null,
          scale: /kid|student|school/i.test(role) && r() < 0.6 ? 0.78 : 0.94 + r() * 0.1,
          cap: /school/i.test(role) ? '#e8e4d8' : null,
        };
        const pos = this.game.geo.randomOpenNear(anchor.pos[0], anchor.pos[1], anchor.radius * 0.85, r, 60, true) || anchor.pos;
        const fig = buildStaticHumanoid(spec);
        fig.group.position.set(pos[0], 0, pos[1]);
        fig.group.rotation.y = r() * 6.28;
        this.root.add(fig.group);
        this.ambient.push({
          id: 'amb' + this.ambient.length, name: nm, role, anchor, fig,
          x: pos[0], z: pos[1], heading: r() * 6.28, tx: pos[0], tz: pos[1],
          speed: 0.95 + r() * 0.65, state: 'idle', timer: r() * 4,
          visible: false, line: AMBIENT_LINES[Math.floor(r() * AMBIENT_LINES.length)], seed: this.ambient.length + 1, scale: spec.scale,
        });
      }
    }
    // shared label sprite for the closest ambient person
    this.ambientLabel = makeLabelSprite('', { scale: 0.85 });
    this.ambientLabel.visible = false;
    this.root.add(this.ambientLabel);
  }

  refreshLabels() {
    const g = this.game, lang = g.lang || 'en';
    const { L } = g.i18n;
    for (const npc of this.named) {
      if (npc.label) npc.avatar.group.remove(npc.label);
      const name = L(npc.def.name);
      npc.label = makeLabelSprite(name, { role: L(npc.def.role), scale: 0.92 });
      npc.label.position.set(0, 2.32, 0);
      npc.avatar.group.add(npc.label);
    }
    this.labelKey = lang;
    this.labelKeyAmb = '';
  }

  /** NPCs currently at work (visible) for this hour. */
  isNamedActive(npc, minutes) { return isOpen(npc.def.hours, minutes); }

  namedInteractables(minutes) {
    const out = [];
    for (const npc of this.named) {
      if (!this.isNamedActive(npc, minutes)) continue;
      out.push({
        kind: 'npc', id: 'npc:' + npc.id, x: npc.x, z: npc.z, radius: 3.1,
        label: npc.def.name, sub: 'talk', action: () => this.game.talkToNpc(npc.id),
      });
    }
    return out;
  }

  nearestAmbient(x, z, maxD = 2.9) {
    let best = null, bd = maxD;
    for (const a of this.ambient) {
      if (!a.visible) continue;
      const d = Math.hypot(a.x - x, a.z - z);
      if (d < bd) { bd = d; best = a; }
    }
    return best;
  }

  /** Push the on-foot player out of visible named/ambient NPCs. Returns [x, z]. */
  resolvePlayer(nx, nz, pr = 0.36) {
    for (let pass = 0; pass < 2; pass++) {
      let moved = false;
      const test = (x, z, r) => {
        const dx = nx - x, dz = nz - z, d = Math.hypot(dx, dz), R = r + pr;
        if (d < R) { const k = (R - d + 0.002) / (d || 0.001); nx += dx * k; nz += dz * k; moved = true; }
      };
      for (const n of this.named) {
        if (!n.visible) continue;
        if (Math.abs(n.x - nx) > 1.6 || Math.abs(n.z - nz) > 1.6) continue;
        test(n.x, n.z, 0.38);
      }
      for (const a of this.ambient) {
        if (!a.visible) continue;
        if (Math.abs(a.x - nx) > 1.6 || Math.abs(a.z - nz) > 1.6) continue;
        test(a.x, a.z, 0.34);
      }
      if (!moved) break;
    }
    return [nx, nz];
  }

  onHorn(x, z) {
    // nearby ambient people pause and turn toward the sound briefly
    for (const a of this.ambient) {
      if (!a.visible) continue;
      const dx = x - a.x, dz = z - a.z; const d = Math.hypot(dx, dz);
      if (d < 16) { a.heading = Math.atan2(dx, dz); a.timer = Math.max(a.timer, 1.2); }
    }
  }

  update(dt, env, minutes, playerPos, paused = false) {
    this.time += dt;
    const t = this.time;
    const hour = minutes / 60;
    const rain = env.rain || 0;
    const lang = this.game.lang || 'en';
    if (lang !== this.labelKey) this.refreshLabels();

    // ---- named NPCs ----
    // (on-foot player is pushed out of visible NPCs in NPCSystem.resolvePlayer)
    for (const npc of this.named) {
      const active = this.isNamedActive(npc, minutes);
      npc.avatar.group.visible = active;
      npc.visible = active;
      if (!active) continue;
      // small idle life: look at player when close, otherwise face base heading
      const dx = playerPos.x - npc.x, dz = playerPos.z - npc.z;
      const dist = Math.hypot(dx, dz);
      let target = npc.baseHeading;
      if (dist < 6.5) target = Math.atan2(dx, dz);
      npc.heading = dampAngle(npc.heading, target, dist < 6.5 ? 4 : 1.2, dt);
      npc.avatar.group.rotation.y = npc.heading;
      // periodic friendly gesture (arm wave) if player very close
      const wave = dist < 3.4 && Math.sin(t * 0.55 + npc.seed * 1.7) > 0.86;
      npc.avatar.animate(dt, 0, { wave, time: t + npc.seed });
      // shelter under stall canopy at night looks same; keep visible
      if (npc.label) npc.label.visible = dist < 26;
    }

    // ---- ambient crowd ----
    let nearest = null, nearestD = 8.5;
    let visibleCount = 0;
    for (const a of this.ambient) {
      const inHours = isOpen(a.anchor.hours, minutes);
      // people thin out in heavy rain (except a few with umbrellas / purpose)
      const sheltered = rain > 0.55 && !/worker|delivery|nurse|attendant|sepolice|volunteer/i.test(a.role) && hash1(a.seed * 3.1) < rain * 0.85;
      const show = inHours && !sheltered;
      if (a.visible !== show) { a.visible = show; a.fig.group.visible = show; }
      if (!show) continue;
      visibleCount++;
      // give way to the player (don't stand inside the player)
      const pdx = playerPos.x - a.x, pdz = playerPos.z - a.z;
      const pd = Math.hypot(pdx, pdz);
      if (pd < 1.3 && pd > 0.001 && !paused) {
        // gentle separation
        const push = (1.3 - pd);
        const nx = a.x - (pdx / pd) * push, nz = a.z - (pdz / pd) * push;
        if (!this.game.geo.blocked(nx, nz, 0.3, true)) { a.x = nx; a.z = nz; }
      }
      if (!paused) {
        a.timer -= dt;
        if (a.state === 'idle') {
          if (a.timer <= 0) {
            const tgt = this.game.geo.randomOpenNear(a.anchor.pos[0], a.anchor.pos[1], a.anchor.radius * 0.9, this.rng, 18, true);
            if (tgt) { a.tx = tgt[0]; a.tz = tgt[1]; a.state = 'walk'; a.timer = 22; }
            else a.timer = 1.5 + this.rng() * 2;
          }
        } else {
          const dx = a.tx - a.x, dz = a.tz - a.z; const d = Math.hypot(dx, dz);
          if (d < 0.5 || a.timer <= 0) { a.state = 'idle'; a.timer = 1.5 + this.rng() * 5; }
          else {
            const sp = a.speed * (rain > 0.3 ? 1.35 : 1);
            const nx = a.x + (dx / d) * sp * dt, nz = a.z + (dz / d) * sp * dt;
            if (this.game.geo.blocked(nx, nz, 0.32, true)) { a.state = 'idle'; a.timer = 0.6 + this.rng() * 1.6; }
            else { a.x = nx; a.z = nz; a.heading = dampAngle(a.heading, Math.atan2(dx, dz), 7, dt); }
          }
        }
      }
      const moving = a.state === 'walk';
      a.fig.group.position.set(a.x, 0, a.z);
      a.fig.group.rotation.y = a.heading;
      a.fig.group.position.y = moving ? Math.abs(Math.sin(t * 5.2 + a.seed)) * 0.035 : 0;
      a.fig.group.rotation.z = moving ? Math.sin(t * 5.2 + a.seed) * 0.025 : 0;
      if (pd < nearestD) { nearestD = pd; nearest = a; }
    }
    this.nearestAmbientNpc = nearest;
    this._ambientVisibleCache = visibleCount;
    // shared ambient label
    if (nearest && nearestD < 7.5) {
      const key = nearest.id + '|' + lang;
      if (this.labelKeyAmb !== key) {
        if (this.ambientLabel) this.root.remove(this.ambientLabel);
        const nm = Array.isArray(nearest.name) ? (lang === 'hi' ? nearest.name[1] : nearest.name[0]) : nearest.name;
        this.ambientLabel = makeLabelSprite(nm, { role: nearest.role, scale: 0.8, color: 'rgba(120,220,205,0.8)' });
        this.root.add(this.ambientLabel);
        this.labelKeyAmb = key;
      }
      this.ambientLabel.position.set(nearest.x, 2.12 * (nearest.scale || 1) + 0.25, nearest.z);
      this.ambientLabel.visible = true;
      this.ambientLabel.material.opacity = Math.min(1, (7.5 - nearestD) / 1.5);
    } else if (this.ambientLabel) {
      this.ambientLabel.visible = false;
    }
    this._visibleAmbient = visibleCount;
  }
}
