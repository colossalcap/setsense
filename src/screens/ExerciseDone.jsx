import { useState } from 'react'
import BigButton from '../components/BigButton.jsx'
import FinishWorkout from '../components/FinishWorkout.jsx'
import { plateKg } from '../data/machines.js'
import { getWorkout, nextUnfinished, plateLine, startNextExercise, suggestedPlate, swapUpNext } from '../data/workout.js'
import '../styles/exercise-done.css'

// Screen 12. The exercise just finished, its sets, the plate to try next time, and what's up next.

export default function ExerciseDone() {
  const [workout, setWorkout] = useState(getWorkout)
  const ex = workout.exercises[workout.current]
  const nextIndex = nextUnfinished(workout)
  const next = workout.exercises[nextIndex]
  const plate = suggestedPlate(ex)

  // Machine taken: do the exercise after it first. Only offered when there is one.
  const canSwap = Boolean(next) && nextUnfinished(workout, nextIndex) >= 0
  const swap = () => {
    swapUpNext()
    setWorkout(getWorkout())
  }

  return (
    <>
      <p className="context-strip">
        Exercise {workout.current + 1} of {workout.exercises.length} done
      </p>

      <div className="done-heading">
        <span className="done-tick" aria-hidden="true">
          ✓
        </span>
        <div>
          <h1>{ex.name} done</h1>
          <p className="meta">
            {ex.sets.length} of {ex.targetSets} sets saved
          </p>
        </div>
      </div>

      <ol className="card done-sets">
        {ex.sets.map((s, i) => (
          <li key={i}>
            <strong>Set {i + 1}</strong>
            <span>
              {s.reps} reps · Plate {s.plate}
            </span>
            <span>{s.effort}</span>
          </li>
        ))}
      </ol>

      <p>
        <strong>Next time:</strong> {plate > ex.plate ? 'try' : 'stay on'} plate {plate} ({plateKg(ex.machine, plate)} kg)
      </p>

      {next ? (
        <section className="up-next-card" aria-labelledby="up-next-name">
          <span className="meta">Up next</span>
          <h2 id="up-next-name">{next.name}</h2>
          <p className="meta">
            {next.targetSets} sets · {plateLine(next)}
          </p>
          <BigButton to="/scan" onClick={startNextExercise}>
            Scan next machine
          </BigButton>
          {canSwap && (
            <button className="big-button swap-button" onClick={swap}>
              Machine taken? Swap
            </button>
          )}
        </section>
      ) : (
        // Last in the list does not mean everything is done: earlier exercises may not be started.
        <FinishWorkout className="big-button primary" />
      )}

      {/* Exercises are still left, so this asks first, like the top bar's Finish workout. */}
      {next && <FinishWorkout className="done-finish" />}
    </>
  )
}
