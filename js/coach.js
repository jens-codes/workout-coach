/* The coach: pure functions that turn the log into today's workout and an exact target per set.
   Nothing here touches the screen or storage, so all of it is covered by test/coach.test.js.

   The central number is "capacity": how many reps (or seconds) you could do fresh, all out.
   It is estimated from what you did plus how much you said you had left. */
import { EX, PLANS, WARMUP } from "./data.js";

const DAY = 864e5;
// What the effort answers mean: 0 = nothing left, 1 = 1-2 more, 2 = 3-4 more, 3 = 5 or more
const LEFT = { reps: [0, 1.5, 3.5, 6], hold: [0, 5, 12, 25] };
const UNKNOWN_LEFT = { reps: 2, hold: 8 };
const FATIGUE = 0.07;                              // capacity lost with each earlier set
const LEAVE = { reps: [2, 1], hold: [8, 4] };      // how much to leave in the tank: [normal set, last set]
const BONUS = { reps: 1, hold: 5 };                // step up after a session that went to plan

export const isHold = step => step.type === "hold";
const left = (step, e) => e == null ? UNKNOWN_LEFT[step.type] : LEFT[step.type][e];

export function maxStep(id, hasBar) {
  const st = EX[id].steps; let m = st.length - 1;
  if (!hasBar) while (m > 0 && st[m].bar) m--;
  return m;
}
export function curStep(state, id) {
  const s = state.steps[id];
  return Math.max(0, Math.min(s ? s.i : EX[id].start, maxStep(id, state.settings.hasBar)));
}

/* Capacity shown by a list of sets of one exercise at one step, in the order they were done. */
export function capacityOf(step, sets) {
  if (!sets.length) return null;
  return Math.max(...sets.map((s, k) => (s.val + left(step, s.e)) / Math.max(0.6, 1 - FATIGUE * k)));
}

/* What we expect today, before the first set. Looks at the last normal session at this step. */
export function prior(state, id, stepIdx, now) {
  const step = EX[id].steps[stepIdx];
  for (let i = state.sessions.length - 1; i >= 0; i--) {
    const s = state.sessions[i];
    if (s.deload) continue; // easy weeks are light on purpose and say nothing about capacity
    const sets = s.sets.filter(x => x.ex === id && x.step === stepIdx);
    if (!sets.length) continue;
    let cap = capacityOf(step, sets);
    const onPlan = sets.every((x, k) => x.val >= (x.target ?? step.min) && (x.e !== 0 || k === sets.length - 1));
    if (onPlan) cap += BONUS[step.type];
    const days = (now - s.date) / DAY;
    const ease = days > 8 ? Math.max(0.6, 1 - 0.01 * (days - 8)) : 1;
    return { cap: cap * ease, last: sets, onPlan, days, eased: ease < 0.97 };
  }
  return null;
}

const roundTo = (step, v) => isHold(step) ? Math.round(v / 5) * 5 : Math.round(v);

/* Target for the next set. `done` = sets of this exercise at this step already done today.
   Returns the number and the reason, in words the user sees. */
export function target({ state, id, stepIdx, done, of, deload, now }) {
  const step = EX[id].steps[stepIdx], P = prior(state, id, stepIdx, now), k = done.length;
  const unit = isHold(step) ? " s" : "";
  let cap = P ? P.cap : null;
  if (k) { const seen = capacityOf(step, done); cap = cap == null ? seen : 0.7 * seen + 0.3 * cap; }
  const low = isHold(step) ? 5 : 1;
  let val, why;
  if (cap == null) { val = step.min; why = "First time at this level, so we start at the low end."; }
  else {
    const spare = LEAVE[step.type][k >= of - 1 ? 1 : 0];
    val = roundTo(step, cap * (1 - FATIGUE * k) - spare);
    const prev = done[k - 1];
    if (prev) {
      why = val > prev.val ? `You had more in you, so a bit more this time.`
        : val < prev.val ? (prev.e === 0 ? `That was all you had, so this one is lighter.` : `A little less, to allow for tired muscles.`)
        : `Same again.`;
    } else if (P.eased) why = `It's been ${Math.round(P.days)} days, so we ease back in.`;
    else why = `Last time you did ${P.last[0].val}${unit}.` + (val > P.last[0].val ? " Time for a bit more." : "");
  }
  if (deload) { val = roundTo(step, val * 0.8); if (!k) why = "Easy week: lighter on purpose, so you recover."; }
  return { val: Math.max(low, Math.min(step.max, val)), why };
}

/* After a set: is this level clearly wrong for today? Returns -1 (easier), 1 (harder) or 0. */
export function misfit(state, id, stepIdx, done) {
  const step = EX[id].steps[stepIdx]; if (!done.length) return 0;
  const last = done[done.length - 1], cap = last.val + left(step, last.e);
  if (last.e === 0 && last.val < step.min * 0.75 && stepIdx > 0) return -1;
  if (last.e === 3 && cap >= step.max + 1 && stepIdx < maxStep(id, state.settings.hasBar)) return 1;
  return 0;
}

/* Rest depends on how hard the set was. */
export function restFor(settings, part, nextPart, e) {
  const core = part === "core" && nextPart === "core";
  const base = core ? settings.restCore : settings.restMain;
  return Math.max(0, base + (e === 0 ? (core ? 15 : 30) : e === 3 && base > 30 ? -15 : 0));
}

