// Co-op rooms over MQTT-over-WebSocket (public EMQX broker). Host-authoritative world clock and
// weather; every peer's own wallet, bag and properties stay personal (validated locally by the
// same applyAction rules). Peers exchange positions, vehicles, chat, sleep requests and gifts.
import { MqttLite } from './mqttLite.js';

const BROKER_URL = 'wss://broker.emqx.io:8084/mqtt';
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const BASE = 'patnalife/v1/r/';

export function makeRoomCode(len = 5) {
  let s = '';
  for (let i = 0; i < len; i++) s += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
  return s;
}

export function normalizeRoomCode(s) {
  const clean = String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
  return clean.length >= 4 ? clean : '';
}

export class CoopSystem {
  /**
   * @param {object} game
   * @param {object} handlers { onStatus(status, detail), onPeers(), onChat(msg), onState(state), onGift(fromName, amount), onSleepRequest(), onHostChanged() }
   */
  constructor(game, handlers = {}) {
    this.game = game;
    this.h = handlers;
    this.client = null;
    this.status = 'disconnected'; // disconnected | connecting | connected | error
    this.room = null;
    this.clientId = 'pl-' + Math.random().toString(36).slice(2, 10);
    this.isHost = false;
    this.hostId = null;
    this.peers = new Map();       // id -> {id, name, look, x, z, heading, vehicle, moving, lastSeen, inVehicle}
    this.topic = null;
    this.posTimer = null;
    this.stateTimer = null;
    this._hostTimeout = null;
    this._lastPos = { x: null, z: null, heading: 0, vehicle: null, moving: 0 };
    this.rtt = 0;
    this.connectedAt = 0;
    this._tick = 0;
  }

  _setStatus(s, detail = '') { this.status = s; this.h.onStatus?.(s, detail); }

  connect(roomCode) {
    const code = normalizeRoomCode(roomCode);
    if (!code) { this._setStatus('error', 'badCode'); return false; }
    this.disconnect(true);
    this.room = code;
    this.topic = BASE + code;
    this.isHost = false; this.hostId = null;
    this.peers.clear();
    this._setStatus('connecting');
    const profile = this.game.profile.profile;
    const look = { gender: profile.gender, skin: profile.skin, outfit: profile.outfit, hair: profile.hair };
    this.client = new MqttLite({
      url: BROKER_URL,
      clientId: this.clientId,
      keepalive: 20,
      onConnect: () => this._onConnect(look),
      onMessage: (topic, text) => this._onMessage(text),
      onClose: () => { if (this.status !== 'disconnected') this._setStatus('error', 'closed'); this._stopTimers(); },
      onError: (e) => { if (this.status === 'connecting' || this.status === 'connected') this._setStatus('error', e.message || 'net'); },
    });
    this.client.connect();
    return true;
  }

  _onConnect(look) {
    this.connectedAt = Date.now();
    this.client.subscribe(this.topic);
    this._setStatus('connected');
    // announce ourselves
    this._pub({
      t: 'hello', f: this.clientId, name: this.game.profile.profile.name, look,
      pos: this._selfPos(), host: this.isHost,
    });
    // if no host answers quickly, we become host
    clearTimeout(this._hostTimeout);
    this._hostTimeout = setTimeout(() => {
      if (this.status === 'connected' && !this.hostId) this._becomeHost();
    }, 1700);
    // periodic position broadcast
    clearInterval(this.posTimer);
    this.posTimer = setInterval(() => this.sendPos(), 110);
    // host keeps broadcasting clock + weather
    clearInterval(this.stateTimer);
    this.stateTimer = setInterval(() => { if (this.isHost) this.broadcastState(); this._reapPeers(); }, 2000);
  }

  _stopTimers() {
    clearInterval(this.posTimer); clearInterval(this.stateTimer); clearTimeout(this._hostTimeout);
    this.posTimer = null; this.stateTimer = null;
  }

