/* Screens and the flow of a workout. */
import { EX, PLANS } from "./data.js";
import * as Coach from "./coach.js";
import * as Store from "./store.js";
import { mountDemo } from "./demos.js";
import { beep, say, setVoice, keepAwake } from "./voice.js";

const $app = document.getElementById("app"), $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const clock = s => { s = Math.max(0, Math.ceil(s)); return s < 60 ? String(s) : Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); };
const plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;

let { state: S, imported } = Store.loadState();
let D = Store.loadDevice();   // choices for this device only: voice, hands-free
let W = null;                 // the running workout
let dayPick = null;           // "push" or "pull" when the user overrides the suggestion
setVoice(D.voice);

const sync = Store.createSync({ getState: () => S, setState: s => { S = s; Store.saveState(S); if (!W && screen.onData) screen.onData(); }, onStatus: () => { const el = $("syncline"); if (el) el.textContent = syncText(); } });
function save() { if (!Store.saveState(S)) alertLine("This browser is not letting the app save. Private browsing is the usual cause."); sync.soon(); }
function setStep(id, i) { S.steps[id] = { i, at: Date.now() }; save(); }
const setSettings = o => { S.settings = { ...S.settings, ...o, at: Date.now() }; save(); };
function alertLine(t) { const d = document.createElement("p"); d.className = "note"; d.textContent = t; $app.prepend(d); }

/* ---------- One screen at a time ---------- */
let screen = {}, timer = null;
function show(mode, html, opts = {}) {
  clearInterval(timer); timer = null;
  screen = opts; document.body.dataset.mode = mode; $app.innerHTML = html;
  $app.querySelectorAll("[data-demo]").forEach(el => mountDemo(el, el.dataset.demo));
  for (const id in opts.on || {}) { const el = $(id); if (el) el.onclick = opts.on[id]; }
  if (!opts.stay) window.scrollTo(0, 0);
}
document.addEventListener("keydown", e => {
  if (!screen.keys || e.target.closest("input, textarea, summary, a") || e.ctrlKey || e.metaKey || e.altKey) return;
  const k = e.key === " " || e.key === "Enter" ? "go" : e.key;
  if (screen.keys[k]) { e.preventDefault(); if (!e.repeat || k.startsWith("Arrow")) screen.keys[k](); }
});
const click = id => () => { const b = $(id); if (b) b.click(); };

const stepOf = (id, i) => EX[id].steps[i];
const sideText = step => step.perSide ? " per side" : "";
const unit = step => Coach.isHold(step) ? "seconds" : "reps";
const amount = (step, n) => `${n} ${unit(step)}${sideText(step)}`;
const videoLink = step => `<a class="link" target="_blank" rel="noopener" href="https://www.youtube.com/results?search_query=${encodeURIComponent(step.name + " exercise form")}">Watch a real person do it</a>`;

