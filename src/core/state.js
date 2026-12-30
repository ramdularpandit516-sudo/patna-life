// Persistent player profile + authoritative game rules.
// Every money / inventory / property mutation goes through applyAction(), both in solo
// (this browser) and on a co-op host / the dedicated server.

import {
  ITEMS, SHOPS, JOBS, JOB_BY_ID, PROPERTIES, PROPERTY_BY_ID, DECOR, WORLD, VEHICLE_SPECS,
} from './content.js';
import { TRAININGS, INTERVIEW, CRIME_TYPES, bailAmount, fineAmount, jailSeconds, skillLevel } from './lifecontent.js';

export const SAVE_KEY = 'patnaLife.save.v2';
export const SETTINGS_KEY = 'patnaLife.settings.v1';
export const DAY_REAL_SECONDS = 30 * 60; // full 24h cycle = 30 real minutes (15 min day + 15 min night)

export function isOpen(hours, minutes) {
  if (!hours) return true;
  const [a, b] = hours;
  if (a === b) return true;
  if (a === 0 && b === 24) return true;
  const h = minutes / 60;
  if (a < b) return h >= a && h < b;
  return h >= a || h < b; // overnight
}

export function createProfile(name, opts = {}) {
  const p = {
    v: 2,
    createdAt: Date.now(),
    profile: {
      name: (name || '').trim().slice(0, 22) || 'Patna Ka Nawab',
      gender: opts.gender === 'f' ? 'f' : 'm',
      skin: Number.isFinite(opts.skin) ? opts.skin : 1,
      outfit: Number.isFinite(opts.outfit) ? opts.outfit : 0,
      hair: Number.isFinite(opts.hair) ? opts.hair : 0,
    },
    cash: 2500,
    bank: 25000,
    energy: 100,
    health: 100,
    inventory: { chai: 1, litti: 2, water: 2, maggi: 1, chai_patti: 1 },
    ownedVehicles: [],
    nextVehicleId: 1,
    properties: { owned: [], rented: ['fraser_room'], rentOut: {}, decor: {}, locks: {}, debt: 0 },
    job: { profession: 'student', active: null, completed: {} },
    bankTx: [{ t: Date.now(), kind: 'open', note: 'Bank account opened', amount: 25000, balance: 25000 }],
    clock: { minutes: 8 * 60, day: 1 },
    seenLandmarks: [],
    flags: { tutorial: false },
    skills: { comms: 0, tech: 0, combat: 0, fitness: 0 },
    career: { company: null, role: null, interviewPassed: false, interviews: 0, lastScore: 0, officeShifts: 0, hiredDay: 0 },
    justice: { wanted: 0, status: 'clean', crimes: [], cases: [], record: [], openCase: null, inJail: false, jailLeft: 0, bail: 0, fine: 0 },
    story: { justiceSeen: false, endingSeen: false },
    world: {
      playerPos: [WORLD.spawn[0], WORLD.spawn[1]],
      playerHeading: WORLD.spawnHeading,
      cameraMode: 'third',
      vehiclePoses: {},
      weather: null,
    },
    stats: { shifts: 0, distance: 0, chats: 0, earnings: 0, cooked: 0, slept: 0 },
    revision: 0,
  };
  return p;
}

export function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

function tx(p, kind, amount, note, extra = {}) {
  const balance = p.bank;
  p.bankTx.unshift({ t: Date.now(), kind, amount, note, balance, ...extra });
  if (p.bankTx.length > 80) p.bankTx.length = 80;
}

function payFromAll(p, amount) {
  // Spend wallet cash first, then bank. Returns true if fully paid.
  if (p.cash >= amount) { p.cash -= amount; return true; }
  const left = amount - p.cash;
  if (p.cash + p.bank < amount) return false;
  p.cash = 0;
  p.bank -= left;
  return true;
}

export function sellPrice(itemId) {
  const it = ITEMS[itemId];
  return it ? Math.max(1, Math.round(it.price * 0.55)) : 0;
}

export function rentIncome(prop) { return Math.round(prop.rent * 1.8); }

export function propertyAccess(p, propId) {
  return p.properties.owned.includes(propId) || p.properties.rented.includes(propId);
}

