// Patna Life – The Real Bihar. Entry point: builds the real OSM Patna world and wires all systems.
import * as THREE from 'three';
import data from './data/patna.json';
import { t, L, setLang as setI18nLang, fmtMoney, formatHourRange } from './core/i18n.js';
import {
  WORLD, SHOPS, PROPERTIES, PROPERTY_BY_ID, NPCS, NPC_BY_ID, JOBS, JOB_BY_ID, LANDMARKS, LANDMARK_BY_ID,
  ITEMS, AMBIENT_LINES, VEHICLE_SPECS, COLORS, DECOR,
} from './core/content.js';
import {
  createProfile, loadSavedProfile, saveProfile, clearSavedProfile, loadSettings, saveSettings,
  applyAction as applyStateAction, addSeenLandmark, propertyAccess, isOpen, DAY_REAL_SECONDS,
} from './core/state.js';
import { clamp, formatClock, esc } from './core/util.js';
import { GeoIndex, locate, formatLL } from './world/geo.js';
import { buildWorld } from './world/world.js';
import { createSky, updateSky } from './world/sky.js';
import { Player } from './gameplay/player.js';
import { VehicleSystem } from './gameplay/vehicles.js';
import { InteriorSystem } from './gameplay/interior.js';
import { NPCSystem } from './gameplay/npcs.js';
import { JobSystem } from './gameplay/jobs.js';
import { LifeSystem } from './gameplay/life.js';
import { storyState } from './core/lifecontent.js';
import { WeatherSystem } from './gameplay/weather.js';
import { AudioSys } from './gameplay/audio.js';
import { buildHumanoid, makeLabelSprite } from './gameplay/avatar.js';
import { CoopSystem, makeRoomCode, normalizeRoomCode } from './net/coop.js';
import { UI } from './ui/ui.js';

const MIN_PER_SEC = 1440 / DAY_REAL_SECONDS; // 1 in-game minute per 1.25 real seconds

function T(key, fallback) {
  const s = t(key);
  return s === key ? (fallback != null ? fallback : key) : s;
}

const REASON_TEXT = {
  not_for_sale: ['Not sold here', 'यहाँ नहीं बिकता'], not_buying: ['This shop does not buy that', 'यह दुकान यह नहीं खरीदती'],
  none_in_bag: ['Nothing in your bag', 'बैग में कुछ नहीं है'], cannot_use: ['You cannot use that', 'इसका इस्तेमाल नहीं हो सकता'],
  already_owned: ['Already owned', 'पहले से है'], not_owned: ['Not owned', 'आपका नहीं है'], no_access: ['No access', 'पहुँच नहीं'],
  shift_active: ['Finish or end your current shift first', 'पहले चालू शिफ्ट खत्म करो'], unknown_job: ['Unknown job', 'अनजान काम'],
  closed: ['Closed right now', 'अभी बंद है'], no_shift: ['No active shift', 'कोई शिफ्ट चालू नहीं'], too_fast: ['Too fast — take your time', 'थोड़ा धीरज रखो'],
  unknown_action: ['Not available', 'अभी उपलब्ध नहीं'], bad_action: ['Not available', 'अभी उपलब्ध नहीं'], shift_active_msg: ['Shift active', 'शिफ्ट चालू है'],
};

const PEER_COLORS = ['#7ad9ff', '#ffb86b', '#9df08a', '#ff9bcb', '#c9a7ff', '#ffe27a'];

// Recorded Gemini TTS clips that exist on disk (media/voice/). Add an id here when
// tools/tts_voices.py generates it successfully; everyone else uses browser Hindi TTS.
const VOICE_CLIPS = new Set(['ramu', 'litti_bhaiya', 'grocery_bhai']);

// Hinglish voice lines per character (browser TTS fallback when a recorded clip is missing)
const VOICE_LINES = {
  ramu: 'Arre aao beta, baitho! Cutting chai banata hoon, adrak wala. Patna aake chai nahi piya to kya piya!',
  litti_bhaiya: 'Litti chokha khaoge? Garam litti, baingan chokha aur nimbu! Ek plate mein pet bhar jayega!',
  grocery_bhai: 'Kaun si cheez chahiye bhaiya? Atta, dal, sab milega. Udhaar khata mein likh deta hoon.',
  medical_didi: 'Namaste! Dawai time par lena, aur neend poori karna. Sehat ka dhyan rakho.',
  fashion_didi: 'Aaiye aaiye, naya saree collection aaya hai! Shaadi ke liye? Ye wala dekho, rang to dekho!',
  electronics_bhaiya: 'Mobile lena hai? Naya model, full warranty ke saath. Daam bilkul sahi lagaunga!',
  showroom_ji: 'Namaste ji, showroom mein swagat hai. Kaunsi gaadi dekhni hai aapko? Test drive bhi milegi.',
  property_ji: 'Dekho beta, Patna mein zameen kabhi ghaate mein nahi jaati. Kankarbagh mein ek plot dikhata hoon.',
  auto_bhai: 'Bhaiya, baith jao! Meter se chalenge, dhoka nahi. Kahan jaana hai? Junction? Boring Road?',
  mechanic_bhai: 'Gaadi band ho gayi? Leke aao, abhi theek kar dunga. Plug, tyre, sab dekhta hoon!',
  doctor_madam: 'Namaste. Ghabrao mat, ilaaj ho jayega. Paani khoob piyo, aur check-up ke liye time par aana.',
  professor: 'Padhai hi jeevan hai beta. Patna College ke darwaze sabke liye khule hain, bas mehnat chahiye.',
  teacher_madam: 'Bahut achha, shabash! Padho likho aage badho, yahi Maa Saraswati ka aashirwad hai.',
  thana_incharge: 'Ruko! Kaun ho tum? Sheher mein kanoon ka raj hai. Galat kaam kiya to FIR pakka hogi!',
  baba: 'Jai Ganga maiya... subah ki hawa, shaam ki aarti. Zindagi yahin behti hai beta.',
  sardar: 'Waheguru ji ka khalsa! Langar mein prasad lo, koi bhookha nahi soyega yahan.',
  hr_neha: 'Hello, welcome to Patna Techworks. Confidence rakho, interview ho jayega.',
  maa: 'Beta, haath dho ke kha lo. Ghar ka khana kha ke dekho, sehat kitni achhi rahegi!',
  papa: 'Kaam dhyan se karo beta. Paisa zaroori hai, magar imaandari sabse badi hai.',
  announce: 'Yatriyon dhyan dein. Patna Junction se chalne wali train platform par aa gayi hai.',
  police: 'Ruko! Police! Ruk jao warna pakde jaoge!',
  amb1: 'Kya haal hai bhai? Maidan mein cricket ho raha hai, chalke dekhein?',
  amb2: 'Haha, ye Patna ki hawa hi alag hai! Shaam ko Marine Drive chalte hain.',
  amb3: 'Arre beta, subah ki sair sehat ke liye sabse achhi. Roz aaya karo maidan.',
  amb4: 'Exam ki tension hai yaar... par chai pee lo, dimaag khul jayega!',
};

