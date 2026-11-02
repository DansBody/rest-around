// Staff brain: claim jobs from the board and run them as scripted action sequences.
// Energy drains while working; at zero the staff member finishes nothing new and naps until
// rested (slowly) or fed a snack (instantly).
import { Agent } from './agent.js';
import { staffLook, nextCast } from './looks.js';
import { JOB_LABEL } from './jobs.js';
import { servings } from './pantry.js';
import { freeSlot, slotOfTicket, putBack } from './pastry.js';
import { dishById, furnitureById, ingById, ingIcon, EXTRA_CAT, ROLES, UNIQUE_NAMES, SPEED, ENERGY, SKILL, skillLevel, ABILITIES, ABILITY_UNLOCK_LV, ABILITY, KITS, KIT_ACTIVES, CLUBS, TROUBLE, rolesOf } from './data.js';
import { CASTS } from './kits.js';
import { DOOR_Y } from './world.js';
import { DIRS, dirFromDelta } from './iso.js';
import { rand, randInt, manhattan, uid } from './util.js';
import { t, titledRole } from './i18n.js';

/** The name a character goes by until the player names them: what they are ("Hamster"). */
export const defaultName = (model) => t(UNIQUE_NAMES[model] || model);
export const NICK_MAX = 12;
/** A player-given name, tidied; null when there is none (the default name shows). */
export function cleanNick(v) {
  const s = typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, NICK_MAX) : '';
  return s || null;
}

/** A new staff member: `model` (or the next original character nobody wears), named `nick` or after what they are. Null when the cast is used up. */
export function makeStaff(game, role, model, nick) {
  model = model || nextCast(new Set(game.staff.map((s) => s.look.model)));
  if (!model) return null;
  const st = new Staff(game, role, defaultName(model), staffLook(model));
  st.setNick(nick);
  return st;
}

export class Staff extends Agent {
  constructor(game, role, name, look) {
    super(game, 'staff', name, look);
    this.nick = null;    // the name the player gave them, if any (see setNick)
    this.role = role;
    this.energy = 100;
    this.speed = SPEED.staff * rand(0.95, 1.05);
    this.job = null;
    this.napping = false;
    this.staffId = uid();
    this.skills = {}; // role -> XP
    this.charge = 0;     // 0..1 ability charge
    this.fullT = 0;      // seconds the ability has been sitting fully charged
    this.windup = 0;     // >0 while gathering power right before release
    this.spinT = 0;      // whirlwind spin (visual)
    this.boostT = 0;     // seconds left on a timed ability (dash / showtime / juggle)
    this.boostRole = null;
    this.kitCd = 0;      // seconds until the character's active skill can be cast again
    this.kitT = 0;       // seconds left of a timed active skill (time pause, spotlight): shows the aura
    this.auraT = 0; this.auraMul = 1;   // a colleague's Caffeine Boost, lapses when they walk away
    this.buffT = 0; this.buffMul = 1;   // Wild Magic's gust of haste
    this.clubs = {};     // club id -> level learned at the club (Training tab), 0 = not yet
    this.trouble = null; // { kind: 'chase' | 'bat', target }: dealing with a troublemaker
    this.stunT = 0;      // shoved by a rude guest: shaken up for a moment
    this.swingT = 0;     // the bat swing (visual)
  }

  /** Name them (or clear it back to the default name with an empty value). */
  setNick(v) {
    this.nick = cleanNick(v);
    this.name = this.nick || defaultName(this.look.model);
  }

