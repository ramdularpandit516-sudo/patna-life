// Phone pages (Work, Ghar, Bank, Bag, Map, Co-op, Settings) and shared property-listing markup.
import { t, L, fmtMoney, formatHourRange } from '../core/i18n.js';
import {
  SHOPS, ITEMS, JOBS, JOB_BY_ID, PROPERTIES, PROPERTY_BY_ID, DECOR, LANDMARKS, VEHICLE_SPECS,
} from '../core/content.js';
import { isOpen, sellPrice, rentIncome, propertyAccess, totalWealth } from '../core/state.js';
import { esc, formatClock } from '../core/util.js';
import { tx, fmtDist } from './common.js';
import { storyState, SKILL_NAMES, skillLevel, TRAININGS } from '../core/lifecontent.js';

const VEH_ICON = { auto: '🛺', taxi_auto: '🛺', erickshaw: '🚌', sedan: '🚗', scooter: '🛵', bike: '🏍️', cycle: '🚲', bus: '🚌', truck: '🚚' };

function sec(title, extra = '') { return `<div class="sec-title">${title}${extra ? `<small>${extra}</small>` : ''}</div>`; }

// ---------------------------------------------------------------------------
// Work
// ---------------------------------------------------------------------------
export function workPage(g) {
  const p = g.profile; const mins = p.clock.minutes;
  const prof = JOB_BY_ID[p.job.profession];
  const a = p.job.active; const aj = a ? JOB_BY_ID[a.jobId] : null;
  let html = sec(tx('work'), esc(tx('workHint')));
  if (prof) html += `<div class="notice" style="margin-bottom:10px">${tx('currentJob')}: <b>${prof.icon} ${esc(L(prof.title))}</b> · ${tx('perShift')} <b class="green-txt">₹${prof.pay}</b></div>`;
  if (aj) {
    html += `<div class="job-card active"><div class="jh"><div class="ji">${aj.icon}</div><div class="grow"><h4>${esc(L(aj.title))} <span class="pill teal">${t('onShift')}</span></h4><p>${esc(L(aj.site))} · ${t('steps')} ${a.step}/${aj.steps}</p></div></div>
      <div class="jf"><span class="muted small-txt">${esc(g.jobs?.hudInfo()?.hint || '')}</span><button class="btn small danger" data-act="job-abandon">${t('endShift')}</button></div></div>`;
  }
  // laptop freelance task (works from the home computer, office laptop, or phone hotspot)
  html += `<div class="job-card"><div class="jh"><div class="ji">💻</div><div class="grow"><h4>${g.lang === 'hi' ? 'फ्रीलांस लैपटॉप काम' : 'Freelance laptop task'} <span class="pill blue">${g.lang === 'hi' ? 'तकनीक Lv ' : 'Tech Lv '}${skillLevel(p.skills.tech || 0)}</span></h4><p>${g.lang === 'hi' ? 'छोटा डिज़ाइन/डेटा टास्क पूरा करो — पैसे + तकनीक XP (हर 12 सेकंड में एक बार)' : 'Finish a quick design/data task — cash + tech XP (once every 12s)'}</p></div></div><div class="jf"><span class="pay">₹${40 + 25 * (skillLevel(p.skills.tech || 0) - 1)} <small class="muted" style="font-family:var(--font);font-weight:500">+14 XP</small></span><button class="btn primary small" data-act="life-laptop">💻 ${g.lang === 'hi' ? 'टास्क करो' : 'Do task'}</button></div></div>`;
  for (const job of JOBS) {
    const open = isOpen(job.hours, mins);
    const count = p.job.completed[job.id] || 0;
    const active = a && a.jobId === job.id;
    const isProf = p.job.profession === job.id;
    html += `<div class="job-card ${active ? 'active' : ''}">
      <div class="jh"><div class="ji">${job.icon}</div><div class="grow">
        <h4>${esc(L(job.title))} ${isProf ? `<span class="pill gold">${tx('currentJob')}</span>` : ''} ${job.workVehicle ? `<span class="pill blue">${VEH_ICON[job.workVehicle] || '🚗'} ${tx('needVehicle')}</span>` : `<span class="pill">${tx('walkJob')}</span>`}</h4>
        <p>${esc(L(job.site))} · <b>${esc(L(job.verb))}</b> · ${t('steps')} ${job.steps} × ${job.taskSec}s</p>
        <p>${esc(L(job.blurb))}</p>
      </div></div>
      <div class="jf">
        <span class="pay">₹${job.pay} <small class="muted" style="font-family:var(--font);font-weight:500">/ ${tx('perShift')}</small></span>
        <span class="pill ${open ? 'green' : 'red'}">${open ? tx('openNow') : tx('closedNow')}</span>
        <span class="pill">🕒 ${formatHourRange(job.hours)}</span>
        ${count ? `<span class="pill gold">${count}× ${tx('completed')}</span>` : ''}
        <button class="btn primary small" data-act="job-start" data-job="${job.id}" ${(!open || a) ? 'disabled' : ''}>${t('startShift')}</button>
      </div></div>`;
  }
  return html;
}