export function canEnterProperty(p, propId) {
  if (!propertyAccess(p, propId)) return false;
  // A locked door blocks nobody in solo; in co-op the owner can lock it. The UI keeps it simple:
  return !p.properties.locks[propId];
}

/** Settle one in-game day: rent, rent-out income, debt. */
export function settleNewDay(p) {
  let rentDue = 0;
  for (const id of p.properties.rented) {
    const prop = PROPERTY_BY_ID[id];
    if (prop) rentDue += prop.rent;
  }
  if (p.properties.debt > 0) rentDue += p.properties.debt;
  let notes = [];
  if (rentDue > 0) {
    const avail = p.cash + p.bank;
    const paid = Math.min(avail, rentDue);
    payFromAll(p, paid);
    p.properties.debt = Math.max(0, rentDue - paid);
    notes.push(`Rent paid: ₹${paid}${p.properties.debt ? `, due ₹${p.properties.debt}` : ''}`);
    p.bankTx.unshift({ t: Date.now(), kind: 'rent', amount: -paid, note: notes[notes.length - 1], balance: p.bank });
  }
  let income = 0;
  for (const id of p.properties.owned) {
    if (p.properties.rentOut[id]) {
      const prop = PROPERTY_BY_ID[id];
      if (prop) income += rentIncome(prop);
    }
  }
  if (income > 0) {
    p.bank += income;
    p.bankTx.unshift({ t: Date.now(), kind: 'rent_income', amount: income, note: 'Rent income from your properties', balance: p.bank });
    notes.push(`Rent income: ₹${income}`);
  }
  if (p.bankTx.length > 80) p.bankTx.length = 80;
  return notes;
}

/**
 * Apply an authoritative action to profile p. Mutates p only when the action is valid.
 * @returns {{ok:boolean, key?:string, reason?:string, data?:object}}
 */