/* ---------- Home ---------- */
function home() {
  W = null; keepAwake(false);
  if (!S.onboarded) return onboarding();
  const now = Date.now(), suggested = Coach.nextType(S), type = dayPick || suggested, minutes = S.settings.minutes;
  const B = Coach.buildSession(S, type, minutes, now), plan = PLANS[B.planKey], run = savedRun();
  const week = Coach.weeks(S, now, 1)[0].count, away = Coach.daysSinceLast(S, now);
  const ids = [...new Set(B.queue.map(q => q.id))];
  const lines = ids.map(id => {
    const q = B.queue.find(x => x.id === id), i = Coach.curStep(S, id), step = stepOf(id, i);
    const t = Coach.target({ state: S, id, stepIdx: i, done: [], of: q.of, deload: B.deload, now });
    return `<li><span>${esc(step.name)}</span><b>${q.of} × ${t.val}${Coach.isHold(step) ? " s" : ""}</b></li>`;
  }).join("");
  const note = imported ? `Your ${plural(imported, "workout")} from the old app ${imported === 1 ? "is" : "are"} here too.`
    : B.deload ? "Easy week: lighter on purpose, so your body catches up."
    : away > 8 ? `Welcome back. It's been ${Math.round(away)} days, so today's targets are a bit lower.` : "";
  show("home", `
    ${run ? `<section class="resume"><p><b>You have an unfinished workout.</b><br>${plural(run.log.length, "set")} done.</p><button id="resume">Continue it</button><button class="plain" id="drop">${run.log.length ? "Save and close it" : "Discard it"}</button></section>` : ""}
    <header class="hero">
      <p class="week" aria-label="${week} of 4 workouts this week">${[0, 1, 2, 3].map(i => `<i class="${i < week ? "on" : ""}"></i>`).join("")}<span>${week} of 4 this week</span></p>
      <h1>${plan.label}</h1>
      <p>${esc(plan.focus)}</p>
    </header>
    ${note ? `<p class="note">${esc(note)}</p>` : ""}
    <div class="seg" role="group" aria-label="Workout length">${[10, 20, 30].map(m => `<button data-min="${m}" aria-pressed="${m === minutes}">${m} min</button>`).join("")}</div>
    <ul class="plan">${lines}</ul>
    <button class="plain" id="swap">Do a ${type === "push" ? "pull" : "push"} day instead</button>
    ${installTip()}
    <nav><button id="progress">Progress</button><button id="moves">Exercises</button><button id="settings">Settings</button></nav>
    <p class="small" id="syncline">${esc(syncText())}</p>
    <div class="dock"><button class="go" id="start">Start workout</button></div>`,
    { on: { start: () => startWorkout(B), swap: () => { dayPick = type === "push" ? "pull" : "push"; home(); }, progress, moves: () => moves(), settings: () => settings(),
        resume: () => { W = run; keepAwake(true); beep(660, 0.05); W.phase === "warm" ? warmup(W.warm) : W.phase === "last" ? rest() : set(); },
        drop: () => { W = run; W.log.length ? finish() : (Store.saveRun(null), home()); } },
      keys: { go: click("start") }, onData: home });
  $app.querySelectorAll("[data-min]").forEach(b => b.onclick = () => { setSettings({ minutes: Number(b.dataset.min) }); home(); });
}
function savedRun() {
  const r = Store.loadRun();
  const ok = r && Array.isArray(r.queue) && Array.isArray(r.log) && r.steps && r.queue.every(q => EX[q.id] && EX[q.id].steps[r.steps[q.id]]) && r.pos <= r.queue.length;
  if (!ok) return null;
  if (Date.now() - r.lastAt < 6 * 36e5) return r;
  if (r.log.length) { W = r; record(); W = null; } // forgotten workout: keep what was done
  Store.saveRun(null); return null;
}
const isPhone = /iPhone|iPad/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const installed = navigator.standalone || matchMedia("(display-mode: standalone)").matches;
const installTip = () => isPhone && !installed ? `<p class="note"><b>Put this on your home screen before you train.</b> In Safari, tap Share, then Add to Home Screen, and open it from there. The home screen app keeps its own log.</p>` : "";
function syncText() {
  if (!sync.on) return S.sessions.length ? "Your log is only on this device. Turn on sync in Settings to keep it safe." : "";
  if (sync.error) return sync.error;
  if (!sync.last) return "Syncing…";
  const m = Math.round((Date.now() - sync.last) / 60000);
  return "Synced " + (m < 1 ? "just now" : m < 60 ? m + " min ago" : m < 1440 ? Math.round(m / 60) + " h ago" : new Date(sync.last).toLocaleDateString());
}

/* ---------- First start ---------- */
const A = { pushups: 20, plank: 45, hasBar: false, pullups: false };
function onboarding() {
  const row = (id, label, val) => `<div class="ask"><p>${label}</p><div class="stepper"><button id="${id}-" aria-label="Less">−</button><b>${val}</b><button id="${id}+" aria-label="More">+</button></div></div>`;
  const yn = (id, label, v) => `<div class="ask"><p>${label}</p><div class="seg two"><button id="${id}n" aria-pressed="${!v}">No</button><button id="${id}y" aria-pressed="${v}">Yes</button></div></div>`;
  const bump = (k, d, lo, hi) => () => { A[k] = Math.max(lo, Math.min(hi, A[k] + d)); onboarding(); };
  const setA = (k, v) => () => { A[k] = v; onboarding(); };
  show("home", `<header class="hero"><h1>Where are you now?</h1><p>A rough guess is fine. The coach corrects itself after your first sets.</p></header>
    ${installTip()}
    ${row("p", "Push-ups in a row", A.pushups)}
    ${row("k", "Plank, in seconds", A.plank)}
    ${yn("b", "Do you have a pull-up bar?", A.hasBar)}
    ${A.hasBar ? yn("u", "Can you do one full pull-up?", A.pullups) : ""}
    <button class="plain" id="old">I have a log from the old app</button>
    <div class="dock"><button class="go" id="ok">Build my plan</button></div>`,
    { stay: true, onData: () => { if (S.onboarded) home(); }, on: { "p-": bump("pushups", -1, 0, 100), "p+": bump("pushups", 1, 0, 100), "k-": bump("plank", -5, 5, 300), "k+": bump("plank", 5, 5, 300),
        bn: setA("hasBar", false), by: setA("hasBar", true), un: setA("pullups", false), uy: setA("pullups", true), old: () => settings("history"),
        ok: () => {
          const st = Coach.startingSteps(A), at = Math.max(1, S.resetAt); // an old timestamp, so real levels from another device win
          for (const id in st) S.steps[id] = { i: st[id], at };
          S.settings.hasBar = A.hasBar; S.settings.at = at; S.onboarded = true; save(); home();
        } } });
}

