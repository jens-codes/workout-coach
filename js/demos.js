/* Animated stick-figure demos.
 A demo is a set of props (floor, chair, table, bar, wall) and a loop of keyframes.
 A keyframe gives the shoulder (s), hip (h), optional second shoulder (s2) and where
 each hand and foot goes; elbows and knees are worked out with simple 2-bone IK.
 Keyframes are interpolated with an ease-in-out curve. */
const ARM = [24, 24], LEG = [38, 38], TORSO = 50, BODY = 126; // leg 76 + torso 50
const FLOOR = 150;

const add = (a, b) => [a[0] + b[0], a[1] + b[1]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
const mul = (a, k) => [a[0] * k, a[1] * k];
const len = a => Math.hypot(a[0], a[1]);
const unit = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l]; };
const along = (a, b, d) => add(a, mul(unit(sub(b, a)), d));

// Straight body from a base (toes or knees) to a shoulder at height sy.
function body(base, sy, total, dir = 1) {
  const dy = base[1] - sy, dx = Math.sqrt(Math.max(0, total * total - dy * dy));
  const s = [base[0] + dir * dx, sy];
  const h = along(base, s, total - TORSO);
  return { s, h };
}

function ik(root, target, a, b, bend) {
  let d = len(sub(target, root));
  d = Math.min(Math.max(d, Math.abs(a - b) + 0.01), a + b - 0.01);
  const base = Math.atan2(target[1] - root[1], target[0] - root[0]);
  const c = Math.max(-1, Math.min(1, (a * a + d * d - b * b) / (2 * a * d)));
  const ang = base + bend * Math.acos(c);
  const mid = [root[0] + a * Math.cos(ang), root[1] + a * Math.sin(ang)];
  const end = [root[0] + d * Math.cos(base), root[1] + d * Math.sin(base)];
  return [mid, end];
}

/* ---------- Keyframe builders ---------- */
// Push-up style frame: straight body from base, hands on the floor.
function push(base, sy, hand, opts = {}) {
  const total = opts.total || BODY;
  const { s, h } = body(base, sy, total);
  const f = { s, h, arms: [{ to: hand, bend: -1 }, { to: hand, bend: -1, far: true }], legs: [] };
  if (opts.knee) { // base is the knee: thigh from hip to knee, shin up behind
    f.legs = [{ mid: base, to: opts.foot }];
  } else f.legs = [{ to: base, bend: -1 }];
  return f;
}

const T = [40, 147];
const D = {};

D.pushup = { frames: [push(T, 101, [157, 149]), push(T, 134, [157, 149])], dur: [900, 1100] };
D.diamond = { frames: [push(T, 101, [157, 149]), push(T, 134, [157, 149])], dur: [900, 1100], note: "Hands close together under your chest" };
D.decline = { props: [{ chair: [8, 106] }], frames: [push([30, 104], 101, [156, 149]), push([30, 104], 132, [156, 149])], dur: [900, 1100] };
D.kneePush = {
  frames: [push([80, 148], 101, [154, 149], { total: 88, knee: true, foot: [49, 128] }),
           push([80, 148], 134, [154, 149], { total: 88, knee: true, foot: [49, 128] })], dur: [900, 1100]
};
D.pseudo = { frames: [push(T, 104, [140, 149]), push(T, 134, [140, 149])], dur: [900, 1100], note: "Hands by your waist, lean forward" };

// Archer push-up, seen from the front.
function archer(sx, sx2, sy) {
  const s = [sx, sy], s2 = [sx2, sy];
  return { s, s2, head: [(sx + sx2) / 2, sy - 17], arms: [{ to: [80, 149], bend: 1 }, { from: "s2", to: [160, 149], bend: -1 }], legs: [] };
}
D.archer = { frames: [archer(102, 138, 108), archer(127, 160, 132), archer(102, 138, 108), archer(80, 113, 132)], dur: [1000, 1000, 1000, 1000], note: "Seen from the front" };