export function applyAction(p, action, nowMs = Date.now()) {
  if (!p || !action || typeof action.type !== 'string') return { ok: false, reason: 'bad_action' };
  const fail = (reason, key = reason) => ({ ok: false, reason, key });
  switch (action.type) {
    case 'buy': {
      const shop = SHOPS[action.shopId];
      const it = ITEMS[action.itemId];
      if (!shop || !it || !shop.sells.includes(action.itemId)) return fail('not_for_sale');
      const price = it.price;
      if (p.cash < price) return fail('insufficient', 'insufficient');
      if (it.kind === 'vehicle') {
        const vtype = it.vtype;
        // Only one of each showroom vehicle type can be owned in this prototype.
        const ownedCount = p.ownedVehicles.filter((v) => v.type === vtype).length;
        const limit = (vtype === 'cycle' || vtype === 'scooter') ? 1 : 1;
        if (ownedCount >= limit) return fail('already_owned', 'alreadyOwned');
        p.cash -= price;
        const uid = 'v' + (p.nextVehicleId++);
        p.ownedVehicles.push({ uid, type: vtype, fuel: 100, damage: 0 });
        return { ok: true, key: 'bought', data: { itemId: action.itemId, vehicle: { uid, type: vtype }, price } };
      }
      p.cash -= price;
      p.inventory[action.itemId] = (p.inventory[action.itemId] || 0) + 1;
      return { ok: true, key: 'bought', data: { itemId: action.itemId, price } };
    }
    case 'sell': {
      const shop = SHOPS[action.shopId];
      if (!shop || !shop.buys || !shop.buys.includes(action.itemId)) return fail('not_buying');
      const have = p.inventory[action.itemId] || 0;
      if (have <= 0) return fail('none_in_bag');
      const price = sellPrice(action.itemId);
      p.inventory[action.itemId] = have - 1;
      if (p.inventory[action.itemId] <= 0) delete p.inventory[action.itemId];
      p.cash += price;
      return { ok: true, key: 'sold', data: { itemId: action.itemId, price } };
    }
    case 'use': {
      const it = ITEMS[action.itemId];
      if (!it) return fail('unknown_item');
      const have = p.inventory[action.itemId] || 0;
      if (have <= 0) return fail('none_in_bag');
      if (!['food', 'drink', 'medicine'].includes(it.kind)) return fail('cannot_use');
      p.inventory[action.itemId] = have - 1;
      if (p.inventory[action.itemId] <= 0) delete p.inventory[action.itemId];
      if (it.energy) p.energy = clamp(p.energy + it.energy, 0, 100);
      if (it.health) p.health = clamp(p.health + it.health, 0, 100);
      return { ok: true, key: 'ate', data: { itemId: action.itemId, label: it } };
    }
    case 'deposit': {
      const amt = Math.floor(Number(action.amount) || 0);
      if (!(amt > 0)) return fail('invalidAmount', 'invalidAmount');
      if (p.cash < amt) return fail('insufficient', 'insufficient');
      p.cash -= amt; p.bank += amt;
      tx(p, 'deposit', amt, 'Cash deposited');
      return { ok: true, key: 'addedBank', data: { amount: amt } };
    }
    case 'withdraw': {
      const amt = Math.floor(Number(action.amount) || 0);
      if (!(amt > 0)) return fail('invalidAmount', 'invalidAmount');
      if (p.bank < amt) return fail('insufficient', 'noMoneyBank');
      p.bank -= amt; p.cash += amt;
      tx(p, 'withdraw', -amt, 'Cash withdrawn');
      return { ok: true, key: 'withdrew', data: { amount: amt } };
    }
    case 'transfer': {
      const amt = Math.floor(Number(action.amount) || 0);
      if (!(amt > 0)) return fail('invalidAmount', 'invalidAmount');
      if (p.bank < amt) return fail('insufficient', 'noMoneyBank');
      p.bank -= amt;
      tx(p, 'transfer_out', -amt, `Sent to ${action.to || 'player'}`);
      return { ok: true, key: 'transferred', data: { amount: amt, to: action.to } };
    }
    case 'receive': {
      const amt = Math.floor(Number(action.amount) || 0);
      if (!(amt > 0)) return fail('invalidAmount');
      p.bank += amt;
      tx(p, 'transfer_in', amt, `Received from ${action.from || 'player'}`);
      return { ok: true, key: 'received', data: { amount: amt } };
    }
    case 'buyProperty': {
      const prop = PROPERTY_BY_ID[action.id];
      if (!prop) return fail('unknown_property');
      if (propertyAccess(p, prop.id)) return fail('already_owned', 'alreadyOwned');
      if (prop.rentOnly || prop.price <= 0) return fail('not_for_sale');
      if (p.cash + p.bank < prop.price) return fail('insufficient', 'insufficient');
      payFromAll(p, prop.price);
      p.properties.owned.push(prop.id);
      tx(p, 'property_buy', -prop.price, `Bought ${prop.name.en}`);
      return { ok: true, key: 'bought', data: { id: prop.id, price: prop.price } };
    }
    case 'rentProperty': {
      const prop = PROPERTY_BY_ID[action.id];
      if (!prop) return fail('unknown_property');
      if (propertyAccess(p, prop.id)) return fail('already_owned', 'alreadyOwned');
      const upfront = prop.deposit + (prop.rent || 0);
      if (p.cash + p.bank < upfront) return fail('insufficient', 'insufficient');
      payFromAll(p, upfront);
      p.properties.rented.push(prop.id);
      tx(p, 'property_rent', -upfront, `Rented ${prop.name.en} (deposit + first day)`);
      return { ok: true, key: 'rented', data: { id: prop.id, cost: upfront } };
    }
    case 'toggleRentOut': {
      const prop = PROPERTY_BY_ID[action.id];
      if (!prop || !p.properties.owned.includes(action.id)) return fail('not_owned');
      p.properties.rentOut[action.id] = !p.properties.rentOut[action.id];
      return { ok: true, key: p.properties.rentOut[action.id] ? 'rentOut' : 'stopRentOut', data: { on: !!p.properties.rentOut[action.id] } };
    }
    case 'buyDecor': {
      const dec = DECOR[action.decorId];
      if (!dec) return fail('unknown_decor');
      if (!propertyAccess(p, action.id)) return fail('no_access');
      const cur = p.properties.decor[action.id] || [];
      if (cur.includes(action.decorId)) return fail('already_owned', 'alreadyOwned');
      if (p.cash < dec.price) return fail('insufficient', 'insufficient');
      p.cash -= dec.price;
      p.properties.decor[action.id] = [...cur, action.decorId];
      return { ok: true, key: 'bought', data: { id: action.id, decorId: action.decorId, price: dec.price } };
    }
    case 'lockProperty': {
      if (!propertyAccess(p, action.id)) return fail('no_access');
      p.properties.locks[action.id] = action.locked == null ? !p.properties.locks[action.id] : !!action.locked;
      return { ok: true, key: p.properties.locks[action.id] ? 'lockedTag' : 'unlocked', data: { locked: !!p.properties.locks[action.id] } };
    }
    case 'setProfession': {
      if (p.job.active) return fail('shift_active');
      if (!JOB_BY_ID[action.jobId]) return fail('unknown_job');
      p.job.profession = action.jobId;
      return { ok: true, key: 'apply', data: { jobId: action.jobId } };
    }
    case 'startShift': {
      if (p.job.active) return fail('shift_active');
      const job = JOB_BY_ID[action.jobId];
      if (!job) return fail('unknown_job', 'needJob');
      if (job.requiresInterview && !(p.career && p.career.interviewPassed)) return fail('need_interview', 'needInterview');
      const minutes = Number.isFinite(action.nowMin) ? action.nowMin : p.clock.minutes;
      if (!isOpen(job.hours, minutes)) return fail('closed', 'closedNow');
      p.job.profession = job.id;
      p.job.active = {
        jobId: job.id, step: 0, lastAt: 0, startedAt: nowMs, stage: 'start', target: 0,
        earned: 0, stepsLog: [],
      };
      return { ok: true, key: 'shiftStart', data: { jobId: job.id } };
    }
    case 'shiftTask': {
      const act = p.job.active;
      if (!act) return fail('no_shift');
      const job = JOB_BY_ID[act.jobId];
      if (!job) return fail('unknown_job');
      const now = Number.isFinite(action.nowMs) ? action.nowMs : nowMs;
      // Server-side rate check: each task must take real time (no instant money spam).
      const since = now - (act.lastAt || act.startedAt);
      if (since < job.taskSec * 600) return fail('too_fast', 'notNow');
      act.step += 1;
      act.lastAt = now;
      act.stepsLog.push(now);
      if (act.step >= job.steps) {
        const prev = p.job.completed[job.id] || 0;
        const bonus = Math.min(150, prev * 10);
        const pay = job.pay + bonus;
        p.cash += pay;
        p.energy = clamp(p.energy - (job.energy || 1), 0, 100);
        p.job.completed[job.id] = prev + 1;
        p.job.active = null;
        if (job.id === 'office_associate' && p.career) p.career.officeShifts = (p.career.officeShifts || 0) + 1;
        p.stats.shifts += 1;
        p.stats.earnings += pay;
        return { ok: true, key: 'shiftEnd', data: { completed: true, pay, bonus, jobId: job.id } };
      }
      p.energy = clamp(p.energy - (job.energy || 1) * 0.25, 0, 100);
      return { ok: true, key: 'taskDone', data: { completed: false, step: act.step, total: job.steps, jobId: job.id } };
    }
    case 'abandonShift': {
      if (!p.job.active) return fail('no_shift');
      p.job.active = null;
      return { ok: true, key: 'abandoned' };
    }
    case 'roadside': {
      // Mechanic / roadside help while in a vehicle: flat ₹100 fee (wallet first, then bank).
      const fee = 100;
      if (p.cash + p.bank < fee) return fail('insufficient', 'insufficient');
      payFromAll(p, fee);
      return { ok: true, key: 'roadsidePaid', data: { fee } };
    }
    case 'sleep': {
      // Solo / host: sleeping advances the world clock to 06:00. Guest (action.noClock) only rests.
      p.energy = 100;
      p.health = clamp(p.health + 12, 0, 100);
      p.world.sleepFlash = true;
      let notes = [];
      if (!action.noClock) {
        const m = p.clock.minutes;
        if (m >= 6 * 60) {
          p.clock.day += 1;
          notes = settleNewDay(p);
        }
        p.clock.minutes = 6 * 60;
      }
      p.stats.slept += 1;
      return { ok: true, key: 'slept', data: { notes } };
    }
    // ---------------- life systems: rides, skills, career, justice, public services
    case 'payFare': {
      const amount = Math.floor(Number(action.amount) || 0);
      if (!(amount > 0)) return fail('invalidAmount', 'invalidAmount');
      if (p.cash + p.bank < amount) return fail('insufficient', 'insufficient');
      payFromAll(p, amount);
      p.stats.fares = (p.stats.fares || 0) + amount;
      return { ok: true, key: 'farePaid', data: { amount } };
    }
    case 'steal': {
      const shop = SHOPS[action.shopId];
      if (!shop) return fail('unknown_shop');
      const j = p.justice;
      if (j.inJail) return fail('in_jail', 'inJail');
      if (j.wanted >= 3) return fail('too_hot', 'tooHot');
      const now = Number.isFinite(action.nowMs) ? action.nowMs : Date.now();
      if (p.stats.lastStealAt && now - p.stats.lastStealAt < 25000) return fail('too_soon', 'notNow');
      const loot = CRIME_TYPES.theft.loot;
      p.cash += loot;
      p.stats.lastStealAt = now;
      j.wanted = Math.min(3, j.wanted + 1);
      j.crimes.push({ type: 'theft', shopId: shop.id, at: p.clock.day * 1440 + Math.floor(p.clock.minutes), loot });
      j.status = 'wanted';
      return { ok: true, key: 'stole', data: { loot, wanted: j.wanted, shopId: shop.id } };
    }
    case 'assault': {
      const j = p.justice;
      if (j.inJail) return fail('in_jail', 'inJail');
      const now = Number.isFinite(action.nowMs) ? action.nowMs : Date.now();
      if (p.stats.lastAssaultAt && now - p.stats.lastAssaultAt < 15000) return fail('too_soon', 'notNow');
      p.stats.lastAssaultAt = now;
      j.wanted = Math.min(3, j.wanted + 1);
      j.crimes.push({ type: 'assault', at: p.clock.day * 1440 + Math.floor(p.clock.minutes) });
      j.status = 'wanted';
      return { ok: true, key: 'assaulted', data: { wanted: j.wanted } };
    }
    case 'surrender': {
      const j = p.justice;
      if (j.inJail) return fail('already_in_jail', 'notNow');
      if (j.wanted <= 0) return fail('no_case', 'noCase');
      const w = j.wanted;
      j.bail = bailAmount(w); j.fine = fineAmount(w); j.jailLeft = jailSeconds(w);
      j.inJail = true; j.status = 'fir';
      j.openCase = { id: 'FIR-' + String(p.clock.day).padStart(2, '0') + '-' + (j.cases.length + 1), crimes: j.crimes.map((c) => c.type), day: p.clock.day, bail: j.bail, fine: j.fine, stage: 'fir', decided: false };
      j.cases.push(j.openCase);
      p.story.justiceSeen = true;
      return { ok: true, key: 'firFiled', data: { caseId: j.openCase.id, bail: j.bail, fine: j.fine, jailLeft: j.jailLeft } };
    }
    case 'arrest': {
      const j = p.justice;
      if (j.inJail) return fail('already_in_jail', 'notNow');
      if (j.wanted <= 0) return fail('no_case', 'noCase');
      const w = j.wanted;
      j.bail = bailAmount(w); j.fine = fineAmount(w); j.jailLeft = jailSeconds(w);
      j.inJail = true; j.status = 'arrested';
      j.openCase = { id: 'CASE-' + String(p.clock.day).padStart(2, '0') + '-' + (j.cases.length + 1), crimes: j.crimes.map((c) => c.type), day: p.clock.day, bail: j.bail, fine: j.fine, stage: 'arrested', decided: false };
      j.cases.push(j.openCase);
      p.story.justiceSeen = true;
      return { ok: true, key: 'arrested', data: { caseId: j.openCase.id, bail: j.bail, fine: j.fine, jailLeft: j.jailLeft } };
    }
    case 'courtHearing': {
      const j = p.justice;
      if (!j.openCase || j.openCase.stage === 'closed') return fail('no_case', 'noCase');
      if (p.stats.lastHearingDay === p.clock.day) return fail('already_heard', 'notNow');
      p.stats.lastHearingDay = p.clock.day;
      j.openCase.decided = true;
      if (j.openCase.fine > 0) j.openCase.fine = Math.max(0, Math.round(j.openCase.fine * 0.75));
      return { ok: true, key: 'hearingDone', data: { fine: j.openCase.fine } };
    }
    case 'bail': {
      const j = p.justice;
      if (!j.openCase || j.openCase.stage === 'closed') return fail('no_case', 'noCase');
      const bail = j.openCase.bail != null ? j.openCase.bail : bailAmount(j.wanted);
      if (p.cash + p.bank < bail) return fail('insufficient', 'insufficient');
      payFromAll(p, bail);
      tx(p, 'bail', -bail, `Paid bail (${j.openCase.id})`);
      j.openCase.stage = 'closed'; j.openCase.outcome = 'bailed'; j.openCase.closedDay = p.clock.day;
      j.wanted = 0; j.inJail = false; j.jailLeft = 0; j.bail = 0; j.status = 'bailed';
      j.record.push({ id: j.openCase.id, outcome: 'bailed', day: p.clock.day, paid: bail });
      p.story.justiceSeen = true;
      return { ok: true, key: 'bailed', data: { paid: bail } };
    }
    case 'payFine': {
      const j = p.justice;
      if (!j.openCase || j.openCase.stage === 'closed') return fail('no_case', 'noCase');
      const fine = j.openCase.fine != null ? j.openCase.fine : fineAmount(j.wanted);
      if (p.cash + p.bank < fine) return fail('insufficient', 'insufficient');
      payFromAll(p, fine);
      tx(p, 'fine', -fine, `Paid court fine (${j.openCase.id})`);
      j.openCase.stage = 'closed'; j.openCase.outcome = 'fined'; j.openCase.closedDay = p.clock.day;
      j.wanted = 0; j.inJail = false; j.jailLeft = 0; j.bail = 0; j.status = 'fined';
      j.record.push({ id: j.openCase.id, outcome: 'fined', day: p.clock.day, paid: fine });
      p.story.justiceSeen = true;
      return { ok: true, key: 'finePaid', data: { paid: fine } };
    }
    case 'serveJail': {
      const j = p.justice;
      if (!j.openCase || j.openCase.stage === 'closed') return fail('no_case', 'noCase');
      if (j.openCase.decided !== true && j.jailLeft > 0) return fail('need_hearing', 'needHearing');
      j.openCase.stage = 'closed'; j.openCase.outcome = 'served'; j.openCase.closedDay = p.clock.day;
      j.wanted = 0; j.inJail = false; j.jailLeft = 0; j.bail = 0; j.status = 'served';
      j.record.push({ id: j.openCase.id, outcome: 'served', day: p.clock.day, paid: 0 });
      p.story.justiceSeen = true;
      return { ok: true, key: 'sentenceServed' };
    }
    case 'train': {
      const tr = TRAININGS[action.skill];
      if (!tr) return fail('unknown_skill');
      if (p.cash + p.bank < tr.cost) return fail('insufficient', 'insufficient');
      if (tr.cost > 0) payFromAll(p, tr.cost);
      p.skills[action.skill] = (p.skills[action.skill] || 0) + tr.xp;
      p.energy = clamp(p.energy - 4, 0, 100);
      return { ok: true, key: 'trained', data: { skill: action.skill, xp: p.skills[action.skill], level: skillLevel(p.skills[action.skill]), cost: tr.cost } };
    }
    case 'laptopWork': {
      const now = Number.isFinite(action.nowMs) ? action.nowMs : Date.now();
      if (now - (p.stats.lastLaptopAt || 0) < 12000) return fail('too_soon', 'notNow');
      p.stats.lastLaptopAt = now;
      p.stats.laptopUses = (p.stats.laptopUses || 0) + 1;
      p.skills.tech = (p.skills.tech || 0) + 14;
      const pay = 40 + 25 * (skillLevel(p.skills.tech) - 1);
      p.cash += pay;
      p.stats.earnings = (p.stats.earnings || 0) + pay;
      return { ok: true, key: 'freelancePaid', data: { pay, level: skillLevel(p.skills.tech) } };
    }
    case 'interview': {
      if (p.career.interviewPassed) return fail('already_hired', 'alreadyHired');
      const ans = Array.isArray(action.answers) ? action.answers : [];
      let score = 0;
      INTERVIEW.questions.forEach((q, i) => { if (Number(ans[i]) === q.correct) score += 1; });
      if (skillLevel(p.skills.comms) >= 2) score += 1;
      p.career.interviews = (p.career.interviews || 0) + 1;
      p.career.lastScore = score;
      if (score >= INTERVIEW.passScore) {
        p.career.interviewPassed = true;
        p.career.company = 'patna_techworks';
        p.career.role = 'office_associate';
        p.career.hiredDay = p.clock.day;
        p.skills.comms = (p.skills.comms || 0) + 20;
        return { ok: true, key: 'hired', data: { score } };
      }
      return { ok: true, key: 'rejected', data: { score } };
    }
    case 'hospital': {
      const fee = 150;
      if (p.cash + p.bank < fee) return fail('insufficient', 'insufficient');
      payFromAll(p, fee);
      p.health = 100;
      p.energy = clamp(p.energy + 30, 0, 100);
      p.clock.minutes = Math.min(1439, p.clock.minutes + 30);
      return { ok: true, key: 'treated', data: { fee } };
    }
    case 'orderMeal': {
      if (p.cash < 120) return fail('insufficient', 'insufficient');
      p.cash -= 120;
      p.energy = clamp(p.energy + 60, 0, 100);
      p.health = clamp(p.health + 10, 0, 100);
      return { ok: true, key: 'mealServed', data: { price: 120 } };
    }
    case 'buyTicket': {
      if (p.cash < 10) return fail('insufficient', 'insufficient');
      p.cash -= 10;
      p.inventory.platform_ticket = (p.inventory.platform_ticket || 0) + 1;
      return { ok: true, key: 'ticketBought', data: { price: 10 } };
    }
    default:
      return fail('unknown_action');
  }
}