// ---------------------------------------------------------------------------
// Ghar (properties)
// ---------------------------------------------------------------------------
export function propListHtml(g, opts = {}) {
  const p = g.profile;
  const v = g.vehicleSys?.driving;
  const px = v ? v.x : g.player.x, pz = v ? v.z : g.player.z;
  let html = '';
  for (const prop of PROPERTIES) {
    const access = propertyAccess(p, prop.id);
    const owned = p.properties.owned.includes(prop.id);
    const rented = p.properties.rented.includes(prop.id);
    const locked = !!p.properties.locks[prop.id];
    const rentOut = !!p.properties.rentOut[prop.id];
    const dist = Math.hypot(px - prop.pos[0], pz - prop.pos[1]);
    const near = dist <= 12 && !g.player.inside;
    const dec = p.properties.decor[prop.id] || [];
    const wealth = p.cash + p.bank;
    html += `<div class="prop-card">
      <div class="pic" style="background:${prop.theme.accent}33;border-color:${prop.theme.accent}88">${prop.icon || '🏠'}</div>
      <div class="grow">
        <h4>${esc(L(prop.name))} ${owned ? `<span class="pill green">${t('ownedTag')}</span>` : rented ? `<span class="pill gold">${t('rentedTag')}</span>` : ''} ${locked ? `<span class="pill red">${t('lockedTag')}</span>` : ''} ${rentOut ? `<span class="pill teal">${t('rentOut')} +₹${rentIncome(prop)}/${tx('today')}</span>` : ''}</h4>
        <p>${esc(L(prop.blurb))}</p>
        <div class="pf">
          <span class="pill">${t('rentPerDay')} ₹${prop.rent}</span>
          ${prop.rentOnly ? '' : `<span class="pill">${t('propertyPrice')} ${fmtMoney(prop.price)}</span>`}
          ${dec.length ? `<span class="pill blue">🪴 ${dec.length}</span>` : ''}
          <span class="pill">📍 ${fmtDist(dist)}</span>
        </div>
        <div class="pf" style="margin-top:8px">`;
    if (access) {
      html += `<button class="btn primary small" data-act="prop-enter" data-id="${prop.id}" ${(!near || locked) ? 'disabled' : ''} title="${esc(near ? '' : tx('doorFar'))}">${t('enter')}</button>`;
      html += `<button class="btn small" data-act="prop-decor" data-id="${prop.id}">🪴 ${t('decorate')}</button>`;
      if (owned) {
        html += `<button class="btn small ${rentOut ? 'on' : ''}" data-act="prop-rentout" data-id="${prop.id}">${rentOut ? t('stopRentOut') : `${t('rentOut')} · +₹${rentIncome(prop)}/${t('day')}`}</button>`;
      }
      html += `<button class="btn small ${locked ? 'danger' : ''}" data-act="prop-lock" data-id="${prop.id}">${locked ? t('unlocked') : t('lockDoor')}</button>`;
    } else {
      if (!prop.rentOnly) {
        html += `<button class="btn primary small" data-act="prop-buy" data-id="${prop.id}" ${wealth < prop.price ? 'disabled' : ''}>${t('buyNow')} · ${fmtMoney(prop.price)}</button>`;
      }
      const upfront = prop.deposit + prop.rent;
      html += `<button class="btn small teal" data-act="prop-rent" data-id="${prop.id}" ${wealth < upfront ? 'disabled' : ''}>${t('rentNow')} · ${fmtMoney(upfront)}</button>`;
    }
    html += `<button class="btn small" data-act="prop-pin" data-id="${prop.id}">📍 ${tx('pin')}</button>`;
    if (access && !near && !g.player.inside) html += `<span class="tiny muted">${tx('doorFar')}</span>`;
    html += `</div></div></div></div>`;
  }
  if (!opts.office) html += `<div class="notice">${tx('ownNote')} ${g.lang === 'hi' ? 'हर नए दिन की शुरुआत में किराया और किराया-आमदनी अपने-आप जुड़ती है (सोने के बाद)।' : 'Rent and rent-out income settle automatically when a new day starts after you sleep.'}</div>`;
  return html;
}

export function gharPage(g) {
  return sec(tx('ghar'), esc(g.lang === 'hi' ? 'किराये पर लो, खरीदो, सजाओ' : 'Rent, buy, decorate')) + propListHtml(g);
}

