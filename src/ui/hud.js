// In-game HUD: clock/weather/location card, vitals, minimap, quest card, prompt, shift & vehicle
// widgets, floating toasts and landmark discovery banner.
import { t, L, fmtMoney } from '../core/i18n.js';
import { formatClock, clamp, compass } from '../core/util.js';
import { LANDMARKS } from '../core/content.js';
import { tx, weatherIcon, tempFor } from './common.js';

const ROAD_CLASS_STYLE = {
  motorway: ['#ff7a2f', 5.2], trunk: ['#ff7a2f', 4.6], trunk_link: ['#ff8f4a', 3.4], primary: ['#ffb04a', 3.6], primary_link: ['#ffb04a', 2.8],
  secondary: ['#e9cd7a', 2.7], secondary_link: ['#e9cd7a', 2.2], tertiary: ['#cdbf9d', 2.1], tertiary_link: ['#cdbf9d', 1.8],
  residential: ['#9aa6a6', 1.5], living_street: ['#9aa6a6', 1.3], unclassified: ['#93a0a2', 1.4], pedestrian: ['#b7a98c', 1.6],
  service: ['#6d7b82', 1.1], track: ['#6d7b82', 1], footway: ['#76898f', 0.9], path: ['#76898f', 0.8], cycleway: ['#5e9a84', 0.9], steps: ['#6d7b82', 0.8],
};

export class Hud {
  constructor(el, game) {
    this.el = el; this.game = game;
    this.shown = false;
    this._cache = {};
    this._mmFrame = 0;
    this._toastTimers = new Set();
    this._discQueue = [];
    this._discTimer = null;
    this._discBusy = false;
    this._build();
  }