/* ---------- Workout ---------- */
function startWorkout(B) {
  const steps = {}; for (const q of B.queue) steps[q.id] = Coach.curStep(S, q.id);
  W = { type: B.type, minutes: B.minutes, deload: B.deload, label: PLANS[B.planKey].label, queue: B.queue, pos: 0, steps, log: [], warm: 0, phase: "warm", started: Date.now(), lastAt: Date.now() };
  imported = 0; dayPick = null;
  keepAwake(true); beep(660, 0.05); // the tap on Start is what allows sound on iPhone
  say(`${W.label}. Warm-up first.`);
  Store.saveRun(W); warmup(0, true);
}
const keep = () => { W.lastAt = Date.now(); Store.saveRun(W); };
function top(label) {
  const n = W.queue.length;
  return `<div class="top"><div class="bar" aria-label="${W.log.length} of ${n} sets done">${W.queue.map((q, i) => `<i class="${i < W.pos ? "on" : i === W.pos ? "now" : ""}${i && W.queue[i - 1].id !== q.id ? " gap" : ""}"></i>`).join("")}</div>
    <div class="toprow"><span>${label}</span><span><button class="mini" id="hf" aria-pressed="${D.handsFree}">Hands-free ${D.handsFree ? "on" : "off"}</button><button class="mini" id="end">End</button></span></div></div>`;
}
const toggleHands = redraw => () => { D.handsFree = !D.handsFree; Store.saveDevice(D); redraw(); };

const big = (el, text) => { el.textContent = text; el.classList.toggle("long", String(text).length > 3); }; // "+1:05" must fit too
/* Runs one exercise: get ready, then a countdown (hold) or a spoken rep count, on both sides if
   needed. Returns what was really done. Everything is based on the clock, so a slow phone can't drift. */
function perform({ goal, hold, tempo, sides, ready, overrun, el, onStage, onDone }) {
  let stage = "ready", side = 1, t0 = Date.now() + ready * 1000, lastSec = null, reached = false; const got = [];
  const begin = () => { stage = "work"; t0 = Date.now(); lastSec = null; reached = false; beep(880, 0.2); onStage("work", side); };
  const endSide = val => {
    got.push(val);
    if (side < sides) { side++; stage = "switch"; t0 = Date.now() + 5000; lastSec = null; if (hold) goal = Math.max(1, val); else goal = Math.max(1, val); say("Switch sides"); onStage("switch", side); return; }
    clearInterval(timer); timer = null; stage = "over"; onDone(Math.min(...got));
  };
  const tick = () => {
    if (stage === "over") return;
    if (stage !== "work") {
      const left = Math.ceil((t0 - Date.now()) / 1000);
      if (left <= 0) { begin(); return; }
      if (left !== lastSec) { lastSec = left; big(el, left); if (left <= 3) beep(440, 0.07); }
      return;
    }
    const gone = (Date.now() - t0) / 1000;
    if (hold) {
      const left = goal - gone, sec = Math.ceil(left);
      if (sec !== lastSec) {
        lastSec = sec;
        big(el, left > 0 ? clock(left) : "+" + clock(-left));
        if (left > 0 && goal >= 30 && sec === Math.round(goal / 2)) say("Halfway");
        else if (left > 0 && sec === 10 && goal >= 30) say("Ten seconds");
        else if (left > 0 && sec <= 3) beep(440, 0.07);
      }
      if (left <= 0) {
        if (side < sides || !overrun) { beep(990, 0.15, 2); endSide(goal); }
        else if (!reached) { reached = true; beep(990, 0.15, 2); onStage("extra", side); }
      }
    } else {
      const n = Math.min(goal, Math.floor(gone / tempo));
      if (n !== lastSec) { lastSec = n; big(el, n); if (n > 0) { D.voice ? say(String(n)) : beep(660, 0.05); } }
      if (n >= goal) { beep(990, 0.15, 2); endSide(goal); }
    }
  };
  onStage("ready", 1); tick(); timer = setInterval(tick, 100);
  return { stop() { // the user stopped early, or stopped a hold after the goal
    if (stage === "work") { const s = (Date.now() - t0) / 1000; endSide(hold ? Math.floor(s) : Math.min(goal, Math.floor(s / tempo))); }
    else if (stage === "switch") { clearInterval(timer); timer = null; stage = "over"; onDone(Math.min(...got)); }
  } };
}

