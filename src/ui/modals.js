// Modal card markup: shop, dialogue, decor shop, property office, storage, settings, credits, controls, tutorial, reset.
import { t, L, fmtMoney, formatHourRange } from '../core/i18n.js';
import {
  SHOPS, ITEMS, JOBS, JOB_BY_ID, PROPERTIES, PROPERTY_BY_ID, DECOR, NPCS, NPC_BY_ID, LANDMARKS, VEHICLE_SPECS, DIALOGUE_ABOUT,
} from '../core/content.js';
import { isOpen, sellPrice, propertyAccess } from '../core/state.js';
import { esc } from '../core/util.js';
import { tx } from './common.js';
import { propListHtml, settingsBody } from './phone.js';
import { AUTO_DESTS, INTERVIEW, STORY, skillLevel } from '../core/lifecontent.js';

export function npcIcon(npc) {
  if (npc.shop && SHOPS[npc.shop]) return SHOPS[npc.shop].icon;
  if (npc.job && JOB_BY_ID[npc.job]) return JOB_BY_ID[npc.job].icon;
  if (npc.uniform) return '👮';
  return npc.turban ? '🧔' : '💬';
}

// ---------------------------------------------------------------------------
// Dialogue
// ---------------------------------------------------------------------------
export function dialogHtml(g, dlg) {
  const npc = NPC_BY_ID[dlg.npcId];
  const icon = npcIcon(npc);
  const opts = dlg.options.map((o, i) => `<button class="btn" data-act="dlg-choice" data-i="${i}">${esc(o.label)}</button>`).join('');
  return `<div class="card">
    <div class="card-head"><div class="badge-ico">${icon}</div><div class="ttl"><h3>${esc(L(npc.name))}</h3><p>${esc(L(npc.role))}</p></div><button class="x" data-act="close-modal" aria-label="Close">✕</button></div>
    <div class="card-body"><div class="dlg-text">${esc(dlg.text)}</div><div class="dlg-choices">${opts}</div></div>
  </div>`;
}

// ---------------------------------------------------------------------------
// Shop
// ---------------------------------------------------------------------------
export function shopHtml(g, shopId) {
  const p = g.profile, shop = SHOPS[shopId];
  if (!shop) return '';
  const open = isOpen(shop.hours, p.clock.minutes);
  const kindLabel = { food: g.lang === 'hi' ? 'खाना' : 'Food', drink: g.lang === 'hi' ? 'पेय' : 'Drink', grocery: g.lang === 'hi' ? 'किराना' : 'Grocery', medicine: g.lang === 'hi' ? 'दवा' : 'Medicine', clothing: g.lang === 'hi' ? 'कपड़े' : 'Clothing', electronics: g.lang === 'hi' ? 'इलेक्ट्रॉनिक्स' : 'Electronics', vehicle: g.lang === 'hi' ? 'गाड़ी' : 'Vehicle' }[ITEMS[shop.sells[0]]?.kind] || '';
  let buy = '';
  for (const id of shop.sells) {
    const it = ITEMS[id]; if (!it) continue;
    const owned = p.inventory[id] || 0;
    const eff = [it.energy ? `+${it.energy} ⚡` : '', it.health ? `+${it.health} ❤️` : ''].filter(Boolean).join(' ');
    const vehicleOwned = it.kind === 'vehicle' && p.ownedVehicles.some((v) => v.type === it.vtype);
    const sub = it.kind === 'vehicle' ? `${VEHICLE_SPECS[it.vtype] ? L(VEHICLE_SPECS[it.vtype]) : ''} · ${g.lang === 'hi' ? 'शोरूम से डिलीवरी' : 'delivered from showroom'}` : [kindLabel, eff, owned ? `${tx('owned')} ×${owned}` : ''].filter(Boolean).join(' · ');
    buy += `<div class="item-row"><div class="ico">${it.icon || '📦'}</div><div class="grow"><div class="nm">${esc(L(it))}</div><div class="sub">${esc(sub)}</div></div>
      <div class="price">₹${it.price}</div>
      ${vehicleOwned ? `<span class="pill green">${t('ownedTag')}</span>` : `<button class="btn tiny primary" data-act="shop-buy" data-item="${id}" ${p.cash < it.price ? 'disabled' : ''}>${t('buy')}</button>`}</div>`;
  }
  let sell = '';
  for (const id of (shop.buys || [])) {
    const it = ITEMS[id]; if (!it) continue;
    const qty = p.inventory[id] || 0;
    if (qty <= 0) continue;
    const pr = sellPrice(id);
    sell += `<div class="item-row"><div class="ico">${it.icon || '📦'}</div><div class="grow"><div class="nm">${esc(L(it))}</div><div class="sub">${tx('owned')} ×${qty} · ${t('sell')} ${fmtMoney(pr)}</div></div>
      <div class="price">₹${pr}</div><button class="btn tiny" data-act="shop-sell" data-item="${id}">${t('sell')}</button></div>`;
  }
  if (!sell) sell = `<div class="empty-note">${g.lang === 'hi' ? 'बेचने के लिए बैग में कुछ खास नहीं।' : 'Nothing in your bag this shop buys.'}</div>`;
  return `<div class="card wide">
    <div class="card-head"><div class="badge-ico">${shop.icon}</div><div class="ttl"><h3>${esc(L(shop.name))}</h3><p>${esc(L(shop.blurb))}</p></div><button class="x" data-act="close-modal">✕</button></div>
    <div class="card-body">
      <div class="tabs">
        <span class="pill ${open ? 'green' : 'red'}">${open ? tx('openNow') : tx('closedNow')} · ${formatHourRange(shop.hours)}</span>
        <span class="pill gold">${t('wallet')}: ${fmtMoney(p.cash)}</span>
        <span class="pill">${t('bank')}: ${fmtMoney(p.bank)}</span>
      </div>
      <div class="shop-grid">
        <div class="shop-col"><h4>${t('buyItems')}</h4><div class="list">${buy}</div></div>
        <div class="shop-col"><h4>${t('sellItems')}</h4><div class="list">${sell}</div></div>
      </div>
    </div>
    <div class="card-foot"><div class="grow">${open ? (g.lang === 'hi' ? 'पैसे नकद (wallet) से कटते हैं।' : 'Cash is paid from your wallet.') : (g.lang === 'hi' ? 'दुकान अभी बंद है।' : 'The shop is closed right now.')}</div><button class="btn small" data-act="close-modal">${t('close')}</button></div>
  </div>`;
}