// Pike push-ups
function pike(h, s, hand, foot) { return { s, h, arms: [{ to: hand, bend: 1 }, { to: hand, bend: 1, far: true }], legs: [{ to: foot, bend: -1 }, { to: foot, bend: -1, far: true }] }; }
D.pike = {
  frames: [pike([108, 80], along([108, 80], [180, 149], TORSO), [180, 149], [70, 147]),
           pike([125, 95], [160, 130], [180, 149], [70, 147])], dur: [1000, 1200]
};
D.pikeChair = {
  props: [{ chair: [30, 106] }],
  frames: [pike([118, 66], along([118, 66], [175, 149], TORSO), [175, 149], [55, 103]),
           pike([128, 88], along([128, 88], [160, 128], TORSO), [175, 149], [55, 103])], dur: [1000, 1200]
};

// Wall handstand (upside down, feet against the wall)
function hs(s, h, foot) { return { s, h, arms: [{ to: [170, 149], bend: -1 }, { to: [170, 149], bend: -1, far: true }], legs: [{ to: foot, bend: 1 }, { to: foot, bend: 1, far: true }] }; }
const hsTop = hs([172, 101], [178, 52], [186, -24]), hsBot = hs([177, 128], [183, 79], [190, 3]);
D.hsNeg = { view: "0 -45 240 200", props: [{ wall: 194 }, { cushion: [175, 147] }], frames: [hsTop, hsBot], dur: [3500, 900], note: "Lower slowly, 3 to 5 seconds" };
D.hspu = { view: "0 -45 240 200", props: [{ wall: 194 }, { cushion: [175, 147] }], frames: [hsTop, hsBot], dur: [1300, 1300] };

// Table rows: hands on the table edge at (132,63)
const HAND = [132, 63], TABLE = [{ table: [130, 62] }];
function row(s, h, foot, kneeBend) {
  return { s, h, arms: [{ to: HAND, bend: -1 }, { to: HAND, bend: -1, far: true }], legs: [{ to: foot, bend: kneeBend || 1 }, { to: foot, bend: kneeBend || 1, far: true }] };
}
function rowStraight(base, sy) { const b = body(base, sy, BODY); return row(b.s, b.h, base, 1); }
D.rowBent = { view: "0 40 260 118", props: TABLE, frames: [row([146, 110], [100, 126], [68, 147], 1), row([136, 84], [92, 107], [68, 147], 1)], dur: [900, 1100] };
D.rowStraight = { view: "0 40 260 118", props: TABLE, frames: [rowStraight([26, 147], 110), rowStraight([26, 147], 84)], dur: [900, 1100] };
D.rowChair = { view: "0 40 260 118", props: [...TABLE, { chair: [0, 110] }], frames: [rowStraight([20, 107], 112), rowStraight([20, 107], 86)], dur: [900, 1100] };
D.rowPause = { view: "0 40 260 118", props: [...TABLE, { chair: [0, 110] }], frames: [rowStraight([20, 107], 112), rowStraight([20, 107], 86)], dur: [900, 1100], hold: [0, 2000], note: "Hold 2 seconds at the top" };

// Reverse snow angel, seen from above (lying face down)
function snow(angle) { // 0 = arms by your sides, 180 = overhead
  const r = angle * Math.PI / 180, sL = [104, 60], sR = [136, 60];
  const hl = [sL[0] - 48 * Math.sin(r), sL[1] + 48 * Math.cos(r)], hr = [sR[0] + 48 * Math.sin(r), sR[1] + 48 * Math.cos(r)];
  return { s: sL, s2: sR, h: [120, 112], head: [120, 44], arms: [{ to: hl, bend: 1 }, { from: "s2", to: hr, bend: -1 }], legs: [{ to: [111, 188], bend: 1 }, { to: [129, 188], bend: -1 }], top: true };
}
const snowFrames = [0, 45, 90, 135, 170, 135, 90, 45].map(snow);
D.snow = { view: "0 0 240 200", floor: null, props: [], frames: snowFrames, dur: snowFrames.map(() => 450), note: "Seen from above" };
D.snowHold = { view: "0 0 240 200", floor: null, props: [], frames: snowFrames, dur: snowFrames.map(() => 450), hold: [1800, 0, 0, 0, 1800, 0, 0, 0], note: "Seen from above, hold at each end" };