function warmup(k, auto) {
  const list = Coach.warmupFor(W.type, W.minutes);
  if (k >= list.length) { W.phase = "set"; keep(); return set(true); }
  W.warm = k; W.phase = "warm"; keep();
  const w = list[k], next = () => warmup(k + 1, true);
  let act = null;
  const run = () => {
    if (act) return;
    $("big").classList.add("live");
    act = perform({ goal: w.secs || w.reps, hold: !!w.secs, tempo: w.tempo || 3, sides: 1, ready: D.handsFree ? 6 : 3, overrun: false, el: $("big"),
      onStage: s => { $("phase").textContent = s === "ready" ? "Get ready" : w.secs ? "Keep moving" : "Follow the count"; $("go").textContent = s === "ready" ? "Get ready…" : "Next"; }, onDone: next });
  };
  show("warm", `${top(`Warm-up ${k + 1} of ${list.length}`)}
    <h1>${esc(w.name)}</h1>
    <div class="stage"><div class="figure" data-demo="${w.demo}"></div>
    <div class="count"><b class="big" id="big">${w.secs || w.reps}</b><span id="phase">${w.secs ? "seconds" : "easy reps"}</span></div></div>
    <p class="how">${esc(w.how)}</p>
    <button class="plain" id="skipall">Skip the warm-up</button>
    <div class="dock"><button class="go" id="go">${w.secs ? `Start ${w.secs} seconds` : "Done"}</button></div>`,
    { on: { hf: toggleHands(() => warmup(k, true)), end: endScreen, skipall: () => warmup(99), go: () => { if (act) next(); else if (w.secs) { say(w.name); run(); } else next(); } },
      keys: { go: click("go") }, onHide: () => act && warmup(k) });
  if (auto && D.handsFree) { say(`${w.name}. ${w.secs ? w.secs + " seconds" : w.reps + " reps"}.`); run(); }
}

function targetFor(item) {
  const stepIdx = W.steps[item.id], done = W.log.filter(s => s.ex === item.id && s.step === stepIdx);
  return Coach.target({ state: S, id: item.id, stepIdx, done, of: item.of, deload: W.deload, now: Date.now() });
}
const setNo = item => W.log.filter(s => s.ex === item.id).length + 1;

function set(auto) {
  if (W.pos >= W.queue.length) return finish();
  W.phase = "set"; keep();
  const item = W.queue[W.pos], id = item.id, i = W.steps[id], step = stepOf(id, i), hold = Coach.isHold(step), t = targetFor(item), n = setNo(item);
  const sides = step.perSide && !step.alternate ? 2 : 1, max = Coach.maxStep(id, S.settings.hasBar);
  const firstTime = !S.sessions.some(s => s.sets.some(x => x.ex === id && x.step === i)) && !W.log.some(x => x.ex === id && x.step === i);
  let act = null;
  const log = val => { W.log.push({ ex: id, step: i, val, e: null, target: t.val }); W.pos++; keep(); beep(660, 0.1); rest(); };
  const run = () => {
    if (act) return;
    $("big").classList.add("live"); $("more").hidden = true; window.scrollTo(0, 0);
    act = perform({ goal: t.val, hold, tempo: step.tempo || 3, sides, ready: D.handsFree ? 8 : 4, overrun: hold && !D.handsFree, el: $("big"),
      onStage: (s, side) => {
        $("phase").textContent = s === "ready" ? "Get ready" : s === "switch" ? "Switch sides" : s === "extra" ? "Goal reached, keep going or stop"
          : (sides === 2 ? `Side ${side} of 2, ` : "") + (hold ? "hold" : `of ${t.val}`);
        $("go").textContent = s === "ready" ? "Wait, not ready" : s === "extra" ? "Stop" : s === "switch" ? "Skip side 2" : "Stop here";
        $("go").dataset.stage = s;
      }, onDone: log });
  };
  const swap = d => () => { W.steps[id] = i + d; setStep(id, i + d); set(); };
  show("work", `${top(item.part === "core" ? `Core, round ${n} of ${item.of}` : `Set ${n} of ${item.of}`)}
    <h1>${esc(step.name)}</h1>
    <div class="stage"><div class="figure" data-demo="${step.demo}"></div>
    <div class="count"><b class="big" id="big">${t.val}</b><span id="phase">${unit(step)}${sideText(step)}</span></div></div>
    <p class="why">${esc(t.why)}</p>
    <div id="more">
      <details ${firstTime ? "open" : ""}><summary>How to do it</summary><p>${esc(step.how)}</p><p>Works: ${esc(EX[id].works.toLowerCase())}. Stop if something hurts.</p>${videoLink(step)}</details>
      <div class="opts">
        ${hold ? `<button class="plain" id="did">I did it without the timer</button>` : `<button class="plain" id="countme">Count for me, out loud</button>`}
        ${i > 0 ? `<button class="plain" id="easier">Easier version</button>` : ""}${i < max ? `<button class="plain" id="harder">Harder version</button>` : ""}
        <button class="plain" id="skip">Skip this exercise</button>
      </div>
      <p class="small keys">Keyboard: Space = ${hold ? "start and stop" : "done"}${hold ? "" : ", C = count for me"}</p>
    </div>
    <div class="dock"><button class="go" id="go">${hold ? `Start ${t.val} seconds` : `Done, ${t.val} reps`}</button></div>`,
    { on: { hf: toggleHands(() => set(true)), end: endScreen, did: () => log(t.val), countme: run, easier: swap(-1), harder: swap(1),
        skip: () => { W.queue = W.queue.filter((q, j) => j < W.pos || q.id !== id); W.pos >= W.queue.length && !W.log.length ? endScreen() : set(true); },
        go: () => { if (act) { if ($("go").dataset.stage === "ready") return set(); act.stop(); } else if (hold) run(); else log(t.val); } },
      keys: { go: click("go"), c: click("countme") }, onHide: () => act && set() });
  if (auto && D.handsFree) { say(`${step.name}. ${amount(step, t.val)}.`); run(); }
}