// ---------------------------------------------------------------------------
// Bank
// ---------------------------------------------------------------------------
export function bankPage(g) {
  const p = g.profile;
  const total = totalWealth(p);
  let html = sec(t('bankApp'), esc(t('bank')));
  html += `<div class="stat-grid">
    <div class="stat"><small>${t('wallet')}</small><b class="green-txt">${fmtMoney(p.cash)}</b></div>
    <div class="stat"><small>${t('bank')}</small><b>${fmtMoney(p.bank)}</b></div>
    <div class="stat"><small>${tx('totalWealth')}</small><b class="gold-txt">${fmtMoney(total)}</b></div>
    <div class="stat"><small>${tx('debt')} / ${tx('rentDue')}</small><b class="${p.properties.debt > 0 ? 'red-txt' : ''}">${fmtMoney(p.properties.debt || 0)}</b></div>
  </div>
  <div class="sec-title" style="margin-top:14px">${t('deposit')} / ${t('withdraw')}</div>
  <div class="amount-row">
    <input id="bank-amount" type="number" min="1" step="1" inputmode="numeric" placeholder="${t('amount')} (₹)">
    <button class="btn primary small" data-act="bank-deposit">${t('deposit')}</button>
    <button class="btn teal small" data-act="bank-withdraw">${t('withdraw')}</button>
  </div>
  <div class="row wrap" style="margin-top:8px">
    <span class="tiny muted">${tx('quick')}:</span>
    <button class="btn tiny" data-act="bank-quick" data-kind="deposit" data-amt="500">+₹500</button>
    <button class="btn tiny" data-act="bank-quick" data-kind="deposit" data-amt="1000">+₹1,000</button>
    <button class="btn tiny" data-act="bank-quick" data-kind="deposit" data-amt="5000">+₹5,000</button>
    <button class="btn tiny" data-act="bank-quick" data-kind="withdraw" data-amt="500">−₹500</button>
    <button class="btn tiny" data-act="bank-quick" data-kind="withdraw" data-amt="1000">−₹1,000</button>
    <button class="btn tiny" data-act="bank-quick" data-kind="withdraw" data-amt="all">${t('withdraw')} ${tx('all')}</button>
  </div>
  <div class="sec-title" style="margin-top:14px">${t('transactions')}</div>
  <div>`;
  const list = (p.bankTx || []).slice(0, 18);
  if (!list.length) html += `<div class="empty-note">${t('noTx')}</div>`;
  for (const tr of list) {
    const pos = tr.amount > 0;
    html += `<div class="tx"><div><b>${esc(tr.note || tr.kind)}</b><small>${new Date(tr.t).toLocaleString(g.lang === 'hi' ? 'hi-IN' : 'en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })} · ${t('balance')} ${fmtMoney(tr.balance)}</small></div><span class="amt ${pos ? 'pos' : 'neg'}">${pos ? '+' : '−'}${fmtMoney(Math.abs(tr.amount))}</span></div>`;
  }
  html += `</div>`;
  return html;
}

// ---------------------------------------------------------------------------
// Bag
// ---------------------------------------------------------------------------
export function bagPage(g) {
  const p = g.profile;
  let html = sec(t('inventory'), esc(g.lang === 'hi' ? 'सामान और गाड़ियाँ' : 'Items & rides'));
  const entries = Object.entries(p.inventory || {}).filter(([, q]) => q > 0);
  if (!entries.length) html += `<div class="empty-note">${t('empty')}</div>`;
  for (const [id, qty] of entries) {
    const it = ITEMS[id]; if (!it) continue;
    const usable = ['food', 'drink', 'medicine'].includes(it.kind);
    const eff = [it.energy ? `+${it.energy} ⚡` : '', it.health ? `+${it.health} ❤️` : ''].filter(Boolean).join(' ');
    html += `<div class="item-row"><div class="ico">${it.icon || '📦'}</div><div class="grow"><div class="nm">${esc(L(it))} <span class="pill">×${qty}</span></div><div class="sub">${eff || esc(it.kind)}</div></div>
      ${usable ? `<button class="btn tiny primary" data-act="item-use" data-item="${id}">${t('use')}</button>` : `<span class="pill">${fmtMoney(sellPrice(id))}</span>`}</div>`;
  }
  // owned vehicles
  const vehs = p.ownedVehicles || [];
  html += sec(tx('ownedVehicles'), esc(g.lang === 'hi' ? 'बेली रोड ऑटो हब से डिलीवरी' : 'Delivered from Bailey Road Auto Hub'));
  if (!vehs.length) html += `<div class="empty-note">${g.lang === 'hi' ? 'अभी कोई गाड़ी नहीं। बेली रोड शोरूम से खरीदो।' : 'No vehicles yet. Visit the Bailey Road showroom.'}</div>`;
  for (const ov of vehs) {
    const spec = VEHICLE_SPECS[ov.type] || {};
    html += `<div class="item-row"><div class="ico">${VEH_ICON[ov.type] || '🚗'}</div><div class="grow"><div class="nm">${esc(L(spec))}</div><div class="sub">${tx('fuel')} ${Math.round(ov.fuel ?? 100)}% · ${tx('damage')} ${Math.round(ov.damage || 0)}%</div></div>
      <button class="btn tiny" data-act="veh-locate" data-uid="${ov.uid}">📍 ${tx('locate')}</button></div>`;
  }
  // decor summary
  const decs = Object.entries(p.properties.decor || {}).filter(([, list]) => list && list.length);
  if (decs.length) {
    html += sec(t('decor'));
    for (const [pid, list] of decs) {
      const prop = PROPERTY_BY_ID[pid]; if (!prop) continue;
      html += `<div class="item-row"><div class="ico">🏠</div><div class="grow"><div class="nm">${esc(L(prop.name))}</div><div class="sub">${list.map((d) => `${DECOR[d]?.icon || ''} ${esc(DECOR[d] ? L(DECOR[d]) : d)}`).join(' · ')}</div></div></div>`;
    }
  }
  return html;
}

