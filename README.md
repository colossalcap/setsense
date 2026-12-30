# SetSense

[![CI](https://github.com/colossalcap/setsense/actions/workflows/ci.yml/badge.svg)](https://github.com/colossalcap/setsense/actions/workflows/ci.yml)

SetSense is a phone app prototype for people who train alone at the gym. It helps you set up a machine, counts your reps, plays audio cues while you lift, times your rest and logs your sets.

It was a team project for INF2002 Human Computer Interaction at the Singapore Institute of Technology (SIT) in 2026.

> **This is an interface prototype.** The camera, machine scan and rep counting are simulated, so you can try every screen without a camera or a gym.

| Today's plan | Machine setup | During a set | Rest and form check |
| :---: | :---: | :---: | :---: |
| <img src="docs/images/plan.jpg" width="200" alt="Today's plan, with a Scan a machine button and the list of exercises"> | <img src="docs/images/setup.jpg" width="200" alt="Leg press setup, with numbered markers on a photo of the machine"> | <img src="docs/images/set.jpg" width="200" alt="A set in progress, showing 5 of 10 reps"> | <img src="docs/images/rest.jpg" width="200" alt="Rest countdown with a stick-figure replay of a flagged rep"> |

## What it does

- **Plans the workout.** Reorder exercises by dragging, or swap one when its machine is taken.
- **Helps set up the machine.** A photo with numbered markers shows what to adjust, along with the plate you used last time.
- **Coaches during the set.** Beeps and short spoken cues tell you when a rep slows down or falls short, so you don't have to look at the phone.
- **Explains what went wrong.** After the set, a stick-figure replay shows the flagged rep against a good one. No video is involved.
- **Tracks progress.** Finished workouts are saved to Logs, and the app suggests a heavier plate when you are ready for it.

There is no server and no account. All data stays in the browser on your phone.

## My part

I built the first onboarding screens, the workout logs and plate progress, and the default rest setting. I also reworked navigation around a single way to finish a workout, fixed issues found in manual testing and merged many of the team's branches.

This repository is a snapshot of the finished prototype with later fixes. The team's commit history stays in the course repository.

## Run it

You need [Node.js](https://nodejs.org) 20.19 or later (but not 21), or 22.12 or later.

```bash
git clone https://github.com/colossalcap/setsense.git
cd setsense
npm ci
npm run dev
```

Open <http://localhost:5173>. On a wide window, the app appears in a phone-sized frame.

**On a phone:** connect it to the same Wi-Fi as your computer and run `npm run dev:phone`. Open the `Network:` address it prints and accept the certificate warning, which appears because the certificate is self-signed. Turn the volume up and silent mode off to hear the cues. To open it full screen like an installed app, choose **Add to Home Screen** in the browser menu.

## Try a first workout

1. **Get started.** Pick a gym, tap **Allow camera** and play the sounds, then tap **Start**.
2. **Set up a machine.** Tap **Scan a machine**. The simulated scan fails after 5 seconds, so tap **Pick from list** and choose one. Check the plate, then tap **Done, place your phone**.
3. **Do a set.** Tap **Start set now** once your upper body is in view. The set counts 10 reps and ends by itself.
4. **Rest.** Correct the reps if they are wrong, rate the set and open the stick-figure replay.
5. **Finish.** Tap **Finish workout**, then find the workout in **Logs**.

To start over, use **Profile → Delete my data**. [Screens and behaviour](docs/screens.md) lists every screen and how to trigger each simulated state.

## How it is built

The app uses React 19 and Vite, with no other runtime libraries. Navigation uses the URL hash, so the build runs on any static host.

```
src/
  App.jsx       routes and navigation
  screens/      one file per screen
  components/   parts shared between screens
  data/         machines, plan, workout, logs and settings, saved in localStorage
  tracking/     rep counting, form checks, cues, rest timer and replay
  navigation/   screen transitions and the back button
  styles/       shared styles (global/) and styles for single screens
docs/           screens and behaviour, testing notes
public/         machine photos, icon and web app manifest
```

A joint angle is fed in for every frame. [`repCounter.js`](src/tracking/repCounter.js) turns the angles into reps and compares each one with your first clean reps: a rep that covers less than 80% of the range is flagged as short, and one that takes over 40% longer is flagged as slow. The angles come from [`simulatedPose.js`](src/tracking/simulatedPose.js), which real pose tracking could replace.

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the development server |
| `npm run dev:phone` | Start it over HTTPS on your Wi-Fi, for testing on a phone |
| `npm test` | Run the tests |
| `npm run lint` | Check the code with oxlint |
| `npm run build` | Build the static site into `dist/` |
| `npm run preview` | Serve the build locally |

## Testing

The tests cover rep counting, the replay, the workout data and Logs. The team also ran its five think-aloud tasks from start to finish in a phone-size browser. Checks on a real phone are still to be done. [Testing](docs/testing.md) has the results and what is left.