// ---------------------------------------------------------------------------
// Property office / rentals
// ---------------------------------------------------------------------------
export function propertiesHtml(g) {
  return `<div class="card wide">
    <div class="card-head"><div class="badge-ico">🏠</div><div class="ttl"><h3>${g.lang === 'hi' ? 'पटना प्रॉपर्टी ऑफिस' : 'Patna Property Office'}</h3><p>${g.lang === 'hi' ? 'किराए पर लो या अपना घर खरीदो — फिर घर के अंदर जाकर सोओ, खाना बनाओ और सजाओ।' : 'Rent or buy a home — then step inside to sleep, cook and decorate.'}</p></div><button class="x" data-act="close-modal">✕</button></div>
    <div class="card-body">
      <div class="tabs"><span class="pill gold">${t('wallet')}: ${fmtMoney(g.profile.cash)}</span><span class="pill">${t('bank')}: ${fmtMoney(g.profile.bank)}</span></div>
      ${propListHtml(g, { office: true })}
    </div>
    <div class="card-foot"><div class="grow">${esc(tx('ownNote'))}</div><button class="btn small" data-act="close-modal">${t('close')}</button></div>
  </div>`;
}

// ---------------------------------------------------------------------------
// Decor shop
// ---------------------------------------------------------------------------
export function decorHtml(g, propId) {
  const p = g.profile, prop = PROPERTY_BY_ID[propId];
  if (!prop) return '';
  const own = p.properties.decor[propId] || [];
  let rows = '';
  for (const [id, dec] of Object.entries(DECOR)) {
    const has = own.includes(id);
    rows += `<div class="item-row"><div class="ico">${dec.icon}</div><div class="grow"><div class="nm">${esc(L(dec))}</div><div class="sub">${has ? (g.lang === 'hi' ? 'कमरे में लगा हुआ' : 'Placed in the room') : (g.lang === 'hi' ? 'खरीदते ही आपके कमरे में लग जाएगा' : 'Placed in your room as soon as you buy it')}</div></div>
      <div class="price">₹${dec.price}</div>${has ? `<span class="pill green">✓ ${tx('ownedTag2')}</span>` : `<button class="btn tiny primary" data-act="decor-buy" data-id="${propId}" data-decor="${id}" ${p.cash < dec.price ? 'disabled' : ''}>${t('buy')}</button>`}</div>`;
  }
  return `<div class="card">
    <div class="card-head"><div class="badge-ico">🪴</div><div class="ttl"><h3>${t('decorate')} · ${esc(L(prop.name))}</h3><p>${t('wallet')}: ${fmtMoney(p.cash)}</p></div><button class="x" data-act="close-modal">✕</button></div>
    <div class="card-body"><div class="list">${rows}</div></div>
    <div class="card-foot"><div class="grow">${g.lang === 'hi' ? 'सजावट घर के अंदर तुरंत दिखती है।' : 'Decor shows up inside the home immediately.'}</div><button class="btn small" data-act="close-modal">${t('close')}</button></div>
  </div>`;
}