// ---------------------------------------------------------------------------
// Map
// ---------------------------------------------------------------------------
export function mapPage(g) {
  const p = g.profile;
  let html = sec(t('map'), esc(g.lang === 'hi' ? 'नक्शे पर क्लिक करके रास्ता तय करो' : 'Click the map to pin a waypoint'));
  html += `<div class="map-canvas-wrap"><canvas id="worldmap" width="900" height="740"></canvas><div class="map-caption">${t('osmAttrib')}</div></div>`;
  html += `<div class="sec-title" style="margin-top:12px">${tx('discovered')} <small>${(p.seenLandmarks || []).length}/${LANDMARKS.length}</small></div>`;
  const v = g.vehicleSys?.driving; const px = v ? v.x : g.player.x, pz = v ? v.z : g.player.z;
  // always-visible quick pins for the places everyone asks for
  const favs = ['patna_junction', 'gandhi_maidan', 'pmch', 'patna_sahib', 'golghar'];
  const favList = LANDMARKS.filter((lm) => favs.includes(lm.id));
  if (favList.length) {
    html += `<div class="sec-title" style="margin-top:10px">${g.lang === 'hi' ? '⭐ जल्दी पिन करो' : '⭐ Quick pins'}</div>`;
    for (const lm of favList) {
      const d = Math.hypot(px - lm.pos[0], pz - lm.pos[1]);
      html += `<div class="item-row" style="padding:7px 9px"><div class="ico" style="width:30px;height:30px;font-size:15px">📍</div><div class="grow"><div class="nm" style="font-size:13px">${esc(L(lm.name))}</div><div class="sub">${fmtDist(d)}</div></div><button class="btn tiny" data-act="pin-landmark" data-id="${lm.id}">📍 ${tx('pin')}</button></div>`;
    }
  }
  const list = LANDMARKS.map((lm) => ({ lm, d: Math.hypot(px - lm.pos[0], pz - lm.pos[1]) })).sort((a, b) => a.d - b.d).slice(0, 8);
  for (const { lm, d } of list) {
    const seen = p.seenLandmarks.includes(lm.id);
    html += `<div class="item-row" style="padding:7px 9px"><div class="ico" style="width:30px;height:30px;font-size:15px">${seen ? '⭐' : '📍'}</div><div class="grow"><div class="nm" style="font-size:13px">${esc(L(lm.name))}</div><div class="sub">${fmtDist(d)}</div></div><button class="btn tiny" data-act="pin-landmark" data-id="${lm.id}">📍 ${tx('pin')}</button></div>`;
  }
  if (g.guide) html += `<div style="margin-top:10px"><button class="btn small block danger" data-act="guide-clear">✕ ${g.lang === 'hi' ? 'रास्ता हटाओ' : 'Clear waypoint'} — ${esc(g.guide.name)}</button></div>`;
  // live Patna–Gaya train time-table (mobile se train kab aayegi)
  const ti = g.life && g.life.trainInfo ? g.life.trainInfo() : null;
  if (ti) {
    const hi = g.lang === 'hi';
    html += `<div class="sec-title" style="margin-top:14px">🚆 ${esc(ti.name)} <small>${ti.atStation ? (hi ? 'अभी खड़ी है: ' : 'Now at: ') + esc(ti.atStation) : (hi ? 'अगला: ' : 'Next: ') + esc(ti.nextName || '') + ' · ' + ti.speedKmh + ' km/h'}</small></div>`;
    for (const st of ti.stations) {
      const etaTxt = st.etaSec == null ? '—' : st.etaSec === 0 ? (hi ? '📍 यहाँ है' : '📍 here') : st.etaSec < 60 ? `~${st.etaSec}s` : `~${Math.round(st.etaSec / 60)} ${hi ? 'मिनट' : 'min'}`;
      html += `<div class="item-row" style="padding:4px 9px"><div class="grow"><div class="nm" style="font-size:12.5px">${esc(st.name)} <span class="pill">${esc(st.code)}</span>${st.status === 'agla station' ? ' <span class="pill gold">NEXT</span>' : ''}</div><div class="sub">${st.km} km · ${esc(st.status || '')}</div></div><span class="pill">${etaTxt}</span></div>`;
    }
    html += `<div class="notice" style="margin-top:8px">${hi ? 'Shift दबाकर ट्रेन तेज़ (×3) चलाओ। टिकट ट्रेन के अंदर ₹60 — TTE जाँच करेगा!' : 'Hold Shift to speed the train up (×3). Ticket ₹60 inside — the TTE will check!'}</div>`;
  }
  return html;
}