  disconnect(silent = false) {
    this._stopTimers();
    if (this.client) {
      try { if (this.client.connected && this.topic) this._pub({ t: 'bye', f: this.clientId }); } catch { /* ignore */ }
      try { this.client.close(); } catch { /* ignore */ }
      this.client = null;
    }
    this.peers.clear(); this.room = null; this.topic = null; this.isHost = false; this.hostId = null;
    this.status = 'disconnected';
    if (!silent) { this._setStatus('disconnected'); this.h.onPeers?.(); this.h.onHostChanged?.(); }
  }

  _pub(obj) { if (this.client && this.client.connected) this.client.publish(this.topic, JSON.stringify(obj)); }

  _selfPos() {
    const g = this.game;
    const v = g.vehicleSys?.driving;
    return {
      x: +(v ? v.x : g.player.x).toFixed(2), z: +(v ? v.z : g.player.z).toFixed(2),
      heading: +(v ? v.heading : g.player.heading).toFixed(2),
      vehicle: v ? v.type : null, vy: v ? +v.speed.toFixed(1) : 0,
      moving: +((g.player.moving || 0)).toFixed(2), inside: !!g.player.inside,
    };
  }

  _becomeHost() {
    if (this.isHost) return;
    this.isHost = true; this.hostId = this.clientId;
    this._pub({ t: 'host', f: this.clientId, clock: this._clockState(), weather: this._weatherState() });
    this.broadcastState();
    this.h.onHostChanged?.();
    this.h.onStatus?.(this.status, 'host');
  }

  _clockState() { const c = this.game.profile.clock; return { minutes: +c.minutes.toFixed(1), day: c.day }; }
  _weatherState() { const s = this.game.weather.serialize(); return s; }

  broadcastState() {
    if (!this.isHost) return;
    this._pub({ t: 'state', f: this.clientId, clock: this._clockState(), weather: this._weatherState(), hostId: this.clientId, ts: Date.now() });
  }

  sendPos() {
    if (this.status !== 'connected') return;
    const p = this._selfPos();
    const lp = this._lastPos;
    // skip identical frames except a slow keepalive every ~10 ticks
    const same = lp.x === p.x && lp.z === p.z && lp.heading === p.heading && lp.vehicle === p.vehicle && lp.moving === p.moving && !(this._tick++ % 10 === 0);
    this._lastPos = p;
    if (same) return;
    const prof = this.game.profile.profile;
    this._pub({ t: 'pos', f: this.clientId, name: prof.name, look: { gender: prof.gender, skin: prof.skin, outfit: prof.outfit, hair: prof.hair }, ...p });
  }

  sendChat(text) {
    const clean = String(text || '').trim().slice(0, 180);
    if (!clean || this.status !== 'connected') return false;
    this._pub({ t: 'chat', f: this.clientId, name: this.game.profile.profile.name, text: clean, ts: Date.now() });
    return true;
  }

  sendSleepRequest() {
    if (this.status !== 'connected') return;
    this._pub({ t: 'sleepReq', f: this.clientId, name: this.game.profile.profile.name });
  }

  sendGift(toId, fromName, amount) {
    if (this.status !== 'connected' || !toId) return;
    this._pub({ t: 'gift', f: this.clientId, to: toId, from: fromName, amount });
  }

  requestState() { this._pub({ t: 'needState', f: this.clientId }); }

  _reapPeers() {
    const now = Date.now();
    let changed = false;
    for (const [id, p] of this.peers) {
      if (now - p.lastSeen > 9000) { this.peers.delete(id); changed = true; }
    }
    if (changed) this.h.onPeers?.();
  }

