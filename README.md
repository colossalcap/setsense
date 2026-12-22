# SetSense

A phone app that spots people who train alone at the gym. It helps set up a machine, plays audio cues, times rest and logs sets. This build is the UI prototype: the camera, machine scan and rep counting are simulated, so it can be tried anywhere with no camera.

A team project for INF2002 Human Computer Interaction at SIT, 2026. This is a snapshot of the finished prototype; the team's commit history stays in the course repository.

## My part

I built the first onboarding screens, the workout logs and plate progress, and the default rest setting. I also reworked navigation around a single way to finish a workout, fixed issues found in manual testing and merged many of the team's branches.

SetSense runs in the phone's browser. To open it full screen with its own icon, like an installed app, use **Add to Home Screen** (Chrome: menu ⋮ → Add to Home screen. Safari: Share → Add to Home Screen). Everything happens on the phone: there is no backend, no camera is opened, and data stays in `localStorage`.

## Requirements

- Node.js `^20.19.0 || >=22.12.0` (the range Vite 8 supports, so not Node 21)
- Optional: a phone on the same Wi-Fi as your computer

## Install and run

```bash
npm ci               # or npm install; installs the exact versions in package-lock.json
npm run dev          # http://localhost:5173 on this computer
npm run dev:phone    # HTTPS on your Wi-Fi, for testing on a phone
npm run build        # static build in dist/, for any static host
npm run preview      # serve the build locally
npm run lint         # oxlint
node src/tracking/repCounter.check.js   # self-check for rep counting
node src/data/workout.check.js          # self-check for sets, setup, plan changes, undo, Log by hand, finishing
node src/data/logs.check.js             # self-check for Logs weeks, totals and plate progress
node src/tracking/replay.check.js       # self-check for the stick-figure replay
```

**On a computer:** run `npm run dev`, open `http://localhost:5173`, then open DevTools device mode (Ctrl+Shift+M) and pick a phone size to see the phone layout.

**On a phone:** run `npm run dev:phone`. It prints a `Network:` URL such as `https://192.168.1.20:5173`. Open it on a phone on the same Wi-Fi and accept the self-signed certificate warning (HTTPS is needed for the screen to stay on during rest). Turn the phone's volume up and its silent switch off to hear the cues.

**To start over:** clear the keys starting `setsense.` in DevTools → Application → Local storage, or use Profile → Delete my data in the app.

The build uses relative paths (`base: './'` in `vite.config.js`), so `dist/` works from any static host or subfolder.

## How to use it

A first workout, in the order of the think-aloud tasks from Assignment 3:

1. **Get started.** Pick your gym, read how the camera works and tap Allow camera (or "Not now, I'll log by hand", which warns that there are no form or effort cues without it). Play each sound once, then tap Start. You land on Today's plan.
2. **Get the machine ready.** Tap "Scan a machine". The simulated scan fails after 5 s, so tap Pick from list and choose the machine (or tap the camera view for a successful scan). The setup card shows a photo of the machine with numbered markers that match the setup steps. Set the weight pin with − and +, then tap Done, place your phone.
3. **Do a set.** On Get ready, wait until it says your upper body is in view, then tap Start set now. Reps are counted and cues play. The set ends by itself 3 s after the target, or tap End set. On Rest, a flagged rep shows in an orange card. Tap Stick-figure replay to see what went wrong.
4. **Fix it and rest.** On Rest, tap Edit to correct the reps or plate, then Save changes ("Set 1 updated"). Rate how the set felt. While the rest is running, tap Test walk-past to open "Is this you?" and answer "No, that's someone else" to go back to Rest, or tap Test lock screen to see the lock-screen view. Three beeps tell you the rest is over, so keep the volume up.
5. **Finish.** Tap Finish workout in the top bar. It lists what isn't done and asks first. The summary is saved to Logs as soon as it opens, and Done goes back to Today's plan. Logs shows your week. Change the gym from the "▾ Change" chip on Today's plan or from Profile. Tap "?" on any screen for Help, including what each sound means.

### Simulated parts, and how to try each state

Nothing opens the real camera. `src/tracking/simulatedPose.js` stands in for it:

| Screen | What is simulated | To try the other state |
| --- | --- | --- |
| 5 Scan machine | The scan always fails after 5 s | Tap the camera view for a successful scan of the exercise up next |
| 8 Get ready | Your upper body comes into view after 1.5 s | Tap the view to go out of view |
| 9 During the set | A knee angle: reps 1–2 baseline, reps 3, 4 and 10 flagged short range, rep 9 flagged slow | Tap "Test out-of-frame detection" to test walking out of frame |
| 10 Rest | Being left alone, and someone moving in the frame | While the rest runs, "Test lock screen" opens the lock-screen view (10b) and "Test walk-past" opens "Is this you?" (10c) |
| 2 Camera | "Allow camera" only saves the choice | None needed |