// ---------------------------------------------------------------------------
// Co-op
// ---------------------------------------------------------------------------
export function coopBody(g) {
  const c = g.coop; const p = g.profile;
  const st = c.status;
  let html = '';
  if (st === 'disconnected' || st === 'error') {
    if (st === 'error') html += `<div class="notice" style="border-color:rgba(228,88,79,.6);margin-bottom:10px">⚠️ ${g.lang === 'hi' ? 'कनेक्शन टूट गया' : 'Connection lost'}${c._lastErr ? ` (${esc(c._lastErr)})` : ''}. ${g.lang === 'hi' ? 'फिर कोशिश करो।' : 'Try again.'}</div>`;
    html += `<div class="notice" style="margin-bottom:10px">${tx('coopNote')}</div>
      <div class="field"><label>${tx('createRoom')}</label><button class="btn primary block" data-act="coop-create">➕ ${tx('createRoom')} ${g.lang === 'hi' ? 'और कोड शेयर करो' : '& share the code'}</button></div>
      <div class="field"><label>${tx('joinRoom')}</label>
        <div class="amount-row" style="margin-top:0"><input id="coop-code-input" type="text" maxlength="6" placeholder="${tx('codePh')}" autocapitalize="characters" autocomplete="off" style="text-transform:uppercase;letter-spacing:.16em;font-family:var(--mono)"><button class="btn teal" data-act="coop-join">${tx('joinRoom')}</button></div>
      </div>`;
    return html;
  }
  if (st === 'connecting') {
    return `<div class="notice">⏳ ${tx('connecting')} <b>${esc(c.room || '')}</b></div>`;
  }
  // connected
  html += `<div class="room-code">${esc(c.room)}</div>
    <div class="row" style="margin:8px 0 10px;flex-wrap:wrap">
      <span class="pill ${c.isHost ? 'gold' : 'teal'}">${c.isHost ? '★ ' + tx('youHost') : tx('youGuest')}</span>
      <span class="pill green">● ${g.lang === 'hi' ? 'जुड़े हुए' : 'Connected'}</span>
      <span class="pill">${tx('players')}: ${c.peers.size + 1}</span>
      <button class="btn tiny" data-act="coop-copy">📋 ${tx('copy')}</button>
      <button class="btn tiny danger" data-act="coop-leave">${tx('leaveRoom')}</button>
    </div>
    <div class="list" style="margin-bottom:10px">
      <div class="item-row" style="padding:7px 9px"><div class="ico" style="width:30px;height:30px;font-size:15px">🧑</div><div class="grow"><div class="nm" style="font-size:13px">${esc(p.profile.name)} <span class="pill gold">${tx('youHost')}</span></div><div class="sub">${g.lang === 'hi' ? 'आप' : 'You'} · ${fmtMoney(p.cash)}</div></div></div>`;
  for (const peer of c.peers.values()) {
    html += `<div class="item-row" style="padding:7px 9px"><div class="ico" style="width:30px;height:30px;font-size:15px">🧑</div><div class="grow"><div class="nm" style="font-size:13px">${esc(peer.name)} ${peer.id === c.hostId ? `<span class="pill gold">★ ${g.lang === 'hi' ? 'होस्ट' : 'host'}</span>` : ''}</div><div class="sub">${peer.vehicle ? `🚗 ${VEH_ICON[peer.vehicle] || ''} ${esc(peer.vehicle)}` : (g.lang === 'hi' ? 'पैदल' : 'On foot')}</div></div></div>`;
  }
  html += `</div>
    <div class="sec-title">${t('chat')}</div>
    <div class="chat-log" id="chat-log">${(g.chatLog || []).slice(-40).map((m) => m.sys ? `<div class="chat-msg sys">${esc(m.text)}</div>` : `<div class="chat-msg"><b>${esc(m.name)}</b>: ${esc(m.text)}</div>`).join('') || `<div class="chat-msg sys">${t('chatEmpty')}</div>`}</div>
    <div class="amount-row" style="margin-top:0"><input id="chat-input" type="text" maxlength="180" placeholder="${tx('chatPh')}" autocomplete="off"><button class="btn primary" data-act="coop-chat">${tx('send')}</button></div>
    <div class="sec-title" style="margin-top:14px">${tx('sendGift')} <small>${t('bank')}: ${fmtMoney(p.bank)}</small></div>
    <div class="amount-row" style="margin-top:0">
      <select id="gift-target" style="flex:1;min-width:0;background:rgba(0,0,0,.3);border:1px solid var(--line2);border-radius:9px;padding:9px 8px;color:var(--txt);font-size:13px">
        ${[...c.peers.values()].map((peer) => `<option value="${peer.id}">${esc(peer.name)}</option>`).join('') || `<option value="">${g.lang === 'hi' ? 'कोई साथी नहीं' : 'No peers yet'}</option>`}
      </select>
      <input id="gift-amount" type="number" min="1" placeholder="₹" style="max-width:90px">
      <button class="btn teal" data-act="coop-gift" ${c.peers.size ? '' : 'disabled'}>${tx('sendGift')}</button>
    </div>
    <div class="notice" style="margin-top:10px">${tx('coopNote')}</div>`;
  return html;
}

