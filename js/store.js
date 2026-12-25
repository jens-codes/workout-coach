/* Saving, importing and syncing the log. */
import { EX } from "./data.js";

export const KEY = "workoutCoach.v2", RUN_KEY = "workoutCoach.run", DEVICE_KEY = "workoutCoach.device", SYNC_KEY = "workoutCoach.sync";
// The first version of the app. It may share this browser's storage, so it is only ever read.
const OLD_KEY = "homeWorkout.v1", OLD_SYNC_KEY = "homeWorkout.sync", OLD_FILE = "home-workout-sync.json";
const FILE = "workout-coach-sync.json";

export function emptyState() {
  return { v: 2, onboarded: false, resetAt: 0, settings: { hasBar: false, restMain: 75, restCore: 30, minutes: 20, at: 0 }, steps: {}, sessions: [] };
}

/* ---------- Reading data from anywhere: storage, a backup file, a gist, the old app ---------- */
const num = (v, lo, hi, d) => typeof v === "number" && isFinite(v) ? Math.max(lo, Math.min(hi, v)) : d;
const obj = v => v && typeof v === "object" && !Array.isArray(v) ? v : {};
function cleanSet(x) {
  if (!x || !Object.hasOwn(EX, x.ex) || !EX[x.ex].steps[x.step] || typeof x.val !== "number" || !isFinite(x.val)) return null;
  const s = { ex: x.ex, step: x.step, val: num(x.val, 0, 9999, 0), e: [0, 1, 2, 3].includes(x.e) ? x.e : null };
  if (typeof x.target === "number") s.target = num(x.target, 0, 9999, 0);
  return s;
}
/* Returns a clean state, or null when the data isn't a workout log. Accepts the old app's format. */
export function parseState(raw) {
  if (typeof raw === "string") { try { raw = JSON.parse(raw); } catch { return null; } }
  if (!raw || !Array.isArray(raw.sessions)) return null;
  if (raw.v === 1) raw = fromOld(raw);
  if (raw.v !== 2) return null;
  const S = emptyState(), st = obj(raw.settings);
  S.onboarded = !!raw.onboarded; S.resetAt = num(raw.resetAt, 0, 1e15, 0);
  S.settings = { hasBar: !!st.hasBar, restMain: num(st.restMain, 15, 300, 75), restCore: num(st.restCore, 0, 120, 30),
    minutes: [10, 20, 30].includes(st.minutes) ? st.minutes : 20, at: num(st.at, 0, 1e15, 0) };
  const steps = obj(raw.steps);
  for (const id in EX) { const s = obj(steps[id]); if (Number.isInteger(s.i) && EX[id].steps[s.i]) S.steps[id] = { i: s.i, at: num(s.at, 0, 1e15, 0) }; }
  for (const s of raw.sessions) {
    if (!s || typeof s.date !== "number" || !isFinite(s.date) || Math.abs(s.date) > 8e15 || !Array.isArray(s.sets)) continue;
    const c = { date: s.date, type: s.type === "pull" ? "pull" : "push", minutes: num(s.minutes, 0, 999, 0), sets: s.sets.map(cleanSet).filter(Boolean) };
    if (s.deload) c.deload = true;
    if (typeof s.r === "number") c.r = s.r;
    c.ups = num(s.ups, 0, 99, 0);
    S.sessions.push(c);
  }
  S.sessions.sort((a, b) => a.date - b.date);
  return S;
}
function fromOld(o) {
  const last = o.sessions.length ? o.sessions[o.sessions.length - 1].date : 0, at = o.updated || last || 1, steps = {};
  for (const id in obj(o.steps)) steps[id] = { i: o.steps[id], at };
  return { v: 2, onboarded: true, resetAt: o.resetAt || 0, steps,
    settings: { hasBar: o.hasBar, restMain: o.restMain, restCore: o.restCore, minutes: 30, at },
    sessions: o.sessions.filter(s => s && s.results).map(s => ({ date: s.date, type: s.type, minutes: s.minutes, ups: Array.isArray(s.ups) ? s.ups.length : 0,
      sets: Object.entries(s.results).flatMap(([ex, r]) => (r && Array.isArray(r.vals) ? r.vals : []).map(val => ({ ex, step: r.step, val, e: null }))) })) };
}

/* Combine two logs. Workouts are joined; each level and the settings come from whoever changed
   them last. A reset drops everything older than it, except workouts imported afterwards (r). */
export function merge(a, b) {
  const R = Math.max(a.resetAt, b.resetAt), S = emptyState(), byDate = new Map();
  S.resetAt = R;
  S.onboarded = [a, b].some(s => s.onboarded && s.resetAt === R);
  S.settings = { ...(b.settings.at > a.settings.at ? b : a).settings };
  for (const id in EX) {
    const pick = [a.steps[id], b.steps[id]].filter(s => s && s.at >= R).sort((x, y) => y.at - x.at || y.i - x.i)[0];
    if (pick) S.steps[id] = { ...pick };
  }
  for (const side of [a, b]) for (const s of side.sessions) {
    if (Math.max(s.date, s.r || 0) < R) continue;
    const have = byDate.get(s.date);
    if (!have || (s.r || 0) > (have.r || 0)) byDate.set(s.date, s);
  }
  S.sessions = [...byDate.values()].sort((x, y) => x.date - y.date);
  return S;
}
/* Import a backup the user chose: it counts even if they reset the app since it was made. */
export function importInto(state, incoming, now) {
  const stamp = t => t < state.resetAt ? now : t;
  const inc = { ...incoming, resetAt: state.resetAt, sessions: incoming.sessions.map(s => s.date < state.resetAt ? { ...s, r: now } : s), steps: {} };
  for (const id in incoming.steps) inc.steps[id] = { i: incoming.steps[id].i, at: stamp(incoming.steps[id].at) };
  return merge(state, inc);
}