class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.state = 'boot';
    this.lang = 'en';
    this.settings = loadSettings();
    this.lang = this.settings.lang === 'hi' ? 'hi' : 'en';
    setI18nLang(this.lang);
    this.savedProfile = loadSavedProfile();
    this.profile = null;
    this._menuClock = { minutes: 17 * 60 + 12, day: 1 };
    this.clock = this._menuClock;
    this.data = data;
    this.i18n = { t, L, fmtMoney };
    this.input = { keys: Object.create(null), pointerLocked: false };
    this.guide = null;
    this.chatLog = [];
    this.hud = { locName: '', roadName: '', coords: '', landmarkId: null };
    this.promptInfo = null;
    this.vehicleHud = null;
    this.fps = 60;
    this.shake = 0;
    this.cinematic = false;
    this.env = { nightFactor: 0, rain: 0, fogAmt: 0, cloud: 0.15 };
    this.renderQuality = { graphics: 'low', drawDistance: 600, traffic: 12, maxDpr: 1, shadows: false };
    this.current = null;
    this._coopDirty = false;
    this._peerAvatars = new Map();
    this._coopRefreshAt = 0;
    this._lastSaveAt = 0;
    this._locT = 0;
    this._fpsAcc = 0; this._fpsN = 0; this._fpsT = 0;
    this._menuT = 0;
    this._lastFrame = 0;
    this._interactCd = 0;
    this._errors = [];
    this._focus = new THREE.Vector3();
    this._tmpV = new THREE.Vector3();
    this._tmpV2 = new THREE.Vector3();
    this._lastPos = { x: 0, z: 0 };
    this._buildInput();
  }

  // ====================================================================== boot
  async boot() {
    const step = (pct, text) => {
      const f = document.getElementById('loading-fill'); if (f) f.style.width = pct + '%';
      const s = document.getElementById('loading-step'); if (s && text) s.textContent = text;
    };
    const tick = () => new Promise((res) => requestAnimationFrame(() => setTimeout(res, 0)));
    try {
      step(8, T('loadingWorld'));
      await tick();

      // ---------- renderer
      const renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: false, alpha: false, stencil: false, powerPreference: 'high-performance' });
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.0;
      renderer.shadowMap.enabled = false;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      this.renderer = renderer;
      this.camera = new THREE.PerspectiveCamera(62, window.innerWidth / Math.max(1, window.innerHeight), 0.15, 1600);
      this.camera.position.set(-1240, 40, -760);
      this.scene = new THREE.Scene();
      step(16);
      await tick();

      // ---------- geometry index
      const geo = this.geo = new GeoIndex(data, { skipHeroZones: (await import('./world/heroes.js')).HERO_ZONES });
      step(28, this.lang === 'hi' ? 'असली सड़कें और इमारतें जोड़ी जा रही हैं…' : 'Placing real roads and buildings…');
      await tick();

      // ---------- world
      this.world = buildWorld(this.scene, data, geo, {});
      this.miniRoadWays = geo.roadWays.filter((w) => w.len > 6);
      step(64, this.lang === 'hi' ? 'लैंडमार्क और आसमान बन रहे हैं…' : 'Raising landmarks and sky…');
      await tick();

      this.sky = createSky(this.scene);
      this.sky.sun.shadow.mapSize.set(1024, 1024);
      const cam = this.sky.sun.shadow.camera;
      cam.left = -70; cam.right = 70; cam.top = 70; cam.bottom = -70; cam.near = 10; cam.far = 320; cam.updateProjectionMatrix();
      step(72);
      await tick();

      // ---------- systems
      this.player = new Player(this);
      this.player.attach(this.scene);
      this.player.group.visible = false;
      this.vehicleSys = new VehicleSystem(this);
      this.vehicleSys.init();
      this.interior = new InteriorSystem(this);
      this.life = new LifeSystem(this);
      this.weather = new WeatherSystem(this);
      this.weather.init();
      this.weather.forceState('sunny');
      this.npcs = new NPCSystem(this);
      this.npcs.init();
      this.jobs = new JobSystem(this);
      this.jobs.init();
      this.audio = new AudioSys(this);
      this.weather.onThunder = () => this.audio.thunder();
      step(86, this.lang === 'hi' ? 'सिस्टम तैयार हो रहे हैं…' : 'Wiring systems…');
      await tick();

      this.coop = new CoopSystem(this, {
        onStatus: (s, d) => this._coopOnStatus(s, d),
        onPeers: () => { this._coopDirty = true; },
        onChat: (m) => this._coopOnChat(m),
        onState: (st) => this._coopOnState(st),
        onGift: (from, amount, fromId) => this._coopOnGift(from, amount, fromId),
        onSleepRequest: (fromId, name) => this._coopOnSleepRequest(fromId, name),
        onHostChanged: () => this._coopOnHostChanged(),
        onRoomWake: (notes) => this._coopOnRoomWake(notes),
      });
      this.chatLog = [];

      this.ui = new UI(this, document.getElementById('ui'));
      this.audio.setVolume(this.settings.volume);
      this.applySettings();
      window.addEventListener('resize', () => this._resize());
      step(96);
      await tick();

      // URL flags
      try {
        const q = new URLSearchParams(location.search);
        if (q.get('gfx')) { this.settings.graphics = q.get('gfx'); }
        if (q.get('scale')) { this.settings.renderScale = clamp(Number(q.get('scale')) || 1, 0.5, 1.5); }
        if (q.get('debug')) document.body.classList.add('debug');
      } catch { /* ignore */ }
      this.applySettings();

      step(100, T('loadingReady'));
      await tick();
      const ld = document.getElementById('loading');
      if (ld) { ld.classList.add('done'); setTimeout(() => { try { ld.style.display = 'none'; } catch { /* ignore */ } }, 700); }

      this.state = 'menu';
      this.ui.showMenu();
      this._lastFrame = performance.now();
      requestAnimationFrame(() => this._loop());
      window.__patnaReady = true;
    } catch (err) {
      this._fatal(err);
    }
  }

  _fatal(err) {
    console.error('[Patna Life] boot failed', err);
    this._errors.push(String(err && err.stack || err));
    const s = document.getElementById('loading-step');
    if (s) s.textContent = 'Could not start: ' + (err && err.message ? err.message : err);
    const ld = document.getElementById('loading');
    if (ld) ld.classList.remove('done');
    window.__patnaError = String(err && err.stack || err);
  }

  // ====================================================================== settings / resize
  _autoGfx() {
    try {
      const mem = navigator.deviceMemory || 4;
      const cores = navigator.hardwareConcurrency || 4;
      const mobile = /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent || '');
      if (mobile || cores <= 4 || mem < 8) return 'low';
      return 'medium';
    } catch { return 'low'; }
  }

  applySettings() {
    const s = this.settings;
    const q = this.renderQuality;
    const gfx = s.graphics || 'auto';
    q.graphics = gfx === 'auto' ? this._autoGfx() : gfx;
    if (q.graphics === 'low') { q.drawDistance = 560; q.traffic = 12; q.maxDpr = 1.0; q.shadows = false; }
    else if (q.graphics === 'medium') { q.drawDistance = 820; q.traffic = 24; q.maxDpr = 1.25; q.shadows = !!s.shadows; }
    else { q.drawDistance = 1180; q.traffic = 40; q.maxDpr = 1.5; q.shadows = !!s.shadows; }
    if (this.renderer) {
      this.renderer.shadowMap.enabled = !!q.shadows;
      this.renderer.shadowMap.needsUpdate = true;
    }
    if (this.sky) {
      this.sky.sun.castShadow = !!q.shadows;
      this.sky.dome.material.uniforms ? null : null;
    }
    if (this.scene) {
      // nothing global to toggle; fog handled per frame
    }
    if (this.audio) this.audio.setVolume(Number.isFinite(Number(s.volume)) ? Number(s.volume) : 0.65);
    if (this.vehicleSys && this.vehicleSys.trafficWays.length) this.vehicleSys.setTrafficCount(q.traffic);
    this._resize();
  }

  saveSettingsSafe() {
    try { saveSettings(this.settings); } catch { /* ignore */ }
  }

  _resize() {
    if (!this.renderer || !this.camera) return;
    const w = Math.max(320, window.innerWidth), h = Math.max(240, window.innerHeight);
    const dpr = window.devicePixelRatio || 1;
    const q = this.renderQuality || { maxDpr: 1 };
    const scale = clamp(Number(this.settings.renderScale) || 1, 0.5, 1.6);
    const pr = clamp(Math.min(dpr, q.maxDpr || 1) * scale, 0.5, 2);
    this.renderer.setPixelRatio(pr);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  _setFov(fov) {
    if (this.camera.fov !== fov) { this.camera.fov = fov; this.camera.updateProjectionMatrix(); }
  }

  setLang(lang) {
    this.lang = lang === 'hi' ? 'hi' : 'en';
    setI18nLang(this.lang);
    this.settings.lang = this.lang;
    this.saveSettingsSafe();
  }

  // ====================================================================== state machine
  startNew(name, opts = {}) {
    const p = createProfile(name, opts);
    this.profile = p;
    this.clock = p.clock;
    this.chatLog = [];
    this.guide = null;
    this.weather.rng = (this.weather._makeRng ? this.weather._makeRng() : this.weather.rng);
    this.weather.onNewDay(p.clock.day, p.clock.minutes, p.clock.minutes / 60);
    this.weather._scheduled = true;
    this._resetWorldForProfile();
    this.profile.world.weather = this.weather.serialize();
    this.save();
    this._enterPlaying(true);
  }

  continueGame() {
    const p = this.savedProfile || loadSavedProfile();
    if (!p) return;
    this.profile = p; this.savedProfile = p; this.clock = p.clock;
    this.guide = null;
    if (p.world && p.world.weather) {
      this.weather.applySaved(p.world.weather);
      this.weather._scheduled = true;
    } else {
      this.weather.rng = this.weather._makeRng ? this.weather._makeRng() : this.weather.rng;
      this.weather.onNewDay(p.clock.day, p.clock.minutes, p.clock.minutes / 60);
      this.weather._scheduled = true;
    }
    this._resetWorldForProfile();
    this._enterPlaying(false);
  }

  _resetWorldForProfile() {
    const vs = this.vehicleSys, pl = this.player, p = this.profile;
    if (pl.inside) pl.inside = false;
    pl.sitting = false; pl.frozen = false; pl.inVehicle = false;
    if (vs.driving) vs.exit(true, true);
    vs.removeWork();
    for (const v of [...vs.vehicles]) if (v.kind === 'owned' && v.ownedUid) vs.removeOwnedByUid(v.ownedUid);
    vs.spawnedOwned.clear();
    for (const id of [...vs.remote.keys()]) vs.removeRemoteVehicle(id);
    for (const [, pa] of this._peerAvatars) this.scene.remove(pa.root);
    this._peerAvatars.clear();
    // avatar & saved ground position
    pl.loadFromProfile();
    pl.group.visible = true;
    for (const ov of (p.ownedVehicles || [])) vs.spawnOwned(ov.uid, ov.type, ov.fuel, ov.damage);
    if (p.job.active) {
      const a = p.job.active;
      this.jobs.onShiftStarted(a.jobId);
    } else {
      this.jobs.target = null;
      if (this.jobs.beacon) this.jobs.beacon.visible = false;
    }
    this.vehicleHud = null; this.current = null; this.promptInfo = null;
    this._locT = 0; this._lastPos = { x: pl.x, z: pl.z };
    this.weather.wetness = this.weather.wetness || 0;
  }

  _enterPlaying(isNew) {
    this.state = 'playing';
    this.player.frozen = false;
    this.ui.closeOverlay(true);
    this.ui.hideScreen();
    this.ui.hidePause();
    this.ui.showHud();
    this.ui.hud.refreshStatic();
    this._setFov(62);
    this._lastSaveAt = performance.now();
    this._locT = 0;
    this.input.keys = Object.create(null);
    this.input.pointerLocked = false;
    this.audio.init(); this.audio.resume(); this.audio.setVolume(this.settings.volume);
    const needTutorial = (!this.settings.tutorialSeen && (!this.profile.flags || !this.profile.flags.tutorial));
    const pname = this.profile.profile.name;
    if (isNew) {
      this.toast(T('welcome').replace('{name}', pname), 'gold', 4200);
    } else if (this.profile) {
      this.toast(T('welcomeBack').replace('{name}', pname), 'good', 3200);
    }
    if (needTutorial) {
      setTimeout(() => { if (this.state === 'playing') this.ui.openModal({ kind: 'tutorial' }); }, 450);
    }
  }

  pause() {
    if (this.state !== 'playing') return;
    this.state = 'paused';
    this._releasePointer();
    this.ui.showPause();
    this.audio.uiOpen();
  }

  resume() {
    if (this.state !== 'paused') return;
    this.ui.closeOverlay(true);
    this.ui.hidePause();
    this.state = 'playing';
    this._lastFrame = performance.now();
    this.audio.uiClose();
  }

  quitToMenu() {
    this.save();
    try { this.coop.disconnect(true); } catch { /* ignore */ }
    for (const id of [...this.vehicleSys.remote.keys()]) this.vehicleSys.removeRemoteVehicle(id);
    for (const [, pa] of this._peerAvatars) this.scene.remove(pa.root);
    this._peerAvatars.clear();
    this.profile = null;
    this.clock = this._menuClock;
    this.state = 'menu';
    this.player.group.visible = false;
    this.ui.hideHud();
    this.ui.closeOverlay(true);
    this.ui.hidePause();
    this.ui.showMenu();
    this._releasePointer();
    this._setFov(55);
  }

  resetSave() {
    clearSavedProfile();
    this.savedProfile = null;
    try { this.coop.disconnect(true); } catch { /* ignore */ }
    if (this.profile) {
      this.profile = null;
    }
    for (const id of [...(this.vehicleSys?.remote.keys() || [])]) this.vehicleSys.removeRemoteVehicle(id);
    for (const [, pa] of this._peerAvatars) this.scene.remove(pa.root);
    this._peerAvatars.clear();
    this.clock = this._menuClock;
    this.state = 'menu';
    this.player.group.visible = false;
    this.ui.hideHud();
    this.ui.closeOverlay(true);
    this.ui.hidePause();
    this.ui.showMenu();
    this._releasePointer();
    this.audio.click();
    this.toast(T('saveReset', 'Save cleared'), '');
  }

  save() {
    if (!this.profile) return;
    try {
      this.player.saveToProfile();
      this.profile.world.weather = this.weather.serialize();
      this.profile.flags = this.profile.flags || {};
      saveProfile(this.profile);
      this.savedProfile = this.profile;
      this._lastSaveAt = performance.now();
    } catch (err) { console.warn('save failed', err); }
  }

  forecast() { /* reserved */ }

  // ====================================================================== helpers
  toast(msg, kind = '', dur) {
    if (!this.ui) return;
    this.ui.toast(msg, kind, dur);
  }

  toastOnce(msg, kind = '') {
    if (!this._onceSeen) this._onceSeen = new Set();
    if (this._onceSeen.has(msg)) return;
    this._onceSeen.add(msg);
    this.toast(msg, kind);
  }

  _msg(key, fallback) {
    const s = t(key);
    if (s && s !== key) return s;
    const r = REASON_TEXT[key];
    if (r) return this.lang === 'hi' ? r[1] : r[0];
    return fallback || fallback === '' ? fallback : key;
  }

  propName(id) { const p = PROPERTY_BY_ID[id]; return p ? L(p.name) : ''; }
  L(o) { return L(o); }
  t(key, fallback) { return this._msg(key, fallback); }

  setGuide(x, z, name, color) {
    if (x == null) { this.guide = null; return; }
    this.guide = { x, z, name: name || '', color: color || '#ffb347' };
  }

  activeTargets() {
    const out = [];
    if (this.guide) out.push({ x: this.guide.x, z: this.guide.z, color: this.guide.color || '#ffb347' });
    if (this.jobs && this.jobs.target && this.jobs.active) out.push({ x: this.jobs.target.x, z: this.jobs.target.z, color: '#5ff2dc' });
    return out;
  }

  objective() {
    const p = this.profile; if (!p || this.state === 'menu') return null;
    if (this.vehicleSys && this.vehicleSys.driving) return null;
    const active = p.job.active;
    if (active) {
      const job = JOB_BY_ID[active.jobId];
      if (job) {
        const verb = job.type === 'waypoints' && active.step > 0 ? (job.dropVerb || job.verb) : job.verb;
        return { label: this.lang === 'hi' ? 'चालू शिफ्ट' : 'ON SHIFT', text: `${L(verb)} · ${this.jobs.hint || L(job.site)}` };
      }
    }
    const j = p.justice;
    if (j && j.inJail && j.jailLeft > 0) {
      return { label: this.lang === 'hi' ? 'जेल' : 'LOCK-UP', text: this.lang === 'hi' ? `सज़ा बाकी ${Math.ceil(j.jailLeft)}s — फोन (⚖️) से ज़मानत भरो या इंतज़ार करो` : `Sentence ${Math.ceil(j.jailLeft)}s left — pay bail from Phone (⚖️) or wait` };
    }
    if (j && j.openCase && j.openCase.stage !== 'closed' && !j.openCase.decided) {
      return { label: this.lang === 'hi' ? 'केस ' + j.openCase.id : 'CASE ' + j.openCase.id, text: this.lang === 'hi' ? 'सिविल कोर्ट में सुनवाई करवाओ, फिर ज़मानत/जुर्माना भरो — फोन ⚖️ देखो' : 'Attend the hearing at Patna Civil Court, then pay bail/fine — see Phone ⚖️' };
    }
    if (j && j.wanted > 0) {
      return { label: this.lang === 'hi' ? 'वांटेड ★' + j.wanted : 'WANTED ★' + j.wanted, text: this.lang === 'hi' ? 'पुलिस थाने में आत्मसमर्पण करो या दूर रहो — गिरफ्तारी हो सकती है' : 'Surrender at the police station or stay away — arrest is likely' };
    }
    if (j && j.inJail) {
      return { label: this.lang === 'hi' ? 'जेल' : 'LOCK-UP', text: this.lang === 'hi' ? 'गेट से बाहर निकलो (सज़ा पूरी)' : 'Walk out through the gate (sentence served)' };
    }
    const st = storyState(p);
    const ch = st.chapters[st.current];
    if (ch) {
      const goal = ch.goals.find((g) => !g.done);
      return { label: L(ch.title), text: goal ? L(goal.text) : L(ch.intro) };
    }
    return null;
  }

  // ====================================================================== actions (authoritative state)
  applyAction(action) {
    if (!this.profile) return { ok: false, reason: 'no_profile', key: 'notNow' };
    if (!action || typeof action.type !== 'string') return { ok: false, reason: 'bad_action' };
    // Shop opening hours are enforced here so every entry point (stall prompt, phone, NPC) obeys them.
    if (action.type === 'buy' || action.type === 'sell') {
      const shop = SHOPS[action.shopId];
      if (shop && !isOpen(shop.hours, this.profile.clock.minutes)) {
        this.audio.error();
        this.toast(this._msg('closedNow'), 'bad');
        return { ok: false, reason: 'closed', key: 'closedNow' };
      }
    }
    const res = applyStateAction(this.profile, action);
    if (!res.ok) {
      this.audio.error();
      const key = res.key || res.reason || 'notNow';
      this.toast(this._msg(key, key), 'bad');
      return res;
    }
    this._afterAction(action, res);
    this.save();
    return res;
  }

  _afterAction(action, res) {
    const d = res.data || {};
    const it = d.itemId ? ITEMS[d.itemId] : null;
    switch (action.type) {
      case 'buy': {
        if (d.vehicle) {
          const v = this.vehicleSys.spawnOwned(d.vehicle.uid, d.vehicle.type, 100, 0);
          this.audio.cash();
          this.toast(T('bought') + ' · ' + (it ? L(it) : d.vehicle.type) + ' — ' + T('vehicleDelivered', 'delivered outside Bailey Road showroom'), 'gold', 4200);
          if (v) this.profile.world.vehiclePoses = this.profile.world.vehiclePoses || {};
        } else {
          this.audio.cash();
          this.toast(T('bought') + ' · ' + (it ? L(it) : d.itemId) + ' (−₹' + (d.price || 0) + ')', 'good');
        }
        break;
      }
      case 'sell': {
        this.audio.cash();
        this.toast(T('sold') + ' · ' + (it ? L(it) : d.itemId) + ' (+₹' + (d.price || 0) + ')', 'good');
        break;
      }
      case 'use': {
        this.audio.chime();
        if (it) {
          const eff = [it.energy ? `+${it.energy} ⚡` : '', it.health ? `+${it.health} ❤️` : ''].filter(Boolean).join(' ');
          this.toast(`${T('ate')} ${L(it)}${eff ? ' · ' + eff : ''}`, 'good');
        }
        break;
      }
      case 'deposit': this.audio.cash(); this.toast(`${T('addedBank')} ₹${d.amount}`, 'good'); break;
      case 'withdraw': this.audio.cash(); this.toast(`${T('withdrew')} ₹${d.amount}`, 'good'); break;
      case 'transfer': this.audio.cash(); this.toast(`${T('transferred')} ₹${d.amount} → ${d.to || ''}`, 'good'); break;
      case 'receive': this.audio.cash(); this.toast(`${T('received')} ₹${d.amount}${action.from ? ' · ' + action.from : ''}`, 'gold'); break;
      case 'buyProperty': {
        const prop = PROPERTY_BY_ID[d.id];
        this.audio.bell();
        this.toast(`${T('bought')} · ${prop ? L(prop.name) : d.id} (−₹${d.price || 0})`, 'gold', 4000);
        break;
      }
      case 'rentProperty': {
        const prop = PROPERTY_BY_ID[d.id];
        this.audio.bell();
        this.toast(`${T('rented')} · ${prop ? L(prop.name) : d.id} (−₹${d.cost || 0})`, 'gold', 4000);
        break;
      }
      case 'toggleRentOut': {
        const prop = PROPERTY_BY_ID[d.id];
        this.audio.click();
        this.toast(`${prop ? L(prop.name) + ' · ' : ''}${T(res.key, res.key)}${d.on && prop ? ' (+₹' + Math.round(prop.rent * 1.8) + '/' + T('day') + ')' : ''}`, 'good');
        break;
      }
      case 'lockProperty': this.audio.click(); this.toast(T(res.key, res.key), ''); break;
      case 'buyDecor': {
        const dec = DECOR[d.decorId];
        this.audio.cash();
        this.toast(`${T('bought')} · ${dec ? L(dec) : d.decorId}`, 'good');
        break;
      }
      case 'setProfession': break;
      case 'startShift': break;
      case 'abandonShift': break;
      case 'shiftTask': break;
      case 'roadside': break;
      case 'sleep': break;
      default: break;
    }
    if (this.ui) this.ui.refreshOverlaySafe?.();
    // landmarks list / bank tx / bag may be visible in phone
    if (this.ui && this.ui.overlay.type === 'phone') {
      // keep the phone open on the same tab with fresh numbers, preserving chat focus
      this._coopDirty = true;
    }
  }

  startShift(jobId) {
    if (!this.profile || this.player.inside) return { ok: false, key: 'notNow' };
    const res = this.applyAction({ type: 'startShift', jobId });
    if (res.ok) {
      const job = JOB_BY_ID[jobId];
      this.jobs.onShiftStarted(jobId);
      this.audio.bell();
      this.toast(`${T('shiftStart')} · ${job ? L(job.title) : jobId}`, 'good', 3600);
      this.setGuide(null);
      this.save();
    }
    return res;
  }

  useItem(itemId) {
    return this.applyAction({ type: 'use', itemId });
  }

  playVoice(name, volume = 0.9) {
    // Recorded Gemini TTS clips in media/voice/ (tools/tts_voices.py). Names NOT in
    // VOICE_CLIPS have no recording yet, so they use the browser Hindi voice directly
    // (loading a missing .wav would just log a 404).
    if (!VOICE_CLIPS.has(name)) { this._speakLine(name); return null; }
    try {
      const a = new Audio(`media/voice/${name}.wav`);
      a.volume = volume;
      a.addEventListener('error', () => this._speakLine(name), { once: true });
      const pr = a.play();
      if (pr && pr.catch) pr.catch(() => this._speakLine(name));
      return a;
    } catch { this._speakLine(name); return null; }
  }

  _speakLine(name) {
    const text = VOICE_LINES[name];
    if (text) this.speakText(text, name);
  }

  speakText(text, tag = '') {
    if (!text || !('speechSynthesis' in window)) return;
    try {
      window.__voiceFallback = tag || text;
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'hi-IN'; u.rate = 1.0; u.pitch = 1.0;
      const v = window.speechSynthesis.getVoices().find((x) => /hindi|hi[-_]/i.test(x.lang || '') || /hindi/i.test(x.name || ''));
      if (v) u.voice = v;
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(u);
    } catch { /* voice is best-effort */ }
  }

  talkToNpc(id) {
    const npc = NPC_BY_ID[id]; if (!npc) return;
    this.audio.click();
    this.playVoice(id);
    if (this.profile) this.profile.stats.chats = (this.profile.stats.chats || 0) + 1;
    this.ui.openDialogue(id);
    this._saveSoon();
  }

  _saveSoon() {
    if (this._saveTimer) return;
    this._saveTimer = setTimeout(() => { this._saveTimer = null; this.save(); }, 400);
  }

  // ====================================================================== properties & interiors
  enterProperty(id) {
    if (!this.profile || this.player.inside) return false;
    const prop = PROPERTY_BY_ID[id]; if (!prop) return false;
    if (!propertyAccess(this.profile, id)) { this.toast(T('notNow'), 'bad'); return false; }
    const v = this.vehicleSys.driving;
    const px = v ? v.x : this.player.x, pz = v ? v.z : this.player.z;
    if (Math.hypot(px - prop.pos[0], pz - prop.pos[1]) > 16) { this.toast(this.lang === 'hi' ? 'दरवाज़े के पास जाओ' : 'Go to the door first', 'bad'); return false; }
    if (this.profile.properties.locks[id]) { this.toast(T('propertyLocked'), 'bad'); return false; }
    if (v) this.vehicleSys.exit(true, true);
    this.audio.uiOpen();
    return this.interior.enter(id);
  }

  onEnteredInterior(propId, pub) {
    this.current = null; this.promptInfo = null;
    this._locT = 0;
    if (pub) {
      this.hud.locName = (pub.icon ? pub.icon + ' ' : '') + L(pub.name);
      this.hud.roadName = this.lang === 'hi' ? 'इमारत के अंदर' : 'Inside building';
      this.hud.coords = ''; this.hud.landmarkId = null;
    } else {
      const prop = PROPERTY_BY_ID[propId];
      this.hud.locName = (prop ? L(prop.name) : '') + ' · ' + (this.lang === 'hi' ? 'अंदर' : 'inside');
      this.hud.roadName = '';
      if (prop) this.hud.coords = formatLL(prop.pos[0], prop.pos[1]);
    }
    this._saveSoon();
  }

  onExitedInterior() {
    this.current = null; this.promptInfo = null;
    this._locT = 0;
    this.audio.uiClose();
    this._saveSoon();
  }

  sleepInBed() {
    if (!this.profile) return;
    const coop = this.coop;
    if (coop && coop.status === 'connected' && !coop.isHost) {
      coop.sendSleepRequest();
      this.toast(this.lang === 'hi' ? 'होस्ट को सोने का संदेश भेजा — रूम जागते ही आप भी उठ जाओगे' : 'Sleep request sent to host — the room will wake you at 06:00', 'good', 3200);
      return;
    }
    this._doSleep(null);
  }

  _doSleep(requestedBy) {
    const p = this.profile; if (!p) return [];
    const res = applyStateAction(p, { type: 'sleep' });
    if (!res.ok) return [];
    const notes = (res.data && res.data.notes) || [];
    const c = p.clock;
    this.weather.onNewDay(c.day, c.minutes, c.minutes / 60);
    this.weather._scheduled = true;
    p.world.weather = this.weather.serialize();
    if (this.player.inside) { this.interior.state.lightOn = c.minutes < 6 * 60 + 30; this.interior.refreshVisual(); }
    this.audio.chime();
    this.toast(this.lang === 'hi' ? `सुप्रभात! दिन ${c.day} शुरू` : `Good morning! Day ${c.day} begins`, 'gold', 3800);
    for (const n of notes) this.toast(n, 'good', 4200);
    if (requestedBy) this.toast(this.lang === 'hi' ? `${requestedBy} ने सोने को कहा — रूम 06:00 पर जगा` : `${requestedBy} asked to sleep — the room woke up at 06:00`, '', 3600);
    this.save();
    if (this.coop && this.coop.isHost && this.coop.status === 'connected') this.coop.hostAnnounceWake(notes);
    if (this.ui && this.ui.overlay.type === 'phone') this._coopDirty = true;
    return notes;
  }

  useComputer() {
    if (!this.profile) return;
    this.audio.click();
    this.profile.stats.pcUsed = (this.profile.stats.pcUsed || 0) + 1;
    this.toast(this.lang === 'hi' ? 'कंप्यूटर पर पटना जॉब बोर्ड खुला — फोन का “काम” पेज देखो' : 'You opened the Patna job board on the PC — check Work on your phone', '', 3200);
    this.ui.openPhone('work');
    this._saveSoon();
  }

  openStorage() {
    this.audio.uiOpen();
    this.ui.openModal({ kind: 'storage' });
  }

  cookFood() {
    const p = this.profile; if (!p) return;
    p.inventory = p.inventory || {};
    if ((p.inventory.chai_patti || 0) > 0) {
      p.inventory.chai_patti -= 1; if (p.inventory.chai_patti <= 0) delete p.inventory.chai_patti;
      p.inventory.chai = (p.inventory.chai || 0) + 2;
      p.stats.cooked = (p.stats.cooked || 0) + 1;
      this.audio.bell(); this.audio.chime();
      this.toast(this.lang === 'hi' ? 'गैस पर चाय बनी — चाय पत्ती से 2 कप चाय (+2 ☕)' : 'You brewed chai on the gas — 2 cups from your chai patti (+2 ☕)', 'good', 3200);
      this.save();
    } else if ((p.inventory.maggi || 0) > 0) {
      p.inventory.maggi -= 1; if (p.inventory.maggi <= 0) delete p.inventory.maggi;
      p.energy = clamp(p.energy + 38, 0, 100); p.health = clamp(p.health + 4, 0, 100);
      p.stats.cooked = (p.stats.cooked || 0) + 1;
      this.audio.bell(); this.audio.chime();
      this.toast(this.lang === 'hi' ? 'गरमा-गरम मैगी बन गई! (+38 ⚡)' : 'Hot Maggi cooked! (+38 ⚡)', 'good', 3000);
      this.save();
    } else {
      this.audio.error();
      this.toast(T('cookNeed'), 'bad');
    }
    if (this.ui.overlay.type === 'modal' && this.ui.modal && this.ui.modal.kind === 'storage') this.ui.refreshOverlay();
  }

  fridgeSnack() {
    const p = this.profile; if (!p) return;
    p.flags = p.flags || {};
    if (p.flags.fridgeDay === p.clock.day) {
      this.toast(this.lang === 'hi' ? 'फ्रिज आज खाली है — कल फिर भर जाएगा' : 'The fridge is empty today — it refills tomorrow', '', 2800);
      return;
    }
    p.flags.fridgeDay = p.clock.day;
    p.inventory = p.inventory || {};
    const item = Math.random() < 0.5 ? 'water' : (Math.random() < 0.5 ? 'samosa' : 'litti');
    p.inventory[item] = (p.inventory[item] || 0) + 1;
    const it = ITEMS[item];
    this.audio.click();
    this.toast((this.lang === 'hi' ? 'फ्रिज से मिला: ' : 'From the fridge: ') + (it ? L(it) : item) + ' (+1)', 'good');
    this._saveSoon();
  }

  sitDown(x, z, h, label) {
    const pl = this.player;
    if (pl.sitting) { pl.sitting = false; this.toast(T('stoodUp'), ''); return; }
    pl.sitting = true; pl.x = x; pl.z = z; pl.y = 0; pl.vy = 0;
    if (h != null) pl.heading = h;
    pl.speed = 0; pl.moving = 0;
    pl.syncGroup();
    this.audio.click();
    this.toast(T('sitting') + (label ? ' · ' + label : ''), '');
  }

  openTutorial() { this.ui.openModal({ kind: 'tutorial' }); }
  openControls() { this.ui.openModal({ kind: 'controls' }); }
  _tutorialDone() {
    this.settings.tutorialSeen = true;
    this.saveSettingsSafe();
    if (this.profile) { this.profile.flags = this.profile.flags || {}; this.profile.flags.tutorial = true; this._saveSoon(); }
  }
  dismissTutorial() { this._tutorialDone(); this.audio.click(); }
  onTutorialClosed() { this._tutorialDone(); }

  onOverlayOpened() {
    this._releasePointer();
    this.input.keys = Object.create(null);
  }

  onOverlayClosed() {
    this._lastFrame = performance.now();
  }

  onShiftFinished(jobId, data) {
    // JobSystem already toasted pay; here we tidy guides and save.
    const job = JOB_BY_ID[jobId];
    if (job) this.profile.job.profession = job.id;
    if (this.ui.overlay.type === 'phone' && this.ui.phoneTab === 'work') this._coopDirty = true;
    this.save();
  }

  _releasePointer() {
    this.input.pointerLocked = false;
    try { if (document.pointerLockElement) document.exitPointerLock(); } catch { /* ignore */ }
  }

  // ====================================================================== co-op
  _coopSysMsg(text) {
    this.chatLog.push({ sys: true, text });
    if (this.chatLog.length > 90) this.chatLog.splice(0, this.chatLog.length - 90);
    this._coopDirty = true;
  }

  _coopOnStatus(status, detail) {
    const coop = this.coop;
    if (status === 'connecting') {
      this.toast((this.lang === 'hi' ? 'रूम से जुड़ रहे हैं… ' : 'Joining room… ') + (coop.room || ''), '');
    } else if (status === 'connected') {
      coop._lastErr = null;
      this._coopSysMsg(this.lang === 'hi' ? `रूम ${coop.room} से जुड़ गए` : `Connected to room ${coop.room}`);
      this.toast((this.lang === 'hi' ? 'रूम से जुड़ गए: ' : 'Connected to room ') + coop.room, 'good', 3200);
      this.audio.chime();
      if (detail === 'host') this._coopSysMsg(this.lang === 'hi' ? 'आप रूम के होस्ट हैं — घड़ी और मौसम आपके साथ चलेंगे' : 'You are the host — the room follows your clock & weather');
    } else if (status === 'error') {
      coop._lastErr = detail || 'net';
      this.audio.error();
      this.toast((this.lang === 'hi' ? 'कनेक्शन विफल' : 'Co-op connection failed') + (detail ? ' (' + detail + ')' : ''), 'bad', 3600);
    }
    this._coopDirty = true;
  }

  _coopOnChat(m) {
    this.chatLog.push({ id: m.id, name: m.name, text: m.text, ts: m.ts });
    if (this.chatLog.length > 90) this.chatLog.splice(0, this.chatLog.length - 90);
    this._coopDirty = true;
    const ui = this.ui;
    const viewing = ui && ui.overlay.type === 'phone' && ui.phoneTab === 'coop';
    if (!viewing) this.toast(`${m.name}: ${m.text}`, '', 3800);
  }

  _coopOnState(st) {
    if (!this.profile || !st || this.coop.isHost) return;
    if (st.clock && Number.isFinite(Number(st.clock.minutes))) {
      this.profile.clock.minutes = clamp(Number(st.clock.minutes), 0, 1439.99);
      if (Number.isFinite(Number(st.clock.day))) this.profile.clock.day = Math.max(1, Math.round(Number(st.clock.day)));
    }
    if (st.weather) {
      this.weather.applySaved(st.weather);
      this.weather._scheduled = true;
      this.profile.world.weather = st.weather;
    }
  }

  _coopOnGift(fromName, amount, fromId) {
    if (!this.profile) return;
    const res = applyStateAction(this.profile, { type: 'receive', amount, from: fromName });
    if (res.ok) {
      this.audio.cash();
      this.toast(`🎁 ${fromName} → ₹${amount} (${T('received')})`, 'gold', 4200);
      this._coopSysMsg(`${fromName} sent you ₹${amount}`);
      this.save();
    }
  }

  _coopOnSleepRequest(fromId, name) {
    if (!this.profile) return;
    this._doSleep(name || 'A player');
  }

  _coopOnHostChanged() {
    if (this.coop.isHost) {
      this._coopSysMsg(this.lang === 'hi' ? 'आप अब रूम के होस्ट हैं' : 'You are now the host');
      this.toast(this.lang === 'hi' ? 'आप अब रूम के होस्ट हैं' : 'You are now the room host', 'gold');
    }
    this._coopDirty = true;
  }

  _coopOnRoomWake(notes) {
    if (!this.profile) return;
    const res = applyStateAction(this.profile, { type: 'sleep', noClock: true });
    if (!res.ok) return;
    this.audio.chime();
    this.toast(this.lang === 'hi' ? `सुप्रभात! दिन ${this.profile.clock.day} शुरू` : `Good morning! Day ${this.profile.clock.day} begins`, 'gold', 3800);
    for (const n of (notes || [])) this.toast(n, 'good', 4200);
    this.save();
  }

  coopCreateRoom() {
    if (!this.profile) { this.toast(T('notNow'), 'bad'); return; }
    this.coop._lastErr = null;
    this.coop.connect(makeRoomCode());
  }

  coopFromUI(code) {
    if (!this.profile) { this.toast(T('notNow'), 'bad'); return false; }
    const c = normalizeRoomCode(code);
    if (!c) {
      this.audio.error();
      this.toast(this.lang === 'hi' ? 'रूम कोड 4–6 अक्षरों का डालो' : 'Enter a 4–6 character room code', 'bad');
      return false;
    }
    this.coop._lastErr = null;
    return this.coop.connect(c);
  }

  coopLeave() {
    try { this.coop.disconnect(); } catch { /* ignore */ }
    for (const [, pa] of this._peerAvatars) this.scene.remove(pa.root);
    this._peerAvatars.clear();
    for (const id of [...this.vehicleSys.remote.keys()]) this.vehicleSys.removeRemoteVehicle(id);
    this._coopSysMsg(this.lang === 'hi' ? 'रूम छोड़ दिया' : 'Left the room');
    this.toast(this.lang === 'hi' ? 'रूम छोड़ दिया' : 'Left the room', '');
    this._coopDirty = true;
  }

  coopSendChat(text) {
    const clean = String(text || '').trim().slice(0, 180);
    if (!clean || !this.coop.sendChat(clean)) {
      this.toast(T('notNow'), 'bad');
      return false;
    }
    this.chatLog.push({ id: this.coop.clientId, name: this.profile.profile.name, text: clean, ts: Date.now(), self: true });
    if (this.chatLog.length > 90) this.chatLog.splice(0, this.chatLog.length - 90);
    this._coopDirty = true;
    setTimeout(() => { if (this.ui.overlay.type === 'phone' && this.ui.phoneTab === 'coop') this.ui.refreshIfOverlay(); }, 0);
    return true;
  }

  coopSendGift(toId, amount) {
    if (!this.profile) return false;
    if (this.coop.status !== 'connected') { this.toast(T('notNow'), 'bad'); return false; }
    const peer = this.coop.peers.get(toId);
    const name = peer ? peer.name : 'player';
    const amt = Math.max(0, Math.floor(Number(amount) || 0));
    const res = this.applyAction({ type: 'transfer', amount: amt, to: name });
    if (!res.ok) return false;
    this.coop.sendGift(toId, this.profile.profile.name, amt);
    this._coopSysMsg(this.lang === 'hi' ? `भेजे ₹${amt} → ${name}` : `Sent ₹${amt} → ${name}`);
    this.save();
    this._coopDirty = true;
    return true;
  }

  _updateCoopVisuals(dt) {
    const coop = this.coop, vs = this.vehicleSys;
    if (!coop || !vs) return;
    const seen = new Set();
    if (coop.status === 'connected') {
      let idx = 0, changed = false;
      for (const peer of coop.peers.values()) {
        idx++;
        if (peer.fresh || !peer.look || peer.x == null) continue;
        seen.add(peer.id);
        let pa = this._peerAvatars.get(peer.id);
        if (!pa) {
          const look = peer.look;
          const avatar = buildHumanoid({
            gender: look.gender === 'f' ? 'f' : 'm',
            skin: COLORS.skin[(look.skin | 0) % COLORS.skin.length] || COLORS.skin[0],
            outfit: COLORS.outfit[(look.outfit | 0) % COLORS.outfit.length] || COLORS.outfit[0],
            hair: COLORS.hair[(look.hair | 0) % COLORS.hair.length] || COLORS.hair[0],
            scale: 1,
          });
          const root = new THREE.Group();
          root.add(avatar.group);
          const label = makeLabelSprite(peer.name || 'Patnaite', { color: PEER_COLORS[idx % PEER_COLORS.length], scale: 0.9 });
          label.position.set(0, 2.34, 0);
          root.add(label);
          this.scene.add(root);
          pa = { root, avatar, label };
          this._peerAvatars.set(peer.id, pa);
          changed = true;
        }
        const hide = !!peer.inside || !!peer.vehicle;
        pa.root.visible = !hide;
        pa.root.position.set(peer.x, 0, peer.z);
        pa.root.rotation.y = peer.heading || 0;
        pa.avatar.animate(dt, hide ? 0 : (peer.moving || 0), { speed: 1, sitting: false });
        if (peer.vehicle && !peer.inside) {
          vs.setRemoteVehicle(peer.id, peer.vehicle, peer.x, peer.z, peer.heading || 0);
          vs.updateRemoteVehicle(peer.id, peer.x, peer.z, peer.heading || 0);
        } else {
          vs.removeRemoteVehicle(peer.id);
        }
      }
    }
    for (const [id, pa] of [...this._peerAvatars]) {
      if (!seen.has(id)) {
        this.scene.remove(pa.root);
        this._peerAvatars.delete(id);
        vs.removeRemoteVehicle(id);
        this._coopDirty = true;
      }
    }
  }

  _refreshPhoneIfDirty() {
    if (!this._coopDirty) return;
    const now = performance.now();
    if (now - this._coopRefreshAt < 350) return;
    this._coopRefreshAt = now;
    this._coopDirty = false;
    const ui = this.ui;
    if (ui.overlay.type === 'phone') ui.refreshIfOverlay();
  }

  // ====================================================================== world interactions
  _shopInteractables() {
    const out = [];
    for (const [id, shop] of Object.entries(SHOPS)) {
      const openNow = isOpen(shop.hours, this.profile.clock.minutes);
      out.push({
        kind: 'shop', id, x: shop.pos[0], z: shop.pos[1], radius: 3.6, prio: 0.8,
        label: (shop.icon ? shop.icon + ' ' : '') + L(shop.name),
        sub: openNow ? T('showShop') + ' · ' + formatHourRange(shop.hours) : T('closedNow') + ' · ' + T('opensAt') + ' ' + formatHourRange(shop.hours),
        action: () => {
          if (!isOpen(shop.hours, this.profile.clock.minutes)) {
            this.audio.error();
            this.toast(T('closedNow') + ' · ' + T('opensAt') + ' ' + formatHourRange(shop.hours), 'bad');
            return;
          }
          this.audio.bell();
          if (shop.kind === 'property') this.ui.openModal({ kind: 'properties' });
          else this.ui.openShop(id);
        },
      });
    }
    return out;
  }

  _propertyInteractables() {
    const out = [], p = this.profile;
    for (const prop of PROPERTIES) {
      const access = propertyAccess(p, prop.id);
      const locked = !!p.properties.locks[prop.id];
      if (access) {
        out.push({
          kind: 'property', id: prop.id, x: prop.pos[0], z: prop.pos[1], radius: 9, prio: 1.2,
          label: (prop.icon || '🏠') + ' ' + L(prop.name) + (locked ? ' 🔒' : ''),
          sub: locked ? T('propertyLocked') : T('enterHome'),
          action: () => {
            if (this.profile.properties.locks[prop.id]) { this.audio.error(); this.toast(T('propertyLocked'), 'bad'); return; }
            this.enterProperty(prop.id);
          },
        });
      } else {
        out.push({
          kind: 'property', id: prop.id, x: prop.pos[0], z: prop.pos[1], radius: 9, prio: 0.7,
          label: (prop.icon || '🏠') + ' ' + L(prop.name),
          sub: T('viewProperty') + ' · ₹' + prop.rent + '/' + T('day') + (prop.rentOnly ? '' : ' · ' + fmtMoney(prop.price)),
          action: () => { this.audio.bell(); this.ui.openModal({ kind: 'properties' }); },
        });
      }
    }
    return out;
  }

  _buildInteractions() {
    const pl = this.player, p = this.profile, vs = this.vehicleSys, mins = p.clock.minutes;
    const items = [];
    let px = pl.x, pz = pl.z;
    if (pl.inside) {
      for (const it of this.interior.interactables()) {
        items.push({ kind: 'interior', x: it.x, z: it.z, radius: it.radius, label: it.text, sub: '', prio: it.prio || 0.9, action: it.action });
      }
    } else {
      // job tasks are valid on foot and while in the company vehicle
      for (const it of this.jobs.interactables()) {
        items.push({ ...it, label: L(it.label || it.text), sub: it.sub ? L(it.sub) : '', prio: 2.5 });
      }
      if (!vs.driving) {
        for (const it of this.npcs.namedInteractables(mins)) {
          items.push({ ...it, label: L(it.label), sub: T('talk') + (this.lang === 'hi' ? ' · घूँसा (R)' : ' · Punch (R)'), prio: 1.6 });
        }
        for (const it of this._shopInteractables()) items.push(it);
        for (const it of this._propertyInteractables()) items.push(it);
        if (this.life) for (const it of this.life.interactables()) items.push(it);
        const v = vs.findNearest(px, pz, 3.8);
        if (v) {
          const spec = VEHICLE_SPECS[v.type] || { en: v.type, hi: v.type };
          const isWork = v.kind === 'work';
          const prefix = this.lang === 'hi' ? (isWork ? 'कंपनी गाड़ी चलाओ · ' : 'गाड़ी चलाओ · ') : (isWork ? 'Drive company ' : 'Drive ');
          items.push({
            kind: 'vehicle', x: v.x, z: v.z, radius: 3.8, prio: 1.05,
            label: prefix + L(spec), sub: T('pressEVehicle'),
            action: () => { if (!vs.enter(v)) this.audio.error(); },
          });
        }
        const amb = this.npcs.nearestAmbient(px, pz, 2.5);
        if (amb) {
          items.push({
            kind: 'ambient', x: amb.x, z: amb.z, radius: 2.6, prio: 1.0,
            label: amb.name, sub: this.lang === 'hi' ? 'बात करो (E) · घूँसा (R)' : 'Talk (E) · Punch (R)',
            action: () => this._greetAmbient(amb),
          });
        }
      }
    }
    let best = null, bestScore = Infinity;
    for (const it of items) {
      const d = Math.hypot(px - it.x, pz - it.z);
      const r = it.radius || 2.6;
      if (d > r) continue;
      const score = d - (it.prio || 0) * 0.8;
      if (score < bestScore) { bestScore = score; best = it; }
    }
    this.current = best;
    this.promptInfo = best ? { label: best.label, sub: best.sub || '' } : null;
  }

  _greetAmbient(a) {
    const now = performance.now();
    if (now < (this._greetAt || 0)) return;
    this._greetAt = now + 1600;
    this.audio.click();
    this.playVoice('amb' + (1 + Math.floor(Math.random() * 4)), 0.75);
    this.toast(`${a.name} (${a.role}): ${L(a.line)}`, '', 3800);
    if (this.profile) {
      this.profile.stats.chats = (this.profile.stats.chats || 0) + 1;
      this._saveSoon();
    }
  }

  _interact() {
    if (this.state !== 'playing' || this.cinematic) return;
    if (this.ui.overlayOpen()) return;
    const cur = this.current;
    if (!cur) return;
    // Re-validate that the target is still in reach (player may have moved this frame)
    const pl = this.player;
    const px = pl.x, pz = pl.z;
    const d = Math.hypot(px - cur.x, pz - cur.z);
    if (d > (cur.radius || 2.6) + 0.6) return;
    try { cur.action(); } catch (err) { console.warn('interact failed', err); }
    this._buildInteractions();
  }

  // ---- Purav Mode: creative fly, access only for the character named "Purav" ----
  isPuravName() {
    return ((this.profile?.profile?.name || '').trim().toLowerCase() === 'purav');
  }

  togglePuravFly(force) {
    const hi = this.lang === 'hi';
    const on = force != null ? !!force : !this.settings.puravFly;
    if (on && !this.isPuravName()) {
      this.audio?.error();
      this.toast(hi ? '🕊 Purav Mode sirf "Purav" naam wale character ke liye hai — Phone → Settings me "Purav" naam rakho button dabao!' : '🕊 Purav Mode is only for the character named "Purav" — press "Set my name to Purav" in Phone → Settings!', 'bad', 5200);
      return false;
    }
    if (on && (this.vehicleSys.driving || this.player.inside || this.player.frozen || this.life?.trainRide)) {
      this.audio?.error();
      this.toast(hi ? '🕊 Pehle gaadi/train se utro, phir Purav Mode chalao' : '🕊 Step out of the vehicle/train first, then fly', 'bad', 3600);
      return false;
    }
    this.settings.puravFly = on;
    this.player.flyMode = on && !this.vehicleSys.driving && !this.player.inside;
    this.saveSettingsSafe();
    this.audio?.bell();
    if (on) {
      // creative gift: poora shehar discover mana jaye
      if (this.profile) {
        const seen = new Set(this.profile.seenLandmarks || []);
        for (const lm of LANDMARKS) seen.add(lm.id);
        this.profile.seenLandmarks = [...seen];
      }
      this.toast(hi ? '🕊 PURAV MODE ON — Space upar, Ctrl neeche, Shift tez! Poora Patna udd ke dekho!' : '🕊 PURAV MODE ON — Space up, Ctrl down, Shift boost! Fly over all of Patna!', 'gold', 5200);
    } else {
      this._landPlayer();
      this.toast(hi ? '🕊 Purav Mode band — zameen par utar gaye' : '🕊 Purav Mode off — back on the ground', '', 3200);
    }
    return true;
  }

  _landPlayer() {
    const pl = this.player;
    pl.flyMode = false;
    pl.y = 0; pl.vy = 0; pl.onGround = true;
    if (!pl.inside && this.geo && this.geo.blocked(pl.x, pl.z, 0.5, true)) {
      const spot = this.geo.randomOpenNear(pl.x, pl.z, 9, Math.random, 40, true);
      if (spot) { pl.x = spot[0]; pl.z = spot[1]; }
    }
    pl.syncGroup();
  }

  _toggleVehicle() {
    if (this.state !== 'playing' || this.cinematic || this.ui.overlayOpen()) return;
    const vs = this.vehicleSys, pl = this.player;
    if (vs.driving) { vs.exit(false); this.vehicleHud = null; return; }
    if (pl.inside) return;
    const v = vs.findNearest(pl.x, pl.z, 3.9);
    if (!v) return;
    if (vs.enter(v)) {
      pl.sitting = false;
      this.audio.click();
      this._buildInteractions();
    }
  }

  _updateHudInfo(dt) {
    this._locT -= dt;
    if (this._locT > 0) return;
    this._locT = 0.25;
    const pl = this.player, p = this.profile;
    if (!p) return;
    if (pl.inside) {
      const prop = PROPERTY_BY_ID[this.interior.propId];
      if (prop) {
        this.hud.locName = L(prop.name) + ' · ' + (this.lang === 'hi' ? 'अंदर' : 'inside');
        this.hud.roadName = '';
        this.hud.coords = formatLL(prop.pos[0], prop.pos[1]);
        this.hud.landmarkId = null;
      }
      return;
    }
    const v = this.vehicleSys.driving;
    const px = v ? v.x : pl.x, pz = v ? v.z : pl.z;
    const loc = locate(px, pz, this.geo);
    this._locInfo = loc;
    const lm = loc.landmark;
    if (lm) {
      this.hud.locName = L(lm.name);
      this.hud.landmarkId = lm.id;
      this.hud.roadName = loc.road ? loc.road.name : '';
      if (addSeenLandmark(p, lm.id)) {
        const n = p.seenLandmarks.length, total = LANDMARKS.length;
        this.ui.discover(L(lm.name), (this.lang === 'hi' ? 'खोजा गया' : 'Discovered') + ' · ' + n + '/' + total);
        this.audio.chime();
        this._saveSoon();
        this._coopDirty = true;
      }
    } else {
      this.hud.landmarkId = null;
      this.hud.locName = loc.area ? L(loc.area) : (this.lang === 'hi' ? 'पटना' : 'Patna');
      this.hud.roadName = loc.road ? loc.road.name : '';
    }
    this.hud.coords = formatLL(px, pz);
  }

  // ====================================================================== input
  _buildInput() {
    window.addEventListener('keydown', (e) => this._onKeyDown(e));
    window.addEventListener('keyup', (e) => { delete this.input.keys[e.code]; });
    window.addEventListener('blur', () => { this.input.keys = Object.create(null); });
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.input.keys = Object.create(null); });
    document.addEventListener('pointerlockchange', () => {
      this.input.pointerLocked = document.pointerLockElement === this.canvas;
    });
    document.addEventListener('mousemove', (e) => this._onMouseMove(e));
    this.canvas.addEventListener('mousedown', (e) => this._onCanvasDown(e));
    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('pointerdown', () => {
      if (this.audio) { this.audio.init(); this.audio.resume(); }
    }, true);
  }

  _onCanvasDown(e) {
    if (this.state !== 'playing' || this.cinematic || !this.ui || this.ui.overlayOpen()) return;
    if (this.audio) { this.audio.init(); this.audio.resume(); }
    if (e.button === 0 && !this.input.pointerLocked && this.canvas.requestPointerLock) {
      try {
        const p = this.canvas.requestPointerLock();
        if (p && p.catch) p.catch(() => { /* needs gesture / unsupported */ });
      } catch { /* ignore */ }
    }
  }

  _onMouseMove(e) {
    if (this.state !== 'playing' || this.cinematic || !this.ui || this.ui.overlayOpen()) return;
    if (!this.input.pointerLocked || this.vehicleSys.driving) return;
    this.player.applyLook(e.movementX || 0, e.movementY || 0, 0.0023);
  }

  _onKeyDown(e) {
    const code = e.code || e.key;
    const ui = this.ui;
    if (!ui) return;
    if (this.state === 'playing') {
      if (code === 'Escape') {
        e.preventDefault();
        if (ui.overlayOpen()) {
          const k = ui.modal && ui.modal.kind;
          ui.closeOverlay();
          if (k === 'tutorial') this.onTutorialClosed();
        } else if (this.cinematic) { /* ignore */ } else this.pause();
        return;
      }
      if (ui.isTyping()) return;
      if (code === 'Tab') {
        e.preventDefault();
        if (ui.overlayOpen()) { if (ui.overlay.type === 'phone') ui.closeOverlay(); }
        else if (!this.cinematic) ui.openPhone();
        return;
      }
      if (code === 'KeyM') {
        e.preventDefault();
        if (!ui.overlayOpen()) { if (!this.cinematic) ui.openPhone('map'); }
        else if (ui.overlay.type === 'phone' && ui.phoneTab === 'map') ui.closeOverlay();
        return;
      }
      if (code === 'KeyI') {
        e.preventDefault();
        if (ui.overlayOpen()) { if (ui.overlay.type === 'phone' && ui.phoneTab === 'bag') ui.closeOverlay(); }
        else if (!this.cinematic) ui.openPhone('bag');
        return;
      }
      if (ui.overlayOpen()) return;
      this.input.keys[code] = true;
      if (code === 'Space' || code.indexOf('Arrow') === 0) e.preventDefault();
      if (e.repeat || this.cinematic) return;
      switch (code) {
        case 'KeyE': this._interact(); break;
        case 'KeyF': this._toggleVehicle(); break;
        case 'KeyH': if (this.vehicleSys.driving) this.vehicleSys.horn(this.vehicleSys.driving); break;
        case 'KeyR': if (this.life) this.life.attack(); break;
        case 'KeyX': this.togglePuravFly(); break;
        case 'KeyL':
          if (this.vehicleSys.driving) {
            const on = this.vehicleSys.toggleHeadlights();
            this.toast(on ? T('lightsOn') : T('lightsOff'), '');
          }
          break;
        case 'KeyV':
          if (!this.vehicleSys.driving) {
            const m = this.player.toggleCamera();
            this.toast(m === 'first' ? T('firstPerson', 'First-person camera') : T('thirdPerson', 'Third-person camera'), '');
          }
          break;
        case 'KeyP': if (!this.cinematic) this.pause(); break;
        default: break;
      }
      return;
    }
    if (this.state === 'paused') {
      if (code === 'Escape') {
        e.preventDefault();
        if (ui.overlayOpen()) ui.closeOverlay(); else this.resume();
      }
    }
  }

  // ====================================================================== per-frame
  _applyEnv(env) {
    const fog = this.scene.fog;
    if (fog) { fog.color.copy(env.fogColor); fog.near = env.fogNear; fog.far = env.fogFar; }
    if (this.scene.background && this.scene.background.copy) this.scene.background.copy(env.fogColor);
    this.renderer.toneMappingExposure = env.exposure;
  }

  _updateMenu(dt) {
    this._menuT += dt;
    const w = this.weather;
    if (w.cur.id !== 'sunny' || w.cur.rain > 0.01 || w.cur.cloud > 0.3) w.forceState('sunny');
    const hour = 17.3;
    const wEnv = { rain: 0, fog: 0.025, cloud: 0.2, lightning: 0 };
    const look = this._tmpV2.set(-1085, 9, -805);
    const env = updateSky(this.sky, hour, wEnv, this.renderQuality, this.camera, look);
    this.env = env;
    this._applyEnv(env);
    this.world.update(env, dt, this.camera);
    this.npcs.update(dt, env, hour * 60, { x: -600, z: -335 }, false);
    this.vehicleSys.update(dt, env);
    const a = this._menuT * 0.04 + 0.55;
    const cx = -1085, cz = -805;
    const R = 122, h = 42 + Math.sin(this._menuT * 0.1) * 7;
    this.camera.position.set(cx + Math.sin(a) * R, h, cz + Math.cos(a) * R);
    this.camera.lookAt(cx, 11, cz);
  }

  _applyCineCamera(dt) {
    if (!this.cinematic) return false;
    this._cineT = (this._cineT || 0) + dt;
    const tt = this._cineT;
    if (this._cineOrbit) {
      const o = this._cineOrbit;
      const a = (o.phase || 0) + tt * (o.speed != null ? o.speed : 0.08);
      const cx = o.x, cz = o.z, R = o.radius;
      const h = o.height + Math.sin(tt * 0.21) * (o.bob != null ? o.bob : 2);
      this.camera.position.set(cx + Math.sin(a) * R, h, cz + Math.cos(a) * R);
      this.camera.lookAt(o.lookX != null ? o.lookX : cx, o.lookY != null ? o.lookY : 6, o.lookZ != null ? o.lookZ : cz);
      return true;
    }
    const c = this._cinePose;
    if (c) {
      this.camera.position.set(c.x + (c.vx || 0) * tt, c.y + (c.vy || 0) * tt, c.z + (c.vz || 0) * tt);
      this.camera.lookAt(c.tx != null ? c.tx + (c.tvx || 0) * tt : 0, c.ty != null ? c.ty + (c.tvy || 0) * tt : 0, c.tz != null ? c.tz + (c.tvz || 0) * tt : 0);
      return true;
    }
    return false;
  }

  _updatePlaying(dt) {
    const p = this.profile, pl = this.player, vs = this.vehicleSys, ui = this.ui;
    if (!p) return;

    // ---- clock
    const c = p.clock;
    c.minutes += dt * MIN_PER_SEC;
    const guest = !!(this.coop && this.coop.status === 'connected' && !this.coop.isHost);
    while (c.minutes >= 1440) {
      c.minutes -= 1440; c.day += 1;
      if (!guest) {
        this.weather.onNewDay(c.day, c.minutes, c.minutes / 60);
        this.weather._scheduled = true;
        p.world.weather = this.weather.serialize();
      }
      this.toast(this.lang === 'hi' ? `नया दिन ${c.day} शुरू` : `A new day begins · Day ${c.day}`, 'gold', 3200);
      this._saveSoon();
    }
    const minutes = c.minutes, hour = minutes / 60, day = c.day;

    // ---- weather + sky
    this.weather.update(dt, this.camera, minutes, hour, day);
    const wEnv = guest ? { ...this.weather.env(), fog: this.weather.cur.fog } : this.weather.env();
    const v = vs.driving;
    const px0 = v ? v.x : pl.x, pz0 = v ? v.z : pl.z;
    if (pl.inside) this._focus.copy(this.camera.position); else this._focus.set(px0, 2.2, pz0);
    const env = updateSky(this.sky, hour, wEnv, this.renderQuality, this.camera, this._focus);
    this.env = env;
    if (wEnv.lightning > 0.01) { this.sky.sun.intensity += wEnv.lightning * 2.4; this.sky.hemi.intensity += wEnv.lightning * 0.9; }
    this._applyEnv(env);
    this.world.update(env, dt, this.camera);

    // ---- input
    const canControl = !this.cinematic && !ui.overlayOpen() && !ui.isTyping();
    const k = this.input.keys;
    let f = 0, r = 0;
    if (canControl) {
      if (k.KeyW || k.ArrowUp) f += 1;
      if (k.KeyS || k.ArrowDown) f -= 1;
      if (k.KeyD || k.ArrowRight) r += 1;
      if (k.KeyA || k.ArrowLeft) r -= 1;
    }
    const shift = !!(k.ShiftLeft || k.ShiftRight);
    const jump = !!k.Space;
    const down = !!(k.ControlLeft || k.ControlRight || k.KeyC);

    // ---- Purav Mode sync (creative fly; access only for the character named "Purav") ----
    {
      const wantFly = !!(this.settings.puravFly && this.isPuravName() && !v && !pl.inside && !this.cinematic);
      if (wantFly && !pl.flyMode) pl.flyMode = true;
      else if (!wantFly && pl.flyMode) { pl.flyMode = false; this._landPlayer(); }
    }

    // ---- on foot / driving / camera
    if (v) {
      pl.sitting = false;
      const st = vs.updateDriving(dt, { f, steer: r, brake: jump }, env);
      if (st) this.vehicleHud = st;
      pl.x = v.x; pl.z = v.z; pl.heading = v.heading;
      pl.inVehicle = true; pl.camYaw = v.heading;
      // Rider stays visible on the vehicle seat (avatar is parented to v.group in VehicleSystem.enter).
      if (pl.avatar) {
        if (pl._ridingOn !== v) vs._mountPlayer?.(v);
        const drivingPose = f !== 0 || r !== 0 || Math.abs(v.speed) > 0.2;
        pl.avatar.animate(dt, 0, { driving: drivingPose });
      }
      pl.syncGroup();
    } else {
      pl.inVehicle = false;
      this.vehicleHud = null;
      if (!this.cinematic) {
        pl.update(dt, { f, r, shift, jump, down }, env);
        pl.updateCamera(dt, env);
      } else if (pl.avatar) {
        pl.avatar.animate(dt, 0, { sitting: false });
        pl.syncGroup();
      }
    }
    vs.update(dt, env);
    if (this.cinematic) this._applyCineCamera(dt);

    // ---- world actors
    this.npcs.update(dt, env, minutes, { x: px0, z: pz0 }, false);
    if (!pl.inside) this.jobs.update(dt, { x: pl.x, z: pl.z });
    this.interior.update(dt, env);
    if (this.life) this.life.update(dt);
    const nearRiver = pz0 < -560 && px0 > 600 && px0 < 7000;
    this.audio.update(dt, env, hour, pl.inside, this.weather.wetness, nearRiver, false);

    // ---- co-op
    if (this.coop && (this.coop.status === 'connected' || this._peerAvatars.size > 0)) {
      if (this.coop.status === 'connected') this._updateCoopVisuals(dt);
      this._refreshPhoneIfDirty();
    }

    // ---- HUD, discovery & prompts
    if (!this.cinematic) {
      this._updateHudInfo(dt);
      this._buildInteractions();
      ui.hud.update(dt, this);
    }

    // ---- autosave
    if (performance.now() - this._lastSaveAt > 15000) this.save();
  }

  _loop() {
    requestAnimationFrame(() => this._loop());
    const now = performance.now();
    let dt = (now - (this._lastFrame || now)) / 1000;
    this._lastFrame = now;
    if (!(dt > 0)) dt = 0.016;
    if (dt > 0.1) dt = 0.1;
    this._fpsN++; this._fpsAcc += dt;
    if (this._fpsAcc >= 0.5) { this.fps = this._fpsN / this._fpsAcc; this._fpsN = 0; this._fpsAcc = 0; }
    try {
      if (this.state === 'playing') this._updatePlaying(dt);
      else if (this.state === 'menu' || this.state === 'creator') this._updateMenu(dt);
      // paused: keep showing the frozen frame
    } catch (err) {
      window.__patnaLoopError = String(err && err.stack || err);
      this._loopErrs = (this._loopErrs || 0) + 1;
      if (this._loopErrs <= 3) { console.error('[Patna Life] frame error', err); this._errors.push(String(err && err.stack || err)); }
    }
    this.renderer.render(this.scene, this.camera);
  }

  // ====================================================================== cinematic helpers (used for promo video capture)
  cineSet(o = {}) {
    this.cinematic = true;
    const ui = document.getElementById('ui');
    if (ui) ui.style.display = 'none';
    const p = this.profile;
    if (p) {
      if (o.day != null) p.clock.day = o.day;
      if (o.hour != null) p.clock.minutes = o.hour * 60;
      if (o.weather) {
        this.weather.setWeather(o.weather, true);
        this.weather._scheduled = true;
        this.weather.nextEventAt = p.clock.minutes + 600;
        p.world.weather = this.weather.serialize();
      }
      if (o.wetness != null) this.weather.wetness = o.wetness;
      if (o.lightning) { this.weather.nextFlash = 0.01; this.weather.lightning = 1; }
      if (o.x != null && o.z != null) {
        if (this.vehicleSys.driving) this.vehicleSys.exit(true, true);
        if (this.player.inside) this.interior.exit();
        this.player.frozen = true;
        this.player.teleport(o.x, o.z, o.heading != null ? o.heading : this.player.heading);
        this.player.camYaw = o.camYaw != null ? o.camYaw : this.player.heading;
        this.player.sitting = false;
        this.player.group.visible = o.showPlayer !== false;
      }
    }
    this._cineT = 0;
    this._cineOrbit = o.orbit ? { ...o.orbit } : null;
    this._cinePose = o.camera ? { ...o.camera } : null;
    if (o.fov != null) this._setFov(o.fov);
    return true;
  }

  cineClear() {
    this.cinematic = false;
    this._cineOrbit = null; this._cinePose = null;
    if (this.player) { this.player.frozen = false; this.player.group.visible = true; }
    const ui = document.getElementById('ui');
    if (ui) ui.style.display = '';
    this._setFov(62);
  }
}