export function coopPage(g) {
  return sec(t('multiplayer') + ' · ' + tx('coop'), esc(g.lang === 'hi' ? 'दोस्तों के साथ पटना घूमो' : 'Explore Patna together')) + coopBody(g);
}

// ---------------------------------------------------------------------------
// Settings (shared as page & modal)
// ---------------------------------------------------------------------------
export function settingsBody(g, inModal = false) {
  const s = g.settings;
  const sel = (v, cur) => (v === cur ? 'selected' : '');
  return `
    <div class="field"><label>${t('graphics') || 'Graphics'}</label>
      <select data-change="set-gfx">
        <option value="auto" ${sel('auto', s.graphics)}>Auto (${esc(g.renderQuality?.graphics || 'low')})</option>
        <option value="low" ${sel('low', s.graphics)}>${t('gfxLow')}</option>
        <option value="medium" ${sel('medium', s.graphics)}>${t('gfxMedium')}</option>
        <option value="high" ${sel('high', s.graphics)}>${t('gfxHigh')}</option>
      </select></div>
    <div class="field"><label>${t('renderScale')} · <span id="set-scale-v">${Number(s.renderScale).toFixed(2)}</span></label>
      <div class="range-row"><input type="range" min="0.6" max="1.3" step="0.05" value="${s.renderScale}" data-change="set-scale"><span class="tiny muted">${g.lang === 'hi' ? 'कम = तेज़' : 'lower = faster'}</span></div></div>
    <div class="field"><label>${t('masterVolume')} · <span id="set-vol-v">${Math.round(s.volume * 100)}%</span></label>
      <div class="range-row"><input type="range" min="0" max="1" step="0.05" value="${s.volume}" data-change="set-volume"><button class="btn tiny" data-act="audio-test">🔊</button></div></div>
    <div class="field"><label>${t('shadows')}</label>
      <label class="row small-txt" style="gap:8px"><input type="checkbox" data-change="set-shadows" ${s.shadows ? 'checked' : ''}> ${g.lang === 'hi' ? 'सूरज की परछाईं (धीमे लैपटॉप पर बंद रखो)' : 'Sun shadows (leave off on slower laptops)'}</label></div>
    <div class="field"><label>${t('showFps')}</label>
      <label class="row small-txt" style="gap:8px"><input type="checkbox" data-change="set-fps" ${s.showFps ? 'checked' : ''}> ${g.lang === 'hi' ? 'FPS और ड्रॉ कॉल दिखाओ' : 'Show FPS & draw calls'}</label></div>
      <label class="row small-txt" style="gap:8px"><input type="checkbox" data-change="set-purav" ${s.puravFly ? 'checked' : ''}> 🕊 <b>PURAV MODE</b> — ${g.lang === 'hi' ? 'क्रिएटिव फ्लाई: Space ऊपर · Ctrl नीचे · Shift तेज़ · X भी दबा सकते हो (सिर्फ़ "Purav" नाम के लिए)' : 'Creative fly: Space up · Ctrl down · Shift boost · X also works (only for the name "Purav")'}</label>
      <div class="row" style="gap:8px;margin-top:6px"><button class="btn small primary" data-act="purav-rename">🕊 ${g.lang === 'hi' ? 'मेरा नाम "Purav" rakho — Purav Mode unlock karo' : 'Set my name to "Purav" — unlock Purav Mode'}</button></div></div>
    <div class="field"><label>${t('language')}</label>
      <div class="seg"><button class="${g.lang === 'en' ? 'on' : ''}" data-act="lang-en">English</button><button class="${g.lang === 'hi' ? 'on' : ''}" data-act="lang-hi">हिंदी</button></div></div>
    <div class="hr"></div>
    <div class="row wrap">
      <button class="btn small" data-act="tutorial-replay">❓ ${tx('replayTutorial')}</button>
      <button class="btn small" data-act="controls-open">⌨️ ${tx('controlsTitle')}</button>
      <button class="btn small" data-act="credits-open">📜 ${t('credits')}</button>
    </div>
    <div class="hr"></div>
    <div class="row between wrap">
      <span class="tiny muted">${esc(t('gameVersion'))} · ${g.lang === 'hi' ? 'ऑटो-सेव चालू' : 'Autosave on'}</span>
      <button class="btn small danger" data-act="reset-save">🗑️ ${tx('resetSave')}</button>
    </div>
    <div class="notice" style="margin-top:10px">${t('controlsText')}</div>`;
}