// ---------------------------------------------------------------------------
// Storage (cupboard)
// ---------------------------------------------------------------------------
export function storageHtml(g) {
  const p = g.profile;
  const entries = Object.entries(p.inventory || {}).filter(([, q]) => q > 0);
  let rows = '';
  for (const [id, qty] of entries) {
    const it = ITEMS[id]; if (!it) continue;
    const usable = ['food', 'drink', 'medicine'].includes(it.kind);
    rows += `<div class="item-row"><div class="ico">${it.icon || '📦'}</div><div class="grow"><div class="nm">${esc(L(it))} <span class="pill">×${qty}</span></div><div class="sub">${[it.energy ? `+${it.energy} ⚡` : '', it.health ? `+${it.health} ❤️` : ''].filter(Boolean).join(' · ') || esc(it.kind)}</div></div>${usable ? `<button class="btn tiny primary" data-act="item-use" data-item="${id}">${t('use')}</button>` : ''}</div>`;
  }
  if (!rows) rows = `<div class="empty-note">${t('storageEmpty')}</div>`;
  const propId = g.player.inside ? g.interior.propId : null;
  const dec = propId ? (p.properties.decor[propId] || []) : [];
  return `<div class="card">
    <div class="card-head"><div class="badge-ico">🗄️</div><div class="ttl"><h3>${tx('storageTitle')}</h3><p>${g.lang === 'hi' ? 'अलमारी में रखा सामान — खाओ/पियो/दवा लो' : 'Everything in your cupboard — eat, drink or take medicine'}</p></div><button class="x" data-act="close-modal">✕</button></div>
    <div class="card-body"><div class="list">${rows}</div>${dec.length ? `<div class="hr"></div><div class="tiny muted">${g.lang === 'hi' ? 'इस कमरे की सजावट' : 'Decor in this room'}: ${dec.map((d) => `${DECOR[d]?.icon || ''} ${esc(DECOR[d] ? L(DECOR[d]) : d)}`).join(' · ')}</div>` : ''}</div>
    <div class="card-foot"><button class="btn small" data-act="close-modal">${t('close')}</button></div>
  </div>`;
}

// ---------------------------------------------------------------------------
// Settings / credits / controls / tutorial / reset
// ---------------------------------------------------------------------------
export function settingsModalHtml(g) {
  return `<div class="card">
    <div class="card-head"><div class="badge-ico">⚙️</div><div class="ttl"><h3>${t('settings')}</h3><p>${esc(t('gameVersion'))}</p></div><button class="x" data-act="close-modal">✕</button></div>
    <div class="card-body">${settingsBody(g, true)}</div>
    <div class="card-foot"><button class="btn small primary" data-act="close-modal">${t('done')}</button></div>
  </div>`;
}