/* ---------- This device ---------- */
const read = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
export function loadState() {
  const own = parseState(read(KEY)); if (own) return { state: own, imported: 0 };
  const old = parseState(read(OLD_KEY));
  if (old && old.sessions.length) { write(KEY, old); return { state: old, imported: old.sessions.length }; }
  return { state: emptyState(), imported: 0 };
}
export const saveState = s => write(KEY, s);
export const loadDevice = () => ({ voice: true, handsFree: false, ...obj(read(DEVICE_KEY)) });
export const saveDevice = d => write(DEVICE_KEY, d);
export const loadRun = () => read(RUN_KEY);
export const saveRun = w => w ? write(RUN_KEY, w) : localStorage.removeItem(RUN_KEY);

/* ---------- Sync through a secret gist on the user's own GitHub account ----------
   The key is a GitHub token that can only read and write gists. The old app's gist is read once
   when connecting, and never changed. */
export function createSync({ getState, setState, onStatus }) {
  let Y = obj(read(SYNC_KEY)), timer = null, running = null, again = false;
  if (!Y.token && !Y.off) { const old = obj(read(OLD_SYNC_KEY)); if (old.token) Y = { token: old.token }; }
  const saveY = () => write(SYNC_KEY, Y);
  async function api(path, opts = {}) {
    const headers = { Authorization: "Bearer " + Y.token, Accept: "application/vnd.github+json" };
    if (opts.body) headers["Content-Type"] = "application/json";
    const r = await fetch("https://api.github.com" + path, { ...opts, headers, cache: "no-store" });
    if (r.status === 401) throw new Error("key");
    if (!r.ok) throw new Error("http " + r.status);
    return r.json();
  }
  async function readFile(id, name) {
    const g = await api("/gists/" + id), f = g.files[name];
    if (!f) return null;
    return f.truncated ? (await fetch(f.raw_url, { cache: "no-store" })).text() : f.content;
  }
  async function connect() {
    const list = await api("/gists?per_page=100"), find = n => list.find(g => g.files && g.files[n]);
    const own = find(FILE), old = find(OLD_FILE);
    if (!Y.oldDone && old) { const o = parseState(await readFile(old.id, OLD_FILE)); if (o) setState(merge(getState(), o)); }
    Y.oldDone = true;
    Y.gist = own ? own.id : (await api("/gists", { method: "POST", body: JSON.stringify({ description: "Workout Coach log (synced by the app)", public: false, files: { [FILE]: { content: JSON.stringify(getState()) } } }) })).id;
    saveY();
  }
  async function once() {
    if (!Y.gist) await connect();
    let text;
    try { text = await readFile(Y.gist, FILE); }
    catch (e) { if (e.message !== "http 404") throw e; Y.gist = null; await connect(); text = await readFile(Y.gist, FILE); }
    const remote = parseState(text);
    if (text && !remote) throw new Error("format"); // written by something newer: never overwrite it
    if (remote) { const m = merge(getState(), remote); if (JSON.stringify(m) !== JSON.stringify(getState())) setState(m); }
    const out = JSON.stringify(getState());
    if (out !== text) await api("/gists/" + Y.gist, { method: "PATCH", body: JSON.stringify({ files: { [FILE]: { content: out } } }) });
  }
  function now() {
    if (!Y.token) return Promise.resolve();
    if (running) { again = true; return running; }
    running = (async () => {
      const token = Y.token;
      try { do { again = false; await once(); } while (again); Y.last = Date.now(); Y.err = null; }
      catch (e) {
        Y.err = e.message === "key" ? "GitHub didn't accept the sync key. It may have expired or been deleted."
          : e.message === "format" ? "The synced log is in a format this version can't read. Reload the app to update it."
          : navigator.onLine === false ? "Offline. It will sync when you're back online." : "Couldn't reach GitHub. It will try again later.";
      }
      if (Y.token === token) saveY();
      running = null; onStatus();
    })();
    return running;
  }
  return {
    now,
    soon() { if (Y.token) { clearTimeout(timer); timer = setTimeout(now, 1500); } },
    get on() { return !!Y.token; }, get key() { return Y.token; }, get error() { return Y.err; }, get last() { return Y.last; },
    async connect(token) { const before = Y; Y = { token }; await now(); if (Y.err) { const err = Y.err; Y = before.token ? before : {}; saveY(); return err; } return null; },
    off() { clearTimeout(timer); Y = { off: true }; saveY(); }
  };
}