// Bar exercises: bar at y=10
const BAR = [{ bar: 10 }];
function hang(s, h, foot, kneeBend, legFar) {
  return { s, h, arms: [{ to: [120, 10], bend: 1 }, { to: [120, 10], bend: 1, far: true }], legs: [{ to: foot, bend: kneeBend }, { to: legFar || foot, bend: kneeBend, far: true }] };
}
const hangDown = hang([120, 58], [120, 108], [118, 184], -1), hangUp = hang([119, 17], [117, 67], [113, 143], -1);
D.deadHang = { view: "0 -5 240 200", floor: null, props: BAR, frames: [hangDown, hang([120, 58], [122, 108], [124, 184], -1)], dur: [1500, 1500], note: "Shoulders pulled slightly down" };
D.pullup = { view: "0 -5 240 200", floor: null, props: BAR, frames: [hangDown, hangUp], dur: [1000, 1300] };
D.pullNeg = { view: "0 -5 240 200", floor: null, props: BAR, frames: [hangUp, hangDown], dur: [4500, 900], hold: [400, 600], note: "Start at the top, lower for 5 seconds" };
D.pullPause = { view: "0 -5 240 200", floor: null, props: BAR, frames: [hangDown, hangUp], dur: [1000, 1300], hold: [0, 2000], note: "Hold 2 seconds at the top" };
D.kneeRaise = { view: "0 -5 240 200", floor: null, props: BAR, frames: [hangDown, hang([120, 58], [121, 108], [155, 142], -1)], dur: [1100, 1300] };
D.legRaise = { view: "0 -5 240 200", floor: null, props: BAR, frames: [hangDown, hang([118, 58], [122, 108], [198, 106], -1)], dur: [1300, 1500] };

// Planks (forearms): elbow at (150,149), shoulder above it
function plank(base, sy, opts = {}) {
  const { s, h } = body(base, sy, BODY);
  const elbow = [s[0], 149];
  const near = opts.reach === "near" ? { to: add(s, [48, -4]), bend: 1 } : { mid: elbow, to: [elbow[0] + 24, 149] };
  const far = opts.reach === "far" ? { to: add(s, [48, -4]), bend: 1, far: true } : { mid: elbow, to: [elbow[0] + 24, 149], far: true };
  return { s, h, arms: [near, far], legs: [{ to: base, bend: -1 }, { to: base, bend: -1, far: true }] };
}
D.plank = { frames: [plank([30, 147], 125), plank([30, 147], 124)], dur: [1500, 1500], note: "Body straight, squeeze your glutes" };
D.plankReach = { frames: [plank([30, 147], 125), plank([30, 147], 125, { reach: "near" }), plank([30, 147], 125), plank([30, 147], 125, { reach: "far" })], dur: [800, 800, 800, 800], hold: [300, 500, 300, 500] };
D.bodySaw = {
  frames: [plank([18, 147], 125), plank([42, 147], 125)].map((f, i) => {
    // forearms stay put while the body rocks
    f.arms = [{ mid: [150, 149], to: [174, 149] }, { mid: [150, 149], to: [174, 149], far: true }]; return f;
  }), dur: [1100, 1100], note: "Feet slide on a towel, forearms stay still"
};

// Side planks, seen from the front
function side(base, sy, opts = {}) {
  const total = opts.knee ? 88 : BODY;
  const { s, h } = body(base, sy, total);
  const hip = opts.hipDrop ? [h[0], h[1] + opts.hipDrop] : h;
  const legs = opts.knee ? [{ mid: base, to: [base[0] - 16, 148] }] : [{ to: base, bend: 1 }];
  return { s, h: hip, arms: [{ mid: [s[0], 149], to: [s[0] + 22, 149] }, { to: add(s, [2, -48]), bend: 1, far: true }], legs };
}
D.sidePlankKnees = { frames: [side([75, 148], 125, { knee: true }), side([75, 148], 124, { knee: true })], dur: [1500, 1500], note: "Seen from the front" };
D.sidePlank = { frames: [side([36, 147], 125), side([36, 147], 124)], dur: [1500, 1500], note: "Seen from the front, body in one line" };
D.hipDip = { frames: [side([36, 147], 125), side([36, 147], 125, { hipDrop: 14 })], dur: [1000, 1000], note: "Seen from the front" };