export function creditsHtml(g) {
  const hi = g.lang === 'hi';
  return `<div class="card">
    <div class="card-head"><div class="badge-ico">📜</div><div class="ttl"><h3>${t('credits')}</h3><p>Patna Life — ${esc(t('tagline'))}</p></div><button class="x" data-act="close-modal">✕</button></div>
    <div class="card-body credits">
      <p><b>Patna Life – The Real Bihar</b> ${hi ? 'एक ब्राउज़र में चलने वाला ओपन-वर्ल्ड पटना जीवन सिमुलेशन है — असली सड़कों, असली इमारतों और असली लैंडमार्क के साथ।' : 'is a browser-based open-world Patna life simulation built on real streets, real buildings and real landmarks.'}</p>
      <h4>${hi ? 'नक्शा डेटा' : 'Map data'}</h4>
      <p>© OpenStreetMap contributors, licensed under the <b>Open Database License (ODbL) 1.0</b>. Map data fetched ${esc(g.data.meta?.timestamp || '2026-12-29')}. Water, roads, buildings, parks, railways and POIs are derived from OSM and kept in the bundle for offline play.</p>
      <h4>${hi ? 'गेम इंजन' : 'Engine & libraries'}</h4>
      <p>Three.js (MIT) for WebGL rendering · esbuild bundle · raw MQTT 3.1.1 over WebSocket for co-op rooms (public EMQX broker). No runtime CDN, no tracking, no ads.</p>
      <h4>${hi ? 'आवाज़' : 'Audio'}</h4>
      <p>${hi ? 'सारी आवाज़ें WebAudio से उसी समय बनती हैं — कोई ऑडियो फ़ाइल नहीं।' : 'Every sound — traffic, rain, birds, engine, horns, bell — is synthesised live with WebAudio. No audio files.'}</p>
      <h4>${hi ? 'ईमानदारी से' : 'Honest notes'}</h4>
      <ul>
        <li>${hi ? 'यह एक वेब प्रोटोटाइप है, Unreal Engine 5 बिल्ड नहीं। UE5/C++ स्कैफ़ोल्ड और हैंडऑफ़ डॉक्स रेपो में हैं, पर इस मशीन पर कंपाइल नहीं हुए।' : 'This is a playable web prototype, not a compiled Unreal Engine 5 build. The UE5/C++ handoff docs and scaffold ship in the repo but are not compiled on this machine.'}</li>
        <li>${hi ? 'वॉइस चैट और पूरी तरह पर्सिस्टेंट मल्टीप्लेयर दुनिया अभी नहीं है। घर और प्रमुख सार्वजनिक इमारतों (स्टेशन, थाना, अस्पताल, कॉलेज, कोर्ट, ऑफिस, ढाबा, मॉल, जेल) के अंदर जा सकते हो — हर इमारत नहीं।' : 'No voice chat and no fully persistent shared world. Homes and key public buildings (station, thana, hospital, college, court, office, dhaba, mall, jail) have enterable interiors — not every building.'}</li>
        <li>${hi ? 'ऑनलाइन रूम सार्वजनिक MQTT ब्रोकर से जुड़ते हैं; दोस्तों के साथ खेलने के लिए एक ही रूम कोड डालो।' : 'Online rooms ride a public MQTT broker; share a room code to play together.'}</li>
      </ul>
      <h4>${hi ? 'शुक्रिया' : 'Thanks'}</h4>
      <p>${hi ? 'पटना के चाय-अड्डों, लिट्टी-चोखा और गंगा किनारे की शामों को।' : 'To Patna\'s chai addas, litti-chokha and evening walks on the Ganga.'}</p>
    </div>
    <div class="card-foot"><button class="btn small primary" data-act="close-modal">${t('close')}</button></div>
  </div>`;
}

