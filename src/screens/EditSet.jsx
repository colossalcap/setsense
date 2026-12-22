import { useState } from 'react'
import BigButton from '../components/BigButton.jsx'
import { machineById, plateKg } from '../data/machines.js'
import { deleteSet, exerciseKey, getWorkout, goToExercise, isDone, moveOnIfDone, saveSet, skipRest, skipSet, updateSet, workoutDone } from '../data/workout.js'

const EFFORTS = ['Easy', 'About right', 'Hard']

// A new set starts on the plate of the last set logged today on that exercise, else the planned plate.
/** @param {{ sets: { plate: number }[], plate: number }} x */
const lastPlate = (x) => x.sets.at(-1)?.plate ?? x.plate

// − value + with big tap targets, for fixing a miscount without typing.
function Stepper({ label, value, displayValue = value, min, max, onChange, children }) {
  return (
    <div className="edit-stepper-card">
      <div>
        <small>{label}</small>
        <output aria-live="polite">{displayValue}</output>
        {children}
      </div>
      <div className="edit-stepper-buttons">
        <BigButton variant="secondary" onClick={() => onChange(value - 1)} disabled={value <= min} aria-label={`${label} down`}>
          −
        </BigButton>
        <BigButton variant="secondary" onClick={() => onChange(value + 1)} disabled={value >= max} aria-label={`${label} up`}>
          +
        </BigButton>
      </div>
    </div>
  )
}

// Logging a set by hand (no camera): the same form, starting at the target. Nothing is saved
// until Save, so Back returns to where it was opened without adding a set.
// Kept from the first render: App's back becomes this screen after Help is opened and closed.
/** @param {{ back: string }} props */
export function LogSet({ back }) {
  const [openedFrom] = useState(back)
  return <EditSet back={openedFrom} isNew />
}

// Edits the set just saved (the one shown on Rest), or with isNew, logs a new one.
/** @param {{ back?: string, isNew?: boolean }} props */
export default function EditSet({ back = '/rest', isNew = false }) {
  const [workout] = useState(getWorkout)
  // Log by hand opens on the exercise up next, or the first with sets left if that one is done.
  const [pick, setPick] = useState(() => {
    const open = workout.exercises.findIndex((x) => !isDone(x))
    return isNew && isDone(workout.exercises[workout.current]) && open >= 0 ? open : workout.current
  })
  const ex = workout.exercises[pick]
  const i = isNew ? ex.sets.length : ex.sets.length - 1
  const [reps, setReps] = useState(isNew ? ex.targetReps : (ex.sets[i]?.reps ?? 0))
  const [plate, setPlate] = useState(ex.sets[i]?.plate ?? lastPlate(ex))
  const [effort, setEffort] = useState(ex.sets[i]?.effort ?? 'About right')

  if (i < 0) {
    return (
      <>
        <h1>Edit a set</h1>
        <p className="meta">No sets saved yet.</p>
        <BigButton to="/rest">Back to rest</BigButton>
      </>
    )
  }

  // The last set of the whole workout, logged or skipped: straight to the Workout summary (13).
  /** @param {import('react').MouseEvent} e */
  const finishIfDone = (e) => {
    if (!workoutDone()) return
    e.preventDefault()
    skipRest()
    location.hash = '#/summary'
  }

  // From Today's plan a hand-logged set goes back there, with no rest timer that was never started.
  /** @param {import('react').MouseEvent} e */
  const saveNew = (e) => {
    goToExercise(pick)
    saveSet({ reps, plate, effort, repMs: [], flags: [] })
    if (back === '/plan') {
      skipRest()
      moveOnIfDone() // the last set of an exercise: up next on Today's plan is the next one
    }
    finishIfDone(e)
  }

  // Not every planned set has to happen: skipping one isn't logged, it only lets the list move on.
  /** @param {import('react').MouseEvent} e */
  const skipNew = (e) => {
    goToExercise(pick)
    skipSet()
    finishIfDone(e)
  }

  // The same plates as the setup card (7) offers for this stack (Table E4: only plates on this stack).
  const stack = machineById(ex.machine)
  const minPlate = stack?.setupMinPlate ?? 1
  const maxPlate = stack?.setupMaxPlate ?? stack?.plates ?? 30

  /** @param {number} next */
  const choose = (next) => {
    setPick(next)
    setReps(workout.exercises[next].targetReps)
    setPlate(lastPlate(workout.exercises[next]))
  }

  return (
    <section className="edit-set-screen">
      <div className="evaluation-header edit-set-header">
        <a className="premium-back-button" href={isNew ? `#${back}` : '#/rest'}>‹ <span>Back</span></a>
        <strong>{isNew ? 'Log' : 'Edit'} set {i + 1 + (isNew ? (ex.skipped ?? 0) : 0)}</strong>
        <a className="evaluation-help" href="#/help" aria-label="Help">?</a>
      </div>
      {isNew ? (
        <label className="log-exercise">
          <span>Exercise</span>
          <select value={pick} onChange={(e) => choose(Number(e.target.value))}>
            {workout.exercises.map((x, n) => (
              <option key={exerciseKey(x)} value={n}>{x.name}</option>
            ))}
          </select>
        </label>
      ) : (
        <p className="edit-set-meta">{ex.name} · Today</p>
      )}
      <Stepper label="Reps" value={reps} min={1} max={99} onChange={setReps} />
      <Stepper label="Weight" value={plate} displayValue={`Plate ${plate}`} min={minPlate} max={maxPlate} onChange={setPlate}>
        <small>{plateKg(ex.machine, plate)} kg</small>
        {/* Issue 28: say why − or + stopped working. */}
        {(plate <= minPlate || plate >= maxPlate) && <small>{plate <= minPlate ? 'This is the lightest plate on this stack.' : 'This is the heaviest plate on this stack.'}</small>}
      </Stepper>

      <fieldset className="edit-effort">
        <legend>How hard was it?</legend>
        {EFFORTS.map((name) => (
          <label key={name} className={effort === name ? 'active' : ''}>
            <input type="radio" name="edit-effort" value={name} checked={effort === name} onChange={() => setEffort(name)} />
            {name}
          </label>
        ))}
      </fieldset>
      {!isNew && <p className="meta">Speed and form flags come from the camera and stay with this set.</p>}

      <div className="edit-set-actions">
        {isNew ? (
          <>
            <BigButton to={back === '/plan' ? '/plan' : '/rest'} onClick={saveNew}>Save set</BigButton>
            {!isDone(ex) && <BigButton to={back} variant="secondary" onClick={skipNew}>Skip this set</BigButton>}
          </>
        ) : (
          <>
            <BigButton to="/rest" onClick={() => updateSet(i, { reps, plate, effort })}>Save changes</BigButton>
            <BigButton to="/rest" variant="secondary danger" onClick={() => deleteSet(i)}>Delete this set</BigButton>
            <small>You can undo a delete for 15 seconds.</small>
          </>
        )}
      </div>
    </section>
  )
}