export function addSeenLandmark(p, id) {
  if (!id || p.seenLandmarks.includes(id)) return false;
  p.seenLandmarks.push(id);
  return true;
}

export function totalWealth(p) { return p.cash + p.bank; }

// ---------------------------------------------------------------------------
// Browser persistence helpers (safe when localStorage is unavailable)
// ---------------------------------------------------------------------------
function storageGet(key) {
  try { if (typeof localStorage !== 'undefined') return localStorage.getItem(key); } catch { /* ignore */ }
  return null;
}
function storageSet(key, val) {
  try { if (typeof localStorage !== 'undefined') { localStorage.setItem(key, val); return true; } } catch { /* ignore */ }
  return false;
}

export function loadSavedProfile() {
  const raw = storageGet(SAVE_KEY);
  if (!raw) return null;
  try {
    const p = JSON.parse(raw);
    if (!p || p.v !== 2 || !p.profile || !p.job || !p.properties) return null;
    // defensive defaults for forward compatibility
    p.clock = p.clock || { minutes: 480, day: 1 };
    p.world = p.world || {};
    p.stats = p.stats || {};
    p.nextVehicleId = p.nextVehicleId || 1;
    p.bankTx = p.bankTx || [];
    p.seenLandmarks = p.seenLandmarks || [];
    p.skills = p.skills || {};
    for (const k of ['comms', 'tech', 'combat', 'fitness']) p.skills[k] = Number(p.skills[k]) || 0;
    p.career = Object.assign({ company: null, role: null, interviewPassed: false, interviews: 0, lastScore: 0, officeShifts: 0, hiredDay: 0 }, p.career || {});
    p.justice = Object.assign({ wanted: 0, status: 'clean', crimes: [], cases: [], record: [], openCase: null, inJail: false, jailLeft: 0, bail: 0, fine: 0 }, p.justice || {});
    for (const k of ['crimes', 'cases', 'record']) if (!Array.isArray(p.justice[k])) p.justice[k] = [];
    p.story = Object.assign({ justiceSeen: false, endingSeen: false }, p.story || {});
    return p;
  } catch { return null; }
}

export function saveProfile(p) {
  if (!p) return false;
  p.revision = (p.revision || 0) + 1;
  return storageSet(SAVE_KEY, JSON.stringify(p));
}

export function clearSavedProfile() {
  try { if (typeof localStorage !== 'undefined') localStorage.removeItem(SAVE_KEY); } catch { /* ignore */ }
}

export function loadSettings() {
  const raw = storageGet(SETTINGS_KEY);
  const defaults = { graphics: 'auto', renderScale: 1, shadows: false, volume: 0.65, showFps: false, lang: 'en', tutorialSeen: false, puravFly: false };
  if (!raw) return defaults;
  try { return { ...defaults, ...JSON.parse(raw) }; } catch { return defaults; }
}
export function saveSettings(s) { return storageSet(SETTINGS_KEY, JSON.stringify(s)); }