export function controlsHtml(g) {
  const hi = g.lang === 'hi';
  const rows = [
    ['W A S D', hi ? 'चलना / गाड़ी चलाना / मुड़ना' : 'Walk · drive · steer'],
    [hi ? 'माउस' : 'Mouse', hi ? 'देखना (क्लिक करके माउस पकड़ो)' : 'Look around (click to capture mouse)'],
    ['Shift', hi ? 'तेज़ दौड़ / गाड़ी में बूस्ट' : 'Sprint on foot'],
    ['Space', hi ? 'कूदो / गाड़ी में ब्रेक' : 'Jump on foot · handbrake in a vehicle'],
    ['E', hi ? 'बात करो / दुकान / काम / इंटरैक्ट' : 'Talk, shop, work step, interact'],
    ['F', hi ? 'गाड़ी में बैठो / उतरो' : 'Enter / exit the nearest vehicle'],
    ['H', hi ? 'हॉर्न' : 'Horn'],
    ['L', hi ? 'हेडलाइट' : 'Headlights'],
    ['R', hi ? 'मुक्का (पास के NPC से लड़ाई)' : 'Punch / fight a nearby NPC'],
    ['V', hi ? 'कैमरा बदलो (पहला / तीसरा)' : 'Toggle first / third person camera'],
    ['Tab', hi ? 'फ़ोन (काम, कहानी, केस, घर, बैंक, बैग, नक्शा, साथी, सेटिंग)' : 'Phone (Work, Story, Case, Ghar, Bank, Bag, Map, Co-op, Settings)'],
    ['M', hi ? 'नक्शा' : 'World map'],
    ['I', hi ? 'बैग / सामान' : 'Bag / inventory'],
    ['X', hi ? '🕊 PURAV MODE — उड़ो! (Space ऊपर · Ctrl नीचे · Shift तेज़) — सिर्फ़ "Purav" नाम के लिए' : '🕊 PURAV MODE — fly! (Space up · Ctrl down · Shift boost) — only for the name "Purav"'],
    ['Esc', hi ? 'पॉज़ / बंद करो' : 'Pause / close'],
  ];
  return `<div class="card">
    <div class="card-head"><div class="badge-ico">⌨️</div><div class="ttl"><h3>${tx('controlsTitle')}</h3><p>${esc(t('controlsText'))}</p></div><button class="x" data-act="close-modal">✕</button></div>
    <div class="card-body">${rows.map(([k, d]) => `<div class="kv"><span><kbd>${esc(k)}</kbd></span><span style="font-weight:500;color:#e9e2d3;text-align:right">${esc(d)}</span></div>`).join('')}
      <div class="notice" style="margin-top:10px">${hi ? 'गाड़ी चलाते समय कैमरा अपने-आप पीछे आ जाता है। <b>F</b> दबाकर कभी भी उतर सकते हो। फंस जाओ तो फोन → बैग से गाड़ी "Locate" करो या Esc → सेटिंग में सेव रीसेट करो।' : 'The camera follows your ride automatically. Press <b>F</b> to step out anywhere. If you ever get stuck, use the phone → Bag → vehicle Locate, or Esc → Settings → reset save.'}</div>
    </div>
    <div class="card-foot"><button class="btn small primary" data-act="close-modal">${t('done')}</button></div>
  </div>`;
}

export function tutorialHtml(g) {
  const hi = g.lang === 'hi';
  const steps = hi ? [
    ['🚶', 'घूमो', 'WASD से चलो, माउस से देखो। गांधी मैदान के दक्षिणी द्वार पर खड़े हो — चारों तरफ असली पटना है।'],
    ['💬', 'बात करो और खाओ', 'रामू के चाय स्टैल पर <kbd>E</kbd> दबाओ — चाय, समोसा, लिट्टी। भूख-थकान बढ़े तो खा-पी लो।'],
    ['💼', 'काम करो', '<kbd>Tab</kbd> फोन खोलो → काम। कोई भी पेशा चुनो, शिफ्ट शुरू करो और निशाने तक जाकर स्टेप पूरे करो — नकद पैसा मिलेगा।'],
    ['🏠', 'घर और बैंक', 'फोन से अपने फ्रेजर रोड कमरे जाओ, अंदर जाकर सोओ (अगला दिन), खाना बनाओ, सजाओ। बैंक से जमा-निकासी करो।'],
    ['🚗', 'गाड़ी चलाओ', 'पास खड़ी ऑटो/स्कूटर पर <kbd>F</kbd> दबाओ, WASD से चलाओ, <kbd>H</kbd> हॉर्न, <kbd>L</kbd> लाइट। बेली रोड शोरूम से अपनी गाड़ी खरीदो।'],
    ['👥', 'साथ खेलो', 'फोन → साथी से रूम बनाओ, कोड शेयर करो — दोस्त उसी कोड से जुड़ेंगे।'],
  ] : [
    ['🚶', 'Step out', 'Move with WASD, look with the mouse. You start at Gandhi Maidan\'s south gate — real Patna surrounds you.'],
    ['💬', 'Talk & eat', 'Press <kbd>E</kbd> at Ramu\'s chai stall for chai, samosa and litti. Eat or drink from your bag when energy drops.'],
    ['💼', 'Work a shift', 'Open your phone (<kbd>Tab</kbd>) → Work. Pick any profession, start a shift, follow the turquoise beacon and complete each step for cash.'],
    ['🏠', 'Home & bank', 'Use the phone → Ghar to walk to your Fraser Road room. Step inside to sleep (next day), cook, and decorate. Bank lets you deposit / withdraw.'],
    ['🚗', 'Drive', 'Press <kbd>F</kbd> at a parked auto or scooter, drive with WASD, <kbd>H</kbd> horn, <kbd>L</kbd> lights. Buy your own ride at the Bailey Road showroom.'],
    ['👥', 'Play together', 'Phone → Co-op: create a room, share the code — friends join with the same code.'],
  ];
  return `<div class="card">
    <div class="card-head"><div class="badge-ico">🧭</div><div class="ttl"><h3>${t('tutorial')}</h3><p>${esc(t('tutorialBody'))}</p></div><button class="x" data-act="close-modal">✕</button></div>
    <div class="card-body">
      <div class="list">${steps.map(([ic, h, p]) => `<div class="item-row"><div class="ico">${ic}</div><div class="grow"><div class="nm">${h}</div><div class="sub" style="font-size:12.5px">${p}</div></div></div>`).join('')}</div>
      <div class="notice" style="margin-top:10px">${esc(t('controlsText'))}</div>
    </div>
    <div class="card-foot"><div class="grow">${hi ? 'सब कुछ अपने-आप सेव होता है।' : 'Everything autosaves in this browser.'}</div><button class="btn primary" data-act="tutorial-ok">${t('gotIt')}</button></div>
  </div>`;
}