  // ---------------- character kit (perks + a castable skill, see KITS) ----------------
  get kit() {
    const kit = KITS[this.look.model] || { perks: [], active: null };
    return KIT_ACTIVES ? kit : { ...kit, active: null };
  }
  perk(id) { return this.kit.perks.find((p) => p.id === id) || null; }
  /** Best skill level across every job they have worked in. */
  bestLv() { return Math.max(...Object.keys(ROLES).map((r) => this.skillLv(r))); }
  kitUnlocked() { return !!this.kit.active && this.bestLv() >= ABILITY_UNLOCK_LV; }
  kitReady() { return this.kitUnlocked() && this.kitCd <= 0 && !this.napping && !this.game.paused; }
  /** Speed multiplier from perks and drawbacks: applies to walking and to work. */
  kitMul() {
    let m = this.auraMul * this.buffMul * this.game.sp.staffSpeed;
    const night = this.perk('night'), shy = this.perk('shy');
    if (night && this.game.day.hour >= night.from) m *= night.mul;
    if (shy && shy.roles.includes(this.workRole)) m *= shy.mul;
    return m;
  }
  /** …plus what only changes how fast they walk. */
  kitWalkMul() {
    let m = this.kitMul();
    const sprint = this.perk('sprint'), dis = this.perk('dislike');
    if (sprint) m *= sprint.speed;
    if (dis && this.held && this.held.dish === dishById[dis.dish].asset) m *= dis.mul;
    return m;
  }
  /** Cast the active skill (the dock button). False when it isn't ready or has nothing to aim at. */
  castKit() {
    const k = this.kit.active, g = this.game;
    if (!k || !this.kitReady() || !CASTS[k.id](this, g)) return false;
    this.kitCd = k.cooldown; this.kitT = k.dur || 0;
    g.fx.title(g.at(this.x, this.y, 95), t('{ability}!', { ability: k.name }), k.color);
    g.fx.sparkle(g.at(this.x, this.y, 60), 22, k.color);
    g.fx.sparkle(g.at(this.x, this.y, 60), 10, '#ffffff');
    this.emote('emote_sparkle', 1.5);
    this.hop();
    g.sfx('ability');
    this.game.emit('kitCast', this);
    g.eco.questProgress('cast', 1);
    return true;
  }
  resetKit() { this.kitCd = 0; this.kitT = 0; this.auraT = 0; this.auraMul = 1; this.buffT = 0; this.buffMul = 1; }
  updateKit(dt) {
    const g = this.game;
    if (this.kitCd > 0) this.kitCd = Math.max(0, this.kitCd - dt);
    if (this.kitT > 0) this.kitT = Math.max(0, this.kitT - dt);
    if (this.auraT > 0 && (this.auraT -= dt) <= 0) this.auraMul = 1;
    if (this.buffT > 0 && (this.buffT -= dt) <= 0) this.buffMul = 1;
    const aura = this.perk('aura');
    if (aura && !this.napping) {
      for (const o of g.staff) {
        if (o === this || o.napping || manhattan(o.tx, o.ty, this.tx, this.ty) > aura.radius) continue;
        o.auraT = 0.5; o.auraMul = aura.mul;
        if (Math.random() < dt * 1.2) g.fx.steam(g.at(o.x, o.y, 75));
      }
    }
    const night = this.perk('night'), dark = !!night && g.day.hour >= night.from;
    if (dark !== this.dark) { this.dark = dark; if (dark) this.emote('emote_sad', 2.4); }
  }

  // ---------------- ability (charges while working, fires by itself) ----------------
  get ability() { return ABILITIES[this.role]; }
  abilityUnlocked() { return this.skillLv() >= ABILITY_UNLOCK_LV; }
  /** Seconds of work to charge fully (faster for Expert/Master). */
  chargeTime() { return this.ability.charge * (1 - ABILITY.chargePerLv * Math.max(0, this.skillLv() - ABILITY_UNLOCK_LV)); }
  boosted() { return this.boostT > 0 && this.boostRole === this.role; }
  /** Multiplier on how fast timed work (cooking, mixing, talking…) progresses. */
  workMul() {
    const ab = this.ability;
    return this.skillMul * (this.boosted() ? (ab.work || ab.speed || 1) : 1) * this.kitMul();
  }
  updateAbility(dt) {
    const g = this.game;
    if (this.spinT > 0) this.spinT = Math.max(0, this.spinT - dt);
    if (this.windup > 0) {
      this.windup -= dt;
      if (Math.random() < dt * 30) g.fx.gather(g.at(this.x, this.y, 45), this.ability.color, 1);
      if (this.windup <= 0) { this.windup = 0; this.useAbility(); }
      return;
    }
    if (!this.abilityUnlocked() || this.napping || g.paused || this.boosted()) return;
    if (this.charge < 1) {
      this.charge = Math.min(1, this.charge + (dt / this.chargeTime()) * (this.job ? 1 : ABILITY.idleCharge));
      this.fullT = 0;
      return;
    }
    this.fullT += dt;
    if (this.goodMoment(this.fullT > ABILITY.impatientAfter)) {
      // gather power for a moment (visible build-up), then release
      this.windup = ABILITY.windup;
      g.sfx('charge');
      this.game.emit('abilityWindup', this);
    }
  }
  /** Is now worth spending the charge? `eager` lowers the bar after waiting a while. */
  goodMoment(eager) {
    const g = this.game, ab = this.ability, j = this.job;
    switch (ab.id) {
      case 'dash': {
        if (!j || !['order', 'deliver', 'clear'].includes(j.type)) return false;
        const queued = g.jobs.pending('waiter').length;
        const c = j.customer || (j.ticket && j.ticket.customer);
        return eager || queued >= 2 || (c && c.showPatience && c.patience < 0.5);
      }
      case 'showtime':
      case 'juggle': {
        const st = j && j.station;
        return !!(st && st.cooking && st.cookTotal > 0 && st.cookT / st.cookTotal < (eager ? 0.8 : 0.5));
      }
      case 'whirlwind':
        return this.trashNear().length >= (eager ? 1 : 2);
    }
    return false;
  }
  trashNear() { const r = this.ability.radius || 0; return this.game.world.trash.filter((t) => Math.abs(t.x - this.tx) + Math.abs(t.y - this.ty) <= r); }
  useAbility() {
    const g = this.game, ab = this.ability;
    this.charge = 0; this.fullT = 0; this.windup = 0;
    const at = g.at(this.x, this.y, 60);
    if (ab.dur) { this.boostT = ab.dur; this.boostRole = this.role; }
    if (ab.boost) {
      // push the dish/drink currently on the station ahead
      const st = this.job && this.job.station;
      if (st && st.cooking) { st.cookT = Math.min(st.cookTotal, st.cookT + st.cookTotal * ab.boost); g.fx.puff(g.at(st.x + st.fp[0] / 2, st.y + st.fp[1] / 2, 60), ab.color, 6); }
    }
    this.game.emit('ability', this);
    if (ab.id === 'whirlwind') {
      this.spinT = 0.8;
      const near = this.trashNear();
      for (const t of near) {
        g.world.removeTrash(t);
        g.fx.puff(g.at(t.x + 0.5, t.y + 0.5, 6), '#e8ddd0', 3);
        g.fx.sparkle(g.at(t.x + 0.5, t.y + 0.5, 12), 5, '#fff6c2');
      }
      if (near.length) this.gainXp(near.length * (SKILL.xp.sweep || 1));
      g.fx.title(g.at(this.x, this.y, 95), t('{ability}!', { ability: ab.name }) + (near.length > 1 ? ` ×${near.length}` : ''), ab.color);
    } else g.fx.title(g.at(this.x, this.y, 95), t('{ability}!', { ability: ab.name }), ab.color);
    g.fx.sparkle(at, 22, ab.color);
    g.fx.sparkle(at, 10, '#ffffff');
    this.emote('emote_sparkle', 1.5);
    this.hop();
    g.sfx('ability');
    g.sfx(ab.id === 'whirlwind' ? 'sweep' : ab.id === 'showtime' ? 'sizzle' : ab.id === 'juggle' ? 'shake' : 'pop');
  }