The stick-figure replay (10a) needs no video. While a set runs, screen 9 keeps the last few seconds of joint angles. When the set ends, only two reps are saved with it, as angles: the rep that was furthest off and a good rep. Screen 10a redraws them as stick figures on the machine, the flagged rep in solid orange over the good rep in dashed green, with one plain sentence on what went wrong (`src/tracking/replay.js`, `src/components/ReplayFigure.jsx`).

## Folder map

```
src/
  App.jsx       routes (hash URLs such as #/plan) and which section each screen belongs to
  screens/      one file per screen (Welcome.jsx, TodaysPlan.jsx, ...)
  components/   Layout, BottomBar, HelpButton, BigButton, StatusChip, StepHeader, FinishWorkout,
                MachineTakenSheet, CueGuide, ReplayFigure, RepBadge
  data/         machines (plates and kg), machine photos, plan, workout, history, Logs totals
                and settings in localStorage
  tracking/     rep counting, simulated pose, cues, rest countdown and end beep, replay, screen wake lock
  styles/       global.css: shared tokens (button size, text sizes, status colours, 44px tap targets),
                plus one file for some screens (plan, get-ready, exercise-done, summary, replay)
  *.check.js    self-checks, run with node (see Install and run)
public/
  manifest.webmanifest   Add to Home Screen settings
  favicon.svg
  machine-*.png          machine photos for Today's plan, Pick from list and the setup card
  setsense-athlete.webp, setsense-background.webp   Today's plan header and the app background
```

## Screens

| #   | Screen              | URL               |
| --- | ------------------- | ----------------- |
| 1   | Welcome             | `#/`              |
| 2   | How the camera works| `#/camera`        |
| 3   | Audio cues          | `#/audio`         |
| 4   | Today's plan        | `#/plan`          |
| 4a  | Machine is taken    | pop-up on `#/plan`|
| 5   | Scan machine        | `#/scan`          |
| 6   | Pick from list      | `#/pick`          |
| 7   | Machine setup       | `#/setup`         |
| 8   | Get ready           | `#/ready`         |
| 9   | During the set      | `#/set`           |
| 10  | Rest                | `#/rest`          |
| 10a | Form replay         | `#/replay`        |
| 10b | Lock screen         | `#/lock`          |
| 10c | Is this you?        | `#/is-this-you`   |
| 11  | Edit a set          | `#/edit-set`      |
| 11  | Log a set by hand   | `#/log-set`       |
| 12  | Exercise done       | `#/exercise-done` |
| 13  | Workout summary     | `#/summary`       |
| 14  | Logs                | `#/logs`          |
| 15  | Profile             | `#/profile`       |
| 16  | Help and cue guide  | `#/help`          |

**Navigation.** The Home, Logs and Profile bar shows except during onboarding (1 to 3), During the set (9), the lock-screen view (10b) and Help (16). During a workout, the shared top bar shows the exercise, the stage (set or rest) and "Finish workout". Pick from list (6), Machine setup (7) and Edit or Log a set (11) hide it and have their own ‹ Back and "?" at the top instead, and the lock-screen view (10b) fills the whole screen like the phone's own lock screen. The summary (13) has no Finish workout, only Done. Every "Finish workout" button opens the same confirmation, which lists what isn't done. The "?" buttons open Help over the current screen, which stays as it was underneath, and a set in progress pauses until Help is closed. Help's Back and Close help return to that screen.

**Today's plan.** Drag ≡ (or use the arrow keys on it) to reorder. An exercise with nothing logged has Remove and "Taken? Swap" (4a: do another machine instead, with Undo, or do it later). Once an exercise has a set logged, it shows a padlock instead of ≡, nothing can be moved past it, Remove and Swap are hidden, and its row shows the plate it is now on ("Now on plate 9 (90 kg)") instead of "Last time plate" or "Start at plate". Removing the last exercise with sets left goes to the summary. With every exercise removed, the plan shows "No exercises yet" and one Add exercise button, and Scan and Log by hand stay hidden until one is added.

