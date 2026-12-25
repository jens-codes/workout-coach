/* Exercises and plans.
   Each exercise is a ladder of steps from easier to harder. Saved workouts point at steps by
   their position, so only ever add steps at the END of a ladder.
   type: reps or hold (seconds). min/max: the target range. perSide: done on both sides.
   alternate: sides alternate rep by rep. tempo: seconds per rep for the voice count (default 3).
   bar: needs the pull-up bar. */
export const EX = {
  pushup: { name: "Push-up", works: "Chest, triceps", start: 1, steps: [
    { name: "Regular push-up", type: "reps", min: 8, max: 15, how: "Hands just wider than shoulders, body in one straight line from head to heels. Lower until your chest is a fist above the floor, then push up." },
    { name: "Decline push-up (feet on chair)", type: "reps", min: 8, max: 15, how: "Feet on a chair or sofa, hands on the floor. Keep your hips in line, don't let them sag. Lower your chest toward the floor and push back up." },
    { name: "Archer push-up", tempo: 6, alternate: true, type: "reps", min: 5, max: 10, perSide: true, how: "Hands very wide. Lower toward one hand while the other arm stays almost straight. Push back up and alternate sides." },
    { name: "Pseudo-planche push-up", type: "reps", min: 6, max: 12, how: "Hands by your lower ribs, fingers turned outward, lean your shoulders forward past your hands. Do push-ups while keeping that forward lean." }
  ]},
  pike: { name: "Pike push-up", works: "Shoulders", start: 0, steps: [
    { name: "Pike push-up, feet on floor", type: "reps", min: 6, max: 12, how: "Make an upside-down V with your hips high. Bend your elbows and lower the top of your head toward the floor in front of your hands, then press up." },
    { name: "Pike push-up, feet on chair", type: "reps", min: 6, max: 12, how: "Same as the pike push-up, but with your feet on a chair so your body is more upside down. More weight goes through your shoulders." },
    { name: "Wall handstand negative", tempo: 7, type: "reps", min: 3, max: 6, how: "Kick up into a handstand with your back to the wall. Lower yourself slowly, 3 to 5 seconds, until your head touches a cushion. Come down and repeat." },
    { name: "Wall handstand push-up", type: "reps", min: 3, max: 8, how: "In a handstand against the wall, lower your head to a cushion and press back up to straight arms." }
  ]},
  diamond: { name: "Diamond push-up", works: "Triceps", start: 1, steps: [
    { name: "Diamond push-up on knees", type: "reps", min: 8, max: 15, how: "Hands close together under your chest, thumbs and index fingers making a diamond. Knees on the floor. Keep elbows close to your body." },
    { name: "Diamond push-up", type: "reps", min: 8, max: 15, how: "Hands together under your chest in a diamond shape, body straight. Lower until your chest touches your hands, elbows close to your sides." },
    { name: "Diamond push-up, feet on chair", type: "reps", min: 8, max: 15, how: "Diamond push-up with your feet raised on a chair. Keep your body straight." }
  ]},
  row: { name: "Table row", works: "Back, biceps", start: 1, steps: [
    { name: "Table row, knees bent", type: "reps", min: 8, max: 15, how: "Use a heavy table that cannot tip or slide, and pull on it gently first to test it. Lie under it, grip the edge with palms facing away. Knees bent, feet flat. Pull your chest up to the table edge, squeeze your shoulder blades, lower slowly." },
    { name: "Table row, legs straight", type: "reps", min: 8, max: 15, how: "Under a sturdy table, grip the edge, legs straight, body in one line. Pull your chest to the edge and lower slowly." },
    { name: "Table row, feet on chair", type: "reps", min: 8, max: 15, how: "Same as the straight-leg row, but with your feet on a chair so your body is level. Harder." },
    { name: "Table row, 2 s pause at top", tempo: 5, type: "reps", min: 8, max: 15, how: "Feet on a chair. Pull up, hold for 2 seconds with your chest at the edge, then lower slowly." }
  ]},
  rowUnder: { name: "Table row, palms facing you", works: "Biceps, back", start: 1, steps: [
    { name: "Underhand table row, knees bent", type: "reps", min: 8, max: 15, how: "Under a sturdy table, grip the edge with palms facing you. Knees bent. Pull your chest up, keep elbows close to your body." },
    { name: "Underhand table row, legs straight", type: "reps", min: 8, max: 15, how: "Palms facing you, legs straight, body in one line. Pull up with elbows close, lower slowly." },
    { name: "Underhand table row, feet on chair", type: "reps", min: 8, max: 15, how: "Palms facing you, feet on a chair, body level. Pull up and lower slowly." }
  ]},
  snow: { name: "Reverse snow angel", works: "Upper back, rear shoulders", start: 0, steps: [
    { name: "Reverse snow angel", tempo: 5, type: "reps", min: 10, max: 15, how: "Lie face down, arms by your sides, forehead just off the floor. Lift your arms and sweep them in a wide arc over your head and back, without touching the floor." },
    { name: "Reverse snow angel, 2 s holds", tempo: 8, type: "reps", min: 10, max: 15, how: "Same movement, but hold for 2 seconds at the top and at the bottom of each sweep." },
    { name: "Reverse snow angel with water bottles", tempo: 5, type: "reps", min: 10, max: 15, how: "Same movement holding a filled water bottle in each hand." }
  ]},
  pullup: { name: "Pull-up", works: "Back, biceps", start: 0, steps: [
    { name: "Dead hang", type: "hold", min: 20, max: 40, how: "Hang from the bar with straight arms, palms facing away, shoulders pulled slightly down away from your ears." },
    { name: "Pull-up negative (5 s down)", tempo: 8, type: "reps", min: 3, max: 6, how: "Jump or step up so your chin is over the bar. Lower yourself as slowly as you can, aim for 5 seconds, to straight arms." },
    { name: "Pull-up", tempo: 4, type: "reps", min: 3, max: 10, how: "Palms facing away, hands just wider than shoulders. Pull until your chin is over the bar, lower under control to straight arms." },
    { name: "Pull-up, pause at top", tempo: 6, type: "reps", min: 3, max: 8, how: "A full pull-up with a 2 second hold with your chin over the bar." }
  ]},
  chinup: { name: "Chin-up", works: "Biceps, back", start: 0, steps: [
    { name: "Chin-up negative (5 s down)", tempo: 8, type: "reps", min: 3, max: 6, how: "Palms facing you. Step up so your chin is over the bar, then lower as slowly as you can, aim for 5 seconds." },
    { name: "Chin-up", tempo: 4, type: "reps", min: 3, max: 10, how: "Palms facing you, hands shoulder width. Pull your chin over the bar and lower under control." }
  ]},
  plank: { name: "Plank", works: "Core", start: 0, steps: [
    { name: "Plank", type: "hold", min: 30, max: 60, how: "On forearms and toes, body in one straight line. Squeeze your glutes and pull your belly button in. Don't let your hips sag." },
    { name: "Plank with arm reach", type: "hold", min: 30, max: 60, how: "In a plank, slowly reach one arm forward, return, then the other. Keep your hips still." },
    { name: "Body saw", type: "reps", min: 8, max: 15, how: "In a forearm plank with your feet on a towel or socks on a smooth floor. Slowly rock your body forward and back from the shoulders." }
  ]},
  sidePlank: { name: "Side plank", works: "Core, obliques", start: 1, steps: [
    { name: "Side plank on knees", type: "hold", min: 20, max: 45, perSide: true, how: "On one forearm with knees bent and stacked. Lift your hips so your body is straight from head to knees." },
    { name: "Side plank", type: "hold", min: 20, max: 45, perSide: true, how: "On one forearm, feet stacked, hips lifted so your body forms a straight line. Do the time on each side." },
    { name: "Side plank hip dips", type: "reps", min: 8, max: 12, perSide: true, how: "In a side plank, lower your hip toward the floor and lift it back up. Do the reps on each side." }
  ]},
  hollow: { name: "Hollow body hold", works: "Core", start: 0, steps: [
    { name: "Tuck hollow hold", type: "hold", min: 15, max: 40, how: "On your back, press your lower back into the floor. Lift your shoulders and knees, knees bent toward your chest, arms reaching forward." },
    { name: "One-leg hollow hold", type: "hold", min: 15, max: 40, how: "Like the tuck hold, but with one leg straight and low. Switch legs halfway. Lower back stays pressed down." },
    { name: "Hollow body hold", type: "hold", min: 15, max: 40, how: "Arms overhead and legs straight, both just off the floor, lower back pressed down. Body shaped like a shallow banana." }
  ]},
  deadbug: { name: "Dead bug", works: "Core", start: 0, steps: [
    { name: "Dead bug", tempo: 6, alternate: true, type: "reps", min: 8, max: 12, perSide: true, how: "On your back, arms up, knees bent at 90 degrees over your hips. Slowly lower the opposite arm and leg toward the floor, return, switch. Lower back stays down." },
    { name: "Slow dead bug (3 s per rep)", tempo: 12, alternate: true, type: "reps", min: 8, max: 12, perSide: true, how: "Same as the dead bug, but take 3 seconds to lower and 3 to return." }
  ]},
  revCrunch: { name: "Reverse crunch", works: "Lower abs", start: 0, steps: [
    { name: "Reverse crunch", type: "reps", min: 8, max: 15, how: "On your back, knees bent, hands by your sides. Curl your hips off the floor, bringing your knees toward your chest. Lower slowly." },
    { name: "Hanging knee raise", type: "reps", min: 6, max: 12, bar: true, how: "Hang from the bar. Raise your knees toward your chest without swinging, lower slowly." },
    { name: "Hanging leg raise", tempo: 4, type: "reps", min: 5, max: 10, bar: true, how: "Hang from the bar. Raise straight legs to hip height or higher, lower slowly without swinging." }
  ]},
  superman: { name: "Superman hold", works: "Lower back", start: 0, steps: [
    { name: "Superman hold", type: "hold", min: 20, max: 40, how: "Lie face down, arms stretched forward. Lift your arms, chest and legs off the floor and hold. Look at the floor." },
    { name: "Superman pulses", tempo: 2, type: "reps", min: 10, max: 15, how: "From the superman position, make small, controlled lifts of arms and legs together." }
  ]}
};