  // ---------------- skill ----------------
  /** Their own role, plus any core role nobody on the team holds (data.js rolesOf): alone on the cart, they do it all. */
  get roles() { return rolesOf(this.role, this.game.staff); }
  /** The role of what they're doing now: their own, or one they're covering. */
  get workRole() { return (this.job && this.job.role) || this.role; }
  xpIn(role = this.role) { return this.skills[role] || 0; }
  skillLv(role = this.role) { return skillLevel(this.xpIn(role)); }
  get skillMul() { return SKILL.mul[this.skillLv(this.workRole) - 1]; }
  /** Scaled duration of a timed action (skilled staff work faster). */
  dur(sec) { return sec / this.workMul(); }
  gainXp(n, role = this.role) {
    const before = this.skillLv(role);
    this.skills[role] = this.xpIn(role) + n;
    const lv = this.skillLv(role);
    if (lv > before) {
      const g = this.game;
      const title = titledRole(SKILL.titles[lv - 1], ROLES[role].name);
      g.toast(t(/^[AEIOU]/.test(title) ? '{name} is now an {title}! (+{n}% speed)' : '{name} is now a {title}! (+{n}% speed)', { name: this.name, title, n: Math.round((SKILL.mul[lv - 1] - 1) * 100) }), 'good');
      g.fx.sparkle(g.at(this.x, this.y, 60), 10, '#ffd86b');
      this.emote('emote_sparkle', 2);
      this.hop();
      g.sfx('levelup');
      g.changed('staff');
    }
  }
  /** Switch job. The current task goes back on the board; experience in every role is kept. */
  changeRole(role) {
    if (role === this.role || !ROLES[role]) return;
    if (this.job) this.abortJob(true);
    this.role = role;
    this.charge = 0; this.fullT = 0;
    this.game.refreshCharacter(this);
    this.game.fx.sparkle(this.game.at(this.x, this.y, 60), 12, '#bfe3ff');
    this.emote('emote_sparkle', 2);
    this.hop();
  }