const EFFORT = [["0", "Nothing left"], ["1–2", "Hard"], ["3–4", "Good"], ["5+", "Easy"]], EFFORT_S = [["0 s", "Nothing left"], ["5 s", "Hard"], ["10 s", "Good"], ["20 s+", "Easy"]];
/* Rest: the clock runs right away. Meanwhile you can correct the set and say how hard it was, and
   the next target reacts to that. */
function rest() {
  const L = W.log[W.log.length - 1], step = stepOf(L.ex, L.step), hold = Coach.isHold(step), next = W.queue[W.pos], prevPart = W.queue[W.pos - 1].part;
  const secs = () => Coach.restFor(S.settings, prevPart, next.part, L.e);
  W.phase = next ? "rest" : "last"; keep();
  let total = next ? secs() : 0, end = Date.now() + total * 1000, lastSec = null;
  const nextName = () => stepOf(next.id, W.steps[next.id]).name;
  show(next ? "rest" : "done", `${top(next ? "Rest" : "Last set done")}
    ${next ? `<div class="restclock"><b class="big" id="big">${clock(total)}</b><div class="drain"><i id="drain"></i></div></div>` : `<h1>That was the last one</h1>`}
    <section class="did"><p>${esc(step.name)}</p><div class="stepper"><button id="less" aria-label="Less">−</button><b id="val"></b><button id="plus" aria-label="More">+</button></div></section>
    <section><p class="q">${hold ? "How much longer could you have held it?" : "How many more could you have done?"}</p>
      <div class="effort">${(hold ? EFFORT_S : EFFORT).map(([a, b], e) => `<button data-e="${e}"><b>${a}</b><span>${b}</span></button>`).join("")}</div></section>
    <div id="fit"></div>
    ${next ? `<section class="next"><div><p class="small">Next</p><p><b id="nname"></b></p><p id="ntarget"></p></div><div class="figure" id="nfig"></div></section>` : ""}
    <p class="small keys">Keyboard: 1 to 4 = how hard it was, arrows = change the count, Space = ${next ? "skip rest" : "finish"}</p>
    <div class="dock">${next ? `<button id="add">+15 s</button><button class="go" id="go">Skip rest</button>` : `<button class="go" id="go">Finish workout</button>`}</div>`,
    { on: { hf: () => { D.handsFree = !D.handsFree; Store.saveDevice(D); $("hf").setAttribute("aria-pressed", D.handsFree); $("hf").textContent = `Hands-free ${D.handsFree ? "on" : "off"}`; }, end: endScreen,
        less: () => change(-1), plus: () => change(1), add: () => { end += 15000; total += 15; lastSec = null; tick(); }, go: () => next ? set(true) : finish() },
      keys: { go: click("go"), ArrowUp: () => change(1), ArrowDown: () => change(-1), 1: () => effort(0), 2: () => effort(1), 3: () => effort(2), 4: () => effort(3) } });
  $app.querySelectorAll("[data-e]").forEach(b => b.onclick = () => effort(Number(b.dataset.e)));
  function change(d) { L.val = Math.max(0, L.val + d * (hold ? 5 : 1)); keep(); draw(); }
  function effort(e) { const before = next ? secs() : 0; L.e = L.e === e ? null : e; if (next) { const diff = secs() - before; end += diff * 1000; total += diff; lastSec = null; } keep(); draw(); if (next) tick(); }
  let shown = null;
  function draw() {
    $("val").textContent = hold ? L.val + " s" : L.val;
    $app.querySelectorAll("[data-e]").forEach(b => b.setAttribute("aria-pressed", Number(b.dataset.e) === L.e));
    const more = W.queue.slice(W.pos).some(q => q.id === L.ex), at = W.steps[L.ex];
    const fit = more && at === L.step ? Coach.misfit(S, L.ex, L.step, W.log.filter(s => s.ex === L.ex && s.step === L.step)) : 0;
    $("fit").innerHTML = fit ? `<p class="note">${fit > 0 ? "That looked too easy for you." : "That one is too hard today."} <button id="fitgo">Switch to ${esc(stepOf(L.ex, L.step + fit).name)}</button></p>` : "";
    if (fit) $("fitgo").onclick = () => { W.steps[L.ex] = L.step + fit; setStep(L.ex, L.step + fit); keep(); draw(); };
    if (next) {
      const ns = stepOf(next.id, W.steps[next.id]), t = targetFor(next);
      $("nname").textContent = ns.name; $("ntarget").textContent = `${amount(ns, t.val)}. ${t.why}`;
      if (shown !== ns.demo) { shown = ns.demo; $("nfig").innerHTML = ""; mountDemo($("nfig"), ns.demo); }
    }
  }
  function tick() {
    const left = (end - Date.now()) / 1000, sec = Math.ceil(left);
    $("drain").style.transform = `scaleX(${Math.max(0, Math.min(1, left / total))})`;
    if (sec !== lastSec) {
      const first = lastSec === null; lastSec = sec; $("big").textContent = clock(left);
      if (!first && sec === 10 && total > 20) say("Ten seconds"); else if (sec <= 3 && sec > 0) beep(440, 0.07);
    }
    if (left <= 0 && document.visibilityState === "visible") { beep(880, 0.2, 2); set(true); }
  }
  draw();
  if (next) { say(`Rest. Next, ${nextName()}.`); tick(); timer = setInterval(tick, 200); } else say("That was the last set. Well done.");
}