export function settingsPage(g) {
  return sec(t('settingsApp'), esc(g.lang === 'hi' ? 'इस लैपटॉप के लिए ट्यून करो' : 'Tuned for this laptop')) + settingsBody(g) + `<div class="tiny muted center" style="margin-top:10px">v1.0 · Press <kbd>Tab</kbd> ${g.lang === 'hi' ? 'से फोन बंद करो' : 'to close'}</div>`;
}

export function storyPage(g) {
  const p = g.profile, hi = g.lang === 'hi';
  const st = storyState(p);
  let html = sec(tx('story'), hi ? `${st.doneCount}/${st.total} अध्याय पूरे` : `${st.doneCount}/${st.total} chapters done`);
  // skills
  html += `<div class="notice" style="margin-bottom:10px"><b>${hi ? 'कौशल' : 'Skills'}</b><div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:8px">`;
  for (const k of Object.keys(SKILL_NAMES)) {
    const xp = p.skills[k] || 0, lvl = skillLevel(xp);
    html += `<div><div style="display:flex;justify-content:space-between;font-size:12px"><span>${SKILL_NAMES[k].icon} ${esc(L(SKILL_NAMES[k]))}</span><b>Lv ${lvl}</b></div><div class="vbar" style="height:6px;margin-top:4px"><i style="width:${xp % 100}%;background:#43cbb6"></i></div></div>`;
  }
  html += `</div><div class="tiny muted" style="margin-top:8px">${hi ? 'कम्युनिकेशन: इंटरव्यू बोनस (हर लेवल +1 अंक) · तकनीक: फ्रीलांस कमाई · दंगल: घूँसे का नुकसान · फुर्ती: ड्रिल' : 'Comms: interview bonus (+1 point per level) · Tech: freelance pay · Combat: punch damage · Fitness: drills'}</div></div>`;
  for (const ch of st.chapters) {
    const status = ch.done ? `<span class="pill green">${hi ? 'पूरा' : 'Done'}</span>` : (ch.index === st.current ? `<span class="pill gold">${hi ? 'चालू' : 'Current'}</span>` : `<span class="pill">${hi ? 'बाकी' : 'Locked'}</span>`);
    html += `<div class="job-card ${ch.index === st.current && !st.complete ? 'active' : ''}"><div class="jh"><div class="ji">${ch.done ? '✅' : ch.index + 1}</div><div class="grow"><h4>${esc(L(ch.title))} ${status}</h4><p>${esc(L(ch.intro))}</p></div></div><div class="jf" style="flex-direction:column;align-items:stretch;gap:4px">`;
    for (const gl of ch.goals) html += `<div style="font-size:12.5px;color:${gl.done ? '#7fe0a0' : 'inherit'}">${gl.done ? '✔' : '○'} ${esc(L(gl.text))}</div>`;
    html += `</div></div>`;
  }
  if (st.complete) html += `<button class="btn primary" style="width:100%;margin-top:8px" data-act="ending-show">🏆 ${hi ? 'कहानी का अंत देखो' : 'Watch the story ending'}</button>`;
  return html;
}

