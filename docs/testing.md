# Testing

## Automated checks

```bash
npm test        # rep counting, replay, workout data and Logs
npm run lint    # oxlint, warnings count as failures
npm run build
```

GitHub Actions runs all three on every push. The tests use Node's built-in test runner and sit next to the code they cover, in files ending `.test.js`.

## Think-aloud tasks in a phone-size browser

On 2 November 2026 we ran the five task cards from Assignment 3 from start to finish in a phone-size browser window, at 360 × 740 and 390 × 844, starting each time from cleared data. The run was scripted so that every step was checked the same way at both sizes. All 26 steps passed, with no console errors and no sideways scrolling.

This shows that the flows work, but it is not a test with real users, and the sounds were counted by the browser rather than listened to. It was also done before the changes of 9 and 12 November (refreshed interface, test buttons on Rest, no Resume workout, and changes to Log by hand), so the T4 row describes the glance view as it worked then.

| Task (card) | Checked | Result |
| --- | --- | --- |
| T1 Get started: "Set up the app for your gym." | Gym choice, log-by-hand warning, "No video is recorded or saved", a sound plays, reaches Today's plan | Pass |
| T2 Get the machine ready: "Get the lat pulldown ready to use, at plate 8." | Scan fails after 5 s with a tip, "Machines at this gym" with today's plan pinned, plate 8 (40 kg) with "Plate changed" and Undo | Pass |
| T3 Do one set, then find what you did wrong with your pulling form | Start greyed until in view, set ends after 10 reps with cues, logged on lat pulldown at plate 8, orange flagged-rep card, replay sentence ("the bar stopped above your chin") | Pass |
| T4 Fix it and rest: "You did 10 reps, not 9, edit that, then rest with your phone screen locked." | Edit and "Set 1 updated", "Is this you?" with "Your rest timer keeps running", glance view after 20 s, beep when rest ends | Pass |
| T5a Finish and check your week | Confirmation lists unfinished work, summary shows "1/3 sets" and "Not started", Logs shows 1 workout this week | Pass |
| T5b Change your gym | "▾ Change" chip on Today's plan, the same gym in Profile | Pass |
| T5c Find what a cue means | Help lists every cue, plays it, and has the "No video recorded" card | Pass |

## Still to check on a real phone

A browser on a computer can't show whether the cues are loud enough, whether the screen stays on, or how easy the buttons are to reach with one thumb. Whoever runs these should note the phone, its OS and browser, their name and the date.

| Check | How | Device / OS / browser | Result, tester and date |
| --- | --- | --- | --- |
| T1 to T5c end to end on a real phone | Follow the task table above: setup at plate 8, the replay, fixing the rep count, finishing and Logs, changing gym and Help. Start from cleared data, and use Test walk-past and Test lock screen on Rest for "Is this you?" and the lock-screen view | Not recorded | Not run |
| Cues are audible through the speaker and through earbuds | Screen 3 Play buttons, then a full set | Not recorded | Not run |
| The screen stays on during a set and rest | Leave the phone untouched for longer than its auto-lock time, once on Rest and once on the lock-screen view | Not recorded | Not run |
| Rest-over beep after leaving the phone alone | Let a rest run out on the lock-screen view with the app still open | Not recorded | Not run |
| Buttons are easy to hit with a thumb, and nothing is cut off | Run T1 to T5c holding the phone in one hand | Not recorded | Not run |
| Add to Home Screen opens full screen | Add it, then open it from the icon | Not recorded | Not run |

## Differences from the Assignment 3 redesign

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