export const PLANS = {
  push: { label: "Push day", focus: "Chest, shoulders, triceps + core", main: ["pushup", "pike", "diamond"], core: ["plank", "sidePlank", "hollow"] },
  pull: { label: "Pull day", focus: "Back, biceps, rear shoulders + core", main: ["row", "rowUnder", "snow"], core: ["deadbug", "revCrunch", "superman"] },
  pullBar: { label: "Pull day", focus: "Back, biceps + core", main: ["pullup", "chinup", "row"], core: ["deadbug", "revCrunch", "superman"] }
};

// Which animated demo goes with each step (see demos.js)
const DEMO = {
  pushup: ["pushup", "decline", "archer", "pseudo"], pike: ["pike", "pikeChair", "hsNeg", "hspu"], diamond: ["kneePush", "diamond", "decline"],
  row: ["rowBent", "rowStraight", "rowChair", "rowPause"], rowUnder: ["rowBent", "rowStraight", "rowChair"], snow: ["snow", "snowHold", "snow"],
  pullup: ["deadHang", "pullNeg", "pullup", "pullPause"], chinup: ["pullNeg", "pullup"],
  plank: ["plank", "plankReach", "bodySaw"], sidePlank: ["sidePlankKnees", "sidePlank", "hipDip"], hollow: ["hollowTuck", "hollowOne", "hollow"],
  deadbug: ["deadBug", "deadBugSlow"], revCrunch: ["revCrunch", "kneeRaise", "legRaise"], superman: ["superman", "supermanPulse"]
};
for (const id in DEMO) DEMO[id].forEach((k, i) => { EX[id].steps[i].demo = k; });

// short: also part of the 10 minute session. only: just on that kind of day.
export const WARMUP = [
  { name: "Arm circles", short: true, secs: 30, demo: "armCircles", how: "Arms straight out to the sides. Make small circles, 15 seconds forward, then 15 seconds backward." },
  { name: "Shoulder rolls", secs: 30, demo: "shoulderRolls", how: "Arms relaxed. Roll your shoulders up, back and down in slow circles." },
  { name: "Cat-cow", tempo: 4, reps: 10, demo: "catCow", how: "On hands and knees. Round your back up toward the ceiling, then let it sink while you look up. Move slowly with your breath." },
  { name: "Easy push-ups", short: true, reps: 10, demo: "kneePush", how: "10 easy push-ups, on your knees is fine. Just get the blood flowing, no effort yet." },
  { name: "Easy table rows", reps: 10, demo: "rowBent", only: "pull", how: "10 easy table rows with knees bent. Light and controlled." },
  { name: "Jumping jacks", secs: 20, demo: "jacks", how: "Jump your feet apart while your arms go overhead, then back. Jogging on the spot is fine too." }
];