// Lying on your back: hips at (115,142)
function back(s, h, hands, feet, opts = {}) {
  return { s, h, arms: [{ to: hands[0], bend: opts.armBend || -1 }, { to: hands[1] || hands[0], bend: opts.armBend || -1, far: true }],
    legs: [{ to: feet[0], bend: opts.legBend || -1 }, { to: feet[1] || feet[0], bend: (opts.legBend2 || opts.legBend || -1), far: true }] };
}
D.hollowTuck = { frames: [back([163, 132], [115, 144], [[126, 102]], [[90, 114]], { legBend: 1 }), back([163, 130], [115, 144], [[126, 100]], [[90, 112]], { legBend: 1 })], dur: [1500, 1500], note: "Lower back pressed into the floor" };
D.hollowOne = { frames: [back([163, 132], [115, 144], [[126, 102]], [[42, 130], [90, 114]], { legBend: 1 }), back([163, 130], [115, 144], [[126, 100]], [[42, 128], [90, 112]], { legBend: 1 })], dur: [1500, 1500], note: "One leg long and low, the other tucked" };
D.hollow = { frames: [back([163, 134], [115, 144], [[211, 122]], [[42, 132]]), back([163, 132], [115, 144], [[211, 120]], [[42, 130]])], dur: [1500, 1500], note: "Arms and legs long, just off the floor" };

const bugBase = back([162, 140], [112, 140], [[162, 92], [162, 92]], [[150, 102], [150, 102]]);
const bugA = back([162, 140], [112, 140], [[208, 132], [162, 92]], [[150, 102], [37, 132]]);
const bugB = back([162, 140], [112, 140], [[162, 92], [208, 132]], [[37, 132], [150, 102]]);
D.deadBug = { frames: [bugBase, bugA, bugBase, bugB], dur: [1000, 1000, 1000, 1000], hold: [200, 300, 200, 300], note: "Opposite arm and leg lower together" };
D.deadBugSlow = { frames: [bugBase, bugA, bugBase, bugB], dur: [3000, 3000, 3000, 3000], hold: [200, 300, 200, 300], note: "3 seconds down, 3 seconds back" };

D.revCrunch = {
  frames: [back([162, 140], [112, 140], [[115, 141]], [[80, 146]], { legBend: 1 }), back([162, 140], [104, 126], [[115, 141]], [[122, 80]], { legBend: 1 })],
  dur: [1000, 1400], note: "Curl your hips off the floor"
};

// Superman: lying face down, facing right
function sup(s, h, hand, foot) { return { s, h, arms: [{ to: hand, bend: 1 }, { to: hand, bend: 1, far: true }], legs: [{ to: foot, bend: 1 }, { to: foot, bend: 1, far: true }] }; }
const supDown = sup([160, 141], [110, 143], [207, 140], [34, 145]), supUp = sup([158, 132], [110, 143], [201, 116], [37, 134]);
D.superman = { frames: [supDown, supUp], dur: [1000, 1000], hold: [500, 2500], note: "Look at the floor, lift arms and legs" };
D.supermanPulse = { frames: [supUp, sup([159, 136], [110, 143], [203, 124], [36, 139])], dur: [450, 450] };

