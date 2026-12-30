// Today's plan, the workout in progress and past workouts, kept on this phone.
import { machineById, plateKg } from './machines.js'
import { getSettings } from './settings.js'

const PLAN = 'setsense.plan'
const WORKOUT = 'setsense.workout'
const HISTORY = 'setsense.history'

// The answers to "How did that set feel?" on Rest (10) and Edit a set (11).
export const EFFORTS = ['Easy', 'About right', 'Hard']

// Plan entry: { machine (id in machines.js), plate, targetReps, targetSets, restSec? }.
// restSec is optional; without it the rest uses Default rest from Profile (15).
// Seed plan for a first visit; finishing a workout moves plates up where the suggestion says so.
const DEFAULT_PLAN = [
  { machine: 'leg-press', plate: 7, targetReps: 10, targetSets: 3 },
  { machine: 'chest-press', plate: 5, targetReps: 10, targetSets: 3 },
  { machine: 'lat-pulldown', plate: 6, targetReps: 10, targetSets: 3 },
]

function read(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback
  } catch {
    return fallback
  }
}

function write(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Storage blocked (private mode): data just isn't kept between reloads.
  }
}

/**
 * @typedef {{ machine: string, plate: number, targetReps: number, targetSets: number, restSec?: number,
 *   mode?: string | null, swappedFrom?: { machine: string, plate: number, mode?: string } }} PlanEntry swappedFrom: what Undo swap brings back
 * @typedef {{ reps: number, plate: number, effort: string, repMs: number[], flags: string[], replay?: object }} LoggedSet
 * @typedef {PlanEntry & { name: string, sets: LoggedSet[], baseline?: { ms: number, range: number }, swapped?: boolean, skipped?: number }} WorkoutExercise skipped: sets skipped on Log by hand
 * @typedef {{ started: number, current: number, restEndsAt: number, exercises: WorkoutExercise[] }} Workout
 */

/** @returns {PlanEntry[]} */
export const getPlan = () => read(PLAN, DEFAULT_PLAN)
// Saving the plan also updates a workout in progress: exercises with no sets yet follow the plan's
// new order, swaps and additions, while exercises that already have sets keep them. Skipped sets and
// the "swapped" mark are not in the plan, so they are carried over.
/** @param {PlanEntry[]} plan */
export function savePlan(plan) {
  write(PLAN, plan)
  const w = read(WORKOUT, null)
  if (!w?.exercises?.length || w.archived) return // a finished workout is already in Logs
  const current = w.exercises[w.current]
  const started = w.exercises.filter((ex) => ex.sets.length > 0)
  const used = new Set() // each exercise fills one plan entry, never two
  const fromPlan = plan.map((p) => {
    const ex = w.exercises.find((e) => !used.has(e) && sameExercise(e, p))
    used.add(ex)
    return ex?.sets.length ? ex : { ...fromEntry(p), skipped: ex?.skipped, swapped: ex?.swapped }
  })
  // Started exercises that are no longer in the plan (swapped away after a set) stay in the log.
  w.exercises = [...started.filter((ex) => !fromPlan.includes(ex)), ...fromPlan]
  // An exercise in progress stays current. Otherwise "up next" is the first one not finished yet,
  // so Do it later and swaps on Today's plan change what comes next.
  const inProgress = current?.sets.length ? w.exercises.indexOf(current) : -1
  w.current = inProgress >= 0 ? inProgress : Math.max(0, w.exercises.findIndex((ex) => !isDone(ex)))
  write(WORKOUT, w)
}

// Every planned set is logged or skipped. Skipped sets are not logged sets: the summary still
// shows "2/3 sets", they only let Log by hand move on.
/** @param {{ sets: unknown[], targetSets: number, skipped?: number }} ex */
export const isDone = (ex) => ex.sets.length + (ex.skipped ?? 0) >= ex.targetSets

/** Every exercise in today's workout is done: nothing left to log. */
export const workoutDone = () => load().exercises.every(isDone)

// One exercise = one machine plus, on the 2-in-1 station, one movement.
// The station counts as the pulldown until a movement is chosen; other machines have no movement.
/** A stable key for lists. @param {{ machine: string, mode?: string | null }} e */
export const exerciseKey = (e) => (e.machine === 'pulldown-row' ? `${e.machine}-${e.mode ?? 'pulldown'}` : e.machine)
/** @param {{ machine: string, mode?: string | null }} a @param {{ machine: string, mode?: string | null }} b */
export const sameExercise = (a, b) => exerciseKey(a) === exerciseKey(b)

