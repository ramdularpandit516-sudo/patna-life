// Weather system: seeded schedule per day (winter fog, monsoon rain), smooth transitions,
// GPU-friendly rain streaks around the camera, lightning flashes and rain puddles on roads.
import * as THREE from 'three';
import { makePuddleTexture } from '../world/textures.js';
import { clamp, makeRng, damp } from '../core/util.js';

export const WEATHER_STATES = {
  sunny:   { rain: 0,    fog: 0.03, cloud: 0.14, lightning: 0, wind: 0.2 },
  cloudy:  { rain: 0,    fog: 0.08, cloud: 0.72, lightning: 0, wind: 0.45 },
  fog:     { rain: 0,    fog: 0.82, cloud: 0.55, lightning: 0, wind: 0.1 },
  rain:    { rain: 0.42, fog: 0.2,  cloud: 0.9,  lightning: 0, wind: 0.7 },
  heavy:   { rain: 0.95, fog: 0.32, cloud: 1.0,  lightning: 0.15, wind: 1.0 },
  thunder: { rain: 0.85, fog: 0.25, cloud: 1.0,  lightning: 1, wind: 1.2 },
};

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export class WeatherSystem {
  constructor(game) {
    this.game = game;
    this.scene = game.scene;
    this.rng = makeRng(90210);
    this.cur = { id: 'sunny', rain: 0, fog: 0.03, cloud: 0.14, lightning: 0, wind: 0.2 };
    this.target = { ...WEATHER_STATES.sunny };
    this.targetId = 'sunny';
    this.lightning = 0;
    this.flashTimer = 0;
    this.nextEventAt = 0;   // game minutes
    this.nextFlash = 3;
    this.thunderAt = 0;
    this.wetness = 0;
    this.day = 0;
    this.rainStreaks = null;
    this.puddles = null;
    this._lastPuddleAt = { x: 1e9, z: 1e9 };
    this._tmp = new THREE.Vector3();
    this.onThunder = null;
  }

  /** Month index 0..11 derived from the in-game day so seasons vary through the year. */
  monthOf(day) { return ((Math.max(1, day) - 1) % 12); }

  init() {
    // ---- rain streaks (single LineSegments draw call) ----
    const N = 1500;
    const pos = new Float32Array(N * 6);
    const vel = new Float32Array(N);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    for (let i = 0; i < N; i++) {
      const x = (this.rng() - 0.5) * 46, y = this.rng() * 22, z = (this.rng() - 0.5) * 46;
      const len = 0.55 + this.rng() * 0.65;
      pos[i * 6] = x; pos[i * 6 + 1] = y; pos[i * 6 + 2] = z;
      pos[i * 6 + 3] = x + 0.04; pos[i * 6 + 4] = y - len; pos[i * 6 + 5] = z;
      vel[i] = 15 + this.rng() * 9;
    }
    const mat = new THREE.LineBasicMaterial({ color: 0xb9d3ee, transparent: true, opacity: 0, depthWrite: false, fog: false });
    this.rainStreaks = new THREE.LineSegments(geo, mat);
    this.rainStreaks.frustumCulled = false;
    this.rainStreaks.visible = false;
    this.rainStreaks.renderOrder = 5;
    this.scene.add(this.rainStreaks);
    this._rainN = N; this._rainVel = vel;

    // ---- puddles (instanced-ish group of merged planes) ----
    const pg = new THREE.Group();
    const pTex = makePuddleTexture();
    const pMat = new THREE.MeshBasicMaterial({ map: pTex, transparent: true, opacity: 0, depthWrite: false, color: 0x9fb4c8, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    this._puddleMat = pMat;
    const pGeo = new THREE.PlaneGeometry(1, 1); pGeo.rotateX(-Math.PI / 2);
    this._puddleGeo = pGeo;
    this.puddles = [];
    for (let i = 0; i < 16; i++) {
      const m = new THREE.Mesh(pGeo, pMat);
      m.visible = false; m.renderOrder = 2;
      pg.add(m); this.puddles.push({ mesh: m, x: 0, z: 0 });
    }
    this.scene.add(pg);
    this._puddleGroup = pg;
  }

  /** Pick a new target state from season + time of day. */
  pickNext(hour, day, forceId) {
    const r = this.rng;
    const month = this.monthOf(day);
    const winter = (month >= 10 || month <= 1);       // Nov–Feb
    const monsoon = (month >= 5 && month <= 8);       // Jun–Sep
    const summer = (month >= 2 && month <= 4);        // Mar–May
    const morning = hour >= 4.5 && hour <= 9;
    if (forceId && WEATHER_STATES[forceId]) { this.setWeather(forceId, true); return forceId; }
    const weights = { sunny: 5, cloudy: 2.4, fog: 0.5, rain: 1.2, heavy: 0.4, thunder: 0.25 };
    if (winter) { weights.sunny = 5.5; weights.cloudy = 2.2; weights.fog = morning ? 7 : 2.2; weights.rain = 0.6; weights.heavy = 0.1; weights.thunder = 0.05; }
    if (monsoon) { weights.sunny = 2.2; weights.cloudy = 2.8; weights.fog = 0.4; weights.rain = 4.2; weights.heavy = 2.2; weights.thunder = 1.3; }
    if (summer) { weights.sunny = 6.5; weights.cloudy = 1.5; weights.fog = morning ? 1.4 : 0.25; weights.rain = 0.7; weights.heavy = 0.25; weights.thunder = 0.2; }
    if (hour < 5 || hour > 21) { weights.sunny *= 0.7; weights.cloudy *= 1.1; weights.fog *= winter ? 0.6 : 0.2; }
    let total = 0; for (const k in weights) total += weights[k];
    let x = r() * total;
    let pick = 'sunny';
    for (const k in weights) { x -= weights[k]; if (x <= 0) { pick = k; break; } }
    this.setWeather(pick, false);
    return pick;
  }

  setWeather(id, immediate = false) {
    const st = WEATHER_STATES[id] || WEATHER_STATES.sunny;
    this.targetId = id;
    this.target = { ...st };
    if (immediate) { Object.assign(this.cur, st); this.cur.id = id; }
    this._pendingId = id;
  }

  /** Overwrite current weather from network/save (e.g. co-op host state or loaded profile). */
  forceState(id, rain, fog, cloud) {
    const st = WEATHER_STATES[id] || WEATHER_STATES.sunny;
    this.cur = { id, rain: rain != null ? rain : st.rain, fog: fog != null ? fog : st.fog, cloud: cloud != null ? cloud : st.cloud, lightning: st.lightning, wind: st.wind };
    this.target = { ...st }; this.targetId = id;
  }

  scheduleNext(minutesNow, hour, day) {
    const r = this.rng;
    const dur = 110 + r() * 170; // game minutes between weather changes (~2.5–5.5 real minutes)
    this.nextEventAt = minutesNow + dur;
  }

  /** Called when a new game day starts. */
  onNewDay(day, minutesNow, hour) {
    this.rng = makeRng(90210 + day * 131 + 7);
    this.day = day;
    this.pickNext(hour, day);
    this.scheduleNext(minutesNow, hour, day);
  }

  updateWeatherState(dt, minutesNow, hour, day) {
    if (this.day !== day) { this.day = day; this.scheduleNext(minutesNow, hour, day); }
    // deterministic transitions
    if (minutesNow >= this.nextEventAt || (!this._scheduled && minutesNow > 0)) {
      this._scheduled = true;
      const curId = this.targetId;
      let tries = 0, next = curId;
      while (tries++ < 4) { this.pickNext(hour, day); next = this.targetId; if (next !== curId) break; }
      this.scheduleNext(minutesNow, hour, day);
    }
    const t = this.target, c = this.cur;
    const kr = 0.16, kf = 0.075, kc = 0.12;
    c.rain = damp(c.rain, t.rain, kr, dt);
    c.fog = damp(c.fog, t.fog, kf, dt);
    c.cloud = damp(c.cloud, t.cloud, kc, dt);
    c.wind = damp(c.wind, t.wind, 0.3, dt);
    c.lightning = t.lightning;
    c.id = this.targetId;
    if (c.rain < 0.01) c.rain = 0;
    this.wetness = clamp(this.wetness + (c.rain > 0.05 ? c.rain * dt * 0.05 : -dt * 0.012), 0, 1);

    // lightning strikes during thunderstorms
    this.lightning = Math.max(0, this.lightning - dt * 4.2);
    if (t.lightning > 0) {
      this.nextFlash -= dt;
      if (this.nextFlash <= 0) {
        this.nextFlash = 3.5 + this.rng() * 7;
        this.lightning = 1;
        this._flashSeq = 2 + Math.floor(this.rng() * 2);
        if (this.onThunder) this.onThunder();
      }
      if (this._flashSeq > 0 && this.lightning < 0.45) {
        // secondary flicker
        this.lightning = 0.7; this._flashSeq -= 1;
      }
    }
  }

  update(dt, camera, minutesNow, hour, day) {
    this.updateWeatherState(dt, minutesNow, hour, day);
    const c = this.cur;
    // ---- rain streaks follow camera ----
    const rs = this.rainStreaks;
    if (rs) {
      const vis = c.rain > 0.03;
      rs.visible = vis;
      if (vis) {
        const p = camera.position;
        const arr = rs.geometry.attributes.position.array;
        const N = this._rainN;
        // keep the emitter volume centred slightly ahead of the camera
        const fwd = this._tmp; camera.getWorldDirection(fwd);
        const cx = p.x + fwd.x * 9, cz = p.z + fwd.z * 9, cy = p.y + 5;
        const windX = 1.6 + c.wind * 3.2;
        for (let i = 0; i < N; i++) {
          const o = i * 6;
          let x = arr[o], y = arr[o + 1], z = arr[o + 2];
          const len = arr[o + 1] - arr[o + 4];
          y -= this._rainVel[i] * dt;
          x += windX * dt;
          if (y < cy - 9) {
            x = cx + (Math.random() - 0.5) * 46; z = cz + (Math.random() - 0.5) * 46; y = cy + 9 + Math.random() * 6;
          }
          if (Math.abs(x - cx) > 26) x = cx + (Math.random() - 0.5) * 44;
          if (Math.abs(z - cz) > 26) z = cz + (Math.random() - 0.5) * 44;
          arr[o] = x; arr[o + 1] = y; arr[o + 2] = z;
          arr[o + 3] = x + windX * 0.045; arr[o + 4] = y - len; arr[o + 5] = z;
        }
        rs.geometry.attributes.position.needsUpdate = true;
        rs.material.opacity = clamp(c.rain * 0.62, 0, 0.62);
      }
    }
    // ---- puddles near the player after / during rain ----
    const showPuddles = this.wetness > 0.12 && c.rain < 0.6;
    const moveDist = Math.hypot(camera.position.x - this._lastPuddleAt.x, camera.position.z - this._lastPuddleAt.z);
    if (moveDist > 22 && this.puddles) {
      this._lastPuddleAt.x = camera.position.x; this._lastPuddleAt.z = camera.position.z;
      const geoIdx = this.game.geo;
      let placed = 0;
      for (const pd of this.puddles) {
        pd.mesh.visible = false;
      }
      for (let tries = 0; tries < 70 && placed < this.puddles.length; tries++) {
        const ang = this.rng() * Math.PI * 2, dist = 4 + this.rng() * 36;
        const x = camera.position.x + Math.cos(ang) * dist, z = camera.position.z + Math.sin(ang) * dist;
        if (geoIdx.buildingAt(x, z, 0.5) || geoIdx.waterAt(x, z, 0.5)) continue;
        const pd = this.puddles[placed++];
        pd.x = x; pd.z = z;
        pd.mesh.position.set(x, 0.19, z);
        const sx = 1.6 + this.rng() * 2.6, sz = 1.1 + this.rng() * 1.8;
        pd.mesh.scale.set(sx, 1, sz);
        pd.mesh.rotation.y = this.rng() * Math.PI;
        pd.mesh.visible = showPuddles;
      }
    }
    if (this.puddles) for (const pd of this.puddles) if (pd.mesh.visible !== showPuddles) pd.mesh.visible = showPuddles;
    if (this._puddleMat) this._puddleMat.opacity = clamp((this.wetness - 0.1) * 0.55, 0, 0.5) * (1 - c.rain * 0.7);
  }

  /** Weather for save file / network. */
  serialize() { return { id: this.targetId, nextAt: Math.round(this.nextEventAt), wetness: +this.wetness.toFixed(2) }; }
  applySaved(s) {
    if (!s) return;
    this.setWeather(s.id || 'sunny', true);
    if (typeof s.nextAt === 'number') this.nextEventAt = s.nextAt;
    if (typeof s.wetness === 'number') this.wetness = s.wetness;
  }

  /** Weather object consumed by updateSky / world.update. */
  env() { return { rain: this.cur.rain, fog: this.cur.fog, cloud: this.cur.cloud, lightning: this.lightning }; }
  labelKey() { return 'cat' + (this.cur.id.charAt(0).toUpperCase() + this.cur.id.slice(1)); }
  monthName(day) { return MONTH_NAMES[this.monthOf(day)]; }
}
