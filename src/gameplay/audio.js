// Procedural WebAudio soundscape — no audio files. City hum, rain, night crickets, birds,
// vehicle engine, horns, footsteps, shop bell, landmark chime and thunder, all synthesised live.
import { clamp } from '../core/util.js';

export class AudioSys {
  constructor(game) {
    this.game = game;
    this.ctx = null;
    this.ready = false;
    this.volume = 0.65;
    this.muted = false;
    this.engineOn = false;
    this._birdTimer = 4;
    this._chirpTimer = 1;
    this._trafficBase = 0;
    this._rainBase = 0;
  }

  /** Must be called from a user gesture (click/keydown). */
  init() {
    if (this.ready) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      const ctx = this.ctx = new AC();
      this.master = ctx.createGain(); this.master.gain.value = this.muted ? 0 : this.volume;
      const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -16; comp.knee.value = 18; comp.ratio.value = 5; comp.attack.value = 0.004; comp.release.value = 0.2;
      this.master.connect(comp); comp.connect(ctx.destination);

      // shared noise buffer (2.5 s white noise)
      const len = Math.floor(ctx.sampleRate * 2.5);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this.noiseBuf = buf;

      // ---- traffic / city hum ----
      this.trafficGain = ctx.createGain(); this.trafficGain.gain.value = 0;
      const tFilter = ctx.createBiquadFilter(); tFilter.type = 'lowpass'; tFilter.frequency.value = 360; tFilter.Q.value = 0.5;
      const tSrc = ctx.createBufferSource(); tSrc.buffer = buf; tSrc.loop = true;
      tSrc.connect(tFilter); tFilter.connect(this.trafficGain); this.trafficGain.connect(this.master); tSrc.start();
      // slow swell
      const tLfo = ctx.createOscillator(); tLfo.frequency.value = 0.09; const tLfoG = ctx.createGain(); tLfoG.gain.value = 0.28;
      tLfo.connect(tLfoG); tLfoG.connect(this.trafficGain.gain); tLfo.start();

      // ---- rain ----
      this.rainGain = ctx.createGain(); this.rainGain.gain.value = 0;
      const rFilter = ctx.createBiquadFilter(); rFilter.type = 'bandpass'; rFilter.frequency.value = 2400; rFilter.Q.value = 0.35;
      const rSrc = ctx.createBufferSource(); rSrc.buffer = buf; rSrc.loop = true; rSrc.playbackRate.value = 1.23;
      rSrc.connect(rFilter); rFilter.connect(this.rainGain); this.rainGain.connect(this.master); rSrc.start();
      this.rainFilter = rFilter;

      // ---- wind / river ----
      this.windGain = ctx.createGain(); this.windGain.gain.value = 0;
      const wFilter = ctx.createBiquadFilter(); wFilter.type = 'lowpass'; wFilter.frequency.value = 520; wFilter.Q.value = 0.8;
      const wSrc = ctx.createBufferSource(); wSrc.buffer = buf; wSrc.loop = true; wSrc.playbackRate.value = 0.62;
      wSrc.connect(wFilter); wFilter.connect(this.windGain); this.windGain.connect(this.master); wSrc.start();
      this.windFilter = wFilter;

      // ---- night crickets ----
      this.cricketGain = ctx.createGain(); this.cricketGain.gain.value = 0;
      const cOsc = ctx.createOscillator(); cOsc.type = 'triangle'; cOsc.frequency.value = 4100;
      const cLfo = ctx.createOscillator(); cLfo.type = 'square'; cLfo.frequency.value = 27;
      const cLfoG = ctx.createGain(); cLfoG.gain.value = 0.5; // depth
      const cMod = ctx.createGain(); cMod.gain.value = 0.5;
      cLfo.connect(cLfoG); cLfoG.connect(cMod.gain); cOsc.connect(cMod); cMod.connect(this.cricketGain); this.cricketGain.connect(this.master);
      cOsc.start(); cLfo.start();

      // ---- engine ----
      this.engGain = ctx.createGain(); this.engGain.gain.value = 0;
      const eFilter = ctx.createBiquadFilter(); eFilter.type = 'lowpass'; eFilter.frequency.value = 480; eFilter.Q.value = 1.4;
      const eOsc = ctx.createOscillator(); eOsc.type = 'sawtooth'; eOsc.frequency.value = 42;
      const eOsc2 = ctx.createOscillator(); eOsc2.type = 'square'; eOsc2.frequency.value = 21;
      const e2G = ctx.createGain(); e2G.gain.value = 0.35;
      eOsc.connect(eFilter); eOsc2.connect(e2G); e2G.connect(eFilter); eFilter.connect(this.engGain); this.engGain.connect(this.master);
      eOsc.start(); eOsc2.start();
      this.engOsc = eOsc; this.engOsc2 = eOsc2; this.engFilter = eFilter;

      this.ready = true;
      return true;
    } catch (e) { console.warn('[audio] init failed', e); this.ready = false; return false; }
  }

  resume() { try { if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume(); } catch { /* ignore */ } }
  setVolume(v) { this.volume = clamp(v, 0, 1); if (this.master) this.master.gain.value = this.muted ? 0 : this.volume; }
  setMuted(m) { this.muted = m; if (this.master) this.master.gain.value = this.muted ? 0 : this.volume; }

  _noiseBurst(dur, freq, q, gainPeak, type = 'bandpass') {
    if (!this.ready) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const src = ctx.createBufferSource(); src.buffer = this.noiseBuf; src.playbackRate.value = 0.8 + Math.random() * 0.5;
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gainPeak), t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(this.master);
    src.start(t, Math.random() * 2, dur + 0.05);
  }

  _tone(freq, dur, type = 'sine', gain = 0.2, when = 0, slideTo = null) {
    if (!this.ready) return;
    const ctx = this.ctx, t = ctx.currentTime + when;
    const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(this.master); o.start(t); o.stop(t + dur + 0.05);
  }

  click() { this._tone(1150, 0.045, 'triangle', 0.09); }
  uiOpen() { this._tone(660, 0.08, 'sine', 0.1); this._tone(880, 0.1, 'sine', 0.08, 0.05); }
  uiClose() { this._tone(760, 0.08, 'sine', 0.08); this._tone(520, 0.1, 'sine', 0.07, 0.05); }
  cash() { this._tone(1320, 0.09, 'triangle', 0.12); this._tone(1760, 0.14, 'triangle', 0.11, 0.07); }
  error() { this._tone(220, 0.16, 'sawtooth', 0.08, 0, 160); }

  footstep(sprint = false, inside = false) {
    if (!this.ready) return;
    const g = inside ? 0.11 : 0.075;
    this._noiseBurst(sprint ? 0.085 : 0.1, inside ? 420 : 190 + Math.random() * 70, 0.9, g + Math.random() * 0.02, 'lowpass');
  }

  bell() {
    this._tone(1175, 0.5, 'sine', 0.16); this._tone(1568, 0.6, 'sine', 0.11, 0.13);
    this._tone(2350, 0.35, 'sine', 0.04, 0.13);
  }

  chime() {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this._tone(f, 0.55, 'sine', 0.13 - i * 0.015, i * 0.11));
  }

  horn(kind = 'car') {
    if (!this.ready) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const mk = (freq, type, dur, gain) => {
      const o = ctx.createOscillator(); o.type = type; o.frequency.value = freq;
      const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq * 1.5; f.Q.value = 1.2;
      const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + 0.02); g.gain.setValueAtTime(gain, t + dur - 0.05); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(f); f.connect(g); g.connect(this.master); o.start(t); o.stop(t + dur + 0.03);
    };
    if (kind === 'auto') { mk(415, 'square', 0.34, 0.09); mk(520, 'square', 0.34, 0.07); mk(415, 'square', 0.12, 0.09); setTimeout(() => { if (this.ready) { const t2 = this.ctx.currentTime; const o = this.ctx.createOscillator(); o.type = 'square'; o.frequency.value = 415; const g = this.ctx.createGain(); g.gain.setValueAtTime(0.0001, t2); g.gain.exponentialRampToValueAtTime(0.09, t2 + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t2 + 0.28); o.connect(g); g.connect(this.master); o.start(t2); o.stop(t2 + 0.3); } }, 520); }
    else if (kind === 'bike' || kind === 'scooter' || kind === 'cycle') { mk(kind === 'cycle' ? 1480 : 640, 'square', 0.32, 0.07); if (kind === 'cycle') { this._tone(1480, 0.22, 'square', 0.07, 0.36); this._tone(1480, 0.22, 'square', 0.07, 0.72); } }
    else if (kind === 'truck' || kind === 'bus') { mk(150, 'sawtooth', 0.75, 0.13); mk(188, 'sawtooth', 0.75, 0.1); }
    else { mk(392, 'square', 0.42, 0.075); mk(494, 'square', 0.42, 0.06); }
  }

  // ---- train sounds: two-tone horn, rail-joint clickety-clack, rolling rumble loop ----
  trainHorn(long = true, vol = 1) {
    if (!this.ready) return;
    const blast = (when, dur) => {
      for (const [f, g0] of [[311, 0.16], [370, 0.13], [466, 0.05]]) {
        const ctx = this.ctx, t = ctx.currentTime + when;
        const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f;
        const flt = ctx.createBiquadFilter(); flt.type = 'lowpass'; flt.frequency.value = f * 3.2;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, g0 * vol), t + 0.06);
        g.gain.setValueAtTime(g0 * vol, t + dur - 0.08); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(flt); flt.connect(g); g.connect(this.master); o.start(t); o.stop(t + dur + 0.05);
      }
    };
    if (long) { blast(0, 0.85); blast(1.05, 1.25); } else { blast(0, 0.4); blast(0.55, 0.55); }
  }

  trainClick(speedN = 0.7) {
    if (!this.ready) return;
    const g0 = 0.10 + speedN * 0.14;
    this._noiseBurst(0.05, 1500, 1.2, g0, 'bandpass');
    setTimeout(() => { if (this.ready) this._noiseBurst(0.05, 1250, 1.2, g0 * 0.85, 'bandpass'); }, 95);
  }

  startTrainRumble() {
    if (!this.ready || this._rumbleSrc) return;
    const ctx = this.ctx;
    const src = ctx.createBufferSource(); src.buffer = this.noiseBuf; src.loop = true; src.playbackRate.value = 0.5;
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 190; f.Q.value = 0.6;
    const g = ctx.createGain(); g.gain.value = 0.0001;
    src.connect(f); f.connect(g); g.connect(this.master); src.start();
    this._rumbleSrc = src; this._rumbleGain = g; this._rumbleFilter = f;
  }

  setTrainSpeed(speedN) {
    if (!this.ready || !this._rumbleGain) return;
    const t = this.ctx.currentTime;
    this._rumbleGain.gain.setTargetAtTime(0.03 + Math.min(1, Math.abs(speedN)) * 0.20, t, 0.25);
    this._rumbleFilter.frequency.setTargetAtTime(150 + Math.abs(speedN) * 260, t, 0.3);
    if (this._rumbleSrc) this._rumbleSrc.playbackRate.setTargetAtTime(0.45 + Math.abs(speedN) * 0.75, t, 0.3);
  }

  stopTrainRumble() {
    if (!this._rumbleSrc) return;
    try {
      const src = this._rumbleSrc, g = this._rumbleGain;
      g.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.18);
      setTimeout(() => { try { src.stop(); } catch { /* already stopped */ } }, 800);
    } catch { /* ignore */ }
    this._rumbleSrc = null; this._rumbleGain = null;
  }

  crash(intensity = 0.6) {
    if (!this.ready) return;
    this._noiseBurst(0.28, 900, 0.5, 0.28 * intensity, 'bandpass');
    this._tone(90, 0.24, 'sine', 0.25 * intensity, 0, 45);
  }

  thunder() {
    if (!this.ready) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const src = ctx.createBufferSource(); src.buffer = this.noiseBuf; src.playbackRate.value = 0.33; src.loop = true;
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(380, t); f.frequency.exponentialRampToValueAtTime(70, t + 2.8);
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.55, t + 0.09); g.gain.exponentialRampToValueAtTime(0.3, t + 0.5); g.gain.exponentialRampToValueAtTime(0.16, t + 1.2); g.gain.exponentialRampToValueAtTime(0.0001, t + 3.4);
    src.connect(f); f.connect(g); g.connect(this.master); src.start(t); src.stop(t + 3.5);
  }

  birdChirp() {
    if (!this.ready) return;
    const base = 2300 + Math.random() * 1700;
    const n = 2 + Math.floor(Math.random() * 3);
    for (let i = 0; i < n; i++) {
      const f = base * (0.9 + Math.random() * 0.3);
      this._tone(f, 0.07 + Math.random() * 0.05, 'sine', 0.035, i * 0.11, f * 1.35);
    }
  }

  engineStart() { this.engineOn = true; if (this.ready) this._tone(70, 0.3, 'sawtooth', 0.08, 0, 110); }
  engineStop() { this.engineOn = false; if (this.engGain) this.engGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.08); }

  setEngine(on, speedN, throttle) {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    const targetGain = on ? 0.06 + 0.07 * Math.abs(throttle) + Math.min(0.08, speedN * 0.08) : 0.0001;
    this.engGain.gain.setTargetAtTime(targetGain, t, 0.09);
    const f = 38 + speedN * 105 + Math.abs(throttle) * 12;
    this.engOsc.frequency.setTargetAtTime(f, t, 0.12);
    this.engOsc2.frequency.setTargetAtTime(f * 0.5 + 0.6, t, 0.12);
    this.engFilter.frequency.setTargetAtTime(360 + speedN * 900, t, 0.15);
  }

  /** Per-frame ambience mixing. */
  update(dt, env, hour, inside, wetness = 0, nearRiver = false, paused = false) {
    if (!this.ready) return;
    if (this.ctx.state === 'suspended' && this.game.state === 'playing') this.resume();
    const t = this.ctx.currentTime;
    const noiseMul = inside ? 0.35 : 1;
    const trafficTarget = (inside ? 0.035 : 0.085) * (1 - (env.nightFactor || 0) * 0.45) * (1 + (env.rain || 0) * 0.2);
    this.trafficBase = (this.trafficBase || 0) + (trafficTarget - (this.trafficBase || 0)) * Math.min(1, dt * 2);
    this.trafficGain.gain.setTargetAtTime(this.trafficBase, t, 0.3);
    const rainTarget = Math.min(0.34, (env.rain || 0) * 0.36 * noiseMul);
    this.rainBase = (this.rainBase || 0) + (rainTarget - (this.rainBase || 0)) * Math.min(1, dt * 2.5);
    this.rainGain.gain.setTargetAtTime(this.rainBase, t, 0.2);
    this.rainFilter.frequency.setTargetAtTime(1800 + (env.rain || 0) * 1500, t, 0.4);
    const windTarget = inside ? 0.012 : 0.02 + (nearRiver ? 0.07 : 0) + (env.fogAmt || 0) * 0.03;
    this.windGain.gain.setTargetAtTime(windTarget, t, 0.5);
    const cricketTarget = inside ? 0 : Math.max(0, (env.nightFactor || 0) - 0.25) * (1 - (env.rain || 0) * 0.85) * 0.024;
    this.cricketGain.gain.setTargetAtTime(cricketTarget, t, 0.6);

    if (!paused) {
      this._birdTimer -= dt;
      if (this._birdTimer <= 0) {
        this._birdTimer = 3.5 + Math.random() * 7;
        const day = 1 - (env.nightFactor || 0);
        if (!inside && day > 0.45 && (env.rain || 0) < 0.25) this.birdChirp();
      }
    }
  }
}