// The name shown for an exercise. The 2-in-1 station names the movement it is set up for.
export const exerciseName = (machine, mode) =>
  machine === 'pulldown-row' ? (mode === 'row' ? 'Seated row (2-in-1)' : 'Lat pulldown (2-in-1)') : (machineById(machine)?.name ?? machine)

/** @param {PlanEntry} p */
const fromEntry = (p) => ({ ...p, name: exerciseName(p.machine, p.mode), sets: [] })

// Plate to start on for a machine new to the plan.
/** @param {string} machine */
export const startPlate = (machine) => machineById(machine)?.setupMinPlate ?? 5

// Machine is taken (4a). Each returns a new plan; save it with savePlan.
/** Do another machine instead, remembering the original so it can be undone. @param {PlanEntry[]} plan @param {number} i @param {string} machine */
export function swapInPlan(plan, i, machine) {
  const { mode, ...entry } = plan[i]
  const swappedFrom = entry.swappedFrom ?? { machine: entry.machine, plate: entry.plate, ...(mode && { mode }) }
  return plan.map((p, j) => (j === i ? { ...entry, machine, plate: startPlate(machine), swappedFrom } : p))
}

/** @param {PlanEntry[]} plan @param {number} i */
export function undoSwap(plan, i) {
  const { swappedFrom, ...entry } = plan[i]
  if (!swappedFrom) return plan
  delete entry.mode // it belongs to the machine swapped in
  return plan.map((p, j) => (j === i ? { ...entry, ...swappedFrom } : p))
}

/** Move to the end of today's list. @param {PlanEntry[]} plan @param {number} i */
export const doLater = (plan, i) => [...plan.slice(0, i), ...plan.slice(i + 1), plan[i]]

// Past workouts, newest last: { started, finished, exercises } for Logs (14).
/** @returns {{ started: number, finished: number, exercises: WorkoutExercise[] }[]} */
export const getHistory = () => read(HISTORY, [])

const newWorkout = () => ({
  started: Date.now(),
  current: 0,
  restEndsAt: 0,
  exercises: getPlan().map(fromEntry),
})

/** @returns {Workout} */
function load() {
  const w = read(WORKOUT, null)
  // A workout that reached the summary is finished and already in Logs. Everything else sees a
  // fresh workout, so a new set starts a new workout instead of reopening the old one.
  if (w?.archived) return newWorkout()
  // A workout saved before the data model had machine ids can't show kg, so start a fresh one.
  return w?.exercises?.[0]?.machine ? w : newWorkout()
}

// Change the current exercise and save. Returns the updated workout.
function edit(change) {
  const w = load()
  change(w.exercises[w.current], w)
  write(WORKOUT, w)
  return w
}

export const getWorkout = load

// The workout shown on the summary (13): the finished one if it has been saved to Logs.
export const getSummaryWorkout = () => {
  const w = read(WORKOUT, null)
  return w?.archived ? w : load()
}

export const currentExercise = () => {
  const w = load()
  return w.exercises[w.current]
}

// When the running rest countdown ends (ms since 1970), 0 if none.
export const restEndsAt = () => load().restEndsAt

// Change the rest by whole seconds, counting from now when it is already over. It never ends before now.
export function adjustRest(seconds) {
  edit((_, w) => {
    const now = Date.now()
    w.restEndsAt = Math.max(now, Math.max(now, w.restEndsAt) + seconds * 1000)
  })
}

export function skipRest() {
  edit((_, w) => {
    w.restEndsAt = 0
  })
}

// set: { reps, plate, effort, repMs: [ms per rep], flags: ['slow' | 'short'] }
// baseline: { ms, range } of the first set, kept so later sets are compared against it.
// Saving a set starts the rest countdown (10).
export function saveSet(set, baseline) {
  if (!(set.reps >= 1)) return // a set needs at least one rep
  edit((ex, w) => {
    ex.baseline ??= baseline
    ex.sets.push(set)
    w.restEndsAt = Date.now() + (ex.restSec ?? getSettings().restSec) * 1000
  })
}

