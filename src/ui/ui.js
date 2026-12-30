// Main UI controller: menu, character creator, pause screen, phone & modal overlays, and a single
// delegated event handler for every button / input in the interface.
import { t, L, fmtMoney, formatHourRange } from '../core/i18n.js';
import {
  SHOPS, ITEMS, JOBS, JOB_BY_ID, PROPERTIES, PROPERTY_BY_ID, DECOR, NPCS, NPC_BY_ID, LANDMARKS, LANDMARK_BY_ID, DIALOGUE_ABOUT, COLORS, VEHICLE_SPECS,
} from '../core/content.js';
import { isOpen } from '../core/state.js';
import { esc, formatClock } from '../core/util.js';
import { tx, drawAvatarPreview, MapPainter } from './common.js';
import { Hud } from './hud.js';
import { phonePage, PHONE_TABS } from './phone.js';
import {
  dialogHtml, shopHtml, propertiesHtml, decorHtml, storageHtml, settingsModalHtml, creditsHtml, controlsHtml, tutorialHtml, resetConfirmHtml,
  autoHtml, interviewHtml, endingHtml,
} from './modals.js';

export class UI {
  constructor(game, rootEl) {
    this.game = game;
    this.root = rootEl;
    this.root.innerHTML = `
      <div id="screen"></div>
      <div id="hud-root" class="hud hidden"></div>
      <div id="overlay"></div>
      <div id="toasts" class="toasts"></div>
      <div class="discover" id="discover"><small></small><b></b></div>`;
    this.screenEl = this.root.querySelector('#screen');
    this.hudRoot = this.root.querySelector('#hud-root');
    this.overlayEl = this.root.querySelector('#overlay');
    this.toastsEl = this.root.querySelector('#toasts');
    this.discoverEl = this.root.querySelector('#discover');
    this.hud = new Hud(this.hudRoot, game);
    this.hud.visible = false;
    this.screen = 'none';
    this.overlay = { type: null };
    this.modal = null;
    this.dlg = null;
    this.phoneTab = 'work';
    this.creator = { name: '', gender: 'm', skin: 1, outfit: 0, hair: 0 };
    this.painter = new MapPainter(game);
    this._bind();
  }

  // ------------------------------------------------------------------ events
  _bind() {
    this.root.addEventListener('click', (ev) => {
      const el = ev.target.closest('[data-act]');
      if (!el) return;
      const act = el.dataset.act;
      if (act === 'overlay-back' && ev.target !== el) return; // only backdrop clicks close
      if (el.disabled) return;
      ev.preventDefault();
      this._act(act, el.dataset, el, ev);
    });
    this.root.addEventListener('input', (ev) => this._input(ev.target, true));
    this.root.addEventListener('change', (ev) => this._input(ev.target, false));
    this.root.addEventListener('keydown', (ev) => {
      const id = ev.target && ev.target.id;
      if (ev.key === 'Enter') {
        if (id === 'chat-input') { ev.preventDefault(); this._act('coop-chat', {}, ev.target, ev); ev.stopPropagation(); }
        else if (id === 'creator-name') { ev.preventDefault(); this._act('creator-start', {}, ev.target, ev); ev.stopPropagation(); }
        else if (id === 'coop-code-input') { ev.preventDefault(); this._act('coop-join', {}, ev.target, ev); ev.stopPropagation(); }
        else if (id === 'bank-amount') { ev.preventDefault(); this._act('bank-deposit', {}, ev.target, ev); ev.stopPropagation(); }
        else if (id === 'gift-amount') { ev.preventDefault(); this._act('coop-gift', {}, ev.target, ev); ev.stopPropagation(); }
      }
    });
  }

  _input(el, isLive) {
    if (!el || !el.dataset) return;
    const g = this.game;
    const key = el.dataset.change;
    if (!key) {
      if (el.id === 'creator-name') this.creator.name = el.value;
      return;
    }
    if (key === 'creator-name') { this.creator.name = el.value; return; }
    const s = g.settings;
    switch (key) {
      case 'set-gfx':
        if (isLive) return;
        s.graphics = el.value; g.applySettings(); g.saveSettingsSafe(); this.refreshOverlay(); break;
      case 'set-scale': {
        s.renderScale = Number(el.value) || 1;
        const lab = this.root.querySelector('#set-scale-v'); if (lab) lab.textContent = Number(s.renderScale).toFixed(2);
        g.applySettings(); g.saveSettingsSafe(); break;
      }
      case 'set-volume': {
        s.volume = Number(el.value);
        const lab = this.root.querySelector('#set-vol-v'); if (lab) lab.textContent = Math.round(s.volume * 100) + '%';
        g.audio?.setVolume(s.volume); g.saveSettingsSafe(); break;
      }
      case 'set-shadows':
        if (isLive) return;
        s.shadows = !!el.checked; g.applySettings(); g.saveSettingsSafe(); break;
      case 'set-fps':
        if (isLive) return;
        s.showFps = !!el.checked; g.saveSettingsSafe(); break;
      case 'set-purav': {
        if (isLive) return;
        g.togglePuravFly(!!el.checked);
        el.checked = !!s.puravFly; // reflect the name gate result
        break;
      }
    }
  }

