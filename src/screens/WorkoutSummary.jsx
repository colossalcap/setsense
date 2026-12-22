import { useState } from 'react'
import BigButton from '../components/BigButton.jsx'
import { plateKg } from '../data/machines.js'
import { getSettings } from '../data/settings.js'
import { archiveWorkout, exerciseKey, finishWorkout, getSummaryWorkout, suggestedPlate } from '../data/workout.js'
import '../styles/summary.css'

/** @typedef {import('../data/workout.js').WorkoutExercise} WorkoutExercise */

// Screen 13. Every exercise and how many sets got done, three totals, the rep speed of the
// exercise you pick (at first the one with the most form flags), and the plate to try next time.
// Logs (14) reopens finished workouts with the same WorkoutReport.

/** @param {number[]} xs */
const avg = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0)

/** The effort picked most often. @param {string[]} efforts */
function usualEffort(efforts) {
  /** @type {Record<string, number>} */
  const count = {}
  for (const e of efforts) count[e] = (count[e] ?? 0) + 1
  return Object.keys(count).reduce((a, b) => (count[b] > count[a] ? b : a), efforts[0])
}

/** @param {WorkoutExercise} ex */
const flagsOf = (ex) => ex.sets.reduce((n, s) => n + s.flags.length, 0)

// One bar per set; a slower set is a shorter bar. Sets with a form flag are orange, dashed, with "!".
/** @param {{ ex: WorkoutExercise }} props */
function SpeedChart({ ex }) {
  const times = ex.sets.map((s) => avg(s.repMs))
  const fastest = Math.min(...times.filter((t) => t > 0))
  if (!Number.isFinite(fastest)) return <p className="meta">{ex.name} was logged by hand, so it has no rep speed.</p>
  return (
    <section className="card speed-chart" aria-labelledby="speed-title">
      <h2 id="speed-title">{ex.name} · rep speed per set</h2>
      <ol>
        {ex.sets.map((s, i) => {
          const flagged = s.flags.length > 0
          const label = `Set ${i + 1}: ${(times[i] / 1000).toFixed(1)} s per rep${flagged ? ', check form' : ''}`
          return (
            <li key={i} aria-label={label}>
              <span className="bar-area">
                {flagged && <span className="bar-flag">!</span>}
                <span
                  className={`bar${flagged ? ' check' : ''}`}
                  style={{ height: `${times[i] ? (fastest / times[i]) * 100 : 0}%` }}
                />
              </span>
              <span className="bar-label">Set {i + 1}</span>
            </li>
          )
        })}
      </ol>
    </section>
  )
}

/** @param {WorkoutExercise} ex */
function setsDone(ex) {
  if (!ex.sets.length) return 'Not started'
  return `${ex.sets.length >= ex.targetSets ? '✓ ' : ''}${ex.sets.length}/${ex.targetSets} sets`
}

/** @param {{ exercises: WorkoutExercise[] }} props */
export function WorkoutReport({ exercises }) {
  const done = exercises.filter((ex) => ex.sets.length > 0) // started: counts towards totals and charts
  const completed = exercises.filter((ex) => ex.sets.length >= ex.targetSets)
  const sets = done.flatMap((ex) => ex.sets)
  const reps = sets.reduce((n, s) => n + s.reps, 0)
  const flags = done.reduce((n, ex) => n + flagsOf(ex), 0)
  const effort = usualEffort(sets.map((s) => s.effort))
  const [picked, setPicked] = useState(/** @type {string | null} */ (null))
  // Until one is picked, the exercise worth a closer look: the most form flags, else the first one done.
  // Picked by machine and movement, so the 2-in-1's row and pulldown are told apart.
  const focus = done.find((ex) => exerciseKey(ex) === picked) ?? done.reduce((a, b) => (flagsOf(b) > flagsOf(a) ? b : a), done[0])
  const nextPlate = focus && suggestedPlate(focus)

  return (
    <>
      <section className="report-exercises-block">
        <div className="report-section-heading">
          <div>
            <span className="screen-kicker">Workout breakdown</span>
            <h2>Exercises</h2>
          </div>
          <span>{completed.length}/{exercises.length} completed</span>
        </div>
        <ul className="card summary-exercises">
          {exercises.map((ex, index) => (
            <li key={exerciseKey(ex)}>
              <button
                className={`summary-row${ex === focus ? ' selected' : ''}`}
                disabled={!ex.sets.length}
                aria-pressed={ex === focus}
                onClick={() => setPicked(exerciseKey(ex))}
              >
                <span className="summary-exercise-index" aria-hidden="true">{index + 1}</span>
                <span className="summary-exercise-name">
                  <strong>{ex.name}</strong>
                  {(ex.swapped || ex.swappedFrom) && <span className="meta">Swapped</span>}
                </span>
                <strong className={ex.sets.length >= ex.targetSets ? 'summary-set-status complete' : 'summary-set-status not-done'}>{setsDone(ex)}</strong>
              </button>
            </li>
          ))}
        </ul>
      </section>
      {done.length > 1 && <p className="meta">Tap an exercise to see its rep speed.</p>}

      <div className="summary-tiles">
        <div className="summary-metric reps-metric">
          <span className="summary-metric-icon" aria-hidden="true">↗</span>
          <strong>{reps}</strong>
          <span>{reps === 1 ? 'rep' : 'reps'}</span>
        </div>
        <div className="summary-metric effort-metric">
          <span className="summary-metric-icon" aria-hidden="true">◒</span>
          <strong>{effort ?? '–'}</strong>
          <span>average effort</span>
        </div>
        <div className={`summary-metric form-metric${flags ? ' check' : ''}`}>
          <span className="summary-metric-icon" aria-hidden="true">{flags ? '!' : '✓'}</span>
          <strong>{flags ? `! ${flags}` : '✓ 0'}</strong>
          <span>form flags</span>
        </div>
      </div>

      {focus && <SpeedChart ex={focus} />}

      {focus && nextPlate !== undefined && (
        <div className="next-time">
          <span>Next time on {focus.name.toLowerCase()}</span>
          <strong>
            Plate {nextPlate} ({plateKg(focus.machine, nextPlate)} kg)
          </strong>
        </div>
      )}
    </>
  )
}

// Reached only by Finish workout (which asks first) or by logging every set, so there is no Resume.
export default function WorkoutSummary() {
  // Saved to Logs as soon as the summary opens, so Home, Logs and Profile in the bottom bar never
  // lose the workout.
  const [{ exercises }] = useState(() => {
    archiveWorkout()
    return getSummaryWorkout()
  })
  const allDone = exercises.every((ex) => ex.sets.length >= ex.targetSets)

  return (
    <>
      <header className="summary-hero">
        <span className="screen-kicker">{allDone ? 'Session complete' : 'Session summary'}</span>
        <div className="summary-hero-row">
          <div>
            <h1>Today's workout</h1>
            <p>Your movement, effort and next progression.</p>
          </div>
          {allDone && <span aria-hidden="true">✓</span>}
        </div>
      </header>
      <WorkoutReport exercises={exercises} />

      <div className="summary-privacy">
        <span>
          <span aria-hidden="true">🔒</span> Saved on this phone only
        </span>
        <a href="#/profile">Sharing: {getSettings().shareWorkouts ? 'on' : 'off'}</a>
      </div>

      <div className="summary-actions">
        <BigButton to="/plan" onClick={finishWorkout}>
          Done
        </BigButton>
      </div>
    </>
  )
}