export function resetConfirmHtml(g) {
  return `<div class="card narrow">
    <div class="card-head"><div class="badge-ico">🗑️</div><div class="ttl"><h3>${tx('resetSave')}</h3></div><button class="x" data-act="close-modal">✕</button></div>
    <div class="card-body"><p style="margin:0 0 6px;line-height:1.55">${esc(tx('resetConfirm'))}</p><p class="tiny muted" style="margin:0">${g.lang === 'hi' ? 'यह वापस नहीं हो सकता।' : 'This cannot be undone.'}</p></div>
    <div class="card-foot"><button class="btn small" data-act="close-modal">${t('cancel')}</button><button class="btn small danger" data-act="reset-save-confirm">${tx('yesReset')}</button></div>
  </div>`;
}

// ---------------------------------------------------------------------------
// Life systems: auto ride, HR interview, story ending
// ---------------------------------------------------------------------------
export function autoHtml(g) {
  const st = g.life && g.life.autoState;
  if (!st) return '';
  const hi = g.lang === 'hi', p = g.profile;
  const head = (title, sub) => `<div class="card-head"><div class="badge-ico">🛺</div><div class="ttl"><h3>${title}</h3><p>${sub}</p></div><button class="x" data-act="close-modal" aria-label="Close">✕</button></div>`;
  if (st.confirm == null) {
    const rows = st.dests.map((d, i) => `<button class="btn" data-act="auto-dest" data-i="${i}" style="display:flex;justify-content:space-between;align-items:center;gap:10px;text-align:left"><span>📍 ${esc(L(d.name))} <small class="muted">· ${d.dist >= 1000 ? (d.dist / 1000).toFixed(1) + ' km' : d.dist + ' m'}</small></span><b class="green-txt">₹${d.fare}</b></button>`).join('');
    return `<div class="card">${head(hi ? 'ऑटो भैया — ऑटो स्टैंड' : 'Auto Bhai — Auto Stand', hi ? 'मीटर किराया · पैसे दो या मना करो' : 'Meter fare · pay or refuse')}
      <div class="card-body"><div class="notice">${hi ? 'कहाँ जाना है? किराया असली सड़क दूरी से तय होता है (रात 10 बजे के बाद रात का चार्ज)।' : 'Where to? The fare follows real road distance (night charge after 22:00).'}</div>
      <div class="dlg-choices">${rows}</div></div>
      <div class="card-foot"><span class="muted">${hi ? 'नकद' : 'Cash'} ₹${p.cash} · ${hi ? 'बैंक' : 'Bank'} ₹${p.bank}</span><button class="btn small" data-act="close-modal">${hi ? 'बंद करो' : 'Close'}</button></div></div>`;
  }
  const d = st.dests[st.confirm];
  const can = (p.cash + p.bank) >= d.fare;
  return `<div class="card">${head(hi ? 'किराया कन्फर्म करो' : 'Confirm the fare', esc(L(d.name)))}
    <div class="card-body">
      <div class="notice">${hi ? `गंतव्य: <b>${esc(L(d.name))}</b> · दूरी ${d.dist >= 1000 ? (d.dist / 1000).toFixed(1) + ' km' : d.dist + ' m'}<br>किराया: <b class="green-txt">₹${d.fare}</b><br>आपके पास: ₹${p.cash} नकद + ₹${p.bank} बैंक` : `Destination: <b>${esc(L(d.name))}</b> · ${d.dist >= 1000 ? (d.dist / 1000).toFixed(1) + ' km' : d.dist + ' m'}<br>Fare: <b class="green-txt">₹${d.fare}</b><br>You have: ₹${p.cash} cash + ₹${p.bank} bank`}</div>
      ${!can ? `<div class="notice" style="border-color:#e4584f;color:#ffb3ad">${hi ? 'पैसे कम हैं — ऑटो भैया मना कर देंगे।' : 'Not enough money — Auto Bhai will refuse.'}</div>` : ''}
      <div class="tiny muted" style="margin-top:8px">${hi ? 'पैसे दोगे तो असली सड़कों से गंतव्य तक ऑटो में जाओगे; मना करोगे तो भैया आगे बढ़ जाएगा।' : 'Pay and you ride along real roads to the destination; refuse and bhaiya moves on.'}</div>
    </div>
    <div class="card-foot">
      <button class="btn small" data-act="auto-back">${hi ? '← दूसरा गंतव्य' : '← Change'}</button>
      <button class="btn small primary" data-act="auto-pay" ${can ? '' : 'disabled'}>💵 ${hi ? `किराया दो ₹${d.fare}` : `Pay ₹${d.fare}`}</button>
      <button class="btn small" data-act="auto-deny">✋ ${hi ? 'मना करो' : 'Refuse'}</button>
    </div></div>`;
}