  /**
   * What keeps this staff member from working, phrased as what the player can fix (shown over
   * their head): a missing station, nothing on the menu, an empty pantry. Null when they're just
   * waiting for guests.
   */
  findBlocker() {
    const g = this.game, w = g.world, s = g.state;
    if (this.caseFull) return { icon: 'emote_wait', text: t('Pastry Case is full') };
    if (this.job || this.napping || this.trouble || this.stunT > 0) return null;
    const menuOf = (bake) => Object.keys(s.dishes).filter((id) => s.dishes[id].on && dishById[id].level <= s.level && (dishById[id].cat === EXTRA_CAT) === bake);
    const pantry = (ids) => {
      if (!ids.length) return { icon: 'emote_menu', text: t('Nothing to make on the menu') };
      if (ids.some((id) => g.eco.canMake(id))) return null;
      const ing = dishById[ids[0]].ings.find((i) => servings(s, i) < 1) || dishById[ids[0]].ings[0];
      return { icon: ingIcon(ing), text: t('Out of {ing}', { ing: ingById[ing].name }) };
    };
    const bakeLv = furnitureById.oven_basic.level;
    const blockerIn = (role) => {
      switch (role) {
        case 'chef':
          if (!w.byKind('stove').length) return { icon: 'emote_broken', text: t('Needs an Espresso Station') };
          return pantry(menuOf(false));
        case 'bartender': {
          if (s.level < bakeLv) return { icon: 'emote_zzz', text: t('Bakes unlock at café Lv{n}', { n: bakeLv }) };
          if (!w.byKind('oven').length) return { icon: 'emote_broken', text: t('Needs a Bread Oven') };
          if (!w.byKind('bar').length) return { icon: 'emote_broken', text: t('Needs a Pastry Case') };
          const bakes = menuOf(true);
          if (!bakes.length) return { icon: 'emote_menu', text: t('No bakes on the menu') };
          return pantry(bakes);
        }
        case 'waiter':
          if (!w.seats.length) return { icon: 'emote_broken', text: t('Needs tables & chairs') };
          return null;
      }
      return null;
    };
    for (const r of this.roles) { const b = blockerIn(r); if (b) return b; }   // alone on the cart: whatever stops either job
    return null;
  }
  updateBlocker(dt) {
    this.blockScanT = (this.blockScanT || 0) - dt;
    if (this.blockScanT > 0) return;
    this.blockScanT = 0.5;
    const b = this.findBlocker();
    // only once it has held for a moment, so it doesn't flicker between jobs
    this.blockForT = b ? (this.blockForT || 0) + 0.5 : 0;
    this.blocker = b && (this.blockForT >= 1.5 || this.caseFull) ? b : null;
  }

  canNudge() { return !this.job && !this.napping && !this.trouble; }
  stateLabel() { return `${this.task} ⚡${Math.round(this.energy)}`; }
  get roleName() { return ROLES[this.role].name; }

  update(dt) {
    if (this.job && this.job.canceled) this.abortJob();
    if (this.swingT > 0) this.swingT = Math.max(0, this.swingT - dt);
    if (this.trouble) this.watchTrouble();
    this.updateAbility(dt);
    this.updateKit(dt);
    this.updateBlocker(dt);
    if (this.boostT > 0) {
      this.boostT = Math.max(0, this.boostT - dt);
      const g = this.game;
      if (this.boosted() && Math.random() < dt * 8) g.fx.puff(g.at(this.x, this.y, this.role === 'waiter' ? 4 : 50), this.ability.color, 1);
    }
    this.speedMul = this.skillMul * (this.boosted() && this.ability.speed ? this.ability.speed : 1) * this.kitWalkMul() * (this.trouble ? TROUBLE.respond : 1);
    super.update(dt);
    if (this.job) this.energy = Math.max(0, this.energy - ENERGY.drainPerSec * this.game.sp.energy * dt);
  }

  think() {
    const g = this.game;
    if (this.napping) return;
    if (this.trouble) return this.trouble.kind === 'bat' ? this.batStep() : this.chaseStep();
    // under 1, not at 0: the rest spread over the opening hours (day.js) lifts a drained 0 a hair before the next think
    if (this.energy < 1) return this.startNap();
    const j = g.jobs.pick(this);
    if (j) return this.startJob(j);
    this.idle();
  }

  // ---------------- idle ----------------
  home() {
    const w = this.game.world;
    const kinds = { chef: 'stove', bartender: 'oven', cleaner: null, waiter: 'table' };
    const k = kinds[this.role];
    const list = k ? w.byKind(k) : [];
    if (list.length) { const f = list[randInt(0, list.length - 1)]; return { x: f.x, y: f.y }; }
    return { x: randInt(0, w.size - 1), y: randInt(0, w.size - 1) };
  }
  idle() {
    const g = this.game;
    this.task = 'Idle';
    if (g.world.isEntry(this.tx, this.ty)) {   // never loiter in the doorway (back from a chase): guests can't get in
      const t = g.freeTileNear(this.tx, this.ty);
      if (t) { this.walk(t.x, t.y, { onFail: () => {} }); return; }
    }
    if (Math.random() < 0.55) {
      const h = this.home();
      const t = g.freeTileNear(h.x, h.y, true, (x, y) => manhattan(x, y, h.x, h.y) <= 3 && Math.random() < 0.6) || g.freeTileNear(this.tx, this.ty);
      if (t && (t.x !== this.tx || t.y !== this.ty)) this.walk(t.x, t.y, { onFail: () => {} });
    }
    this.wait(rand(1.5, 4), null, { until: () => this.roles.some((r) => g.jobs.pending(r).some((j) => j.type !== 'cook' && j.type !== 'drink' || g.jobs.freeStation(j.type === 'cook' ? 'stove' : 'oven', this))) });
  }