/* Level changes at the end of a workout. sets = everything done today. */
export function levelChanges(state, sets, deload) {
  const out = [];
  if (deload) return out;
  for (const id of new Set(sets.map(s => s.ex))) {
    const all = sets.filter(s => s.ex === id), i = all[all.length - 1].step, step = EX[id].steps[i];
    const today = all.filter(s => s.step === i);
    if (today.length < 2) continue;
    const cap = capacityOf(step, today);
    const topped = today.every(s => s.val >= step.max);
    const room = cap >= step.max + BONUS[step.type] * 2 && today.every(s => s.val >= step.max * 0.8 && s.e !== 0);
    if ((topped || room) && i < maxStep(id, state.settings.hasBar)) { out.push({ id, from: i, to: i + 1 }); continue; }
    const short = list => list.length > 1 && list.every(s => s.val < step.min);
    if (i > 0 && short(today)) {
      const before = [...state.sessions].reverse().find(s => !s.deload && s.sets.some(x => x.ex === id));
      if (before && short(before.sets.filter(x => x.ex === id && x.step === i))) out.push({ id, from: i, to: i - 1 });
    }
  }
  return out;
}

/* ---------- Building a session ---------- */
export function nextType(state) {
  const last = state.sessions[state.sessions.length - 1];
  return last && last.type === "push" ? "pull" : "push";
}
export const isDeload = state => Math.floor(state.sessions.length / 4) % 6 === 5; // every 6th block of 4 workouts
export const daysSinceLast = (state, now) => state.sessions.length ? (now - state.sessions[state.sessions.length - 1].date) / DAY : null;

export function warmupFor(type, minutes) {
  return WARMUP.filter(w => (!w.only || w.only === type) && (minutes > 10 || w.short));
}
const warmSecs = w => (w.secs || w.reps * (w.tempo || 3)) + 6;
export function setSecs(step, val) {
  const sides = step.perSide && !step.alternate ? 2 : 1;
  return (isHold(step) ? val : val * (step.tempo || 3)) * sides + (sides === 2 ? 5 : 0) + 8;
}

/* Fits as much useful work as possible into the time, most valuable sets first. Short sessions
   favour the exercises that have waited longest, so nothing is always the one left out. */
export function buildSession(state, type, minutes, now) {
  const planKey = type === "pull" && state.settings.hasBar ? "pullBar" : type, plan = PLANS[planKey];
  const deload = isDeload(state), away = daysSinceLast(state, now) > 21;
  const lastDone = id => { for (let i = state.sessions.length - 1; i >= 0; i--) if (state.sessions[i].sets.some(s => s.ex === id)) return state.sessions[i].date; return 0; };
  const byWait = ids => ids.map((id, i) => ({ id, i, t: lastDone(id) })).sort((a, b) => a.t - b.t || a.i - b.i).map(x => x.id);
  const m = byWait(plan.main), c = byWait(plan.core);
  // Priority list. Main exercises come in pairs of sets, because one set can't be judged.
  const wish = [[m[0], 2], [m[1], 2], [c[0], 1], [c[1], 1], [m[2], 2], [c[0], 1], [c[1], 1], [c[2], 1], [m[0], 1], [m[1], 1], [c[2], 1], [m[2], 1]];
  const cap = deload || away ? 2 : 3, sets = {};
  const cost = (id, n) => {
    const i = curStep(state, id), step = EX[id].steps[i], main = plan.main.includes(id);
    const t = target({ state, id, stepIdx: i, done: [], of: 3, deload, now }).val;
    return n * (setSecs(step, t) + (main ? state.settings.restMain : state.settings.restCore));
  };
  let secs = warmupFor(type, minutes).reduce((a, w) => a + warmSecs(w), 0);
  for (const [id, n] of wish) {
    if ((sets[id] || 0) + n > cap) continue;
    const add = cost(id, n);
    if (secs + add > minutes * 60) continue;
    sets[id] = (sets[id] || 0) + n; secs += add;
  }
  const queue = [];
  for (const id of plan.main) for (let i = 0; i < (sets[id] || 0); i++) queue.push({ id, part: "main", of: sets[id] });
  for (let r = 0; r < 3; r++) for (const id of plan.core) if ((sets[id] || 0) > r) queue.push({ id, part: "core", of: sets[id] });
  return { type, planKey, minutes, queue, deload, away, estimate: Math.round(secs / 60) };
}

/* Starting levels from the three questions a new user answers. */
export function startingSteps({ pushups, plank, hasBar, pullups }) {
  const s = {}; for (const id in EX) s[id] = EX[id].start;
  s.pushup = pushups >= 15 ? 1 : 0;
  s.diamond = pushups >= 12 ? 1 : 0;
  s.row = s.rowUnder = pushups >= 12 ? 1 : 0;
  s.plank = plank >= 75 ? 1 : 0;
  s.sidePlank = plank >= 30 ? 1 : 0;
  if (hasBar) { s.pullup = pullups ? 2 : 0; s.chinup = pullups ? 1 : 0; }
  return s;
}

/* ---------- Progress ---------- */
export function weeks(state, now, n = 8) {
  const monday = t => { const d = new Date(t); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return d; };
  const out = [];
  for (let i = n - 1; i >= 0; i--) {
    const from = monday(now); from.setDate(from.getDate() - 7 * i);
    const to = new Date(from); to.setDate(to.getDate() + 7);
    out.push({ from: from.getTime(), count: state.sessions.filter(s => s.date >= from && s.date < to).length });
  }
  return out;
}
export function best(state, id, stepIdx) {
  let b = null;
  for (const s of state.sessions) for (const x of s.sets) if (x.ex === id && x.step === stepIdx && (b == null || x.val > b)) b = x.val;
  return b;
}