// ====================================================================== cinematic show (promo capture)
// Each shot: { name, hour, weather, wetness, player:{x,z,heading,camYaw,show}, orbit:{x,z,radius,height,phase,speed,lookX,lookY,lookZ,bob}, camera:{x,y,z,tx,ty,tz,vx,vy,vz}, fov }
const CINE_SHOTS = [
  { name: 'ganga-setu', hour: 17.4, weather: 'sunny', player: { x: 3304, z: -760, heading: 3.14, camYaw: 3.14, show: false },
    orbit: { x: 5150, z: -1500, radius: 760, height: 165, phase: 1.1, speed: 0.035, lookX: 5350, lookY: 0, lookZ: -1900, bob: 6 }, fov: 58 },
  { name: 'gandhi-maidan', hour: 8.2, weather: 'sunny', player: { x: -600, z: -335, heading: 0.4, camYaw: 0.4, show: true },
    orbit: { x: -610, z: -420, radius: 168, height: 58, phase: 0.6, speed: 0.030, lookX: -610, lookY: 4, lookZ: -420, bob: 4 }, fov: 56 },
  { name: 'golghar', hour: 10.5, weather: 'cloudy', player: { x: -1102, z: -829, heading: 0.3, camYaw: 0.3, show: false },
    orbit: { x: -1102, z: -829, radius: 52, height: 24, phase: 2.3, speed: 0.055, lookX: -1102, lookY: 13, lookZ: -829, bob: 2 }, fov: 58 },
  { name: 'patna-junction', hour: 18.1, weather: 'cloudy', player: { x: -1275, z: 1117, heading: 0.2, camYaw: 0.2, show: false },
    orbit: { x: -1275, z: 1117, radius: 74, height: 26, phase: 0.9, speed: 0.042, lookX: -1275, lookY: 8, lookZ: 1117, bob: 2 }, fov: 58 },
  { name: 'patna-sahib', hour: 9.4, weather: 'sunny', player: { x: 8032, z: 1812, heading: 0.5, camYaw: 0.5, show: false },
    orbit: { x: 8032, z: 1812, radius: 78, height: 28, phase: 2.7, speed: 0.045, lookX: 8032, lookY: 10, lookZ: 1812, bob: 2 }, fov: 58 },
  { name: 'chai-stall-evening', hour: 19.2, weather: 'cloudy', player: { x: -592, z: -303, heading: 2.1, camYaw: 2.1, show: true },
    orbit: { x: -594, z: -304, radius: 14, height: 5.2, phase: 0.35, speed: 0.05, lookX: -592, lookY: 1.5, lookZ: -301, bob: 0.3 }, fov: 54 },
  { name: 'night-city', hour: 21.4, weather: 'sunny', player: { x: -3450, z: -635, heading: 1.4, camYaw: 1.4, show: false },
    orbit: { x: -2700, z: 100, radius: 420, height: 115, phase: 0.2, speed: 0.03, lookX: -3000, lookY: 2, lookZ: -300, bob: 5 }, fov: 56 },
  { name: 'rain-street', hour: 14.2, weather: 'heavy', wetness: 1, player: { x: -605, z: -345, heading: 0.92, camYaw: 0.92, show: true },
    camera: { x: -640, y: 3.1, z: -392, tx: -598, ty: 2.0, tz: -320, vx: 0.5, vz: 0.9 }, fov: 54 },
  { name: 'marine-drive', hour: 17.9, weather: 'sunny', player: { x: 804, z: -1132, heading: 1.57, camYaw: 1.57, show: true },
    orbit: { x: 804, z: -1128, radius: 38, height: 14, phase: 0.4, speed: 0.045, lookX: 960, lookY: 0, lookZ: -1135, bob: 2 }, fov: 58 },
];

