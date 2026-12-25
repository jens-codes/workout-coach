import test from "node:test";
import assert from "node:assert/strict";
import { parseState, merge, emptyState, importInto, createSync } from "../js/store.js";

const old = { v: 1, updated: 5000, steps: { pushup: 2, plank: 1 }, miss: {}, hasBar: true, restMain: 90, restCore: 20,
  sessions: [{ date: 4000, type: "push", minutes: 24, ups: ["plank"], downs: [], results: { pushup: { step: 1, vals: [15, 15, 15] }, plank: { step: 0, vals: [60, 60] } } }] };

test("reads the old app's log", () => {
  const S = parseState(JSON.stringify(old));
  assert.equal(S.sessions[0].sets.length, 5);
  assert.deepEqual(S.steps.pushup, { i: 2, at: 5000 });
  assert.equal(S.settings.restMain, 90); assert.equal(S.settings.hasBar, true); assert.equal(S.onboarded, true);
});
test("rejects junk and drops broken or hostile parts", () => {
  for (const x of ["", "nope", "{}", "[]", '{"v":3,"sessions":[]}', null]) assert.equal(parseState(x), null);
  const S = parseState({ v: 2, sessions: [null, { date: 1, type: "<img>", sets: [{ ex: "toString", step: 0, val: 3 }, { ex: "pushup", step: 9, val: 3 }, { ex: "pushup", step: 0, val: "<b>" }, { ex: "pushup", step: 0, val: 7 }] }] });
  assert.equal(S.sessions.length, 1); assert.equal(S.sessions[0].type, "push"); assert.equal(S.sessions[0].sets.length, 1);
});
const ses = date => ({ date, type: "push", minutes: 1, sets: [], ups: 0 });
test("merge joins workouts, takes the newest level per exercise, and gives the same result both ways", () => {
  const a = { ...emptyState(), sessions: [ses(1), ses(3)], steps: { pushup: { i: 2, at: 9 }, plank: { i: 0, at: 1 } } };
  const b = { ...emptyState(), sessions: [ses(2), ses(3)], steps: { pushup: { i: 1, at: 4 }, plank: { i: 1, at: 7 } } };
  const m = merge(a, b);
  assert.deepEqual(m.sessions.map(s => s.date), [1, 2, 3]);
  assert.equal(m.steps.pushup.i, 2); assert.equal(m.steps.plank.i, 1);
  assert.deepEqual(m, merge(b, a)); assert.deepEqual(m, merge(m, b));
});
test("a reset wins over older workouts, but a later import survives it", () => {
  const full = { ...emptyState(), onboarded: true, sessions: [ses(100)], steps: { pushup: { i: 2, at: 100 } } };
  const reset = { ...emptyState(), resetAt: 200 };
  assert.equal(merge(full, reset).sessions.length, 0); assert.equal(merge(full, reset).onboarded, false);
  const back = importInto(reset, full, 300);
  assert.equal(back.sessions.length, 1); assert.equal(back.steps.pushup.i, 2);
  assert.equal(merge(back, reset).sessions.length, 1);
});

/* A tiny fake of GitHub's gist API and the browser's storage. */
function world(gists) {
  const store = new Map(), calls = [];
  globalThis.localStorage = { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: k => store.delete(k) };
  globalThis.fetch = async (url, o = {}) => {
    const path = url.replace("https://api.github.com", ""), method = o.method || "GET"; calls.push(method + " " + path);
    const ok = body => ({ ok: true, status: 200, json: async () => structuredClone(body) });
    if (o.headers.Authorization !== "Bearer good") return { ok: false, status: 401 };
    if (path.startsWith("/gists?")) return ok(Object.entries(gists).map(([id, files]) => ({ id, files })));
    if (method === "POST") { gists.new = JSON.parse(o.body).files; return ok({ id: "new" }); }
    const id = path.split("/")[2]; if (!gists[id]) return { ok: false, status: 404 };
    if (method === "PATCH") Object.assign(gists[id], JSON.parse(o.body).files);
    return ok({ files: gists[id] });
  };
  return calls;
}
const syncOf = S => { const box = { S }; box.sync = createSync({ getState: () => box.S, setState: s => { box.S = s; }, onStatus() {} }); return box; };

test("connecting brings in the old app's synced log and leaves its gist alone", async () => {
  const text = JSON.stringify(old), gists = { o: { "home-workout-sync.json": { content: text } } }, calls = world(gists);
  const box = syncOf(emptyState());
  assert.equal(await box.sync.connect("good"), null);
  assert.equal(box.S.sessions.length, 1);
  assert.equal(gists.o["home-workout-sync.json"].content, text);
  assert.ok(!calls.includes("PATCH /gists/o"));
  const second = syncOf(emptyState()); await second.sync.connect("good");
  assert.equal(second.S.sessions.length, 1);
});
test("a wrong key is refused and not kept; a newer format is never overwritten", async () => {
  world({}); const box = syncOf(emptyState());
  assert.match(await box.sync.connect("bad"), /didn't accept/); assert.equal(box.sync.on, false);
  const gists = { n: { "workout-coach-sync.json": { content: '{"v":3,"sessions":[]}' } } }; world(gists);
  assert.match(await syncOf(emptyState()).sync.connect("good"), /format/);
  assert.equal(gists.n["workout-coach-sync.json"].content, '{"v":3,"sessions":[]}');
});