  // ---------------- jobs ----------------
  startJob(j) {
    this.job = j;
    this.task = JOB_LABEL[j.type];
    const g = this.game, w = g.world;
    const fail = () => this.abortJob(true);
    const seatGoals = (seat) => w.accessFor(seat.chair);
    const alive = (f) => w.furniture.includes(f);
    switch (j.type) {
      case 'order': {
        const c = j.customer, seat = j.seat;
        this.walk(0, 0, { goals: seatGoals(seat), onFail: fail });
        this.face({ x: seat.chair.x, y: seat.chair.y });
        this.wait(this.dur(1.0), 'talk');
        this.do(() => {
          if (c.state === 'waitOrder') c.takeOrder(this);
          // take everyone else's order at this table in the same visit
          const others = (seat.table.seats || []).map((s2) => s2.customer).filter((o) => o && o !== c && o.state === 'waitOrder' && o.orderJob && !o.orderJob.assignee);
          for (const o of others) { g.jobs.cancel(o.orderJob); o.orderJob = null; }
          if (others.length) {
            this.wait(this.dur(0.5 * others.length), 'talk');
            this.do(() => { for (const o of others) if (o.state === 'waitOrder') o.takeOrder(this); this.finishJob(); });
          } else this.finishJob();
        });
        break;
      }
      case 'cook':
      case 'drink':
      case 'prebake': {
        // baristas brew at an espresso station, bakers bake in an oven; a drink waits on its counter
        // for a server, a bake is first carried over to a pastry case (setOut)
        const st = j.station, isBake = j.type !== 'cook';
        this.walk(0, 0, { goals: w.accessFor(st), onFail: fail });
        this.face({ x: st.x, y: st.y });
        this.do(() => {
          const t = j.ticket;
          if (!alive(st) || t.state !== 'queued') return fail();
          if (j.type === 'prebake' && !t.paid) {   // baking ahead: nobody ordered it, so the ingredients go now
            if (!g.eco.consume(t.dish)) { g.jobs.cancel(j); return this.abortJob(); }
            t.paid = true;
          }
          st.cooking = t; st.cookT = 0; st.cookTotal = dishById[t.dish].cook / (furnitureById[st.type].speed || 1) / this.skillMul; // abilities speed up cookT instead
          t.state = 'cooking'; t.station = st;
          g.sfx('sizzle');
        });
        this.wait(0, 'cook', {
          until: () => st.cookT >= st.cookTotal,
          every: (dt) => {
            st.cookT += dt * (this.boosted() ? this.ability.work || 1 : 1) * this.kitMul();
            if (Math.random() < dt * 3) g.fx.puff(g.at(st.x + st.fp[0] / 2, st.y + st.fp[1] / 2, isBake ? 90 : 60), isBake ? '#f1e3d0' : '#ffffff');
          },
        });
        this.do(() => {
          const t = j.ticket;
          st.cooking = null; st.reservedBy = null;
          g.sfx('ding');
          if (isBake) return this.setOut(j);
          st.ready = t; t.state = 'ready';
          t.deliverJob = g.jobs.add('deliver', { ticket: t, stove: st, customer: t.customer });
          this.finishJob();
        });
        break;
      }
      case 'deliver': {
        const st = j.stove, t = j.ticket;
        this.walk(0, 0, { goals: w.accessFor(st), onFail: fail });
        this.face({ x: st.x, y: st.y });
        this.do(() => {
          if (st.kind === 'bar') {
            const i = slotOfTicket(st, t);
            if (i < 0) return fail();
            st.slots[i] = null;
          } else if (st.ready !== t) return fail();
          else st.ready = null;
          t.state = 'carrying';
          this.held = { id: 'held_tray', dish: dishById[t.dish].asset };
          if (this.perk('dislike') && t.dish === this.perk('dislike').dish) this.emote('emote_sad', 1.6);
        });
        this.walk(0, 0, { goals: seatGoals(t.seat), onFail: fail });
        this.face({ x: t.seat.chair.x, y: t.seat.chair.y });
        this.wait(0.25, 'carry');
        this.do(() => { this.held = null; t.customer.receive(t); this.finishJob(); });
        break;
      }
      case 'clear': {
        const seat = j.seat;
        this.walk(0, 0, { goals: seatGoals(seat), onFail: fail });
        this.face({ x: seat.table.x, y: seat.table.y });
        this.wait(this.dur(0.9), 'cook');
        this.do(() => {
          seat.dirty = false;
          g.fx.sparkle(g.at(seat.table.x + 0.5, seat.table.y + 0.5, 40), 5, '#ffffff');
          this.held = { id: 'held_tray', dish: 'dirty_plate' };
        });
        this.wait(0.35, 'carry');
        this.do(() => { this.held = null; this.finishJob(); });
        break;
      }
      case 'sweep': {
        const tr = j.trash;
        tr.claimed = this;
        this.walk(tr.x, tr.y, { onFail: fail });
        this.do(() => { this.held = { id: 'held_broom' }; g.sfx('sweep'); });
        this.wait(this.dur(1.5), 'sweep', { every: (dt) => { if (Math.random() < dt * 5) g.fx.puff(g.at(tr.x + 0.5, tr.y + 0.5, 4), '#e8ddd0'); } });
        this.do(() => {
          g.world.removeTrash(tr);
          g.fx.sparkle(g.at(tr.x + 0.5, tr.y + 0.5, 10), 6, '#fff6c2');
          this.held = null;
          this.finishJob();
        });
        break;
      }
      case 'repair': {
        const f = j.target;
        this.walk(0, 0, { goals: w.accessFor(f), onFail: fail });
        this.face({ x: f.x, y: f.y });
        this.do(() => { this.held = { id: 'held_wrench' }; g.sfx('repair'); });
        this.wait(this.dur(3), 'repair', { every: (dt) => { if (Math.random() < dt * 4) g.fx.sparkle(g.at(f.x + 0.5, f.y + 0.5, 50), 2, '#ffd86b'); } });
        this.do(() => {
          if (alive(f)) g.eco.repairFacility(f);
          this.held = null;
          this.finishJob();
        });
        break;
      }
    }
  }