function setupCinematic(game) {
  const api = {
    shots: CINE_SHOTS,
    set(i) {
      const s = CINE_SHOTS[i];
      if (!s) return false;
      if (!game.profile) {
        game.profile = createProfile('Patna Life', {});
        game.clock = game.profile.clock;
        game.player.loadFromProfile();
        game.player.group.visible = true;
        game.state = 'playing';
        game.ui.hideScreen();
        game.ui.hideHud();
      }
      // Clear keys & overlays
      game.input.keys = Object.create(null);
      return game.cineSet({
        hour: s.hour, weather: s.weather, wetness: s.wetness != null ? s.wetness : 0,
        x: s.player.x, z: s.player.z, heading: s.player.heading, camYaw: s.player.camYaw, showPlayer: s.player.show,
        orbit: s.orbit || null, camera: s.camera || null, fov: s.fov,
      });
    },
    clear() { game.cineClear(); },
  };
  return api;
}

// ====================================================================== bootstrap
(function main() {
  const canvas = document.getElementById('game-canvas');
  const game = new Game(canvas);
  window.__patna = {
    game,
    get state() { return game.state; },
    get profile() { return game.profile; },
    get player() { return game.player; },
    get clock() { return game.profile ? game.profile.clock : game.clock; },
    get env() { return game.env; },
    get vehicle() { return game.vehicleSys ? game.vehicleSys.driving : null; },
    get online() { return game.coop ? game.coop.status : 'none'; },
    get errors() { return game._errors.concat(game._loopErrs ? ['loopErrors:' + game._loopErrs] : []); },
    t, L,
    applyAction: (a) => game.applyAction(a),
    startNew: (name, opts) => game.startNew(name, opts),
    continueGame: () => game.continueGame(),
    teleport: (x, z, h) => { game.player.frozen = false; game.player.teleport(x, z, h != null ? h : game.player.heading); game.player.camYaw = h != null ? h : game.player.camYaw; },
    setTime(hour, day) { if (!game.profile) return; game.profile.clock.minutes = (hour % 24) * 60; if (day != null) game.profile.clock.day = day; },
    setWeather(id, wet) { game.weather.setWeather(id, true); game.weather._scheduled = true; game.weather.nextEventAt = game.profile.clock.minutes + 900; if (wet != null) game.weather.wetness = wet; },
    gift(amount) { return game.applyAction({ type: 'receive', amount: amount || 5000, from: 'Test' }); },
    cine: null,
    get life() { return game.life; },
    get interior() { return game.interior; },
  };
  window.__patna.cine = setupCinematic(game);

  window.addEventListener('error', (e) => {
    try { (window.__patna._errs = window.__patna._errs || []).push(String(e.message || e.error || e)); } catch { /* ignore */ }
  });
  window.addEventListener('unhandledrejection', (e) => {
    try { (window.__patna._errs = window.__patna._errs || []).push('rejection: ' + String((e.reason && e.reason.stack) || e.reason)); } catch { /* ignore */ }
  });

  game.boot().then(() => {
    try {
      const q = new URLSearchParams(location.search);
      if (q.get('cinematic') === '1' || q.get('capture') === '1') {
        game._enterCinematicAuto = true;
        document.body.classList.add('cine');
        if (!game.profile) {
          game.profile = createProfile('Patna Life', {});
          game.clock = game.profile.clock;
          game.player.loadFromProfile();
          game.player.group.visible = true;
          game.state = 'playing';
          game.ui.hideScreen(); game.ui.hideHud(); game.ui.closeOverlay(true);
        }
        window.__patna.cine.set(Math.max(0, Math.min(CINE_SHOTS.length - 1, Number(q.get('shot')) || 0)));
      }
      if (q.get('autostart') === '1') {
        game.startNew(q.get('name') || 'Patna Ka Nawab', {});
      }
    } catch { /* ignore */ }
  });
})();