  _onMessage(text) {
    let m; try { m = JSON.parse(text); } catch { return; }
    if (!m || m.f === this.clientId) return;
    const now = Date.now();
    switch (m.t) {
      case 'hello': {
        const peer = this._upsertPeer(m, now);
        if (this.isHost) {
          clearTimeout(this._hostTimeout);
          this._pub({ t: 'state', f: this.clientId, clock: this._clockState(), weather: this._weatherState(), hostId: this.clientId, ts: now, for: m.f });
          this._pub({ t: 'host', f: this.clientId });
        } else if (!this.hostId) {
          clearTimeout(this._hostTimeout);
        }
        if (this.isHost) this.sendPos();
        this.h.onPeers?.();
        break;
      }
      case 'host': {
        if (m.f === this.clientId) break;
        if (this.isHost && this.clientId < m.f) break; // keep lower id as host
        if (this.isHost) { this.isHost = false; }
        clearTimeout(this._hostTimeout);
        this.hostId = m.f;
        if (!this.peers.has(m.f)) this.peers.set(m.f, { id: m.f, name: m.name || 'Host', look: null, x: 0, z: 0, heading: 0, vehicle: null, moving: 0, lastSeen: now, nameOnly: true });
        this.h.onHostChanged?.();
        this.h.onStatus?.(this.status, this.isHost ? 'host' : 'guest');
        break;
      }
      case 'state': {
        if (m.hostId && m.hostId !== this.clientId) this.hostId = m.hostId;
        if (this.isHost && this.hostId && this.hostId !== this.clientId) { this.isHost = false; this.h.onHostChanged?.(); }
        this.h.onState?.(m);
        break;
      }
      case 'pos': {
        this._upsertPeer(m, now);
        break;
      }
      case 'chat': {
        this.h.onChat?.({ id: m.f, name: m.name || 'Player', text: String(m.text || '').slice(0, 180), ts: m.ts || now, self: false });
        break;
      }
      case 'gift': {
        if (m.to === this.clientId) this.h.onGift?.(m.from || 'Player', Math.floor(Number(m.amount) || 0), m.f);
        break;
      }
      case 'sleepReq': {
        if (this.isHost) { this.h.onSleepRequest?.(m.f, m.name || 'Player'); }
        break;
      }
      case 'wake': {
        // host woke the room after sleeping
        this.h.onState?.({ clock: m.clock, weather: m.weather, hostId: this.hostId, ts: now });
        this.h.onRoomWake?.(m.notes || []);
        break;
      }
      case 'needState': {
        if (this.isHost) this.broadcastState();
        break;
      }
      case 'bye': {
        if (this.peers.delete(m.f)) this.h.onPeers?.();
        if (this.hostId === m.f && !this.isHost) {
          this.hostId = null;
          // wait briefly, then take over if nobody else does
          clearTimeout(this._hostTimeout);
          this._hostTimeout = setTimeout(() => { if (this.status === 'connected' && !this.hostId) this._becomeHost(); }, 1200 + Math.random() * 800);
          this.h.onHostChanged?.();
        }
        break;
      }
      case 'ping': this._pub({ t: 'pong', f: this.clientId, to: m.f }); break;
      case 'pong': if (m.to === this.clientId) this.rtt = now - m.ts; break;
    }
  }

  _upsertPeer(m, now) {
    let p = this.peers.get(m.f);
    if (!p) {
      p = { id: m.f, name: m.name || 'Patnaite', look: m.look || null, x: 0, z: 0, heading: 0, vehicle: null, moving: 0, lastSeen: now, fresh: true };
      this.peers.set(m.f, p);
    }
    if (m.name) p.name = m.name;
    if (m.look) p.look = m.look;
    if (m.x != null) { p.x = m.x; p.z = m.z; p.heading = m.heading || 0; p.vehicle = m.vehicle || null; p.moving = m.moving || 0; p.inside = !!m.inside; p.vy = m.vy || 0; p.fresh = false; }
    p.lastSeen = now;
    this.h.onPeers?.();
    return p;
  }

  /** Heartbeat ping for RTT display. */
  ping() { if (this.client && this.client.connected) this._pub({ t: 'ping', f: this.clientId, ts: Date.now() }); }

  hostAnnounceWake(notes) {
    if (!this.isHost) return;
    this._pub({ t: 'wake', f: this.clientId, clock: this._clockState(), weather: this._weatherState(), notes });
  }
}