  /**
   * Second half of a bake: carry it from the oven to a pastry case with an empty shelf. An ordered
   * bake is set aside there for a server; one baked ahead (or whose guest left) becomes stock.
   */
  setOut(j) {
    const g = this.game, w = g.world, t = j.ticket;
    t.state = 'baked'; t.station = null; j.station = null;
    this.task = JOB_LABEL.place;
    this.held = { id: 'held_tray', dish: dishById[t.dish].asset };
    let cs = null;
    this.wait(0, null, {
      until: () => !!(cs = g.jobs.freeCase(this)),
      every: () => { this.caseFull = true; },
      fail: () => !w.byKind('bar').length,
      onFail: () => this.abortJob(true),
    });
    this.do(() => {
      this.caseFull = false;
      const i = freeSlot(cs);
      cs.slots[i] = { res: this }; j.station = cs; j.slot = i;
      this.walk(0, 0, { goals: w.accessFor(cs), onFail: () => this.abortJob(true) });
      this.face({ x: cs.x, y: cs.y });
      this.wait(0.3, 'carry');
      this.do(() => {
        if (!w.furniture.includes(cs) || t.state !== 'baked') return this.abortJob(true);
        const c = t.customer;
        cs.slots[i] = { dish: t.dish, ticket: c ? t : null };
        if (c) {
          t.station = cs; t.state = 'ready';
          t.deliverJob = g.jobs.add('deliver', { ticket: t, stove: cs, customer: c });
        } else t.state = 'stocked';
        j.slot = null;
        this.held = null;
        g.sfx('pop');
        this.finishJob();
      });
    });
  }

  finishJob() {
    const j = this.job;
    if (j) { this.game.jobs.finish(j); j.assignee = null; }
    if (j && this.roles.includes(j.role)) this.gainXp(SKILL.xp[j.type] || 1, j.role);
    this.job = null;
    this.task = 'Idle';
    this.waitMode = null;
  }

  /** Stop the current job. retry=true hands it back to the board (e.g. path failure). */
  abortJob(retry = false) {
    const g = this.game;
    const j = this.job;
    this.clearQueue();
    this.waitMode = null;
    this.caseFull = false;
    if (this.held) {
      g.fx.puff(g.at(this.x, this.y, 50), '#efe6dc', 3);
      this.held = null;
    }
    if (j) {
      const st = j.station;
      if (st && st.reservedBy === this) {
        st.reservedBy = null;
        if (j.ticket && st.cooking === j.ticket) { st.cooking = null; st.cookT = 0; }
      }
      if (st && j.slot != null && st.slots && st.slots[j.slot] && st.slots[j.slot].res === this) st.slots[j.slot] = null;
      j.slot = null;
      if (j.trash && j.trash.claimed === this) j.trash.claimed = null;
      j.assignee = null;
      j.station = null;
      if (retry && !j.canceled) {
        j.fails = (j.fails || 0) + 1;
        if (j.fails > 4) g.jobs.cancel(j);
        // a ticket that was already picked up can't be retried by someone else
        if (j.type === 'deliver' && j.ticket.state === 'carrying') {
          j.ticket.state = 'ready';
          if (j.stove && j.stove.kind === 'bar') { if (slotOfTicket(j.stove, j.ticket) < 0) putBack(j.stove, j.ticket.dish, j.ticket); }
          else if (j.stove && !j.stove.ready) j.stove.ready = j.ticket;
        }
        if ((j.type === 'drink' || j.type === 'prebake') && j.ticket.state !== 'queued') j.ticket.state = 'queued';
      }
    }
    this.job = null;
    this.task = 'Idle';
    if (retry) this.wait(0.8);
  }

