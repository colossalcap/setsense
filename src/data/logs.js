// Logs (14): past workouts grouped by week, totals, and each machine's plate over time.
// Works on getHistory() from workout.js, newest last.
import { exerciseKey } from './workout.js'

/**
 * @typedef {{ reps: number, plate: number, effort: string, repMs: number[], flags: string[] }} LoggedSet
 * @typedef {{ machine: string, name: string, sets: LoggedSet[] }} LoggedExercise
 * @typedef {{ started: number, finished: number, exercises: LoggedExercise[], notStarted?: LoggedExercise[] }} Workout
 * @typedef {{ machine: string, mode?: string | null, name: string, from: number, to: number }} Progress
 */

// Monday 00:00 (phone's time zone) of the week `time` falls in. Weeks start on Monday, as in Singapore.
/** @param {number} time */
export function weekStart(time) {
  const d = new Date(time)
  d.setHours(0, 0, 0, 0)
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7))
  return d.getTime()
}

// Newest first, split into this week, last week and earlier.
/** @param {Workout[]} history @param {number} [now] */
export function byWeek(history, now = Date.now()) {
  const thisWeek = weekStart(now)
  const lastWeek = weekStart(thisWeek - 1)
  const newest = [...history].reverse()
  return {
    thisWeek: newest.filter((w) => w.finished >= thisWeek),
    lastWeek: newest.filter((w) => w.finished >= lastWeek && w.finished < thisWeek),
    earlier: newest.filter((w) => w.finished < lastWeek),
  }
}

/** @param {Workout[]} workouts */
export function totals(workouts) {
  const sets = workouts.flatMap((w) => w.exercises.flatMap((ex) => ex.sets))
  return {
    reps: sets.reduce((n, s) => n + s.reps, 0),
    flags: sets.reduce((n, s) => n + s.flags.length, 0),
  }
}

// Heaviest plate used on an exercise in one workout.
/** @param {LoggedExercise} ex */
export const topPlate = (ex) => Math.max(...ex.sets.map((s) => s.plate))

// Each machine's top plate the first and the latest time it was used: [{ machine, name, from, to }].
/**
 * @param {Workout[]} history
 * @returns {Progress[]}
 */
export function plateProgress(history) {
  /** @type {Map<string, Progress>} */
  const byMachine = new Map()
  for (const w of history) {
    for (const ex of w.exercises) {
      // Keyed by machine and movement, so the 2-in-1's row and pulldown each keep their own plates.
      const first = byMachine.get(exerciseKey(ex))
      byMachine.set(exerciseKey(ex), { machine: ex.machine, mode: ex.mode ?? null, name: ex.name, from: first?.from ?? topPlate(ex), to: topPlate(ex) })
    }
  }
  return [...byMachine.values()]
}

// The tile at the top of Logs: the machine that moved up the most plates, else the one used last.
/** @param {Workout[]} history */
export function headlineProgress(history) {
  const all = plateProgress(history)
  const best = all.reduce((a, b) => (b.to - b.from > a.to - a.from ? b : a), all[0])
  if (!best || best.to > best.from) return best
  const last = history.at(-1)?.exercises.at(-1)
  return last && all.find((p) => exerciseKey(p) === exerciseKey(last))
}