function endScreen() {
  const n = W.log.length, back = W.phase === "warm" ? () => warmup(W.warm) : W.phase === "last" ? rest : set;
  show("home", `<header class="hero"><h1>End this workout?</h1><p>${n ? `You did ${plural(n, "set")}. Saving keeps them in your log.` : "Nothing is logged yet."}</p></header>
    ${n ? `<button id="save">Save and finish</button>` : ""}
    <button class="plain" id="toss">${n ? "Throw this workout away" : "Leave the workout"}</button>
    <div class="dock"><button class="go" id="back">Keep going</button></div>`,
    { on: { save: finish, back, toss: () => { if (n && !$("toss").dataset.sure) { $("toss").dataset.sure = 1; $("toss").textContent = "Tap again to throw it away"; return; } Store.saveRun(null); home(); } } });
}

function record() { // writes the running workout into the log
  const changes = Coach.levelChanges(S, W.log, W.deload), ses = { date: W.started, type: W.type, minutes: Math.max(1, Math.round((W.lastAt - W.started) / 60000)), sets: W.log, ups: changes.filter(c => c.to > c.from).length };
  if (W.deload) ses.deload = true;
  for (const c of changes) S.steps[c.id] = { i: c.to, at: Date.now() };
  S.sessions = [...S.sessions.filter(s => s.date !== ses.date), ses].sort((a, b) => a.date - b.date);
  Store.saveRun(null); save();
  return { changes, ses };
}
function finish() {
  if (!W.log.length) { Store.saveRun(null); return home(); }
  const beat = W.log.filter(s => { const b = Coach.best(S, s.ex, s.step); return b != null && s.val > b; });
  const { changes, ses } = record(), ids = [...new Set(ses.sets.map(s => s.ex))], week = Coach.weeks(S, Date.now(), 1)[0].count;
  const bests = [...new Set(beat.map(s => stepOf(s.ex, s.step).name))];
  keepAwake(false); beep(880, 0.15, 3); W = null;
  show("done", `<header class="hero"><h1>Done</h1><p>${plural(ses.minutes, "minute")}, ${plural(ses.sets.length, "set")}. That's ${week} of 4 this week.</p></header>
    ${changes.map(c => `<p class="note"><b>${c.to > c.from ? "Level up." : "One step back."}</b> Next time: ${esc(stepOf(c.id, c.to).name)}.</p>`).join("")}
    ${bests.length ? `<p class="note"><b>New best:</b> ${bests.map(esc).join(", ")}.</p>` : ""}
    <ul class="plan">${ids.map(id => { const s = ses.sets.filter(x => x.ex === id), st = stepOf(id, s[s.length - 1].step); return `<li><span>${esc(st.name)}</span><b>${s.map(x => x.val).join(", ")}${Coach.isHold(st) ? " s" : ""}</b></li>`; }).join("")}</ul>
    <div class="dock"><button class="go" id="home">Close</button></div>`, { on: { home }, keys: { go: home } });
}

/* ---------- Progress ---------- */
const GROUPS = () => [["Push", PLANS.push.main], ["Pull", S.settings.hasBar ? ["pullup", "chinup", "row"] : PLANS.pull.main], ["Core", [...PLANS.push.core, ...PLANS.pull.core]]];
function progress() {
  const now = Date.now(), wk = Coach.weeks(S, now, 8), recent = S.sessions.slice(-10).reverse();
  show("home", `<header class="hero"><h1>Progress</h1><p>${plural(S.sessions.length, "workout")} so far. The goal is 4 a week.</p></header>
    <div class="weeks">${wk.map((w, i) => `<div aria-label="Week of ${new Date(w.from).toLocaleDateString()}: ${w.count} workouts">${[3, 2, 1, 0].map(r => `<i class="${w.count > r ? "on" : ""}"></i>`).join("")}<span>${i === 7 ? "now" : new Date(w.from).toLocaleDateString("en-GB", { day: "numeric", month: "numeric" })}</span></div>`).join("")}</div>
    ${GROUPS().map(([g, ids]) => `<h2>${g}</h2><ul class="ladder">${ids.map(id => { const i = Coach.curStep(S, id), st = stepOf(id, i), n = Coach.maxStep(id, S.settings.hasBar) + 1, b = Coach.best(S, id, i);
      return `<li><p><b>${esc(st.name)}</b><span>Level ${i + 1} of ${n}</span></p><div class="rungs">${Array.from({ length: n }, (_, j) => `<i class="${j < i ? "on" : j === i ? "now" : ""}"></i>`).join("")}</div>
        <p class="small">${b == null ? "Not done yet." : `Best set: ${amount(st, b)}.`} ${i + 1 < n ? `Reach ${st.max}${Coach.isHold(st) ? " s" : ""} on every set to move up.` : `Top level. Aim for ${st.max}${Coach.isHold(st) ? " s" : ""} on every set.`}</p></li>`; }).join("")}</ul>`).join("")}
    <h2>Last workouts</h2>
    ${recent.length ? `<ul class="plan">${recent.map(s => `<li><span>${s.type === "pull" ? "Pull" : "Push"} day, ${new Date(s.date).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" })}</span><b>${plural(s.sets.length, "set")}, ${Math.round(s.minutes)} min</b></li>`).join("")}</ul>` : `<p>Your first workout will show up here.</p>`}
    <div class="dock"><button class="go" id="back">Back</button></div>`, { on: { back: home }, onData: progress });
}