  // ---------------- trouble: what the clubs teach (see trouble.js) ----------------
  clubLv(id) { return this.clubs[id] || 0; }
  /** Drop whatever they were doing (the job goes back on the board) and deal with a troublemaker. */
  takeTrouble(kind, target) {
    if (this.job) this.abortJob(true);
    this.halt();
    this.waitMode = null; this.held = null; this.caseFull = false; this.stunT = 0; this.bubble = null;
    this.trouble = { kind, target };
    this.hop();
  }
  endTrouble() {
    this.trouble = null;
    this.held = null; this.gliding = false;
    this.task = 'Idle';
  }
  /** Every frame while on trouble duty: close enough to grab the runaway, or to swing? */
  watchTrouble() {
    const tr = this.trouble, c = tr.target;
    if (tr.kind === 'chase' && !tr.done && this.chaseLive() && Math.hypot(c.x - this.x, c.y - this.y) < 0.8) this.nab(c);
    if (tr.kind === 'bat' && !tr.swing && this.batLive() && Math.hypot(c.x - this.x, c.y - this.y) < 1.45) this.swing(c);
  }

  // ----- Track Club: chase down a dine-and-dasher -----
  goChase(c) {
    const g = this.game;
    this.takeTrouble('chase', c);
    this.task = 'Chasing a runaway guest';
    g.fx.title(g.at(this.x, this.y, 95), t('{ability}!', { ability: CLUBS.track.skill }), CLUBS.track.color);
    g.sfx('ability');
    this.chaseStep();
  }
  chaseLive() { const c = this.trouble && this.trouble.target; return !!c && !c.gone && c.state === 'dash' && this.game.agents.includes(c); }
  /** Inside, run for the door (the runaway is headed there too); from the door on, straight after them. */
  chaseStep() {
    const g = this.game, e = g.world.entry, c = this.trouble.target;
    if (this.trouble.done || !this.chaseLive()) return this.comeBack();
    if (this.x >= 0 && (this.tx !== e.x || this.ty !== e.y)) {
      this.walk(e.x, e.y, { onFail: () => this.wait(0.3) });
      this.do(() => this.chaseStep());
      return;
    }
    if (c.x >= 0.6) { this.wait(0.15, 'idle'); this.do(() => this.chaseStep()); return; }   // at the door, they're still inside: block it
    this.releaseAll();   // off the floor grid, out on the street
    this.wait(0, null, {
      every: (dt) => {
        const dx = c.x - this.x, dy = c.y - this.y, d = Math.hypot(dx, dy);
        const step = Math.min(d, this.speed * (this.speedMul || 1) * dt);
        if (d > 1e-4) { this.dir = dirFromDelta(dx, dy, this.dir); this.x += (dx / d) * step; this.y += (dy / d) * step; this.phase += step * Math.PI * 1.6; }
        this.gliding = true;
      },
      until: () => this.trouble.done || !this.chaseLive(),
    });
    this.do(() => { this.gliding = false; if (!this.trouble.done) this.comeBack(); });
  }
  nab(c) {
    const g = this.game;
    this.trouble.done = true;
    this.halt();
    c.caught(this);
    this.face({ x: Math.floor(c.x), y: Math.floor(c.y) });
    this.emote('emote_angry', 1.4);
    g.fx.title(g.at(this.x, this.y, 95), t('Gotcha!'), CLUBS.track.color);
    g.fx.sparkle(g.at(c.x, c.y, 70), 12, '#ffd86b');
    this.wait(1.3, 'talk');
    this.do(() => this.comeBack());
  }
  /** Back through the door (from the street) and back to work. */
  comeBack() {
    const g = this.game, e = g.world.entry;
    this.halt();
    if (this.x >= 0) { this.claim(this.tx, this.ty); return this.endTrouble(); }   // never left (claims were let go at the door)
    this.task = 'Heading back to the café';
    this.trouble.done = true;
    if (Math.abs(this.y - (DOOR_Y + 0.5)) > 0.6) this.glide(Math.min(this.x, -2.2), DOOR_Y + 0.5);
    this.glide(-1.1, DOOR_Y + 0.5);
    this.wait(0, null, { until: () => !g.agentTiles.has(e.x, e.y) });
    this.do(() => { this.claim(e.x, e.y); g.openDoor(1.4); });
    this.glide(e.x + 0.5, e.y + 0.5);
    this.do(() => this.endTrouble());
  }