**Setup and sets.** Pick from list shows the machines at this gym with photos, a search box and muscle-group filters, with today's plan pinned at the top. Done on the setup card (7) makes that machine and plate the next set's, adding the machine to today's plan if it isn't there. The 2-in-1 station is listed as "Lat pulldown / Seated row (2-in-1)" and opens in row mode when nothing is planned for it (otherwise in the planned or picked movement), with a switch between Seated row and Lat pulldown. Each movement is its own exercise with its own last weight. A set needs at least one rep, so at 0 reps the set screen offers Cancel set instead of End set.

**Logging by hand.** "Log by hand" opens screen 11 as a new set with an exercise picker, only saved when you press Save set. It opens on the exercise up next, or the first one with sets left if that one is done. A new set starts at the target reps and on the plate of that exercise's last set today (the planned plate for the first set), also when you switch exercise in the picker. "Skip this set" moves on without logging the set, so the summary still shows, for example, 1/3 sets. From Today's plan, a hand-logged set goes back to Today's plan with no rest timer, and once an exercise has all its sets, up next moves to the first exercise with sets left. When the last set of the whole workout is saved or skipped, the app goes straight to the summary. Choosing "Log by hand anyway" in onboarding puts Today's plan in manual mode, with "+ Log a set" instead of Scan.

**Finishing.** The summary (13) is reached only by Finish workout (which asks first), by finishing every set, or by removing the last exercise with sets left. There is no Resume workout. It shows each exercise with its sets done, "Not started" for the rest, three totals, the rep speed of the exercise you tap and the plate to try next time. Logs (14) reopens it for any past workout.

The first launch opens screen 1. Once onboarding is done, the app opens on Today's plan.

## Data on the phone

All in `localStorage`, under keys starting `setsense.`:

| Key                 | What                                                                 |
| ------------------- | -------------------------------------------------------------------- |
| `setsense.settings` | gym, camera choice, cue output and volume, default rest, heart-rate device, sharing, onboarding done |
| `setsense.plan`     | today's plan: machine (and movement on the 2-in-1), plate, target reps and sets, rest seconds |
| `setsense.workout`  | the workout in progress, its sets and skipped sets, when the current rest ends, a deleted set that can still be undone |
| `setsense.history`  | finished workouts, with the exercises not started, for Logs          |
| `setsense.machine`     | the machine picked by scan or from the list                          |
| `setsense.machineMode` | which movement (lat pulldown or seated row) the 2-in-1 station is set to |

The seed machine list for SIT Punggol is in `src/data/machines.js`, with each machine's number of plates and kg per plate. It is the only gym with a machine list (`hasMachines` in `src/data/settings.js`). At ActiveSG or another gym, Today's plan leaves out plates and Pick from list offers logging by hand.

Editing Today's plan during a workout (reorder, Do it later, swap, add, remove) also changes the exercises not started yet, and keeps every logged set. Opening the summary (13) saves the workout to Logs and moves the plan up a plate where every set hit its target and none felt Hard. After the summary, a new set starts a new workout, so the finished one stays in Logs.

## Rest and the lock screen

A web app can't show anything on the phone's real lock screen. Instead, screens 9, 10 and 10b ask the browser to keep the screen on (Screen Wake Lock: Chrome on Android, Safari on iOS 16.4 and later), so the countdown stays visible. Elsewhere the screen locks as usual and the countdown catches up when you unlock. The lock-screen view (10b) shows the date, the time and a SetSense rest card on a phone-style wallpaper, and "Is this you?" (10c) opens over the same wallpaper. In the prototype both open from the test buttons on Rest. On 10b, Open SetSense returns to Rest, and once the rest is over it offers Start set or Finish exercise. The rest-over beep plays once per rest on whichever screen is open, including the replay, Edit a set, Help and Today's plan, and also when − 30 s brings the rest to zero. End rest and Next set end it silently.

## Testing

### Self-checks, build and lint

The four self-checks cover rep counting, the replay, Logs and the workout data, including machine setup, plan changes during a workout, undo after reordering, the 1-rep minimum, Log by hand moving on after an exercise's last set, and finishing. Run them, along with `npm run build` and `npm run lint`, after every change. All of them passed on 23 November 2026 (lint reports one warning, about `Date` in `LockScreen.jsx`, and no errors).

### The five think-aloud tasks, end to end in a phone-size browser

On 2 November 2026 we ran the five task cards from Assignment 3 end to end in a phone-size browser window, at 360 × 740 and 390 × 844, starting each time from cleared data. We scripted the run so every step was checked the same way at both sizes. All 26 steps passed, with no console errors and no sideways scrolling. This shows the flows work from start to finish, but it is not a test with real users, and the sounds were counted by the browser rather than listened to.

