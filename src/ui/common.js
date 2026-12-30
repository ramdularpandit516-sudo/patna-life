// Shared UI helpers: extra labels, icons, avatar preview painter and the static world-map painter.
import { L } from '../core/i18n.js';
import { COLORS, LANDMARKS } from '../core/content.js';
import { esc } from '../core/util.js';

// Extra short labels not present in the main i18n dictionary.
export const X = {
  work: { en: 'Work', hi: 'काम' }, ghar: { en: 'Ghar', hi: 'घर' }, bank: { en: 'Bank', hi: 'बैंक' }, bag: { en: 'Bag', hi: 'बैग' },
  map: { en: 'Map', hi: 'नक्शा' }, coop: { en: 'Co-op', hi: 'साथी' }, settings: { en: 'Settings', hi: 'सेटिंग' },
  currentJob: { en: 'Profession', hi: 'पेशा' }, shiftsDone: { en: 'Shifts done', hi: 'पूरी शिफ्ट्स' }, hours: { en: 'Hours', hi: 'समय' },
  perShift: { en: 'per shift', hi: 'प्रति शिफ्ट' }, openNow: { en: 'Open now', hi: 'अभी खुला' }, closedNow: { en: 'Closed', hi: 'बंद' },
  needVehicle: { en: 'Company vehicle provided', hi: 'कंपनी की गाड़ी मिलेगी' }, walkJob: { en: 'On-site work', hi: 'साइट पर काम' },
  goThere: { en: 'Go there', hi: 'वहाँ जाओ' }, pin: { en: 'Pin', hi: 'रास्ता' },
  doorFar: { en: 'Go to the door to enter', hi: 'अंदर जाने के लिए दरवाज़े पर जाओ' }, enter: { en: 'Enter', hi: 'अंदर जाओ' },
  ownedVehicles: { en: 'Your vehicles', hi: 'आपकी गाड़ियाँ' }, locate: { en: 'Locate', hi: 'ढूँढो' }, inRoom: { en: 'In your room', hi: 'कमरे में' },
  totalWealth: { en: 'Total wealth', hi: 'कुल संपत्ति' }, rentDue: { en: 'Rent / day', hi: 'दैनिक किराया' }, debt: { en: 'Pending dues', hi: 'बकाया' },
  quick: { en: 'Quick', hi: 'झटपट' }, all: { en: 'All', hi: 'सब' }, today: { en: 'Today', hi: 'आज' },
  yourRoom: { en: 'Your room', hi: 'आपका कमरा' }, storageTitle: { en: 'Cupboard & storage', hi: 'अलमारी और सामान' },
  decorShop: { en: 'Decorate your room', hi: 'कमरा सजाओ' }, ownedTag2: { en: 'Placed', hi: 'लगा हुआ' },
  players: { en: 'Players', hi: 'खिलाड़ी' }, roomCode: { en: 'Room code', hi: 'रूम कोड' }, copy: { en: 'Copy', hi: 'कॉपी' },
  createRoom: { en: 'Create room', hi: 'रूम बनाओ' }, joinRoom: { en: 'Join room', hi: 'रूम जॉइन करो' }, leaveRoom: { en: 'Leave room', hi: 'रूम छोड़ो' },
  youHost: { en: 'You are the host', hi: 'आप होस्ट हैं' }, youGuest: { en: 'Guest', hi: 'मेहमान' }, connecting: { en: 'Connecting…', hi: 'जुड़ रहे हैं…' },
  offline: { en: 'Not connected', hi: 'जुड़े नहीं हो' }, send: { en: 'Send', hi: 'भेजो' }, sendGift: { en: 'Send money', hi: 'पैसे भेजो' },
  toPlayer: { en: 'To player', hi: 'किसे' }, amountRs: { en: 'Amount ₹', hi: 'रकम ₹' }, chatPh: { en: 'Say something in Patna style…', hi: 'पटना अंदाज़ में कुछ कहो…' },
  codePh: { en: '5-letter room code', hi: '5 अक्षर का रूम कोड' }, coopNote: { en: 'Rooms use a public MQTT broker. The host keeps the shared clock & weather; each player has their own wallet, bag and properties.', hi: 'रूम सार्वजनिक MQTT ब्रोकर से जुड़ते हैं। मेज़बान समय और मौसम संभालता है; हर खिलाड़ी का अपना पैसा, बैग और प्रॉपर्टी होती है।' },
  coopSolo: { en: 'Start a life first, then open Co-op from your phone.', hi: 'पहले जीवन शुरू करो, फिर फोन से साथी (Co-op) खोलो।' },
  tutorials: { en: 'How to play', hi: 'कैसे खेलें' }, replayTutorial: { en: 'Show tutorial again', hi: 'ट्यूटोरियल फिर दिखाओ' },
  resetSave: { en: 'Reset save & start over', hi: 'सेव मिटाकर नए सिरे से' }, resetConfirm: { en: 'This deletes your saved life in this browser. Are you sure?', hi: 'इससे इस ब्राउज़र में सेव किया जीवन मिट जाएगा। पक्का?' },
  controlsTitle: { en: 'Controls', hi: 'कंट्रोल्स' }, yesReset: { en: 'Yes, reset everything', hi: 'हाँ, सब मिटाओ' },
  nearest: { en: 'Nearest', hi: 'सबसे नज़दीक' }, discovered: { en: 'Landmarks discovered', hi: 'खोजे गए स्थान' },
  workHint: { en: 'Pick any profession. Each shift is paid in cash when you finish all its steps.', hi: 'कोई भी पेशा चुनो। सारे स्टेप पूरे होने पर शिफ्ट का पैसा नकद मिलता है।' },
  ownNote: { en: 'Owned homes can be rented out for daily income while you live elsewhere.', hi: 'अपने घर को किराए पर देकर रोज़ आमदनी कमाओ।' },
  shopHint: { en: 'Ask the shopkeeper to see today\'s stock.', hi: 'दुकानदार से आज का सामान देखो।' },
  rentIncomeLabel: { en: 'Rent income / day', hi: 'किराया आमदनी / दिन' },
  decorNone: { en: 'No decor bought yet for this home.', hi: 'इस घर के लिए अभी कोई सजावट नहीं खरीदी।' },
  sizeM: { en: 'm', hi: 'मी' }, km: { en: 'km', hi: 'किमी' },
  story: { en: 'Story', hi: 'कहानी' }, case: { en: 'Case', hi: 'केस' },
  tokri: { en: 'Bag', hi: 'बैग' },
};