/* ---------- Exercises ---------- */
function moves(open = {}, stay = false) {
  const all = [["Push", PLANS.push.main], ["Pull, no gear", PLANS.pull.main], ["Pull, with a bar", ["pullup", "chinup"]], ["Core", [...PLANS.push.core, ...PLANS.pull.core]]];
  show("home", `<header class="hero"><h1>Exercises</h1><p>Every exercise goes from easier to harder. The coach moves you up, or you can pick a level yourself.</p></header>
    ${all.map(([g, ids]) => `<h2>${g}</h2>${ids.map(id => { const cur = Coach.curStep(S, id), i = open[id] ?? cur, st = stepOf(id, i), locked = i > Coach.maxStep(id, S.settings.hasBar);
      return `<section class="move"><div class="pick">${EX[id].steps.map((x, j) => `<button data-id="${id}" data-i="${j}" aria-pressed="${j === i}">${j + 1}${j === cur ? " · you" : ""}</button>`).join("")}</div>
        <h3>${esc(st.name)}</h3><div class="figure" data-demo="${st.demo}"></div><p>${esc(st.how)}</p>
        <p class="small">Works ${esc(EX[id].works.toLowerCase())}. Range: ${st.min} to ${amount(st, st.max)}.</p>${videoLink(st)}
        ${i !== cur && !locked ? `<button class="plain" data-use="${id}" data-i="${i}">Make this my level</button>` : locked ? `<p class="small">Needs a pull-up bar. Turn it on in Settings.</p>` : ""}</section>`; }).join("")}`).join("")}
    <div class="dock"><button class="go" id="back">Back</button></div>`, { stay, on: { back: home } });
  $app.querySelectorAll("[data-id]").forEach(b => b.onclick = () => moves({ ...open, [b.dataset.id]: Number(b.dataset.i) }, true));
  $app.querySelectorAll("[data-use]").forEach(b => b.onclick = () => { setStep(b.dataset.use, Number(b.dataset.i)); moves(open, true); });
}