// patch: any of { reps, plate, effort }. i: index in the current exercise's sets.
// Fewer reps than counted: speeds, form flags and the replay (10a) forget reps past the new count,
// so Rest and the summary never count a flag on a rep that no longer exists.
export function updateSet(i, patch) {
  if (patch.reps !== undefined && !(patch.reps >= 1)) return
  if (patch.reps !== undefined || patch.plate !== undefined) lastUpdated = { i, at: Date.now() }
  edit((ex) => {
    const set = Object.assign(ex.sets[i], patch)
    if (patch.reps !== undefined && set.repFlags) {
      set.repFlags = set.repFlags.slice(0, set.reps)
      set.flags = set.repFlags.filter(Boolean)
      set.repMs = set.repMs.slice(0, set.reps)
    }
    const replay = set.replay
    if (!replay || patch.reps === undefined) return
    if (replay.worst.n > set.reps) delete set.replay
    else {
      if (replay.good?.n > set.reps) replay.good = null
      replay.others = replay.others.filter((r) => r.n <= set.reps)
    }
  })
}

// "Set 1 updated" on Rest after Save changes on Edit a set. Kept in memory only:
// it is a passing confirmation, not data.
let lastUpdated = null
/** The set just changed on Edit a set, for a few seconds after saving. @returns {number | null} */
export function justUpdated() {
  return lastUpdated && Date.now() - lastUpdated.at < 6000 ? lastUpdated.i : null
}

const UNDO_MS = 15000

// Deleting keeps the set for 15 s, so Rest (10) can offer Undo.
// It remembers which exercise it came from, so Undo puts it back there even after moving on.
export function deleteSet(i) {
  edit((ex, w) => {
    const [set] = ex.sets.splice(i, 1)
    if (!set) return // already deleted: keep the set Undo would bring back
    // Owner by machine and movement, not position: Today's plan can reorder exercises meanwhile.
    w.deleted = { owner: { machine: ex.machine, mode: ex.mode ?? null }, i, set, baseline: ex.baseline, until: Date.now() + UNDO_MS }
    if (!ex.sets.length) delete ex.baseline
  })
}

/** The set that can still be brought back, if any. */
export function undoableDelete() {
  const { deleted } = load()
  return deleted && deleted.until > Date.now() ? deleted : null
}

export function undoDelete() {
  edit((_, w) => {
    const d = w.deleted
    if (!d || d.until <= Date.now()) return // same limit as undoableDelete
    const ex = d.owner ? w.exercises.find((e) => sameExercise(e, d.owner)) : w.exercises[w.current]
    if (ex) {
      ex.sets.splice(d.i, 0, d.set)
      if (d.baseline) ex.baseline = d.baseline
    }
    delete w.deleted
  })
}

// Log by hand can pick any exercise in today's list.
/** @param {number} i */
export function goToExercise(i) {
  edit((_, w) => {
    w.current = i
  })
}

// Log by hand: once the current exercise has all its sets, "up next" moves to the first one that
// still has sets left (none left: it stays, and Finish workout is the way out).
export function moveOnIfDone() {
  edit((ex, w) => {
    if (!isDone(ex)) return
    const next = w.exercises.findIndex((e) => !isDone(e))
    if (next >= 0) w.current = next
  })
}

// Log by hand: skip the current exercise's next set without logging it, then move on if that was the last.
export function skipSet() {
  edit((ex) => {
    ex.skipped = (ex.skipped ?? 0) + 1
  })
  moveOnIfDone()
}

/**
 * The next exercise in the list after position `from` that still has sets left, -1 if there is none.
 * Exercises can be done out of order, so the one right after may already be finished.
 * @param {Workout} w @param {number} [from]
 */
export const nextUnfinished = (w, from = w.current) => w.exercises.findIndex((ex, i) => i > from && !isDone(ex))

// Up next's machine is taken: do the exercise after it first, marked swapped for the summary (13).
// Swapping straight back undoes it, so neither stays marked. Returns false when nothing is left to swap with.
// The plan swaps too, or its order would put the workout back on the next plan change (setup makes one).
export function swapUpNext() {
  const w = load()
  const i = nextUnfinished(w)
  const j = i < 0 ? -1 : nextUnfinished(w, i)
  if (j < 0) return false
  const [down, up] = [w.exercises[i], w.exercises[j]]
  w.exercises[i] = up
  w.exercises[j] = down
  if (down.swapped) delete down.swapped
  else up.swapped = true
  write(WORKOUT, w)
  const plan = [...getPlan()] // a copy: with nothing saved yet, getPlan returns the default plan itself
  const at = plan.findIndex((p) => sameExercise(p, up))
  const to = plan.findIndex((p) => sameExercise(p, down))
  if (at >= 0 && to >= 0) {
    ;[plan[at], plan[to]] = [plan[to], plan[at]]
    savePlan(plan)
  }
  return true
}