export function tx(k, fallback) { const o = X[k]; return o ? L(o) : (fallback != null ? fallback : k); }

export function weatherIcon(id) {
  return { sunny: '☀️', cloudy: '⛅', rain: '🌧️', heavy: '🌧️', thunder: '⛈️', fog: '🌫️' }[id] || '☀️';
}

/** Rough Patna-feel temperature by month + hour + weather. */
export function tempFor(monthIdx, hour, wid) {
  // Jan..Dec normal highs (approx Patna)
  const base = [17, 21, 28, 34, 36, 35, 31, 30, 30, 28, 24, 19][monthIdx % 12];
  const diurnal = Math.sin(((hour - 9) / 24) * Math.PI * 2) * 5.5;
  const wAdj = { sunny: 1.5, cloudy: -0.5, rain: -3.5, heavy: -4.5, thunder: -4, fog: -1.5 }[wid] || 0;
  return Math.round(base + diurnal + wAdj);
}

export function fmtDist(m) {
  return m >= 1000 ? (m / 1000).toFixed(1) + ' ' + tx('km') : Math.round(m) + ' ' + tx('sizeM');
}

/** 2D stylised avatar preview (no second WebGL context needed). */
export function drawAvatarPreview(canvas, opts) {
  const dpr = 2, W = 150, H = 150;
  canvas.width = W * dpr; canvas.height = H * dpr;
  const x = canvas.getContext('2d'); x.scale(dpr, dpr);
  const skin = COLORS.skin[opts.skin % COLORS.skin.length];
  const outfit = COLORS.outfit[opts.outfit % COLORS.outfit.length];
  const hair = COLORS.hair[opts.hair % COLORS.hair.length];
  // backdrop
  const bg = x.createRadialGradient(W / 2, H * 0.3, 8, W / 2, H * 0.5, W * 0.75);
  bg.addColorStop(0, 'rgba(255,220,160,0.35)'); bg.addColorStop(1, 'rgba(10,20,32,0)');
  x.fillStyle = bg; x.fillRect(0, 0, W, H);
  // shoulders / torso
  x.fillStyle = outfit;
  x.beginPath(); x.moveTo(24, 150); x.quadraticCurveTo(26, 108, 60, 100); x.lineTo(90, 100); x.quadraticCurveTo(124, 108, 126, 150); x.closePath(); x.fill();
  if (opts.gender === 'f') {
    // dupatta / pallu
    x.fillStyle = 'rgba(255,255,255,0.28)';
    x.beginPath(); x.moveTo(44, 102); x.quadraticCurveTo(72, 128, 96, 150); x.lineTo(112, 150); x.quadraticCurveTo(86, 118, 62, 98); x.closePath(); x.fill();
  } else {
    // collar
    x.strokeStyle = 'rgba(0,0,0,0.28)'; x.lineWidth = 3;
    x.beginPath(); x.moveTo(62, 101); x.lineTo(75, 114); x.lineTo(88, 101); x.stroke();
  }
  // neck
  x.fillStyle = shade2(skin, -0.08); x.fillRect(65, 88, 20, 18);
  // head
  x.fillStyle = skin; x.beginPath(); x.ellipse(75, 64, 24, 28, 0, 0, Math.PI * 2); x.fill();
  // ears
  x.beginPath(); x.ellipse(51, 66, 5, 7, 0, 0, Math.PI * 2); x.ellipse(99, 66, 5, 7, 0, 0, Math.PI * 2); x.fill();
  // hair
  x.fillStyle = hair;
  if (opts.gender === 'f') {
    x.beginPath(); x.ellipse(75, 52, 27, 24, 0, Math.PI, Math.PI * 2); x.fill();
    x.beginPath(); x.moveTo(49, 58); x.quadraticCurveTo(42, 100, 52, 118); x.lineTo(64, 104); x.quadraticCurveTo(56, 86, 57, 62); x.closePath(); x.fill();
    x.beginPath(); x.moveTo(101, 58); x.quadraticCurveTo(108, 100, 98, 118); x.lineTo(86, 104); x.quadraticCurveTo(94, 86, 93, 62); x.closePath(); x.fill();
    x.beginPath(); x.arc(75, 34, 13, 0, Math.PI * 2); x.fill(); // bun
  } else {
    x.beginPath(); x.ellipse(75, 46, 25, 17, 0, Math.PI, Math.PI * 2); x.fill();
    x.beginPath(); x.ellipse(57, 54, 7, 13, 0.25, 0, Math.PI * 2); x.ellipse(93, 54, 7, 13, -0.25, 0, Math.PI * 2); x.fill();
  }
  // eyes, brows, nose, smile
  x.fillStyle = '#1b1512';
  x.beginPath(); x.ellipse(65, 66, 2.4, 3.1, 0, 0, Math.PI * 2); x.ellipse(85, 66, 2.4, 3.1, 0, 0, Math.PI * 2); x.fill();
  x.strokeStyle = 'rgba(0,0,0,0.45)'; x.lineWidth = 1.8;
  x.beginPath(); x.moveTo(60, 59); x.quadraticCurveTo(65, 57, 70, 59); x.moveTo(80, 59); x.quadraticCurveTo(85, 57, 90, 59); x.stroke();
  x.strokeStyle = shade2(skin, -0.25); x.lineWidth = 1.6;
  x.beginPath(); x.moveTo(75, 68); x.quadraticCurveTo(72, 75, 76, 76); x.stroke();
  x.strokeStyle = '#5a2a22'; x.lineWidth = 2;
  x.beginPath(); x.moveTo(67, 82); x.quadraticCurveTo(75, 87, 84, 81); x.stroke();
  if (opts.gender !== 'f') { x.fillStyle = hair; x.beginPath(); x.ellipse(75, 79, 9, 2.6, 0, 0, Math.PI * 2); x.fill(); }
  // bindi for female
  if (opts.gender === 'f') { x.fillStyle = '#c22b2b'; x.beginPath(); x.arc(75, 55, 2.3, 0, Math.PI * 2); x.fill(); }
}