  // ------------------------------------------------------------------ public API
  toast(msg, kind = '', dur = 2800) { this.hud.toast(msg, kind, dur); }
  discover(name, sub) { this.hud.discover(name, sub); }
  overlayOpen() { return this.overlay.type !== null; }
  modalOpen() { return this.overlay.type !== null; }
  isTyping() {
    const a = document.activeElement;
    return !!(a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA' || a.tagName === 'SELECT'));
  }

  // ------------------------------------------------------------------ screens
  hideScreen() { this.screen = 'none'; this.screenEl.innerHTML = ''; }
  showHud() { this.hudRoot.classList.remove('hidden'); this.hud.shown = true; this.hud.refreshStatic(); }
  hideHud() { this.hudRoot.classList.add('hidden'); this.hud.shown = false; }

  showMenu() {
    const g = this.game, saved = g.savedProfile;
    this.hideHud(); this.closeOverlay(true); this.hideScreen();
    this.screen = 'menu';
    const hi = g.lang === 'hi';
    const chips = hi ? [
      ['असली नक्शा · ओपनस्ट्रीटमैप', 'पटना, बिहार', 'गांधी मैदान से पटना साहिब, गंगा घाट से महात्मा गांधी सेतु तक — असली सड़कों पर बना शहर।'],
      ['जीवन सिम्युलेशन', 'काम, घर, बैंक, बाज़ार', '10 पेशे, 8 दुकानें, 5 घर (अंदर जाकर सोओ, खाना बनाओ, सजाओ), ऑटो-रिक्शा से लेकर कार तक।'],
      ['दिन-रात और मौसम', '60 FPS के लिए हल्का', 'असली घड़ी के हिसाब से सूरज, बारिश, कोहरा, ठंडी हवा — इस लैपटॉप पर तेज़ चलने के लिए नापा-तुला।'],
    ] : [
      ['REAL MAP · OPENSTREETMAP', 'Patna, Bihar', 'Gandhi Maidan to Patna Sahib, Ganga ghat to Mahatma Gandhi Setu — built on real streets.'],
      ['LIFE SIMULATION', 'Work, home, bank, bazaar', '10 professions, 8 shops, 5 homes (step inside to sleep, cook, decorate), auto-rickshaws to sedans.'],
      ['DAY–NIGHT & WEATHER', 'Light on this laptop', 'Sun, monsoon rain, winter fog and cool breeze on a real clock — tuned to run fast on integrated graphics.'],
    ];
    const savedInfo = saved
      ? `<div><b>${esc(saved.profile.name)}</b> · ${saved.clock.day} ${hi ? 'दिन' : 'days'} · ${esc((JOB_BY_ID[saved.job.profession] ? L(JOB_BY_ID[saved.job.profession].title) : saved.job.profession))}</div><div>${fmtMoney(saved.cash)} · ${t('bank')} ${fmtMoney(saved.bank)}</div>`
      : `<div>${hi ? 'नया खाता बनाओ — सब कुछ इसी ब्राउज़र में सेव रहेगा।' : 'Create a new life — everything saves in this browser.'}</div>`;
    this.screenEl.innerHTML = `
      <div class="screen menu-screen">
        <div class="menu-left">
          <div>
            <div class="logo-big">PATNA <b>LIFE</b></div>
            <div class="logo-sub">${esc(t('tagline'))}</div>
          </div>
          <p class="menu-sub">${esc(t('menuSub'))}</p>
          <div class="menu-actions">
            ${saved ? `<button class="btn primary" data-act="play-continue">▶ ${esc(t('continue'))} — ${esc(saved.profile.name)}</button>` : ''}
            <button class="btn ${saved ? '' : 'primary'}" data-act="play-new">✦ ${esc(t('newGame'))}</button>
            ${saved ? '' : `<button class="btn" data-act="menu-coop">👥 ${esc(t('multiplayer'))}</button>`}
            <button class="btn" data-act="menu-settings">⚙️ ${esc(t('settings'))}</button>
            <button class="btn" data-act="menu-credits">📜 ${esc(t('credits'))}</button>
          </div>
          <div class="menu-profile">${savedInfo}</div>
        </div>
        <div class="menu-right">
          <div class="lang-pill">
            <button class="${g.lang === 'en' ? 'on' : ''}" data-act="lang-en">English</button>
            <button class="${g.lang === 'hi' ? 'on' : ''}" data-act="lang-hi">हिंदी</button>
          </div>
          <div class="menu-chips">
            ${chips.map(([s, b, d]) => `<div class="chip-card"><small>${esc(s)}</small><b>${esc(b)}</b><span>${esc(d)}</span></div>`).join('')}
          </div>
        </div>
        <div class="menu-foot">${esc(t('osmAttrib'))} · ${esc(t('gameVersion'))}</div>
      </div>`;
  }

  showCreator() {
    this.screen = 'creator';
    this.renderCreator();
  }
  renderCreator() {
    const g = this.game, c = this.creator; const hi = g.lang === 'hi';
    const saved = g.savedProfile;
    if (!c.name) c.name = saved && saved.profile ? saved.profile.name : '';
    const sw = (arr, key, cur) => arr.map((col, i) => `<button class="swatch ${i === cur ? 'on' : ''}" data-act="creator-${key}" data-v="${i}" style="background:${col}" title="${key} ${i + 1}"></button>`).join('');
    this.screenEl.innerHTML = `
      <div class="screen menu-screen" style="background:linear-gradient(90deg, rgba(6,11,18,.97) 0%, rgba(8,14,22,.9) 55%, rgba(8,14,22,.55) 100%)">
        <div class="menu-left" style="width:min(680px,94vw);justify-content:center">
          <div class="logo-big" style="font-size:clamp(36px,5.4vw,64px)">PATNA <b>LIFE</b></div>
          <div class="card" style="max-height:none">
            <div class="card-head"><div class="badge-ico">🧑</div><div class="ttl"><h3>${esc(t('newLife'))}</h3><p>${esc(t('enterName'))} · ${esc(t('profile'))}</p></div></div>
            <div class="card-body">
              <div class="creator-grid">
                <div class="avatar-preview"><canvas id="creator-preview" width="300" height="300"></canvas><label>${esc(hi ? 'आपका पटना वाला रूप' : 'Your Patna look')}</label></div>
                <div>
                  <div class="field"><label>${esc(t('enterName'))}</label><input id="creator-name" type="text" maxlength="22" value="${esc(c.name)}" placeholder="${esc(t('defaultName'))}" autocomplete="off" spellcheck="false"></div>
                  <div class="field"><label>${hi ? 'लिंग' : 'Gender'}</label><div class="seg">
                    <button class="${c.gender === 'm' ? 'on' : ''}" data-act="creator-gender" data-v="m">👨 ${esc(t('male'))}</button>
                    <button class="${c.gender === 'f' ? 'on' : ''}" data-act="creator-gender" data-v="f">👩 ${esc(t('female'))}</button></div></div>
                  <div class="field"><label>${esc(t('skin'))}</label><div class="swatches">${sw(COLORS.skin, 'skin', c.skin)}</div></div>
                  <div class="field"><label>${esc(t('outfit'))}</label><div class="swatches">${sw(COLORS.outfit, 'outfit', c.outfit)}</div></div>
                  <div class="field" style="margin-bottom:0"><label>${esc(t('hair'))}</label><div class="swatches">${sw(COLORS.hair, 'hair', c.hair)}</div></div>
                </div>
              </div>
            </div>
            <div class="card-foot">
              <button class="btn small" data-act="back-menu">← ${esc(t('back'))}</button>
              <div class="grow">${esc(hi ? '₹2,500 नकद + ₹25,000 बैंक + फ्रेजर रोड का किराए का कमरा' : 'Start with ₹2,500 cash, ₹25,000 in the bank and a rented room on Fraser Road')}</div>
              <button class="btn primary" data-act="creator-start">${esc(t('startLife'))} →</button>
            </div>
          </div>
        </div>
      </div>`;
    this._drawCreatorPreview();
  }
  _drawCreatorPreview() {
    const cv = this.root.querySelector('#creator-preview');
    if (cv) drawAvatarPreview(cv, this.creator);
  }

  showPause() {
    const g = this.game;
    this.screen = 'pause';
    this.screenEl.innerHTML = `
      <div class="screen pause-screen">
        <div class="pause-card">
          <h2>${esc(t('pause'))}</h2>
          <p>${esc(t('controlsText'))}</p>
          <button class="btn primary block" data-act="pause-resume">▶ ${esc(t('resume'))}</button>
          <button class="btn block" data-act="pause-settings">⚙️ ${esc(t('settings'))}</button>
          <button class="btn block" data-act="pause-controls">⌨️ ${esc(tx('controlsTitle'))}</button>
          <button class="btn block" data-act="pause-menu">⏏ ${esc(t('quitToMenu'))}</button>
          <div class="tiny muted">✓ ${esc(t('autosaved'))}</div>
        </div>
      </div>`;
  }
  hidePause() { if (this.screen === 'pause') { this.screen = 'none'; this.screenEl.innerHTML = ''; } }

  /** Re-render current screen/overlay after a language switch. */
  refreshLang() {
    const g = this.game;
    this.hud.refreshStatic();
    if (this.screen === 'menu') this.showMenu();
    else if (this.screen === 'creator') this.renderCreator();
    else if (this.screen === 'pause') this.showPause();
    if (this.overlay.type === 'phone') this.renderOverlay();
    else if (this.overlay.type === 'modal') {
      const k = this.modal?.kind;
      if (k === 'settings' || k === 'credits' || k === 'controls' || k === 'tutorial' || k === 'reset') this.renderOverlay();
      else if (k === 'shop' || k === 'properties' || k === 'decor' || k === 'storage' || k === 'dialogue') this.renderOverlay();
      else this.closeOverlay();
    }
  }

  // ------------------------------------------------------------------ overlays
  _notifyOpened() { this.game.onOverlayOpened?.(); }

  openPhone(tab) {
    this.overlay = { type: 'phone' }; this.phoneTab = tab || this.phoneTab || 'work'; this.modal = null;
    this.game.audio?.uiOpen();
    this.renderOverlay();
    this._notifyOpened();
  }
  openModal(data) {
    this.overlay = { type: 'modal' }; this.modal = data;
    if (!this._inModalOpen) this.game.audio?.uiOpen();
    this.renderOverlay();
    this._notifyOpened();
  }
  openShop(shopId) { this.openModal({ kind: 'shop', shopId }); }
  openDialogue(npcId) {
    this._buildDialogue(npcId);
  }
  closeOverlay(silent = false) {
    if (this.overlay.type === null) return;
    this.overlay = { type: null }; this.modal = null; this.dlg = null;
    this.overlayEl.innerHTML = '';
    if (!silent) { this.game.audio?.uiClose(); this.game.onOverlayClosed?.(); }
  }
  refreshOverlay() { if (this.overlay.type) this.renderOverlay(); }
  refreshIfOverlay() {
    if (this.overlay.type === 'phone' && this.phoneTab === 'coop') this._renderPhonePreserveFocus();
    else if (this.overlay.type === 'modal' && this.modal?.kind === 'coop') this._renderPhonePreserveFocus();
  }
  _renderPhonePreserveFocus() {
    // keep chat typing smooth: remember focus & selection
    const a = document.activeElement;
    const keep = a && a.id === 'chat-input' ? { id: 'chat-input', s: a.selectionStart, e: a.selectionEnd, v: a.value } : (a && a.id === 'gift-amount' ? { id: 'gift-amount', v: a.value } : null);
    this.renderOverlay();
    if (keep) {
      const el = this.root.querySelector('#' + keep.id);
      if (el) { if (keep.v != null) el.value = keep.v; el.focus(); if (keep.s != null) { try { el.setSelectionRange(keep.s, keep.e); } catch { /* ignore */ } } }
    }
  }

  renderOverlay() {
    const g = this.game;
    if (this.overlay.type === 'phone') {
      const p = g.profile;
      const prof = JOB_BY_ID[p.job.profession];
      const tab = this.phoneTab;
      const pageHtml = phonePage(tab, g);
      this.overlayEl.innerHTML = `
        <div class="phone-back" data-act="overlay-back">
          <div class="phone" role="dialog" aria-label="Phone">
            <div class="phone-notch"><span>${formatClock(p.clock.minutes)}</span><span>Patna Life 5G ▮▮▮</span></div>
            <div class="phone-body">
              <div class="phone-head">
                <div class="avatar-dot">${esc((p.profile.name || 'P').trim().charAt(0).toUpperCase())}</div>
                <div class="grow"><b>${esc(p.profile.name)}</b><small>${prof ? `${prof.icon} ${esc(L(prof.title))}` : esc(p.job.profession)}</small></div>
                <div class="phone-money"><b>${fmtMoney(p.cash)}</b><small>${esc(t('bank'))} ${fmtMoney(p.bank)}</small></div>
                <button class="x" data-act="phone-close" title="${esc(t('closePhone'))}">✕</button>
              </div>
              <div class="phone-page" id="phone-page">${pageHtml}</div>
            </div>
            <div class="phone-tabs">${PHONE_TABS.map(([id, ic, lab]) => `<button class="${tab === id ? 'on' : ''}" data-act="phone-tab" data-tab="${id}"><b>${ic}</b>${esc(tx(lab))}${id === 'coop' && g.coop?.status === 'connected' ? ' ●' : ''}</button>`).join('')}</div>
          </div>
        </div>`;
      this._afterOverlayRender();
      return;
    }
    if (this.overlay.type === 'modal' && this.modal) {
      const m = this.modal; let html = '';
      switch (m.kind) {
        case 'dialogue': html = dialogHtml(g, this.dlg); break;
        case 'shop': html = shopHtml(g, m.shopId); break;
        case 'properties': html = propertiesHtml(g); break;
        case 'decor': html = decorHtml(g, m.propId); break;
        case 'storage': html = storageHtml(g); break;
        case 'settings': html = settingsModalHtml(g); break;
        case 'credits': html = creditsHtml(g); break;
        case 'controls': html = controlsHtml(g); break;
        case 'tutorial': html = tutorialHtml(g); break;
        case 'reset': html = resetConfirmHtml(g); break;
        case 'auto': html = autoHtml(g); break;
        case 'interview': html = interviewHtml(g); break;
        case 'ending': html = endingHtml(g); break;
        case 'coopSolo':
          html = `<div class="card narrow"><div class="card-head"><div class="badge-ico">👥</div><div class="ttl"><h3>${esc(t('multiplayer'))}</h3></div><button class="x" data-act="close-modal">✕</button></div>
            <div class="card-body"><div class="notice">${esc(tx('coopSolo'))}</div></div>
            <div class="card-foot"><button class="btn small primary" data-act="close-modal">${esc(t('done'))}</button></div></div>`;
          break;
        default: html = '';
      }
      this.overlayEl.innerHTML = `<div class="modal-back" data-act="overlay-back">${html}</div>`;
      this._afterOverlayRender();
    } else {
      this.overlayEl.innerHTML = '';
    }
  }

  _afterOverlayRender() {
    const g = this.game;
    // map tab
    const wm = this.root.querySelector('#worldmap');
    if (wm) this.painter.draw(wm, { clickable: true });
    // scroll chat log to bottom
    const cl = this.root.querySelector('#chat-log');
    if (cl) cl.scrollTop = cl.scrollHeight;
  }

  // ------------------------------------------------------------------ dialogue builder
  _buildDialogue(npcId) {
    const g = this.game, npc = NPC_BY_ID[npcId]; if (!npc) return;
    const hi = g.lang === 'hi';
    const greet = npc.greet ? L(npc.greet) : (hi ? 'नमस्ते! क्या हाल है?' : 'Namaste! How are you?');
    const show = (text, options) => {
      this.dlg = { npcId, text, options };
      if (this.overlay.type === 'modal' && this.modal && this.modal.kind === 'dialogue') { this.renderOverlay(); }
      else { this._inModalOpen = true; this.openModal({ kind: 'dialogue' }); this._inModalOpen = false; }
    };
    const back = (label) => ({ label: `← ${label || t('back')}`, run: () => this._buildDialogue(npcId) });
    const opts = [];
    if (npc.shop) {
      const shop = SHOPS[npc.shop];
      if (shop.kind === 'property') opts.push({ label: '🏠 ' + (hi ? 'प्रॉपर्टी और किराया देखो' : 'Property & rentals'), run: () => { g.audio?.bell(); this.openModal({ kind: 'properties' }); } });
      else opts.push({ label: `🛍️ ${t('showShop')} — ${L(shop.name)}`, run: () => { g.audio?.bell(); this.openModal({ kind: 'shop', shopId: npc.shop }); } });
      if (shop && shop.kind !== 'property') {
        opts.push({ label: '🕶️ ' + (hi ? 'काउंटर से पैसे उठाओ (चोरी — पुलिस नोटिस करेगी)' : 'Grab cash from the counter (theft — police will notice)'), run: () => {
          const r = g.life.rob(npc.shop);
          if (!r.ok) return;
          show(hi ? `तुमने ₹${r.data.loot} उठा लिए… मालिक चिल्लाया “चोर! चोर!” — अब wanted ★${r.data.wanted}।` : `You swiped ₹${r.data.loot}… the owner shouts "Chor! Chor!" — wanted ★${r.data.wanted} now.`, [
            { label: '🏃 ' + (hi ? 'भागो' : 'Run'), run: () => this.closeOverlay() },
            back(),
          ]);
        } });
      }
    }
    if (npc.job) {
      opts.push({ label: '💼 ' + t('askWork'), run: () => {
        const job = JOB_BY_ID[npc.job]; const open = isOpen(job.hours, g.profile.clock.minutes);
        const text = `${L(job.blurb)} — ${t('pay')} ₹${job.pay}, ${job.steps} ${t('steps')}. ${open ? '' : '⚠️ ' + t('closedNow') + ' · ' + formatHourRange(job.hours)}`;
        const o2 = [];
        if (!g.profile.job.active) o2.push({ label: `▶ ${t('startShift')} · ${L(job.title)}`, run: () => { if (g.startShift(job.id)) this.openPhone('work'); } });
        else o2.push({ label: `📋 ${t('onShift')} →`, run: () => this.openPhone('work') });
        o2.push(back()); o2.push({ label: '👋 ' + t('leave'), run: () => this.closeOverlay() });
        show(text, o2);
      } });
    }
    opts.push({ label: '🗣️ ' + (hi ? 'पटना के बारे में पूछो' : 'Ask about Patna'), run: () => {
      const line = L(DIALOGUE_ABOUT[Math.floor(Math.random() * DIALOGUE_ABOUT.length)]);
      show(line, [back(), { label: '👋 ' + t('leave'), run: () => this.closeOverlay() }]);
    } });
    if (npc.lore) opts.push({ label: '📍 ' + (hi ? 'ये इलाका कैसा है?' : 'About this area'), run: () => {
      show(L(npc.lore), [back(), { label: '👋 ' + t('leave'), run: () => this.closeOverlay() }]);
    } });
    opts.push({ label: '👋 ' + t('leave'), run: () => this.closeOverlay() });
    show(greet, opts);
  }

  // ------------------------------------------------------------------ action dispatcher
  _act(act, ds, el, ev) {
    const g = this.game;
    switch (act) {
      // ---------- menu / screens
      case 'play-continue': g.continueGame(); break;
      case 'play-new': this.showCreator(); g.audio?.click(); break;
      case 'back-menu': this.showMenu(); break;
      case 'menu-settings': this.openModal({ kind: 'settings' }); break;
      case 'menu-credits': this.openModal({ kind: 'credits' }); break;
      case 'menu-coop': this.openModal({ kind: 'coopSolo' }); break;
      case 'lang-en': case 'lang-hi': g.setLang(act === 'lang-hi' ? 'hi' : 'en'); this.refreshLang(); break;
      case 'creator-gender': this.creator.gender = ds.v === 'f' ? 'f' : 'm'; this.renderCreator(); g.audio?.click(); break;
      case 'creator-skin': this.creator.skin = Number(ds.v) || 0; this.renderCreator(); g.audio?.click(); break;
      case 'creator-outfit': this.creator.outfit = Number(ds.v) || 0; this.renderCreator(); g.audio?.click(); break;
      case 'creator-hair': this.creator.hair = Number(ds.v) || 0; this.renderCreator(); g.audio?.click(); break;
      case 'creator-start': {
        const inp = this.root.querySelector('#creator-name');
        const name = (inp ? inp.value : this.creator.name).trim() || t('defaultName');
        g.audio?.init(); g.audio?.resume(); g.audio?.click();
        g.startNew(name, { gender: this.creator.gender, skin: this.creator.skin, outfit: this.creator.outfit, hair: this.creator.hair });
        break;
      }
      // ---------- overlay basics
      case 'overlay-back': this.closeOverlay(); break;
      case 'close-modal': {
        const k = this.modal?.kind;
        this.closeOverlay();
        if (k === 'tutorial') g.onTutorialClosed?.();
        break;
      }
      case 'phone-close': this.closeOverlay(); break;
      case 'phone-tab': if (this.phoneTab === ds.tab) break; this.phoneTab = ds.tab; this.renderOverlay(); g.audio?.click(); break;
      // ---------- pause
      case 'pause-resume': g.resume(); break;
      case 'pause-settings': this.openModal({ kind: 'settings' }); break;
      case 'pause-controls': this.openModal({ kind: 'controls' }); break;
      case 'pause-menu': g.quitToMenu(); break;
      // ---------- work
      case 'job-start': {
        const res = g.startShift(ds.job);
        if (res && res.ok) { this.phoneTab = 'work'; this.renderOverlay(); }
        break;
      }
      case 'job-abandon': g.jobs.abandon(); this.renderOverlay(); break;
      // ---------- properties
      case 'prop-enter': if (g.enterProperty(ds.id)) this.closeOverlay(); break;
      case 'prop-buy': g.applyAction({ type: 'buyProperty', id: ds.id }); this.refreshOverlay(); break;
      case 'prop-rent': g.applyAction({ type: 'rentProperty', id: ds.id }); this.refreshOverlay(); break;
      case 'prop-rentout': g.applyAction({ type: 'toggleRentOut', id: ds.id }); this.refreshOverlay(); break;
      case 'prop-lock': g.applyAction({ type: 'lockProperty', id: ds.id }); this.refreshOverlay(); break;
      case 'prop-decor': this.openModal({ kind: 'decor', propId: ds.id }); break;
      case 'decor-buy': {
        const res = g.applyAction({ type: 'buyDecor', id: ds.id, decorId: ds.decor });
        if (res.ok && g.player.inside && g.interior.propId === ds.id) g.interior.buildDecor(ds.id);
        this.renderOverlay(); break;
      }
      case 'prop-pin': {
        const prop = PROPERTY_BY_ID[ds.id]; if (!prop) break;
        g.setGuide(prop.pos[0], prop.pos[1], L(prop.name), '#ffb347');
        this.toast((g.lang === 'hi' ? 'रास्ता तय: ' : 'Waypoint set: ') + L(prop.name), '');
        if (this.overlay.type === 'phone' && this.phoneTab === 'ghar') this.renderOverlay();
        break;
      }
      case 'pin-landmark': {
        const lm = LANDMARK_BY_ID[ds.id]; if (!lm) break;
        g.setGuide(lm.pos[0], lm.pos[1], L(lm.name), '#ffb347');
        this.toast((g.lang === 'hi' ? 'रास्ता तय: ' : 'Waypoint set: ') + L(lm.name), '');
        break;
      }
      case 'guide-clear': g.setGuide(null); this.renderOverlay(); break;
      // ---------- bank
      case 'bank-quick': {
        const inp = this.root.querySelector('#bank-amount'); if (!inp) break;
        let amt = ds.amt === 'all' ? g.profile.bank : Number(ds.amt) || 0;
        inp.value = Math.max(1, Math.floor(amt));
        break;
      }
      case 'bank-deposit': case 'bank-withdraw': {
        const inp = this.root.querySelector('#bank-amount');
        const amount = Math.floor(Number(inp ? inp.value : 0) || 0);
        const res = g.applyAction({ type: act === 'bank-deposit' ? 'deposit' : 'withdraw', amount });
        if (res.ok) this.renderOverlay();
        break;
      }
      // ---------- bag / items
      case 'item-use': { g.useItem(ds.item); this.refreshOverlay(); break; }
      case 'veh-locate': {
        const ov = (g.profile.ownedVehicles || []).find((v) => v.uid === ds.uid); if (!ov) break;
        const pose = g.profile.world.vehiclePoses?.[ds.uid];
        const spec = g.vehicleSys?.vehicles.find((v) => v.ownedUid === ds.uid);
        const x = spec ? spec.x : (pose ? pose.x : -2222), z = spec ? spec.z : (pose ? pose.z : 872);
        const nm = L(VEHICLE_SPECS[ov.type] || { en: ov.type, hi: ov.type });
        g.setGuide(x, z, nm, '#7ad9ff');
        this.toast(g.lang === 'hi' ? `${nm} का रास्ता नक्शे पर` : `${nm} pinned on your minimap`, '');
        break;
      }
      // ---------- life systems: auto, interview, ending, case, skills
      case 'auto-dest': g.life?.chooseAutoDest(Number(ds.i)); break;
      case 'auto-back': g.life?.autoBack(); break;
      case 'auto-pay': g.life?.confirmAuto(true); break;
      case 'auto-deny': g.life?.confirmAuto(false); break;
      case 'iv-ans': g.life?.answerInterview(Number(ds.i)); break;
      case 'iv-retry': g.life?.openInterview(); break;
      case 'iv-close': g.life?.closeInterview(); break;
      case 'iv-start': {
        g.life?.closeInterview();
        if (g.player.inside) g.life.exitPublic();
        if (!g.profile.job.active) { const r = g.startShift('office_associate'); if (r && !r.ok) g.toast(g.t(r.key || 'notNow'), 'bad'); }
        break;
      }
      case 'ending-show': this.openModal({ kind: 'ending' }); break;
      case 'ending-credits': this.openModal({ kind: 'credits' }); break;
      case 'life-bail': {
        const r = g.applyAction({ type: 'bail' });
        if (r.ok) { g.audio?.cash(); g.toast((g.lang === 'hi' ? 'ज़मानत भर दी — ₹' : 'Bail paid — ₹') + r.data.paid + (g.lang === 'hi' ? ' · केस बंद' : ' · case closed'), 'good', 3600); if (g.player.inside && g.interior.publicKind === 'jail') { this.closeOverlay(); g.interior.exit(); } }
        this.refreshOverlaySafe?.();
        break;
      }
      case 'life-fine': {
        const r = g.applyAction({ type: 'payFine' });
        if (r.ok) { g.audio?.cash(); g.toast((g.lang === 'hi' ? 'जुर्माना भर दिया — ₹' : 'Fine paid — ₹') + r.data.paid + (g.lang === 'hi' ? ' · केस बंद' : ' · case closed'), 'good', 3600); if (g.player.inside && g.interior.publicKind === 'jail') { this.closeOverlay(); g.interior.exit(); } }
        this.refreshOverlaySafe?.();
        break;
      }
      case 'life-laptop': g.life?.laptopWork(); this.refreshOverlaySafe?.(); break;
      // ---------- dialogue
      case 'dlg-choice': {
        const o = this.dlg && this.dlg.options[Number(ds.i)];
        g.audio?.click();
        if (o && typeof o.run === 'function') o.run();
        break;
      }
      // ---------- shop
      case 'shop-buy': {
        const res = g.applyAction({ type: 'buy', shopId: this.modal.shopId, itemId: ds.item });
        if (res.ok) this.renderOverlay();
        break;
      }
      case 'shop-sell': {
        const res = g.applyAction({ type: 'sell', shopId: this.modal.shopId, itemId: ds.item });
        if (res.ok) this.renderOverlay();
        break;
      }
      // ---------- storage
      case 'storage-close': this.closeOverlay(); break;
      // ---------- settings
      case 'audio-test': g.audio?.init(); g.audio?.resume(); g.audio?.bell(); break;
      case 'purav-rename': {
        if (g.profile?.profile) {
          g.profile.profile.name = 'Purav';
          if (typeof g.save === 'function') g.save();
          g.audio?.bell();
          this.toast(g.lang === 'hi' ? '🕊 Ab tum "Purav" ho — X dabao ya upar wala 🕊 PURAV MODE button tap karo, uddo!' : '🕊 You are now "Purav" — press X or tap the 🕊 PURAV MODE button, fly away!', 'gold', 5200);
          this.refreshOverlay();
        }
        break;
      }
      case 'tutorial-replay': g.openTutorial(); break;
      case 'tutorial-ok': g.dismissTutorial(); this.closeOverlay(); break;
      case 'controls-open': g.openControls(); break;
      case 'credits-open': this._settingsReturn = true; this.openModal({ kind: 'credits' }); break;
      case 'reset-save': this._settingsReturn = true; this.openModal({ kind: 'reset' }); break;
      case 'reset-save-confirm': g.resetSave(); break;
      // ---------- co-op
      case 'coop-create': {
        g.coopCreateRoom();
        this.renderOverlay(); break;
      }
      case 'coop-join': {
        const inp = this.root.querySelector('#coop-code-input');
        g.coopFromUI(inp ? inp.value : '');
        break;
      }
      case 'coop-leave': g.coopLeave(); this.refreshOverlay(); break;
      case 'coop-copy': {
        try { navigator.clipboard?.writeText(g.coop.room || ''); } catch { /* ignore */ }
        this.toast(g.lang === 'hi' ? 'रूम कोड कॉपी हो गया' : 'Room code copied', 'good');
        break;
      }
      case 'coop-chat': {
        const inp = this.root.querySelector('#chat-input');
        const text = inp ? inp.value.trim() : '';
        if (text && g.coopSendChat(text)) { inp.value = ''; g.audio?.click(); }
        break;
      }
      case 'coop-gift': {
        const tgt = this.root.querySelector('#gift-target');
        const amtEl = this.root.querySelector('#gift-amount');
        const amount = Math.floor(Number(amtEl ? amtEl.value : 0) || 0);
        if (!tgt || !tgt.value || !(amount > 0)) { this.toast(t('invalidAmount'), 'bad'); break; }
        if (g.coopSendGift(tgt.value, amount)) { amtEl.value = ''; this.renderOverlay(); }
        break;
      }
      default: break;
    }
  }
}
