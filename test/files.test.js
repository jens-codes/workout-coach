import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { EX, PLANS, WARMUP } from "../js/data.js";
globalThis.requestAnimationFrame = () => {};
const { hasDemo } = await import("../js/demos.js");
const root = new URL("../", import.meta.url);

test("everything the app needs is available offline", () => {
  const sw = readFileSync(new URL("sw.js", root), "utf8"), files = JSON.parse(sw.match(/FILES = (\[[\s\S]*?\])/)[1]);
  for (const f of files) assert.ok(existsSync(new URL(f, root)), f);
  for (const f of readdirSync(new URL("js/", root))) assert.ok(files.includes("js/" + f), f);
});
test("every exercise is complete and has a demo", () => {
  for (const id in EX) for (const s of EX[id].steps) {
    assert.ok(s.name && s.how && s.min < s.max && hasDemo(s.demo), s.name);
    if (s.type === "hold") assert.ok(s.min % 5 === 0 && s.max % 5 === 0, s.name);
  }
  for (const w of WARMUP) assert.ok(hasDemo(w.demo) && (w.secs || w.reps));
  for (const p in PLANS) for (const id of [...PLANS[p].main, ...PLANS[p].core]) assert.ok(EX[id]);
});
