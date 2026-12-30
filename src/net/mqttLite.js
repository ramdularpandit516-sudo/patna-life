// Minimal MQTT 3.1.1-over-WebSocket client (QoS 0 only) — enough for real-time co-op rooms
// on public MQTT brokers, with zero dependencies. Works in browsers and Node 22+ (global WebSocket).

function encStr(s) {
  const b = new TextEncoder().encode(String(s));
  const out = new Uint8Array(2 + b.length);
  out[0] = (b.length >> 8) & 255; out[1] = b.length & 255;
  out.set(b, 2);
  return out;
}
function encLen(n) {
  const out = [];
  do { let d = n % 128; n = Math.floor(n / 128); if (n > 0) d |= 128; out.push(d); } while (n > 0);
  return out;
}
function concat(parts) {
  let len = 0; for (const p of parts) len += p.length;
  const out = new Uint8Array(len); let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
}
function packet(type, body) {
  const len = encLen(body.length);
  const out = new Uint8Array(1 + len.length + body.length);
  out[0] = type; out.set(len, 1); out.set(body, 1 + len.length);
  return out;
}

export class MqttLite {
  /**
   * @param {object} opts { url, clientId, keepalive, onConnect, onMessage(topic, text), onClose, onError }
   */
  constructor(opts) {
    this.url = opts.url;
    this.clientId = opts.clientId || ('pl_' + Math.random().toString(36).slice(2, 10));
    this.keepalive = opts.keepalive || 30;
    this.onConnect = opts.onConnect || (() => {});
    this.onMessage = opts.onMessage || (() => {});
    this.onClose = opts.onClose || (() => {});
    this.onError = opts.onError || (() => {});
    this.ws = null;
    this.connected = false;
    this.closedByUser = false;
    this.buf = new Uint8Array(0);
    this.pid = 1;
    this.pingTimer = null;
    this.connectTimer = null;
    this.lastRx = 0;
  }
  connect() {
    this.closedByUser = false;
    if (typeof WebSocket === 'undefined') { this.onError(new Error('WebSocket not available')); return; }
    try { this.ws = new WebSocket(this.url, 'mqtt'); } catch (e) { this.onError(e); return; }
    this.ws.binaryType = 'arraybuffer';
    this.connectTimer = setTimeout(() => {
      if (!this.connected) { this.onError(new Error('Connection timeout')); this.close(); }
    }, 9000);
    this.ws.onopen = () => {
      // CONNECT
      const body = concat([
        encStr('MQTT'), new Uint8Array([4, 0x02, (this.keepalive >> 8) & 255, this.keepalive & 255]), encStr(this.clientId),
      ]);
      this._send(packet(0x10, body));
    };
    this.ws.onmessage = (ev) => {
      const data = ev.data instanceof ArrayBuffer ? new Uint8Array(ev.data) : new TextEncoder().encode(String(ev.data));
      this._onData(data);
    };
    this.ws.onerror = () => { this.onError(new Error('WebSocket error')); };
    this.ws.onclose = () => {
      this.connected = false; clearInterval(this.pingTimer); clearTimeout(this.connectTimer);
      if (!this.closedByUser) this.onClose();
    };
  }
  _send(bytes) {
    if (this.ws && this.ws.readyState === 1) { try { this.ws.send(bytes); } catch (e) { this.onError(e); } }
  }
  _onData(data) {
    const nb = new Uint8Array(this.buf.length + data.length);
    nb.set(this.buf, 0); nb.set(data, this.buf.length); this.buf = nb;
    // parse as many packets as available
    let off = 0;
    while (true) {
      if (this.buf.length - off < 2) break;
      let mult = 1, rem = 0, i = off + 1, done = false;
      while (i < this.buf.length && i - off <= 4) {
        const b = this.buf[i++]; rem += (b & 127) * mult; mult *= 128;
        if ((b & 128) === 0) { done = true; break; }
      }
      if (!done) break;
      const hdrLen = i - off;
      if (this.buf.length - off < hdrLen + rem) break;
      const type = this.buf[off] & 0xF0;
      const flags = this.buf[off] & 0x0F;
      const body = this.buf.subarray(off + hdrLen, off + hdrLen + rem);
      this._handle(type, flags, body);
      off += hdrLen + rem;
    }
    if (off > 0) this.buf = this.buf.slice(off);
  }
  _handle(type, flags, body) {
    if (type === 0x20) { // CONNACK
      const rc = body.length >= 2 ? body[1] : 1;
      if (rc === 0) {
        this.connected = true;
        clearTimeout(this.connectTimer);
        this.lastRx = Date.now();
        clearInterval(this.pingTimer);
        this.pingTimer = setInterval(() => this._ping(), Math.max(8, this.keepalive * 0.45) * 1000);
        this.onConnect();
      } else {
        this.onError(new Error('MQTT CONNACK refused rc=' + rc));
        this.close();
      }
    } else if (type === 0x30) { // PUBLISH
      const qos = (flags >> 1) & 3;
      if (body.length < 2) return;
      const tlen = (body[0] << 8) | body[1];
      const topic = new TextDecoder().decode(body.subarray(2, 2 + tlen));
      let p = 2 + tlen;
      if (qos > 0) {
        const pid = (body[p] << 8) | body[p + 1]; p += 2;
        if (qos === 1) this._send(new Uint8Array([0x40, 0x02, (pid >> 8) & 255, pid & 255]));
      }
      const text = new TextDecoder().decode(body.subarray(p));
      try { this.onMessage(topic, text); } catch (e) { console.error('[mqtt] handler', e); }
    } else if (type === 0xD0) { // PINGRESP
      this.lastRx = Date.now();
    }
  }
  _ping() {
    if (!this.connected) return;
    // if broker went silent for > 2.2 keepalive periods, consider dead
    if (this.lastRx && Date.now() - this.lastRx > this.keepalive * 2200) { this.onError(new Error('Broker ping timeout')); this.close(); return; }
    this._send(new Uint8Array([0xC0, 0x00]));
  }
  subscribe(topic) {
    const pid = (this.pid++ % 65535) || 1;
    const body = concat([new Uint8Array([(pid >> 8) & 255, pid & 255]), encStr(topic), new Uint8Array([0])]);
    this._send(packet(0x82, body));
  }
  publish(topic, text) {
    if (!this.connected) return false;
    const body = concat([encStr(topic), new TextEncoder().encode(String(text))]);
    this._send(packet(0x30, body));
    return true;
  }
  close() {
    this.closedByUser = true;
    clearInterval(this.pingTimer); clearTimeout(this.connectTimer);
    this.connected = false;
    if (this.ws) {
      try { if (this.ws.readyState === 1) this.ws.send(new Uint8Array([0xE0, 0x00])); } catch { /* ignore */ }
      try { this.ws.close(); } catch { /* ignore */ }
      this.ws = null;
    }
  }
}
