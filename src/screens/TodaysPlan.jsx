import { useRef, useState } from 'react'
import BigButton from '../components/BigButton.jsx'
import FinishWorkout from '../components/FinishWorkout.jsx'
import MachineTakenSheet from '../components/MachineTakenSheet.jsx'
import PlanRow from '../components/PlanRow.jsx'
import { useReorder } from '../components/useReorder.js'
import { MACHINES, chooseMachine } from '../data/machines.js'
import { GYMS, getSettings, saveSettings } from '../data/settings.js'
import {
  doLater,
  exerciseKey,
  exerciseName,
  getPlan,
  getWorkout,
  sameExercise,
  savePlan,
  startPlate,
  swapInPlan,
  undoSwap,
  workoutDone,
} from '../data/workout.js'
import { useAppBack } from '../navigation/useAppBack.js'
import '../styles/plan.css'

/** @typedef {import('../data/workout.js').PlanEntry} PlanEntry */

// Screen 4. Today's exercises in order, with the one up next highlighted. Tap an exercise to open
// its machine setup; hold an exercise or drag ≡ (or use the arrow keys on it) to reorder.

const today = new Intl.DateTimeFormat('en-SG', { weekday: 'short', day: 'numeric', month: 'short' })

/** Move one item in a list. @template T @param {T[]} list @param {number} from @param {number} to */
function moved(list, from, to) {
  const next = [...list]
  next.splice(to, 0, ...next.splice(from, 1))
  return next
}

/** @param {PlanEntry} entry */
function openMachineSetup(entry) {
  chooseMachine(entry.machine, entry.mode ?? null)
  location.hash = '#/setup'
}

function openSummary() {
  location.hash = '#/summary'
}