export function interviewHtml(g) {
  const iv = g.life && g.life.interview, p = g.profile, hi = g.lang === 'hi';
  if (!iv) return '';
  const head = (sub, ico = '💼') => `<div class="card-head"><div class="badge-ico">${ico}</div><div class="ttl"><h3>${esc(L(INTERVIEW.company))} · ${esc(L(INTERVIEW.role))}</h3><p>${sub}</p></div><button class="x" data-act="iv-close" aria-label="Close">✕</button></div>`;
  if (iv.result) {
    const hired = iv.result === 'hired';
    return `<div class="card">${head(hi ? 'HR इंटरव्यू का नतीजा' : 'HR interview result', hired ? '🎉' : '📋')}
      <div class="card-body">
        <div class="notice">${hired
          ? (hi ? `बधाई हो! स्कोर <b>${iv.lastScore}/3</b> — आप <b>पटना टेकवर्क्स</b> में जूनियर एसोसिएट बन गए हो। ऑफिस डेस्क पर शिफ्ट शुरू करो (₹850/शिफ्ट)।` : `Congratulations! Score <b>${iv.lastScore}/3</b> — you are now a Junior Associate at <b>Patna Techworks</b>. Start shifts at the office desk (₹850/shift).`)
          : (hi ? `स्कोर <b>${iv.lastScore}/3</b> — इस बार नहीं हुआ। कम्युनिकेशन क्लास (पटना कॉलेज) से कौशल बढ़ाओ, हर लेवल पर इंटरव्यू में बोनस अंक मिलते हैं। फिर से कोशिश करो।` : `Score <b>${iv.lastScore}/3</b> — not this time. Improve your Communication skill at Patna College (each level adds a bonus point). Then try again.`)}</div>
        <div class="tiny muted" style="margin-top:8px">${hi ? `कुल इंटरव्यू: ${p.career.interviews} · कम्युनिकेशन Lv ${skillLevel(p.skills.comms || 0)}` : `Interviews taken: ${p.career.interviews} · Communication Lv ${skillLevel(p.skills.comms || 0)}`}</div>
      </div>
      <div class="card-foot">${hired
        ? `<button class="btn small primary" data-act="iv-start">▶ ${hi ? 'ऑफिस शिफ्ट शुरू करो' : 'Start office shift'}</button><button class="btn small" data-act="iv-close">${hi ? 'बाद में' : 'Later'}</button>`
        : `<button class="btn small primary" data-act="iv-retry">🔁 ${hi ? 'फिर से इंटरव्यू' : 'Try again'}</button><button class="btn small" data-act="iv-close">${hi ? 'बंद करो' : 'Close'}</button>`}</div></div>`;
  }
  const q = INTERVIEW.questions[iv.qIdx];
  const opts = q.opts.map((o, i) => `<button class="btn" data-act="iv-ans" data-i="${i}" style="text-align:left">${esc(L(o))}</button>`).join('');
  const dots = INTERVIEW.questions.map((_, i) => `<span class="pill ${i < iv.qIdx ? 'green' : i === iv.qIdx ? 'gold' : ''}">${i + 1}</span>`).join(' ');
  return `<div class="card">${head((hi ? `सवाल ${iv.qIdx + 1}/${INTERVIEW.questions.length}` : `Question ${iv.qIdx + 1}/${INTERVIEW.questions.length}`) + ' · ' + (hi ? 'कम्युनिकेशन Lv ' : 'Comms Lv ') + skillLevel(p.skills.comms || 0))}
    <div class="card-body">
      <div class="dlg-text">${esc(L(q.q))}</div>
      <div class="dlg-choices">${opts}</div>
      <div class="tiny muted" style="margin-top:8px">${dots}</div>
    </div></div>`;
}