// Machine setup (7) confirms the machine and plate, so the next set is logged on them.
// The matching exercise in today's workout becomes the current one. A machine that isn't in
// today's plan is added to it. mode: 'pulldown' or 'row' on the 2-in-1 station, null elsewhere.
/** @param {string} machine @param {number} plate @param {string | null} [mode] */
export function startOnMachine(machine, plate, mode = null) {
  const plan = getPlan()
  const target = { machine, mode }
  const same = (e) => sameExercise(e, target)
  const w = load()
  const logged = (p) => w.exercises.some((ex) => sameExercise(ex, p) && ex.sets.length > 0)
  const exact = plan.findIndex(same)
  // On the 2-in-1, an entry for the other movement with no sets yet is renamed, not duplicated.
  const renamable = plan.findIndex((p) => p.machine === machine && !logged(p))
  const i = exact >= 0 ? exact : renamable
  if (i >= 0) savePlan(plan.map((p, j) => (j === i ? { ...p, plate, mode } : p)))
  else savePlan([...plan, { machine, plate, mode, targetReps: 10, targetSets: 3 }])
  edit((_, w2) => {
    const open = w2.exercises.findIndex((ex) => same(ex) && ex.sets.length < ex.targetSets)
    const i = open >= 0 ? open : w2.exercises.findIndex(same)
    if (i < 0) return
    if (i !== w2.current) w2.restEndsAt = 0
    w2.current = i
    Object.assign(w2.exercises[i], { plate, mode, name: exerciseName(machine, mode) })
  })
}

/**
 * "Last time plate 7 (35 kg)" from history, or "Start at plate 5 (25 kg)" on a first go.
 * Shared by Today's plan (4) and Exercise done (12).
 * @param {PlanEntry} entry
 */
export function plateLine(entry) {
  const last = getHistory()
    .flatMap((w) => w.exercises)
    .findLast((ex) => sameExercise(ex, entry))
    ?.sets.at(-1)?.plate
  const plate = last ?? entry.plate
  return `${last ? 'Last time plate' : 'Start at plate'} ${plate} (${plateKg(entry.machine, plate)} kg)`
}

export function startNextExercise() {
  edit((_, w) => {
    const next = nextUnfinished(w)
    if (next >= 0) w.current = next
    w.restEndsAt = 0
  })
}

// Reaching the Workout summary (13) saves the workout to Logs and carries suggested plates into the
// plan, so the bottom bar can be used straight away and Logs already shows it.
// Returns false when there was nothing to save.
export function archiveWorkout() {
  if (read(WORKOUT, null)?.archived) return true
  const w = load()
  const done = w.exercises.filter((ex) => ex.sets.length > 0)
  if (!done.length) return false
  const finished = Date.now()
  const notStarted = w.exercises.filter((ex) => ex.sets.length === 0)
  write(HISTORY, [...getHistory(), { started: w.started, finished, exercises: done, notStarted }])
  savePlan(
    getPlan().map((p) => {
      const ex = done.find((e) => sameExercise(e, p))
      return { ...p, plate: ex ? suggestedPlate(ex) : p.plate }
    }),
  )
  const saved = load()
  saved.archived = { finished }
  saved.restEndsAt = 0
  write(WORKOUT, saved)
  return true
}

// Done on the summary: the workout is already in Logs, so clear it for next time.
export function finishWorkout() {
  archiveWorkout()
  try {
    localStorage.removeItem(WORKOUT)
  } catch {
    // Nothing stored.
  }
}

// Move up a plate when every set hit its target and none felt Hard.
export function suggestedPlate(ex) {
  const ready = ex.sets.length > 0 && ex.sets.every((s) => s.reps >= ex.targetReps && s.effort !== 'Hard')
  const machine = machineById(ex.machine)
  const max = machine?.setupMaxPlate ?? machine?.plates ?? Infinity
  return ready ? Math.min(ex.plate + 1, max) : ex.plate
}
