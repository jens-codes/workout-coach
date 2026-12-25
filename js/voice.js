/* Beeps, spoken cues and keeping the screen on. */
let ctx = null, talk = true;
export const setVoice = on => { talk = on; if (!on && "speechSynthesis" in window) speechSynthesis.cancel(); };

export function beep(freq = 880, dur = 0.15, times = 1) {
  try {
    ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state !== "running") ctx.resume(); // iOS pauses audio after a call or an app switch
    for (let i = 0; i < times; i++) {
      const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + i * (dur + 0.1);
      o.frequency.value = freq; o.connect(g); g.connect(ctx.destination);
      g.gain.setValueAtTime(0.25, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      o.start(t); o.stop(t + dur);
    }
  } catch { /* no sound available */ }
}
export function say(text) {
  if (!talk || !("speechSynthesis" in window)) return;
  try {
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text.replace(/[()]/g, "").replace(/(\d) s\b/g, "$1 seconds"));
    u.lang = "en-US"; u.rate = 1.05;
    speechSynthesis.speak(u);
  } catch { /* no voice available */ }
}

let lock = null, want = false;
export async function keepAwake(on) {
  want = on;
  try {
    if (on && "wakeLock" in navigator && !lock) { lock = await navigator.wakeLock.request("screen"); lock.addEventListener("release", () => { lock = null; }); }
    if (!want && lock) { await lock.release(); lock = null; }
  } catch { /* not supported or refused */ }
}
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && want) keepAwake(true); });