export function endingHtml(g) {
  const p = g.profile, hi = g.lang === 'hi';
  const rows = STORY.map((ch, i) => `<div class="row" style="display:flex;gap:8px;padding:6px 0;border-bottom:1px solid rgba(255,255,255,.08)"><b class="green-txt">✔</b><div><b>${esc(L(ch.title))}</b><div class="tiny muted">${esc(L(ch.intro))}</div></div></div>`).join('');
  const stats = [
    [hi ? 'दिन' : 'Days', p.clock.day], [hi ? 'शिफ्ट्स' : 'Shifts', p.stats.shifts || 0],
    [hi ? 'कमाई' : 'Earned', '₹' + Math.round(p.stats.earnings || 0)], [hi ? 'घर' : 'Homes', p.properties.owned.length],
    [hi ? 'गाड़ियाँ' : 'Vehicles', (p.ownedVehicles || []).length], [hi ? 'जगहें खोजीं' : 'Places found', (p.seenLandmarks || []).length],
  ].map(([k, v]) => `<div style="text-align:center;min-width:74px"><b style="font-size:18px">${v}</b><div class="tiny muted">${esc(k)}</div></div>`).join('');
  return `<div class="card" style="max-width:640px;border:1px solid #e8a33a66;box-shadow:0 0 60px rgba(232,163,58,.25)">
    <div class="card-head" style="background:linear-gradient(135deg,#1b1030,#17324a)"><div class="badge-ico">🏆</div><div class="ttl"><h3>${hi ? 'पटना लाइफ़ — द रियल बिहार' : 'PATNA LIFE — THE REAL BIHAR'}</h3><p>${hi ? 'कहानी पूरी · पटना का नवाब' : 'Story complete · Patna Ka Nawab'}</p></div></div>
    <div class="card-body">
      <div class="notice" style="border-color:#e8a33a88">${hi ? `<b>${esc(p.profile.name)}</b>, तुमने पटना को अपना घर बना लिया — चाय स्टाल से लेकर अपने घर, अपनी गाड़ी, अपनी नौकरी और पूरे शहर की सैर तक। अब पटना तुम्हारा है।` : `<b>${esc(p.profile.name)}</b>, you made Patna your own — from a chai stall to your own home, your own wheels, your own office chair and the whole city. The city is yours.`}</div>
      <div style="display:flex;flex-wrap:wrap;gap:10px;justify-content:center;margin:12px 0">${stats}</div>
      <div style="max-height:190px;overflow:auto;padding-right:4px">${rows}</div>
    </div>
    <div class="card-foot"><button class="btn small" data-act="ending-credits">📜 ${hi ? 'क्रेडिट्स देखो' : 'View credits'}</button><button class="btn small primary" data-act="close-modal">${hi ? 'पटना में घूमते रहो' : 'Keep roaming Patna'}</button></div></div>`;
}