This run was before the 9 and 12 November changes (the UI refresh, the test buttons on Rest in place of the timed lock-screen view and walk-past, no Resume workout, and the Log by hand changes), so it needs to be run again on the current build. The T4 row describes the glance view as it worked then.

| Task (card) | Checked | Result |
| --- | --- | --- |
| T1 Get started: "Set up the app for your gym." | Gym choice, log-by-hand warning, "No video is recorded or saved", a sound plays, reaches Today's plan | Pass |
| T2 Get the machine ready: "Get the lat pulldown ready to use, at plate 8." | Scan fails after 5 s with a tip, "Machines at this gym" with today's plan pinned, plate 8 (40 kg) with "Plate changed" and Undo | Pass |
| T3 Do one set, then find what you did wrong with your pulling form | Start greyed until in view, set ends after 10 reps with cues, logged on lat pulldown at plate 8, orange flagged-rep card, replay sentence ("the bar stopped above your chin") | Pass |
| T4 Fix it and rest: "You did 10 reps, not 9, edit that, then rest with your phone screen locked." | Edit and "Set 1 updated", "Is this you?" with "Your rest timer keeps running", glance view after 20 s, beep when rest ends | Pass |
| T5a Finish and check your week | Confirmation lists unfinished work, summary shows "1/3 sets" and "Not started", Logs shows 1 workout this week | Pass |
| T5b Change your gym | "▾ Change" chip on Today's plan, the same gym in Profile | Pass |
| T5c Find what a cue means | Help lists every cue, plays it, and has the "No video recorded" card | Pass |

### Still to check on a real phone

A browser on a computer can't tell us whether the cues are loud enough, whether the screen stays on, or how easy the buttons are to reach with one thumb, so these still need a real phone. Whoever runs them should note the phone, its OS and browser, their name and the date, and change Not run to Pass or Fail. Anything that fails goes on our bug list.

| Check | How | Device / OS / browser | Result, tester and date |
| --- | --- | --- | --- |
| T1 to T5c end to end on a real phone | Follow the task table above: setup at plate 8, the replay, fixing the rep count, finishing and Logs, changing gym and Help. Start from cleared data, and use Test walk-past and Test lock screen on Rest for "Is this you?" and the lock-screen view | Not recorded | Not run |
| Cues are audible through the speaker and through earbuds | Screen 3 Play buttons, then a full set | Not recorded | Not run |
| The screen stays on during a set and rest | Leave the phone untouched for longer than its auto-lock time, once on Rest and once on the lock-screen view | Not recorded | Not run |
| Rest-over beep after leaving the phone alone | Let a rest run out on the lock-screen view with the app still open | Not recorded | Not run |
| Buttons are easy to hit with a thumb, and nothing is cut off | Run T1 to T5c holding the phone in one hand | Not recorded | Not run |
| Add to Home Screen opens full screen | Add it, then open it from the icon | Not recorded | Not run |

Manual testing notes are also in issue #10.

### Known differences from the Assignment 3 redesign

Choices we made for this prototype that differ from Table 5, or from the heuristic evaluation fixes, in our Assignment 3 report:

- The camera, name-plate scan and pose tracking are simulated (Wizard of Oz), because the real camera got in the way of testing the interaction flow.
- The lock-screen view (10b) and "Is this you?" (10c) open from test buttons on Rest, not from the phone being left alone or the camera seeing someone.
- Log a set by hand starts at the target reps rather than a blank form.
- "!" also marks a failed scan, manual mode and "Can't see you", not only form problems. Help defines it as "check this".
- The top bar with Finish workout is hidden on Pick from list (6), Machine setup (7) and Edit a set (11), which have their own Back and "?".
- Lists and settings screens (Pick from list, Profile, Help) have no blue main button.
- Speed bars have no seconds-per-rep scale.
- "Is this you?" is answered by tapping, not by earbud or voice.
- Screen 2 shows a still stick figure as the "live" preview.
- Heart rate is only a setting. Where the browser supports it, you can pick a Bluetooth heart-rate device in Profile, but the prototype doesn't read any heart-rate values from it.

## Adding a screen

1. Create `src/screens/MyScreen.jsx`.
2. Add it to `routes` in `src/App.jsx`. Pass `'workout'` as the second value if it is part of a workout (shows the exercise and Finish workout in the top bar), or `'onboarding'` (hides the bottom bar).
3. Link to it with `<BigButton to="/my-screen">` or `<a href="#/my-screen">`.