export function casePage(g) {
  const p = g.profile, hi = g.lang === 'hi', j = p.justice;
  let html = sec(tx('case'), j.wanted > 0 ? `WANTED ★${j.wanted}` : (hi ? 'रिकॉर्ड साफ़' : 'clean record'));
  html += `<div class="notice" style="margin-bottom:10px">${j.inJail
    ? (hi ? `🔒 आप हिरासत में हो · सज़ा बाकी <b>${Math.ceil(j.jailLeft)}s</b>` : `🔒 You are in lock-up · sentence left <b>${Math.ceil(j.jailLeft)}s</b>`)
    : j.wanted > 0
      ? (hi ? `🚨 पुलिस आपको ढूँढ रही है (★${j.wanted})। थाने में आत्मसमर्पण करो या पकड़े जाने का इंतज़ार करो।` : `🚨 Police are looking for you (★${j.wanted}). Surrender at the police station or wait to be arrested.`)
      : (hi ? '✅ कोई लंबित केस नहीं। कानून का पालन करते रहो।' : '✅ No pending case. Keep your record clean.')}</div>`;
  const oc = j.openCase && j.openCase.stage !== 'closed' ? j.openCase : null;
  if (oc) {
    const decided = !!oc.decided;
    html += `<div class="job-card active"><div class="jh"><div class="ji">⚖️</div><div class="grow"><h4>${esc(oc.id)} <span class="pill ${decided ? 'gold' : 'blue'}">${decided ? (hi ? 'सुनवाई हो गई' : 'Heard') : (hi ? 'सुनवाई बाकी' : 'Hearing due')}</span></h4>
      <p>${hi ? 'आरोप' : 'Charges'}: ${esc((oc.crimes || []).join(', ') || '-')} · ${hi ? 'दिन' : 'Day'} ${oc.day} · ${hi ? 'ज़मानत' : 'Bail'} <b>₹${oc.bail}</b> · ${hi ? 'जुर्माना' : 'Fine'} <b>₹${oc.fine}</b></p>
      <p class="tiny muted">${decided ? (hi ? 'सुनवाई हो चुकी — जुर्माना भरो या गेट से सज़ा पूरी करके निकलो।' : 'Hearing done — pay the fine, or serve the sentence and walk out of the gate.') : (hi ? 'सिविल कोर्ट (10:00–17:00) में सुनवाई करवाओ — जुर्माना 25% घट जाता है।' : 'Attend the hearing at Patna Civil Court (10:00–17:00) to cut the fine by 25%.')}</p>
      </div></div><div class="jf">
        <button class="btn small primary" data-act="life-bail" ${(p.cash + p.bank) < oc.bail ? 'disabled' : ''}>💵 ${hi ? 'ज़मानत भरो' : 'Pay bail'} ₹${oc.bail}</button>
        <button class="btn small" data-act="life-fine" ${(!decided || (p.cash + p.bank) < oc.fine) ? 'disabled' : ''}>🧾 ${hi ? 'जुर्माना भरो' : 'Pay fine'} ₹${oc.fine}</button>
      </div></div>`;
  }
  // how to earn a clean exit
  if (j.wanted > 0 || oc) {
    html += `<div class="notice" style="margin-top:8px">${hi ? `रास्ते: <b>थाना</b> (FIR/आत्मसमर्पण) → <b>सिविल कोर्ट</b> (सुनवाई) → <b>ज़मानत/जुर्माना</b> या <b>सज़ा</b> (30s × wanted, गेट से बाहर)। ज़मानत: ₹${250 * Math.max(1, j.wanted || 1)} से · जुर्माना: ₹${300 * Math.max(1, j.wanted || 1)} से।` : `Path: <b>Police station</b> (FIR/surrender) → <b>Civil Court</b> (hearing) → <b>bail/fine</b> or <b>serve the sentence</b> (30s × wanted, then walk out the gate). Bail from ₹${250 * Math.max(1, j.wanted || 1)} · Fine from ₹${300 * Math.max(1, j.wanted || 1)}.`}</div>`;
  }
  const recs = (j.record || []).slice().reverse();
  if (recs.length) {
    html += sec(hi ? 'पुराना रिकॉर्ड' : 'Case history');
    for (const r of recs) html += `<div class="row" style="display:flex;justify-content:space-between;padding:4px 0;font-size:12.5px"><span>${esc(r.id)} · ${hi ? 'दिन' : 'Day'} ${r.day}</span><span class="pill ${r.outcome === 'served' ? 'red' : 'green'}">${esc(r.outcome)} · ₹${r.paid || 0}</span></div>`;
  }
  return html;
}

export function phonePage(tab, g) {
  switch (tab) {
    case 'work': return workPage(g);
    case 'story': return storyPage(g);
    case 'case': return casePage(g);
    case 'ghar': return gharPage(g);
    case 'bank': return bankPage(g);
    case 'bag': return bagPage(g);
    case 'map': return mapPage(g);
    case 'coop': return coopPage(g);
    case 'settings': return settingsPage(g);
    default: return '';
  }
}

export const PHONE_TABS = [
  ['work', '💼', 'work'], ['story', '📖', 'story'], ['case', '⚖️', 'case'], ['ghar', '🏠', 'ghar'],
  ['bank', '🏦', 'bank'], ['bag', '🎒', 'bag'], ['map', '🗺️', 'map'], ['coop', '👥', 'coop'], ['settings', '⚙️', 'settings'],
];
