# Screens and behaviour

What each screen does, how to reach every state, and what the app stores. Start with the [README](../README.md) for an overview.

- [Screens](#screens)
- [Trying the simulated parts](#trying-the-simulated-parts)
- [How it behaves](#how-it-behaves)
- [Rest and the lock screen](#rest-and-the-lock-screen)
- [Data on the phone](#data-on-the-phone)
- [Adding a screen](#adding-a-screen)

## Screens

Comments in the code refer to screens by these numbers.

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

The first launch opens screen 1. After onboarding, the app opens on Today's plan.

## Trying the simulated parts

Nothing opens the real camera. `src/tracking/simulatedPose.js` stands in for it.

| Screen | What is simulated | How to see the other state |
| --- | --- | --- |
| 5 Scan machine | The scan always fails after 5 s | Tap the camera view for a successful scan of the exercise up next |
| 8 Get ready | Your upper body comes into view after 1.5 s | Tap the view to go out of view |
| 9 During the set | A knee angle. Reps 1 and 2 set the baseline, reps 3, 4 and 10 are flagged short range, and rep 9 is flagged slow | Tap "Test out-of-frame detection" |
| 10 Rest | Being left alone, and someone moving in the frame | While the rest runs, tap "Test lock screen" (10b) or "Test walk-past" (10c, while sets are left) |
| 2 Camera | "Allow camera" only saves the choice | None needed |

The stick-figure replay (10a) needs no video. During a set, the app keeps the last few seconds of joint angles. When the set ends, it saves only two reps as angles: the one that was furthest off and a good one. The replay draws the flagged rep in solid orange over the good rep in dashed green, with one sentence on what went wrong. If no rep was flagged, it shows the last one.

## How it behaves

### Navigation

The Home, Logs and Profile bar shows except during onboarding (1 to 3), During the set (9), the lock-screen view (10b) and Help (16). During a workout, the shared top bar shows the exercise, the stage (set or rest) and "Finish workout". Pick from list (6), Machine setup (7) and Edit or Log a set (11) hide it and have their own ‹ Back and "?" at the top instead, and the lock-screen view (10b) fills the whole screen like the phone's own lock screen. The summary (13) has no Finish workout, only Done. Every "Finish workout" button opens the same confirmation, which lists what isn't done. The "?" buttons open Help over the current screen, which stays as it was underneath, and a set in progress pauses until Help is closed. Help's Back and Close help return to that screen.

### Today's plan

Drag ≡ (or use the arrow keys on it) to reorder. An exercise with nothing logged has Remove and "Taken? Swap" (4a: do another machine instead, with Undo, or do it later). Once an exercise has a set logged, it shows a padlock instead of ≡, nothing can be moved past it, Remove and Swap are hidden, and its row shows the plate it is now on ("Now on plate 9 (90 kg)") instead of "Last time plate" or "Start at plate". Removing the last exercise with sets left goes to the summary. With every exercise removed, the plan shows "No exercises yet" and one Add exercise button, and Scan and Log by hand stay hidden until one is added.

### Setup and sets

Pick from list shows the machines at this gym with photos, a search box and muscle-group filters, with today's plan pinned at the top. Done on the setup card (7) makes that machine and plate the next set's, adding the machine to today's plan if it isn't there. The 2-in-1 station is listed as "Lat pulldown / Seated row (2-in-1)" and opens in row mode when nothing is planned for it (otherwise in the planned or picked movement), with a switch between Seated row and Lat pulldown. Each movement is its own exercise with its own last weight. A set needs at least one rep, so at 0 reps the set screen offers Cancel set instead of End set.

### Moving between exercises

Exercises can be done in any order. Exercise done (12) offers the next one in the list that still has sets left. "Machine taken? Swap" changes places with the unfinished exercise after that.

### Logging by hand

"Log by hand" opens screen 11 as a new set with an exercise picker, only saved when you press Save set. It opens on the exercise up next, or the first one with sets left if that one is done. A new set starts at the target reps and on the plate of that exercise's last set today (the planned plate for the first set), also when you switch exercise in the picker. "Skip this set" moves on without logging the set, so the summary still shows, for example, 1/3 sets. From Today's plan, a hand-logged set goes back to Today's plan with no rest timer, and once an exercise has all its sets, up next moves to the first exercise with sets left. When the last set of the whole workout is saved or skipped, the app goes straight to the summary. Choosing "Log by hand anyway" in onboarding puts Today's plan in manual mode, with "+ Log a set" instead of Scan.

### Finishing

The summary (13) is reached only by Finish workout (which asks first), by finishing every set, or by removing the last exercise with sets left. There is no Resume workout. It shows each exercise with its sets done, "Not started" for the rest, three totals, the rep speed of the exercise you tap and the plate to try next time. Logs (14) reopens it for any past workout.

## Rest and the lock screen

A web app can't show anything on the phone's real lock screen. Instead, screens 9, 10 and 10b ask the browser to keep the screen on (Screen Wake Lock: Chrome on Android, Safari on iOS 16.4 and later), so the countdown stays visible. Elsewhere the screen locks as usual and the countdown catches up when you unlock. The lock-screen view (10b) shows the date, the time and a SetSense rest card on a phone-style wallpaper, and "Is this you?" (10c) opens over the same wallpaper. In the prototype both open from the test buttons on Rest. On 10b, Open SetSense returns to Rest, and once the rest is over it offers Start set or Finish exercise. The rest-over beep plays once per rest on whichever screen is open, including the replay, Edit a set, Help and Today's plan, and also when − 30 s brings the rest to zero. End rest and Next set end it silently.

"+ 30 s" adds to a running rest. Once the rest is over, it starts another 30 seconds.

## Data on the phone

Everything is in `localStorage`, under keys starting `setsense.`:

| Key                 | What                                                                 |
| ------------------- | -------------------------------------------------------------------- |
| `setsense.settings` | gym, camera choice, cue output and volume, default rest, heart-rate device, sharing, onboarding done |
| `setsense.plan`     | today's plan: machine (and movement on the 2-in-1), plate, target reps and sets, rest seconds |
| `setsense.workout`  | the workout in progress, its sets and skipped sets, when the current rest ends, a deleted set that can still be undone |
| `setsense.history`  | finished workouts, with the exercises not started, for Logs          |
| `setsense.machine`     | the machine picked by scan or from the list                          |
| `setsense.machineMode` | which movement (lat pulldown or seated row) the 2-in-1 station is set to |

The machine list is in `src/data/machines.js`, with each machine's number of plates and the kg per plate. SIT Punggol is the only gym that has one (`hasMachines` in `src/data/settings.js`). At any other gym, Today's plan leaves out plates and Pick from list offers logging by hand.

Editing Today's plan during a workout (reorder, Do it later, swap, add, remove) also changes the exercises not started yet, and keeps every logged set. Opening the summary (13) saves the workout to Logs and moves the plan up a plate where every set hit its target and none felt Hard. After the summary, a new set starts a new workout, so the finished one stays in Logs.

## Adding a screen

1. Create `src/screens/MyScreen.jsx`.
2. Add it to `routes` in `src/App.jsx`. Pass `'workout'` as the second value if it is part of a workout (shows the exercise and Finish workout in the top bar), or `'onboarding'` (hides the bottom bar).
3. Link to it with `<BigButton to="/my-screen">` or `<a href="#/my-screen">`.
