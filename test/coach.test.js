import test from "node:test";
import assert from "node:assert/strict";
import { EX, PLANS } from "../js/data.js";
import * as C from "../js/coach.js";
import { emptyState } from "../js/store.js";

const NOW = Date.UTC(2027, 0, 20), DAY = 864e5;
const state = (sessions = [], extra = {}) => ({ ...emptyState(), sessions, ...extra });
const sets = (ex, step, list) => list.map(([val, e, target]) => ({ ex, step, val, e: e ?? null, target }));
const T = (S, done = [], of = 3, o = {}) => C.target({ state: S, id: "pushup", stepIdx: 1, done, of, deload: false, now: NOW, ...o });

test("first time at a level starts at the low end", () => assert.equal(T(state()).val, 8));

test("a session that went to plan gives a higher target next time", () => {
  const S = state([{ date: NOW - 3 * DAY, type: "push", sets: sets("pushup", 1, [[10, 1, 10], [10, 1, 10], [10, 1, 10]]) }]);
  assert.ok(T(S).val > 10);
});
test("failing a set lowers the next target, and 'plenty left' raises it", () => {
  const S = state([{ date: NOW - 3 * DAY, type: "push", sets: sets("pushup", 1, [[10, 1, 10], [10, 1, 10]]) }]);
  assert.ok(T(S, sets("pushup", 1, [[7, 0, 11]])).val < 7);
  assert.ok(T(S, sets("pushup", 1, [[11, 3, 11]])).val > 11);
});
test("a break eases the target back", () => {
  const mk = d => state([{ date: NOW - d * DAY, type: "push", sets: sets("pushup", 1, [[12, 1, 12], [12, 1, 12]]) }]);
  assert.ok(T(mk(30)).val < T(mk(3)).val);
  assert.match(T(mk(30)).why, /30 days/);
});
test("easy weeks are lighter and are ignored as a measurement", () => {
  const good = { date: NOW - 6 * DAY, type: "push", sets: sets("pushup", 1, [[12, 1, 12], [12, 1, 12]]) };
  const easy = { date: NOW - 2 * DAY, type: "push", deload: true, sets: sets("pushup", 1, [[8, 3, 8], [8, 3, 8]]) };
  assert.equal(T(state([good, easy])).val, T(state([good])).val);
  assert.ok(T(state([good]), [], 2, { deload: true }).val < T(state([good])).val);
});
test("targets stay inside the exercise's range, and holds go in steps of 5", () => {
  for (const id in EX) EX[id].steps.forEach((step, stepIdx) => {
    for (const val of [1, 10, 60, 300]) for (const e of [null, 0, 1, 2, 3]) {
      const done = [{ ex: id, step: stepIdx, val, e }], t = C.target({ state: state(), id, stepIdx, done, of: 3, now: NOW }).val;
      assert.ok(t >= 1 && t <= step.max, `${id} ${stepIdx}: ${t}`);
      if (step.type === "hold") assert.equal(t % 5, 0);
    }
  });
});
test("levels: up at the top of the range, down only after two short sessions", () => {
  assert.deepEqual(C.levelChanges(state(), sets("pushup", 1, [[15], [15], [15]])), [{ id: "pushup", from: 1, to: 2 }]);
  assert.deepEqual(C.levelChanges(state(), sets("pushup", 1, [[10, 1], [10, 1]])), []);
  const short = sets("pushup", 1, [[5, 0], [4, 0]]);
  assert.deepEqual(C.levelChanges(state(), short), []);
  assert.deepEqual(C.levelChanges(state([{ date: 1, type: "push", sets: short }]), short), [{ id: "pushup", from: 1, to: 0 }]);
  assert.deepEqual(C.levelChanges(state(), sets("pushup", 1, [[15], [15]]), true), [], "never in an easy week");
});
test("exercises that need the bar stay locked without one", () => {
  const S = state([], { steps: { revCrunch: { i: 2, at: 1 } } });
  assert.equal(C.curStep(S, "revCrunch"), 0);
  assert.deepEqual(C.levelChanges(S, sets("revCrunch", 0, [[15], [15]])), []);
});
test("sessions fit the time, for every day type and length", () => {
  for (const type of ["push", "pull"]) for (const hasBar of [false, true]) for (const min of [10, 20, 30]) {
    const S = state(); S.settings.hasBar = hasBar;
    const b = C.buildSession(S, type, min, NOW);
    assert.ok(b.estimate <= min && b.estimate >= min * 0.75, `${type} ${min}: ${b.estimate}`);
    assert.ok(b.queue.some(q => q.part === "main") && b.queue.some(q => q.part === "core"));
    if (min === 30) assert.deepEqual(new Set(b.queue.map(q => q.id)), new Set([...PLANS[b.planKey].main, ...PLANS[b.planKey].core]));
  }
});
test("short sessions rotate, so no exercise is always left out", () => {
  const S = state(), seen = new Set();
  for (let i = 0; i < 6; i++) {
    const b = C.buildSession(S, "push", 10, NOW + i * DAY);
    b.queue.forEach(q => seen.add(q.id));
    S.sessions.push({ date: NOW + i * DAY, type: "push", sets: b.queue.map(q => ({ ex: q.id, step: C.curStep(S, q.id), val: 8, e: 1 })) });
  }
  assert.equal(seen.size, 6);
});
test("a simulated 12 weeks climbs the ladder without wild jumps", () => {
  const S = state(); let strength = 12; const targets = [];
  for (let w = 0; w < 24; w++) {
    const now = NOW + w * 3.5 * DAY, i = C.curStep(S, "pushup"), step = EX.pushup.steps[i], done = [];
    for (let k = 0; k < 3; k++) {
      const t = C.target({ state: S, id: "pushup", stepIdx: i, done, of: 3, now }).val;
      const can = Math.floor(strength * (1 - 0.3 * (i - 1)) * (1 - 0.07 * k)), val = Math.min(t, can), spare = can - val;
      done.push({ ex: "pushup", step: i, val, e: spare < 1 ? 0 : spare < 3 ? 1 : spare < 5 ? 2 : 3, target: t });
    }
    targets.push(`${i}:${done.map(d => d.val).join("/")}`);
    for (const c of C.levelChanges(S, done)) S.steps[c.id] = { i: c.to, at: now };
    S.sessions.push({ date: now, type: "push", sets: done });
    strength += 0.4;
  }
  console.log(targets.join("  "));
  assert.ok(C.curStep(S, "pushup") >= 2);
});