/* ---------- Settings ---------- */
function settings(section, msg = {}) {
  const s = S.settings, again = (sec, m) => settings(sec, m), check = (id, on, t, sub) => `<label class="check"><span><b>${t}</b><small>${sub}</small></span><input type="checkbox" id="${id}" ${on ? "checked" : ""}></label>`;
  show("home", `<header class="hero"><h1>Settings</h1></header>
    ${check("voice", D.voice, "Voice", "Says the exercise, counts reps and warns before rest ends. On iPhone, turn off silent mode.")}
    ${check("hands", D.handsFree, "Hands-free", "Sets start by themselves and the voice counts for you. You only touch the phone to correct something.")}
    ${check("bar", s.hasBar, "I have a pull-up bar", "Pull days switch to pull-ups and chin-ups.")}
    ${msg.bar ? `<p class="note">Can you do one full pull-up right now? <button id="pyes">Yes</button> <button id="pno">Not yet</button></p>` : ""}
    <div class="ask"><p>Rest between sets</p><div class="stepper"><button id="rm-" aria-label="Less">−</button><b>${s.restMain} s</b><button id="rm+" aria-label="More">+</button></div></div>
    <div class="ask"><p>Rest during core</p><div class="stepper"><button id="rc-" aria-label="Less">−</button><b>${s.restCore} s</b><button id="rc+" aria-label="More">+</button></div></div>
    <h2 id="sync">Sync your phone and PC</h2>
    ${msg.sync ? `<p class="note">${esc(msg.sync)}</p>` : ""}
    ${sync.on ? `<p id="syncline">${esc(syncText())}</p><p class="small">Your log is in a private file on your GitHub account. Use the same key on your other device.</p>
      <div class="opts"><button class="plain" id="syncnow">Sync now</button><button class="plain" id="copy">Copy the key</button><button class="plain" id="unsync">Turn off here</button></div>`
      : `<p>Keeps one log for all your devices, in a private file on your GitHub account. If you made a key for the old app, use that same key: your old workouts come along.</p>
      <ol><li><a class="link" target="_blank" rel="noopener" href="https://github.com/settings/tokens/new?scopes=gist&description=Workout%20Coach%20sync">Make a key on GitHub</a>. Set Expiration to No expiration, leave only gist ticked, and press Generate token.</li><li>Paste the key here, and later on your other device.</li></ol>
      <input id="key" type="text" placeholder="ghp_…" aria-label="Sync key" autocomplete="off" autocapitalize="off" spellcheck="false"><button id="connect">Connect</button>`}
    <h2 id="history">Backup and old workouts</h2>
    ${msg.history ? `<p class="note">${esc(msg.history)}</p>` : ""}
    <p>Load a backup file from this app or the old one, or paste its contents.</p>
    <div class="opts"><button class="plain" id="exp">Save a backup file</button><button class="plain" id="imp">Load a backup file</button></div>
    <input type="file" id="file" accept="application/json,.json" hidden>
    <textarea id="paste" rows="2" placeholder="Or paste an old log here" aria-label="Old log"></textarea><button class="plain" id="usepaste">Load what I pasted</button>
    <h2>Start over</h2><button class="plain danger" id="reset">Erase all workouts and levels</button>
    <div class="dock"><button class="go" id="back">Back</button></div>`,
    { stay: !!section, on: { back: home, "rm-": () => nudge("restMain", -15, 15, 300), "rm+": () => nudge("restMain", 15, 15, 300), "rc-": () => nudge("restCore", -5, 0, 120), "rc+": () => nudge("restCore", 5, 0, 120),
        pyes: () => bar(true), pno: () => bar(false),
        syncnow: async () => { $("syncline").textContent = "Syncing…"; await sync.now(); },
        copy: async () => { try { await navigator.clipboard.writeText(sync.key); again("sync", { sync: "Copied. Paste it in Settings on your other device." }); } catch { again("sync", { sync: "Your key: " + sync.key }); } },
        unsync: () => { sync.off(); again("sync", { sync: "Sync is off here. Your log stays on this device and on GitHub." }); },
        connect: async () => { const k = $("key").value.trim(); if (!k) return; $("connect").disabled = true; $("connect").textContent = "Connecting…"; const err = await sync.connect(k); if (!err && S.sessions.length) { S.onboarded = true; save(); } again("sync", { sync: err || `Sync is on. ${plural(S.sessions.length, "workout")} in your log.` }); },
        exp: () => { const a = document.createElement("a"), u = URL.createObjectURL(new Blob([JSON.stringify(S)], { type: "application/json" })); a.href = u; a.download = `workout-coach-${new Date().toISOString().slice(0, 10)}.json`; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 10000); },
        imp: () => $("file").click(), usepaste: () => load($("paste").value),
        reset: () => { const b = $("reset"); if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = sync.on ? "Tap again to erase everything on all your devices" : "Tap again to erase everything"; return; } S = { ...Store.emptyState(), resetAt: Date.now() }; Store.saveRun(null); save(); home(); } } });
  $("voice").onchange = e => { D.voice = e.target.checked; Store.saveDevice(D); setVoice(D.voice); say("Voice is on."); };
  $("hands").onchange = e => { D.handsFree = e.target.checked; Store.saveDevice(D); };
  $("bar").onchange = e => { if (e.target.checked) again("bar", { bar: true }); else { setSettings({ hasBar: false }); again("bar"); } };
  $("file").onchange = async e => { if (e.target.files[0]) load(await e.target.files[0].text()); };
  if (section === "history" || section === "sync") $(section).scrollIntoView();
  function nudge(k, d, lo, hi) { setSettings({ [k]: Math.max(lo, Math.min(hi, s[k] + d)) }); again("rest"); }
  function bar(can) { const at = Date.now(); S.steps.pullup = { i: can ? 2 : 0, at }; S.steps.chinup = { i: can ? 1 : 0, at }; setSettings({ hasBar: true }); again("bar"); }
  function load(text) {
    const inc = Store.parseState(text); if (!inc) return again("history", { history: "That isn't a workout log from this app or the old one." });
    const before = S.sessions.length; S = Store.importInto(S, inc, Date.now());
    if (S.sessions.length) S.onboarded = true;
    save(); const n = S.sessions.length - before; again("history", { history: n ? `Added ${plural(n, "workout")}.` : "Nothing new in there: these workouts were already in your log." });
  }
}

/* ---------- Start ---------- */
home();
sync.now();
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") sync.now();
  else if (screen.onHide) screen.onHide(); // switched away mid-set: stop counting instead of logging reps nobody did
});
window.addEventListener("online", () => sync.now());
if ("serviceWorker" in navigator) {
  const had = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register("sw.js").then(r => r.update()).catch(() => {});
  navigator.serviceWorker.addEventListener("controllerchange", () => { if (had && !W) location.reload(); });
}