  _build() {
    this.el.innerHTML = `
      <div class="hud-tl">
        <div class="loc-card">
          <div class="clock-row"><b id="hud-clock">08:00</b><span id="hud-day"></span></div>
          <div class="weather-row"><span id="hud-wicon">☀️</span><span id="hud-weather"></span><span id="hud-temp" class="muted"></span></div>
          <div class="loc-name" id="hud-loc"></div>
          <div class="loc-road" id="hud-road"></div>
        </div>
        <div class="vitals">
          <div class="money-row"><span class="cash" id="hud-cash"></span><span class="bank" id="hud-bank"></span></div>
          <div id="hud-wanted" style="font-size:11px;font-weight:800;letter-spacing:.4px;color:#ff9a7a;min-height:14px"></div>
          <div class="bar energy"><i id="hud-energy"></i><label id="hud-energy-l">Energy</label></div>
          <div class="bar health"><i id="hud-health"></i><label id="hud-health-l">Health</label></div>
        </div>
      </div>
      <div class="hud-tr">
        <div class="minimap-wrap">
          <canvas id="minimap" width="376" height="376"></canvas>
          <div class="compass-n" id="hud-compass">N</div>
          <div class="minimap-coords" id="hud-coords"></div>
        </div>
        <div class="quest" id="hud-quest"><small></small><span></span></div>
        <div id="hud-purav" style="display:none;margin-top:6px;padding:5px 10px;border-radius:8px;background:linear-gradient(90deg,#7a3cff,#ff8a3d);color:#fff;font-size:11px;font-weight:800;letter-spacing:.4px;text-align:center">🕊 PURAV MODE · Space ↑ · Ctrl ↓ · Shift tez · X band</div>
        <div class="net-badge" id="hud-net"></div>
      </div>
      <div class="hud-bl">
        <div class="fps" id="hud-fps"></div>
        <div class="keys-hint" id="hud-keys"></div>
      </div>
      <div class="hud-bc">
        <div class="shift-hud" id="hud-shift"></div>
        <div class="vehicle-hud" id="hud-veh">
          <div><b id="veh-speed">0</b><small>km/h</small></div>
          <div><div class="vbar"><i id="veh-fuel" style="width:100%"></i></div><small id="veh-fuel-l">Fuel</small></div>
          <div><div class="vbar"><i id="veh-dmg" style="width:0%;background:#e4584f"></i></div><small id="veh-dmg-l">Damage</small></div>
        </div>
        <div id="hud-purav-btn-wrap" style="text-align:center;margin-bottom:36px">
          <button id="hud-purav-btn" type="button" style="pointer-events:auto;cursor:pointer;border:0;border-radius:10px;padding:8px 16px;font-size:13px;font-weight:800;letter-spacing:.4px;color:#fff;background:linear-gradient(90deg,#7a3cff,#ff8a3d);box-shadow:0 4px 14px rgba(0,0,0,.35)">🕊 PURAV MODE</button>
        </div>
        <div class="prompt" id="hud-prompt"><kbd>E</kbd><span id="hud-prompt-text"></span><small id="hud-prompt-sub"></small></div>
      </div>
      <div class="crosshair" id="hud-cross"></div>`;
    const q = (s) => this.el.querySelector(s);
    this.$ = {
      clock: q('#hud-clock'), day: q('#hud-day'), wicon: q('#hud-wicon'), weather: q('#hud-weather'), temp: q('#hud-temp'),
      loc: q('#hud-loc'), road: q('#hud-road'), cash: q('#hud-cash'), bank: q('#hud-bank'), energy: q('#hud-energy'), health: q('#hud-health'),
      energyL: q('#hud-energy-l'), healthL: q('#hud-health-l'), minimap: q('#minimap'), compass: q('#hud-compass'), coords: q('#hud-coords'),
      quest: q('#hud-quest'), net: q('#hud-net'), fps: q('#hud-fps'), keys: q('#hud-keys'), shift: q('#hud-shift'), veh: q('#hud-veh'),
      vehSpeed: q('#veh-speed'), vehFuel: q('#veh-fuel'), vehDmg: q('#veh-dmg'), vehFuelL: q('#veh-fuel-l'), vehDmgL: q('#veh-dmg-l'),
      prompt: q('#hud-prompt'), promptText: q('#hud-prompt-text'), promptSub: q('#hud-prompt-sub'), cross: q('#hud-cross'), wanted: q('#hud-wanted'),
      purav: q('#hud-purav'), puravBtn: q('#hud-purav-btn'),
    };
    this.mmCtx = this.$.minimap.getContext('2d');
    this._mmW = 376;
    if (this.$.puravBtn) {
      this.$.puravBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (this.game && this.game.togglePuravFly) this.game.togglePuravFly();
      });
    }
    this.refreshStatic();
  }

  /** Re-apply language-dependent static labels. */
  refreshStatic() {
    const g = this.game;
    this._cache = {};
    this.$.energyL.textContent = t('energy'); this.$.healthL.textContent = t('health');
    this.$.vehFuelL.textContent = g.lang === 'hi' ? 'ईंधन' : 'Fuel';
    this.$.vehDmgL.textContent = g.lang === 'hi' ? 'नुकसान' : 'Damage';
    this.$.keys.innerHTML = g.lang === 'hi'
      ? '<kbd>WASD</kbd> चलो · <kbd>E</kbd> बात/काम · <kbd>Tab</kbd> फोन · <kbd>F</kbd> गाड़ी · <kbd>I</kbd> बैग · <kbd>X</kbd> 🕊 Purav Mode उड़ो · <kbd>Esc</kbd> रोको'
      : '<kbd>WASD</kbd> move · <kbd>E</kbd> interact · <kbd>Tab</kbd> phone · <kbd>F</kbd> vehicle · <kbd>R</kbd> punch · <kbd>I</kbd> bag · <kbd>X</kbd> 🕊 Purav Mode fly · <kbd>Esc</kbd> pause';
  }

  show() { this.shown = true; this.el.classList.remove('hidden'); }
  hide() { this.shown = false; this.el.classList.add('hidden'); }

  _set(key, el, val) {
    if (this._cache[key] === val) return;
    this._cache[key] = val;
    if (el) el.textContent = val;
  }
  _style(key, el, prop, val) {
    if (this._cache[key] === val) return;
    this._cache[key] = val;
    if (el) el.style[prop] = val;
  }
  _toggle(key, el, cls, on) {
    if (this._cache[key] === on) return;
    this._cache[key] = on;
    if (el) el.classList.toggle(cls, !!on);
  }

  toast(msg, kind = '', dur = 2800) {
    const wrap = this.game.ui?.toastsEl; if (!wrap) return;
    while (wrap.children.length >= 4) wrap.removeChild(wrap.firstChild);
    const d = document.createElement('div');
    d.className = 'toast ' + kind;
    d.textContent = msg;
    wrap.appendChild(d);
    const tm = setTimeout(() => {
      d.style.transition = 'opacity .4s ease, transform .4s ease'; d.style.opacity = '0'; d.style.transform = 'translateY(-6px)';
      setTimeout(() => { try { wrap.removeChild(d); } catch { /* gone */ } }, 420);
      this._toastTimers.delete(tm);
    }, dur);
    this._toastTimers.add(tm);
  }

  discover(name, sub) {
    this._discQueue.push({ name, sub: sub || '' });
    if (!this._discBusy) this._nextDiscover();
  }
  _nextDiscover() {
    const el = this.game.ui?.discoverEl; if (!el) { this._discBusy = false; return; }
    const item = this._discQueue.shift();
    if (!item) { this._discBusy = false; el.classList.remove('on'); return; }
    this._discBusy = true;
    el.querySelector('small').textContent = item.sub || '';
    el.querySelector('b').textContent = item.name;
    el.classList.add('on');
    clearTimeout(this._discTimer);
    this._discTimer = setTimeout(() => {
      el.classList.remove('on');
      setTimeout(() => this._nextDiscover(), 520);
    }, 3200);
  }

  update(dt, game) {
    if (!this.shown) return;
    const p = game.profile; if (!p) return;
    const $ = this.$, c = this._cache;
    const mins = p.clock.minutes, hour = mins / 60, day = p.clock.day;

    // clock & weather
    if (this.$.purav) this.$.purav.style.display = (game.settings?.puravFly && game.player?.flyMode) ? 'block' : 'none';
    if (this.$.puravBtn) {
      const isPurav = game.isPuravName ? game.isPuravName() : false;
      const on = !!(game.settings?.puravFly && game.player?.flyMode);
      const label = on
        ? (game.lang === 'hi' ? '🕊 PURAV MODE ON — band karne ke liye tap karo (X)' : '🕊 PURAV MODE ON — tap to stop (X)')
        : isPurav
          ? (game.lang === 'hi' ? '🕊 PURAV MODE — tap karke uddo!' : '🕊 PURAV MODE — tap to fly!')
          : (game.lang === 'hi' ? '🔒 PURAV MODE — naam "Purav" rakho pehle (tap karo)' : '🔒 PURAV MODE — name yourself "Purav" first (tap)');
      this._set('puravBtnLabel', this.$.puravBtn, label);
      this._set('puravBtnBg', null, null, null);
      this.$.puravBtn.style.background = on
        ? 'linear-gradient(90deg,#1db954,#7a3cff)'
        : isPurav ? 'linear-gradient(90deg,#7a3cff,#ff8a3d)' : 'linear-gradient(90deg,#5a5f6a,#3c4048)';
      this.$.puravBtn.style.opacity = isPurav || on ? '1' : '0.85';
    }
    this._set('clock', $.clock, formatClock(mins));
    const month = game.weather.monthName(day);
    const dayLabel = game.lang === 'hi' ? `दिन ${day} · ${month}` : `Day ${day} · ${month}`;
    this._set('day', $.day, dayLabel);
    const w = game.weather;
    this._set('wicon', $.wicon, weatherIcon(w.targetId));
    this._set('wiconColor', null, null, null);
    this._set('weather', $.weather, t(w.labelKey()));
    this._set('temp', $.temp, `· ${tempFor(w.monthOf(day), hour, w.targetId)}°C`);

    // location
    const hud = game.hud || {};
    this._set('loc', $.loc, hud.locName || '');
    this._set('road', $.road, hud.roadName || '');
    this._set('coords', $.coords, hud.coords || '');

    // money & vitals
    this._set('cash', $.cash, fmtMoney(p.cash));
    this._set('bank', $.bank, `${t('bank')} ${fmtMoney(p.bank)}`);
    const jj = p.justice || {};
    const jl = p.job?.active ? '' : (p.job?.profession && p.career?.interviewPassed ? ' · 💼 ' + (game.lang === 'hi' ? 'ऑफिस जॉब' : 'OFFICE JOB') : '');
    this._set('wanted', $.wanted, jj.wanted > 0 ? '★'.repeat(Math.min(3, jj.wanted)) + '☆'.repeat(3 - Math.min(3, jj.wanted)) + (jj.inJail ? (game.lang === 'hi' ? ' लॉकअप' : ' LOCK-UP') : (game.lang === 'hi' ? ' वांटेड' : ' WANTED')) : (p.career?.interviewPassed ? '💼 ' + (game.lang === 'hi' ? 'पटना टेकवर्क्स' : 'PATNA TECHWORKS') : ''));
    const en = Math.round(clamp(p.energy, 0, 100)), he = Math.round(clamp(p.health, 0, 100));
    this._style('enW', $.energy, 'width', en + '%');
    this._style('heW', $.health, 'width', he + '%');
    this._style('enC', $.energy, 'background', en < 22 ? 'linear-gradient(90deg,#d9534a,#ff8a6a)' : '');

    // quest / objective card
    const obj = game.objective ? game.objective() : null;
    if (obj) {
      const qs = $.quest.querySelector('small'), qv = $.quest.querySelector('span');
      this._set('qLabel', qs, obj.label || '');
      this._set('qText', qv, obj.text || '');
    }
    this._toggle('questVis', $.quest, 'hidden', !obj);

    // prompt
    const pr = game.promptInfo;
    if (pr) {
      this._set('promptOn', null, null, null);
      this._toggle('promptCls', $.prompt, 'on', true);
      this._set('promptText', $.promptText, pr.label || '');
      this._set('promptSub', $.promptSub, pr.sub || '');
      this._style('promptSubD', $.promptSub, 'display', pr.sub ? '' : 'none');
    } else {
      this._toggle('promptCls', $.prompt, 'on', false);
    }

    // shift HUD
    const si = game.jobs ? game.jobs.hudInfo() : null;
    if (si) {
      this._toggle('shiftOn', $.shift, 'on', true);
      const stepsHtml = Array.from({ length: si.total }, (_, i) => `<i class="${i < si.step ? 'on' : ''}"></i>`).join('');
      const key = `${si.jobId}|${si.step}|${si.hint}|${game.lang}|${si.title}`;
      if (c.shiftKey !== key) {
        c.shiftKey = key;
        $.shift.innerHTML = `<span style="font-size:16px">${si.icon}</span><div class="grow"><b>${si.title}</b> · <span>${si.where}</span><div class="tiny muted" style="margin-top:2px">${si.hint || si.verb}</div></div><div class="steps">${stepsHtml}</div><b class="green-txt">${si.step}/${si.total}</b><div class="vbar" style="width:70px"><i style="width:${Math.round(si.progress * 100)}%;background:#ffcf6a"></i></div>`;
        this._shiftBar = $.shift.querySelector('.vbar i');
      } else if (this._shiftBar) this._shiftBar.style.width = Math.round(si.progress * 100) + '%';
    } else {
      this._toggle('shiftOn', $.shift, 'on', false);
    }

    // vehicle HUD
    const vi = game.vehicleHud;
    if (vi) {
      this._toggle('vehOn', $.veh, 'on', true);
      this._set('vehSpeed', $.vehSpeed, String(Math.round(vi.speedKmh)));
      this._style('vehFuel', $.vehFuel, 'width', Math.round(vi.fuelPct * 100) + '%');
      this._style('vehFuelC', $.vehFuel, 'background', vi.fuelPct < 0.18 ? '#e4584f' : '#43cbb6');
      this._style('vehDmgW', $.vehDmg, 'width', Math.round(clamp(vi.damage, 0, 100)) + '%');
    } else {
      this._toggle('vehOn', $.veh, 'on', false);
    }

    // crosshair in first person on foot
    this._toggle('crossOn', $.cross, 'on', game.state === 'playing' && game.input?.pointerLocked && game.player.mode === 'first' && !game.player.inside && !game.vehicleSys.driving && !game.ui.overlayOpen());

    // fps
    const showFps = !!game.settings.showFps;
    this._toggle('fpsOn', $.fps, 'on', showFps);
    if (showFps) this._set('fps', $.fps, `${Math.round(game.fps || 0)} FPS · ${game.renderQuality?.graphics || 'low'} · ${game.renderer ? game.renderer.info.render.calls : 0} draws`);

    // net badge
    const coop = game.coop;
    let netTxt = '', netCls = '';
    if (coop && coop.status === 'connected' && coop.room) {
      netTxt = `● ${t('coop')} ${coop.room} · ${coop.peers.size + 1} ${t('players')}${coop.isHost ? ' · ★' : ''}`; netCls = 'on';
    } else if (coop && coop.status === 'connecting') { netTxt = `${t('connecting')}…`; }
    this._set('netTxt', $.net, netTxt);
    if (c.netCls !== netCls) { c.netCls = netCls; $.net.className = 'net-badge ' + netCls; }

    // minimap (throttle to ~20 fps)
    this._mmFrame++;
    if (this._mmFrame % 3 === 0) this._drawMinimap(game, hour);
  }

  _drawMinimap(game, hour) {
    const cv = this.$.minimap, ctx = this.mmCtx, W = this._mmW, cx = W / 2, cy = W / 2, R = W / 2;
    const v = game.vehicleSys?.driving;
    const plx = v ? v.x : game.player.x, plz = v ? v.z : game.player.z;
    const ph = v ? v.heading : (game.player.inside ? game.player.camYaw : game.player.heading);
    const inside = game.player.inside;
    const rangeM = v ? 135 : 105, s = (R - 8) / rangeM;
    const sh = Math.sin(ph), ch = Math.cos(ph);
    const proj = (x, z) => { const ox = x - plx, oz = z - plz; const r = -ox * ch + oz * sh, f = ox * sh + oz * ch; return [cx + r * s, cy - f * s, ox, oz]; };

    // background
    ctx.save();
    ctx.clearRect(0, 0, W, W);
    const bg = ctx.createRadialGradient(cx, cy, 10, cx, cy, R);
    bg.addColorStop(0, '#1d313d'); bg.addColorStop(1, '#0f1c26');
    ctx.fillStyle = bg; ctx.beginPath(); ctx.arc(cx, cy, R, 0, 6.283); ctx.fill();
    // wet / night tint
    const night = game.env?.nightFactor || 0;
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, 6.283); ctx.clip();
    if (inside) {
      ctx.fillStyle = '#9fb3bb'; ctx.font = '600 22px "Segoe UI", "Nirmala UI", sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(game.lang === 'hi' ? 'आप कमरे में हैं' : 'You are indoors', cx, cy - 8);
      ctx.fillStyle = '#7d9199'; ctx.font = '500 16px "Segoe UI", "Nirmala UI", sans-serif';
      ctx.fillText(game.L(game.interior.room?.propId ? (game.propName(game.interior.room.propId)) : ''), cx, cy + 18);
      ctx.restore();
      return;
    }
    const box = { minX: plx - rangeM - 6, maxX: plx + rangeM + 6, minZ: plz - rangeM - 6, maxZ: plz + rangeM + 6 };
    const ways = game.miniRoadWays || [];
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    // simple two-pass: minor then major
    for (let pass = 0; pass < 2; pass++) {
      for (const w of ways) {
        const bb = w.bb;
        if (bb.maxX < box.minX || bb.minX > box.maxX || bb.maxZ < box.minZ || bb.minZ > box.maxZ) continue;
        const st = ROAD_CLASS_STYLE[w.c] || ['#7a8a90', 1.2];
        const major = st[1] >= 2.6;
        if ((pass === 1) !== major) continue;
        ctx.strokeStyle = st[0]; ctx.lineWidth = st[1]; ctx.globalAlpha = night > 0.5 ? 0.78 : 0.9;
        ctx.beginPath();
        const p = w.p;
        for (let i = 0; i < p.length; i += 2) {
          const q = proj(p[i], p[i + 1]);
          if (i === 0) ctx.moveTo(q[0], q[1]); else ctx.lineTo(q[0], q[1]);
        }
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
    // landmarks in range
    for (const lm of LANDMARKS) {
      const dx = lm.pos[0] - plx, dz = lm.pos[1] - plz;
      if (Math.abs(dx) > rangeM || Math.abs(dz) > rangeM) continue;
      const [px, py] = proj(lm.pos[0], lm.pos[1]);
      if (Math.hypot(px - cx, py - cy) > R - 12) continue;
      ctx.fillStyle = '#ffd68a'; ctx.strokeStyle = '#201409'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(px, py, 4, 0, 6.283); ctx.fill(); ctx.stroke();
    }
    // guide & job target: clamp to rim if outside
    const targets = game.activeTargets ? game.activeTargets() : [];
    for (const tg of targets) {
      const [px, py, ox, oz] = proj(tg.x, tg.z);
      let qx = px, qy = py; const dd = Math.hypot(px - cx, py - cy);
      const onRim = dd > R - 16;
      if (onRim) { qx = cx + (px - cx) / dd * (R - 16); qy = cy + (py - cy) / dd * (R - 16); }
      ctx.fillStyle = tg.color || '#5ff2dc'; ctx.strokeStyle = '#04201c'; ctx.lineWidth = 2.5;
      const pulse = 1 + Math.sin(performance.now() / 240) * 0.16;
      ctx.beginPath(); ctx.arc(qx, qy, (onRim ? 6 : 7.5) * pulse, 0, 6.283); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#04201c'; ctx.beginPath(); ctx.arc(qx, qy, 2.4, 0, 6.283); ctx.fill();
    }
    // peers
    if (game.coop) {
      for (const peer of game.coop.peers.values()) {
        if (peer.x == null || peer.fresh) continue;
        const dx = peer.x - plx, dz = peer.z - plz;
        if (Math.abs(dx) > rangeM || Math.abs(dz) > rangeM) continue;
        const [px, py] = proj(peer.x, peer.z);
        ctx.fillStyle = '#7ad9ff'; ctx.strokeStyle = '#06202e'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(px, py, 5, 0, 6.283); ctx.fill(); ctx.stroke();
      }
    }
    // player arrow (always pointing up because map is rotated)
    ctx.save(); ctx.translate(cx, cy);
    ctx.fillStyle = '#ffd166'; ctx.strokeStyle = '#2a1704'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(0, -15); ctx.lineTo(10, 11); ctx.lineTo(0, 5); ctx.lineTo(-10, 11); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
    // rim vignette
    const rim = ctx.createRadialGradient(cx, cy, R * 0.72, cx, cy, R);
    rim.addColorStop(0, 'rgba(0,0,0,0)'); rim.addColorStop(1, 'rgba(4,10,16,0.55)');
    ctx.fillStyle = rim; ctx.beginPath(); ctx.arc(cx, cy, R, 0, 6.283); ctx.fill();
    ctx.restore();

    // N compass marker position around ring
    const ang = Math.atan2(-sh, ch); // north offset direction on screen
    const nd = R - 17;
    const nx = cx + Math.sin(ang) * nd, ny = cy - Math.cos(ang) * nd;
    this.$.compass.style.left = (nx / W * 100) + '%';
    this.$.compass.style.top = (ny / W * 100) + '%';
    this.$.compass.style.transform = 'translate(-50%, -50%)';
  }
}
