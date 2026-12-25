# Workout Coach

A free web app that coaches home workouts for core and upper body. No gear needed; a door pull-up bar is optional.

- **A target for every set.** After a set you say how many more reps you had left. The next target, the rest time and your level follow from that.
- **10, 20 or 30 minutes.** The app fits the most useful sets into the time you have, and rotates what a short session leaves out.
- **Hands-free.** A voice names the exercise, counts reps, times holds and warns before rest ends.
- **Everything in the workout.** Moving demos, instructions, timers, easier and harder versions. An interrupted workout can be continued.
- **Works offline**, and can sync your log between devices through a private gist on your GitHub account.

## Put it on your iPhone

Open the site in Safari, tap Share, then **Add to Home Screen**.

## For whoever changes the code

Plain files, no build step. `js/coach.js` holds all training logic and has no screen or storage code. Run `npm test` after a change, and raise `VERSION` in `sw.js`, or devices keep the old version. Only add exercise levels at the end of a ladder in `js/data.js`, because saved workouts refer to them by position.