  // ----- Baseball Club: bat a rude guest out of the café -----
  goBat(c) {
    this.takeTrouble('bat', c);
    this.task = 'Going to bat';
    this.held = { id: 'held_bat' };
    c.cower();
    this.batStep();
  }
  batLive() { const c = this.trouble && this.trouble.target; return !!c && !c.gone && c.state === 'rude' && this.game.agents.includes(c); }
  /** Walk up next to them (they're frozen to the spot); watchTrouble() swings once in reach. */
  batStep() {
    const g = this.game, w = g.world, c = this.trouble.target;
    if (!this.batLive()) return this.endTrouble();
    const goals = DIRS.map((d) => ({ x: c.tx + d.dx, y: c.ty + d.dy })).filter((p) => w.isWalkable(p.x, p.y));
    this.walk(0, 0, { goals: goals.length ? goals : [{ x: c.tx, y: c.ty }], goalOk: !goals.length, onFail: () => this.wait(0.4) });
    this.do(() => this.batStep());
  }
  swing(c) {
    const g = this.game;
    this.trouble.swing = true;
    this.halt();
    this.face({ x: c.tx, y: c.ty });
    this.swingT = 0.55;
    g.sfx('charge');
    this.wait(0.55, 'idle', { every: () => { this.dir = dirFromDelta(c.x - this.x, c.y - this.y, this.dir); } });
    this.do(() => {
      if (!this.batLive()) return this.endTrouble();
      c.launch(this);
      g.fx.title(g.at(this.x, this.y, 95), t('{ability}!', { ability: CLUBS.baseball.skill }), CLUBS.baseball.color);
      g.fx.sparkle(g.at(c.x, c.y, 60), 22, '#ffe27a');
      g.fx.sparkle(g.at(c.x, c.y, 60), 10, '#ffffff');
      g.sfx('bat');
      // the room cheers: everyone waiting perks up, and it counts as great service
      for (const o of g.customers) if (o !== c && o.x >= 0 && ['waitOrder', 'waitFood', 'eating', 'queue'].includes(o.state)) {
        if (o.showPatience) o.patience = Math.min(1, o.patience + 0.25);
        g.fx.hearts(g.at(o.x, o.y, 100), 1);
      }
      g.rating.addService(1);
      this.emote('emote_sparkle', 1.5);
      this.hop();
    });
    this.wait(0.9, 'idle');
    this.do(() => this.endTrouble());
  }
  /** A rude guest shoves them: whatever they were doing is dropped, and they need a moment. */
  shoved(by) {
    const g = this.game, T = TROUBLE.rude;
    if (this.job) this.abortJob(true);
    this.halt();
    this.waitMode = null; this.held = null; this.caseFull = false;
    this.stunT = T.stun;
    this.energy = Math.max(0, this.energy - T.energy);
    this.shakeT = 0.8;
    this.emote('emote_sad', T.stun);
    this.task = 'Shaken up';
    g.fx.puff(g.at(this.x, this.y, 50), '#d8d0c8', 5);
    g.sfx('angry');
    this.wait(T.stun, 'idle');
    this.do(() => { this.stunT = 0; this.task = 'Idle'; });
  }

  // ---------------- energy ----------------
  startNap() {
    const g = this.game;
    this.napping = true; this.task = 'Napping (out of energy)';
    const t = g.freeTileNear(this.tx, this.ty);
    if (t && (t.x !== this.tx || t.y !== this.ty)) this.walk(t.x, t.y, { onFail: () => {} });
    this.do(() => { this.bubble = { icon: 'emote_zzz', t0: g.renderTime, until: Infinity }; g.sfx('yawn'); });
    this.wait(0, 'nap', { until: () => this.energy >= ENERGY.wakeAt, every: (dt) => { this.energy = Math.min(100, this.energy + ENERGY.napRegen * dt); } });
    this.do(() => this.wake());
  }
  wake() {
    this.napping = false;
    this.bubble = null;
    this.task = 'Idle';
    this.hop();
  }
  feed(snack) {
    this.energy = Math.min(100, this.energy + snack.energy);
    if (this.napping && this.energy >= 10) { this.clearQueue(); this.waitMode = null; this.wake(); }
    this.emote('emote_heart', 1.5);
    this.hop();
  }

}