/* ---------- Warm-up ---------- */
// Standing, seen from the front (drawn like the top view: shoulder line, spine, hip line)
const STAND = "0 -40 240 200";
function stand(hands, feet, hipY = 74) {
  const sL = [108, hipY - 50], sR = [132, hipY - 50];
  return { s: sL, s2: sR, h: [120, hipY], head: [120, hipY - 67], top: true,
    arms: [{ to: hands[0], bend: 1 }, { from: "s2", to: hands[1], bend: -1 }],
    legs: [{ to: feet[0], bend: 1 }, { to: feet[1], bend: -1 }] };
}
const circleFrames = [];
for (let i = 0; i < 8; i++) {
  const a = i / 8 * 2 * Math.PI, r = 9;
  const f = stand([[0, 0], [0, 0]], [[112, 150], [128, 150]]);
  const hl = [62 + r * Math.cos(a), 24 + r * Math.sin(a)], hr = [178 - r * Math.cos(a), 24 + r * Math.sin(a)];
  f.arms = [{ mid: lerp(f.s, hl, 0.5), to: hl }, { from: "s2", mid: lerp(f.s2, hr, 0.5), to: hr }]; // straight arms
  circleFrames.push(f);
}
D.armCircles = { view: STAND, frames: circleFrames, dur: circleFrames.map(() => 140), note: "Arms straight out, small circles" };

const rollFrames = [];
for (let i = 0; i < 8; i++) {
  const a = -i / 8 * 2 * Math.PI, sp = [122 + 5 * Math.cos(a), 25 + 5 * Math.sin(a)];
  rollFrames.push({ s: sp, h: [120, 74], arms: [{ mid: [sp[0] + 1.5, sp[1] + 24], to: [sp[0] + 3, sp[1] + 47] }, { mid: [sp[0] + 1.5, sp[1] + 24], to: [sp[0] + 3, sp[1] + 47], far: true }],
    legs: [{ to: [119, 150], bend: -1 }, { to: [121, 150], bend: -1, far: true }] });
}
D.shoulderRolls = { view: STAND, frames: rollFrames, dur: rollFrames.map(() => 220), note: "Seen from the side: shoulders up, back, down" };

function quad(midY, head) {
  return { s: [170, 103], h: [120, 110], mid: [145, midY], head,
    arms: [{ to: [170, 149], bend: -1 }, { to: [170, 149], bend: -1, far: true }],
    legs: [{ mid: [120, 148], to: [82, 148] }, { mid: [120, 148], to: [82, 148], far: true }] };
}
D.catCow = { frames: [quad(90, [182, 120]), quad(116, [184, 88])], dur: [1300, 1300], hold: [400, 400], note: "Round your back up, then let it sink" };

const jackA = stand([[104, 71], [136, 71]], [[112, 150], [128, 150]]);
const jackB = stand([[80, -12], [160, -12]], [[96, 146], [144, 146]], 70);
D.jacks = { view: STAND, frames: [jackA, jackB], dur: [300, 300], hold: [80, 80] };

/* ---------- Rendering ---------- */
const NS = "http://www.w3.org/2000/svg";
const COL = { body: "d-body", far: "d-far", prop: "d-prop", floor: "d-floor" }; // colors live in app.css

function propSvg(p) {
  if (p.chair) { const [x, y] = p.chair; return `<g class="${COL.prop}" stroke-width="4" fill="none" stroke-linecap="round"><line x1="${x}" y1="${y}" x2="${x + 44}" y2="${y}"/><line x1="${x + 4}" y1="${y}" x2="${x + 4}" y2="150"/><line x1="${x + 40}" y1="${y}" x2="${x + 40}" y2="150"/></g>`; }
  if (p.table) { const [x, y] = p.table; return `<g class="${COL.prop}" stroke-width="4" fill="none" stroke-linecap="round"><line x1="${x}" y1="${y}" x2="${x + 140}" y2="${y}" stroke-width="6"/><line x1="${x + 8}" y1="${y}" x2="${x + 8}" y2="150"/><line x1="${x + 125}" y1="${y}" x2="${x + 125}" y2="150"/></g>`; }
  if (p.bar) { const y = p.bar; return `<g class="${COL.prop}" stroke-linecap="round"><line x1="40" y1="${y}" x2="200" y2="${y}" stroke-width="5"/><line x1="40" y1="${y - 15}" x2="40" y2="200" stroke-width="3" stroke-dasharray="4 5"/><line x1="200" y1="${y - 15}" x2="200" y2="200" stroke-width="3" stroke-dasharray="4 5"/></g>`; }
  if (p.wall) return `<line x1="${p.wall}" y1="-60" x2="${p.wall}" y2="150" class="${COL.prop}" stroke-width="5"/>`;
  if (p.cushion) { const [x, y] = p.cushion; return `<rect x="${x - 14}" y="${y - 2}" width="28" height="5" rx="2.5" class="${COL.prop} fill"/>`; }
  return "";
}