export default function TodaysPlan({ covered = false }) {
  const [plan, setPlan] = useState(getPlan)
  const [gym, setGym] = useState(() => getSettings().gym)
  const [manual, setManual] = useState(() => getSettings().camera === 'manual') // log by hand, no scan or tracking
  const [date] = useState(() => today.format(Date.now()).replace(',', '')) // "Thu 8 Oct"
  const [adding, setAdding] = useState(false)
  const [taken, setTaken] = useState(/** @type {number | null} */ (null)) // row whose machine is taken (4a)
  const [announce, setAnnounce] = useState('')
  const planRef = useRef(plan) // the latest plan, for drags that move faster than the screen updates

  const { cueOutput, heartRate } = getSettings()
  const workout = getWorkout()
  const upNextEx = workout.exercises[workout.current]
  const anyLogged = workout.exercises.some((ex) => ex.sets.length > 0)
  // Plates and kg come from the gym's machine list (machines.js); other gyms scan the machine first.
  const hasMachines = GYMS.find((g) => g.id === gym)?.hasMachines

  useAppBack(adding && !covered, () => setAdding(false))

  /** @param {PlanEntry[]} next */
  const update = (next) => {
    planRef.current = next
    setPlan(next)
    savePlan(next)
  }

  // An exercise with a set logged keeps its place: it can't be dragged, and nothing moves past it.
  /** @param {PlanEntry} entry */
  const started = (entry) => getWorkout().exercises.some((ex) => sameExercise(ex, entry) && ex.sets.length > 0)

  /** @param {number} from @param {number} to */
  const canMove = (from, to) => {
    const current = planRef.current
    if (to < 0 || to >= current.length || to === from) return false
    return !current.slice(Math.min(from, to), Math.max(from, to) + 1).some(started)
  }

  /** @param {number} from @param {number} to */
  const move = (from, to) => {
    if (!canMove(from, to)) return false
    const current = planRef.current
    const moving = current[from]
    update(moved(current, from, to))
    setAnnounce(`${exerciseName(moving.machine, moving.mode)} moved to position ${to + 1}`)
    return true
  }

  const { list, draggingKey, startDrag, startHold, justDragged } = useReorder(plan, move)

  // Removing the last exercise with sets left finishes the workout, like logging its last set does.
  /** @param {number} i */
  const remove = (i) => {
    update(plan.filter((_, j) => j !== i))
    if (workoutDone() && getWorkout().exercises.some((ex) => ex.sets.length > 0)) openSummary()
  }

  const notInPlan = MACHINES.filter((m) => !plan.some((p) => p.machine === m.id))

  return (
    <>
      <section className="plan-hero" aria-labelledby="plan-title">
        <img className="plan-hero-art" src="./setsense-athlete.webp" alt="" />
        <span className="plan-eyebrow">Your workout</span>
        <div className="plan-title-row">
          <h1 id="plan-title">Today's plan</h1>
        </div>
        <div className="plan-meta">
          {/* A clear chip over a real <select>, so the phone's own picker opens. */}
          <label className="gym-chip">
            {GYMS.find((g) => g.id === gym)?.short} ▾ Change
            <select
              aria-label="Change gym"
              value={gym}
              onChange={(e) => {
                setGym(e.target.value)
                saveSettings({ gym: e.target.value })
              }}
            >
              {GYMS.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </select>
          </label>
          <span className="plan-date">{date}</span>
        </div>
        <ul className="info-chips">
          <li>
            <span aria-hidden="true">🎧</span> Cues {cueOutput === 'earbuds' ? 'in earbuds' : 'on speaker'}
          </li>
          <li>Heart rate {heartRate ? 'on' : 'off'}</li>
        </ul>
      </section>

      {!plan.length ? (
        // Nothing to scan or log yet: say so, and open the list of machines to add.
        <section className="card plan-empty" aria-live="polite">
          <strong>No exercises yet</strong>
          <p className="meta">Add an exercise first, then scan its machine or log a set by hand.</p>
          {!adding && <BigButton onClick={() => setAdding(true)}>+ Add exercise</BigButton>}
        </section>
      ) : manual ? (
        <>
          <div className="ready-warning">
            <span className="status-dot check" aria-hidden="true">
              !
            </span>
            <p>
              <strong>Manual mode: camera off.</strong> No form or effort cues.{' '}
              <button
                className="text-link"
                onClick={() => {
                  saveSettings({ camera: 'allowed' })
                  setManual(false)
                }}
              >
                Turn camera on
              </button>
            </p>
          </div>
          <BigButton to="/log-set">+ Log a set</BigButton>
        </>
      ) : (
        <BigButton to="/scan">
          <span className="scan-icon-wrap" aria-hidden="true">
            <svg className="scan-icon" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M2 7V2h5M13 2h5v5M18 13v5h-5M7 18H2v-5M6 10h8" />
            </svg>
          </span>
          <span className="scan-button-copy">
            <small>Ready for your next set?</small>
            <strong>Scan a machine</strong>
          </span>
          <span className="scan-button-arrow" aria-hidden="true">→</span>
        </BigButton>
      )}

      {plan.length > 0 && (
        <div className="plan-heading">
          <h2>Exercises</h2>
          <span className="meta">Hold or drag ≡ to reorder</span>
        </div>
      )}
      <p className="visually-hidden" aria-live="polite">
        {announce}
      </p>
      <ol className={`plan-list${draggingKey ? ' is-dragging' : ''}`} ref={list}>
        {/* Keyed by machine and movement, so the 2-in-1's row and pulldown are separate rows. */}
        {plan.map((entry, i) => (
          <PlanRow
            key={exerciseKey(entry)}
            entry={entry}
            index={i}
            count={plan.length}
            sets={workout.exercises.find((ex) => sameExercise(ex, entry))?.sets ?? []}
            next={!!upNextEx && sameExercise(entry, upNextEx)}
            showPlates={!!hasMachines}
            dragging={draggingKey === exerciseKey(entry)}
            onDrag={startDrag}
            onHold={startHold}
            onOpen={() => !justDragged() && openMachineSetup(entry)}
            onMove={move}
            onRemove={() => remove(i)}
            onTaken={() => setTaken(i)}
            onUndoSwap={() => update(undoSwap(plan, i))}
          />
        ))}
      </ol>

      {adding && (
        <div className="card add-list">
          <strong>Add an exercise</strong>
          {notInPlan.map((m) => (
            <button
              key={m.id}
              className="add-option"
              onClick={() => {
                update([...plan, { machine: m.id, plate: startPlate(m.id), targetReps: 10, targetSets: 3 }])
                setAdding(false)
              }}
            >
              {m.name} <span className="meta">{m.group}</span>
            </button>
          ))}
          {!notInPlan.length && <p className="meta">Every machine at this gym is already in your plan.</p>}
        </div>
      )}

      <div className="plan-actions">
        {/* With an empty plan the card above has the Add button; this one is only Cancel then. */}
        {(plan.length > 0 || adding) && (
          <BigButton variant="secondary" onClick={() => setAdding(!adding)} aria-expanded={adding}>
            <span className="button-icon" aria-hidden="true">{adding ? '×' : '+'}</span>
            {adding ? 'Cancel' : 'Add exercise'}
          </BigButton>
        )}
        {manual ? (
          anyLogged && <FinishWorkout className="big-button secondary" />
        ) : plan.length > 0 && (
          <BigButton to="/log-set" variant="secondary">
            <span className="button-icon" aria-hidden="true">✎</span>
            Log by hand
          </BigButton>
        )}
      </div>

      <MachineTakenSheet
        entry={taken === null ? null : plan[taken]}
        plan={plan}
        onSwap={(machine) => {
          if (taken !== null) update(swapInPlan(plan, taken, machine))
          setTaken(null)
        }}
        onLater={() => {
          if (taken !== null) update(doLater(plan, taken))
          setTaken(null)
        }}
        onClose={() => setTaken(null)}
      />
    </>
  )
}