function shade2(hex, amt) {
  const n = parseInt(hex.replace('#', ''), 16);
  let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  r = Math.max(0, Math.min(255, Math.round(r + amt * 255)));
  g = Math.max(0, Math.min(255, Math.round(g + amt * 255)));
  b = Math.max(0, Math.min(255, Math.round(b + amt * 255)));
  return `rgb(${r},${g},${b})`;
}

// ---------------------------------------------------------------------------
// World map painter (cached static background + live markers)
// ---------------------------------------------------------------------------
const MAP_BOUNDS = { minX: -7050, maxX: 9050, minZ: -5450, maxZ: 5150 };

export class MapPainter {
  constructor(game) {
    this.game = game;
    this.bg = null;
    this.bgW = 0; this.bgH = 0;
    this.guides = [];
  }

  _toMap(x, z, w, h) {
    const b = MAP_BOUNDS;
    return [((x - b.minX) / (b.maxX - b.minX)) * w, ((z - b.minZ) / (b.maxZ - b.minZ)) * h];
  }
  _fromMap(px, py, w, h) {
    const b = MAP_BOUNDS;
    return [b.minX + (px / w) * (b.maxX - b.minX), b.minZ + (py / h) * (b.maxZ - b.minZ)];
  }

  _buildBg(w, h) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const x = c.getContext('2d');
    // land
    const g = x.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, '#15251f'); g.addColorStop(0.5, '#16262b'); g.addColorStop(1, '#141f2c');
    x.fillStyle = g; x.fillRect(0, 0, w, h);
    const data = this.game.data;
    const P = (wx, wz) => this._toMap(wx, wz, w, h);
    // parks
    x.fillStyle = 'rgba(72, 138, 84, 0.55)';
    for (const pk of data.parks) {
      const p = pk.p; x.beginPath();
      for (let i = 0; i < p.length; i += 2) { const [px, py] = P(p[i], p[i + 1]); if (i === 0) x.moveTo(px, py); else x.lineTo(px, py); }
      x.closePath(); x.fill();
    }
    // water
    x.fillStyle = 'rgba(56, 120, 178, 0.85)';
    for (const wt of data.water) {
      const p = wt.p; x.beginPath();
      for (let i = 0; i < p.length; i += 2) { const [px, py] = P(p[i], p[i + 1]); if (i === 0) x.moveTo(px, py); else x.lineTo(px, py); }
      x.closePath(); x.fill();
    }
    // roads by class (low importance first)
    const order = { service: 1, residential: 2, unclassified: 2, living_street: 2, footway: 0, path: 0, pedestrian: 1, track: 0, cycleway: 0, steps: 0, tertiary: 3, secondary: 4, primary: 5, trunk: 6, trunk_link: 5, motorway: 6, motorway_link: 5 };
    const style = {
      0: ['#56636b', 0.55, 1], 1: ['#5b666d', 0.9, 1.2], 2: ['#7d858a', 1, 1.5],
      3: ['#b7ad8c', 1.15, 2.1], 4: ['#e0b45a', 1.3, 2.8], 5: ['#ff9f43', 1.6, 3.4], 6: ['#ff7a2f', 2.0, 4.4],
    };
    const roads = data.roads;
    const idx = Object.keys(style).map(() => []);
    for (const r of roads) { const k = order[r.c]; if (k != null) idx[k].push(r); }
    for (let k = 0; k <= 6; k++) {
      const [col, alpha, lw] = style[k];
      x.strokeStyle = col; x.globalAlpha = alpha; x.lineWidth = lw; x.lineJoin = 'round'; x.lineCap = 'round';
      x.beginPath();
      for (const r of idx[k]) {
        const p = r.p;
        for (let i = 0; i < p.length; i += 2) { const [px, py] = P(p[i], p[i + 1]); if (i === 0) x.moveTo(px, py); else x.lineTo(px, py); }
      }
      x.stroke();
    }
    x.globalAlpha = 1;
    // rail
    x.strokeStyle = 'rgba(220,220,230,0.45)'; x.lineWidth = 1.2; x.setLineDash([4, 4]);
    x.beginPath();
    for (const rl of data.rails) { const p = rl.p; for (let i = 0; i < p.length; i += 2) { const [px, py] = P(p[i], p[i + 1]); if (i === 0) x.moveTo(px, py); else x.lineTo(px, py); } }
    x.stroke(); x.setLineDash([]);
    // landmark dots (labels drawn live)
    for (const lm of LANDMARKS) {
      const [px, py] = P(lm.pos[0], lm.pos[1]);
      x.fillStyle = 'rgba(255, 214, 138, 0.95)'; x.strokeStyle = 'rgba(8,14,22,0.9)'; x.lineWidth = 1.5;
      x.beginPath(); x.arc(px, py, 3.2, 0, Math.PI * 2); x.fill(); x.stroke();
    }
    this.bg = c; this.bgW = w; this.bgH = h;
  }

  /** Draw onto a canvas with an arbitrary pixel size. */
  draw(canvas, opts = {}) {
    const g = this.game;
    const w = canvas.width, h = canvas.height;
    if (!this.bg || this.bgW !== w || this.bgH !== h) this._buildBg(w, h);
    const x = canvas.getContext('2d');
    x.drawImage(this.bg, 0, 0);
    const P = (wx, wz) => this._toMap(wx, wz, w, h);
    const fs = Math.max(11, Math.round(w / 62));
    // landmark labels (avoid clutter: show all, prio bigger)
    x.textAlign = 'center'; x.textBaseline = 'top';
    for (const lm of LANDMARKS) {
      const [px, py] = P(lm.pos[0], lm.pos[1]);
      if (px < 20 || px > w - 20 || py < 10 || py > h - 24) continue;
      const seen = g.profile?.seenLandmarks?.includes(lm.id);
      const name = L(lm.name);
      x.font = `700 ${Math.round(fs * (lm.prio === 1 ? 1.15 : 1))}px "Segoe UI", "Nirmala UI", sans-serif`;
      const tw = x.measureText(name).width + 10;
      x.fillStyle = seen ? 'rgba(8,14,22,0.72)' : 'rgba(8,14,22,0.45)';
      const bx = Math.max(2, Math.min(w - tw - 2, px - tw / 2));
      x.beginPath(); x.roundRect ? x.roundRect(bx, py + 6, tw, fs + 6, 5) : x.rect(bx, py + 6, tw, fs + 6); x.fill();
      x.fillStyle = seen ? '#ffe4b0' : '#b9c2c8';
      x.fillText(name, bx + tw / 2, py + 9);
    }
    // peers
    if (g.coop) {
      for (const p of g.coop.peers.values()) {
        if (p.x == null || p.fresh) continue;
        const [px, py] = P(p.x, p.z);
        x.fillStyle = '#7ad9ff'; x.strokeStyle = '#06202e'; x.lineWidth = 2;
        x.beginPath(); x.arc(px, py, 4.5, 0, Math.PI * 2); x.fill(); x.stroke();
        x.font = `700 ${fs}px "Segoe UI", sans-serif`; x.fillStyle = '#c9efff'; x.textBaseline = 'bottom'; x.fillText(p.name, px, py - 5); x.textBaseline = 'top';
      }
    }
    // guide / active target
    const tgt = g.activeTargets ? g.activeTargets() : [];
    for (const tg of tgt) {
      const [px, py] = P(tg.x, tg.z);
      x.strokeStyle = tg.color || '#5ff2dc'; x.lineWidth = 2.5;
      const r = 7 + Math.sin(performance.now() / 260) * 2;
      x.beginPath(); x.arc(px, py, r, 0, Math.PI * 2); x.stroke();
      x.beginPath(); x.moveTo(px, py - r - 4); x.lineTo(px - 5, py - r - 11); x.lineTo(px + 5, py - r - 11); x.closePath(); x.fillStyle = tg.color || '#5ff2dc'; x.fill();
    }
    // player marker
    const v = g.vehicleSys?.driving;
    const plx = v ? v.x : g.player.x, plz = v ? v.z : g.player.z;
    const ph = v ? v.heading : (g.player.inside ? g.player.camYaw : g.player.heading);
    const [px, py] = P(plx, plz);
    x.save(); x.translate(px, py); x.rotate(-ph + Math.PI); // forward (sin h, cos h) in map: x→right, z→down
    x.fillStyle = '#ffd166'; x.strokeStyle = '#2a1704'; x.lineWidth = 2;
    x.beginPath(); x.moveTo(0, -10); x.lineTo(7, 8); x.lineTo(0, 4); x.lineTo(-7, 8); x.closePath(); x.fill(); x.stroke();
    x.restore();
    // clicking on the map pins a waypoint
    if (opts.clickable) {
      canvas.onclick = (ev) => {
        const r = canvas.getBoundingClientRect();
        const [wx, wz] = this._fromMap((ev.clientX - r.left) / r.width * w, (ev.clientY - r.top) / r.height * h, w, h);
        g.setGuide(wx, wz, tx('pin'));
      };
    }
  }
}