function lerp(a, b, t) {
  if (typeof a === "number") return a + (b - a) * t;
  if (Array.isArray(a)) return a.map((v, i) => lerp(v, b[i], t));
  if (a && typeof a === "object") { const o = {}; for (const k in a) o[k] = (k in b) ? lerp(a[k], b[k], t) : a[k]; return o; }
  return a;
}
const ease = t => t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;

function frameAt(demo, ms) {
  const n = demo.frames.length, hold = demo.hold || [], dur = demo.dur;
  let total = 0; for (let i = 0; i < n; i++) total += (hold[i] || 0) + dur[i];
  let t = ms % total;
  for (let i = 0; i < n; i++) {
    const hd = hold[i] || 0;
    if (t < hd) return demo.frames[i];
    t -= hd;
    if (t < dur[i]) return lerp(demo.frames[i], demo.frames[(i + 1) % n], ease(t / dur[i]));
    t -= dur[i];
  }
  return demo.frames[0];
}

function line(a, b, color, w) { return `<line x1="${a[0].toFixed(1)}" y1="${a[1].toFixed(1)}" x2="${b[0].toFixed(1)}" y2="${b[1].toFixed(1)}" class="${color}" stroke-width="${w}" stroke-linecap="round"/>`; }

function drawFigure(f) {
  const far = [], near = [];
  const limb = (root, l, lens) => {
    const out = l.far ? far : near, color = l.far ? COL.far : COL.body;
    if (l.mid) { out.push(line(root, l.mid, color, 6), line(l.mid, l.to, color, 6)); return; }
    const [m, e] = ik(root, l.to, lens[0], lens[1], l.bend || 1);
    out.push(line(root, m, color, 6), line(m, e, color, 6));
  };
  for (const a of f.arms || []) limb(a.from === "s2" ? f.s2 : f.s, a, ARM);
  if (f.h) for (const l of f.legs || []) limb(f.h, l, LEG);
  let torso = "";
  if (f.s2 && f.top) { // seen from above
    const mid = lerp(f.s, f.s2, 0.5);
    torso = line(f.s, f.s2, COL.body, 7) + line(mid, f.h, COL.body, 9) + line([f.h[0] - 8, f.h[1]], [f.h[0] + 8, f.h[1]], COL.body, 7);
  } else if (f.s2) torso = line(f.s, f.s2, COL.body, 7);
  else if (f.mid) torso = line(f.h, f.mid, COL.body, 8) + line(f.mid, f.s, COL.body, 8);
  else torso = line(f.h, f.s, COL.body, 8);
  const head = f.head || add(f.s, mul(unit(sub(f.s, f.h)), 15));
  return far.join("") + torso + near.join("") + `<circle cx="${head[0].toFixed(1)}" cy="${head[1].toFixed(1)}" r="9" class="${COL.body} fill"/>`;
}

const running = new Set();
function mount(el, key) {
  const demo = D[key];
  if (!demo) { el.innerHTML = ""; return; }
  const view = demo.view || "0 40 240 118";
  const fy = demo.floor === undefined ? FLOOR + 1 : demo.floor;
  el.innerHTML = `<svg viewBox="${view}" xmlns="${NS}" role="img" aria-label="Animated demo">${fy === null ? "" : `<line x1="-40" y1="${fy}" x2="300" y2="${fy}" class="${COL.floor}" stroke-width="2"/>`}${(demo.props || []).map(propSvg).join("")}<g class="fig"></g></svg>${demo.note ? `<div class="demo-note">${demo.note}</div>` : ""}`;
  const g = el.querySelector(".fig");
  running.add({ el, g, demo, t0: performance.now() });
}
function loop(now) {
  for (const r of running) {
    if (!r.el.isConnected) { running.delete(r); continue; }
    r.g.innerHTML = drawFigure(frameAt(r.demo, now - r.t0));
  }
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

export const hasDemo = k => k in D;
export const mountDemo = mount;
