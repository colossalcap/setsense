import { useState } from 'react'
import BigButton from '../components/BigButton.jsx'
import { MACHINE_ART } from '../data/machineArt.js'
import { chosenMachine, chosenMode, machineById, plateKg } from '../data/machines.js'
import { getHistory, getWorkout, startOnMachine } from '../data/workout.js'

const SETUP = {
  'pulldown-row': ['Seat: adjust until your thighs sit flat under the pad', 'Knee pad: lower it until it rests securely on your thighs', 'Bar: use a wide grip with your hands just outside the bends'],
  'lat-pulldown': ['Seat: adjust until your thighs sit flat under the pad', 'Knee pad: lower it until it holds your thighs comfortably', 'Bar: grip slightly wider than shoulder width'],
  'seated-row': ['Seat: sit tall with both feet on the supports', 'Chest pad: adjust so you can reach without leaning forward', 'Handle: keep your wrists straight and shoulders relaxed'],
  'chest-press': ['Seat: set the handles level with the middle of your chest', 'Back pad: keep your head and back supported', 'Feet: place both feet flat on the floor'],
  'pec-fly': ['Seat: set the handles level with your chest', 'Back pad: keep your back supported throughout the movement', 'Handles: start with a comfortable stretch, not behind your shoulders'],
  'shoulder-press': ['Seat: set the handles near shoulder height', 'Back pad: keep your head and back supported', 'Grip: keep your wrists straight and feet flat'],
  'leg-press': ['Seat: adjust so your knees start comfortably bent', 'Feet: place them flat and about shoulder-width apart', 'Back pad: keep your back and hips supported'],
  'leg-extension': ['Seat: line your knees up with the machine pivot', 'Ankle pad: place it just above your ankles', 'Back pad: adjust it so your back stays supported'],
  'leg-curl': ['Seat: line your knees up with the machine pivot', 'Lower pad: place it just above the back of your ankles', 'Thigh pad: lower it until your thighs stay secure'],
}

const SETUP_MARKERS = {
  'pulldown-row': [[68, 72], [57, 59], [70, 24], [32, 57]],
  'lat-pulldown': [[61, 72], [57, 58], [64, 30], [31, 57]],
  'seated-row': [[34, 66], [54, 42], [77, 42], [35, 41]],
  'chest-press': [[51, 67], [62, 41], [62, 85], [35, 60]],
  'pec-fly': [[65, 70], [55, 50], [81, 35], [34, 54]],
  'shoulder-press': [[46, 69], [64, 47], [78, 32], [28, 52]],
  'leg-press': [[77, 48], [22, 49], [78, 38], [48, 44]],
  'leg-extension': [[70, 62], [49, 77], [77, 39], [50, 48]],
  'leg-curl': [[66, 50], [33, 74], [48, 49], [44, 37]],
}

function SetupDiagram({ machine }) {
  const type = machine?.id ?? 'lat-pulldown'
  const markers = SETUP_MARKERS[type] ?? SETUP_MARKERS['lat-pulldown']

  return (
    <div className="setup-diagram" aria-label={`${machine?.name ?? 'Machine'} setup reference`}>
      <div className={`setup-photo-stage setup-photo-stage-${type}`}>
        <img className="setup-machine-photo" src={MACHINE_ART[type]} alt="" />
        {markers.map(([left, top], index) => (
          <span className="setup-photo-marker" style={{ left: `${left}%`, top: `${top}%` }} key={index} aria-hidden="true">
            {index + 1}
          </span>
        ))}
      </div>
    </div>
  )
}

export default function MachineSetup({ back = '/pick' }) {
  const [openedFrom] = useState(back)
  const workout = getWorkout()
  const current = workout.exercises[workout.current]
  const machine = chosenMachine() ?? machineById(current?.machine)
  const pickedMode = chosenMode()
  // On the 2-in-1 the row and the pulldown are separate exercises, so look them up by movement.
  // The exercise up next wins, so reopening setup shows the movement you were on.
  const onMachine = workout.exercises.filter((exercise) => exercise.machine === machine?.id)
  const plannedExercise =
    (pickedMode && onMachine.find((exercise) => (exercise.mode ?? 'pulldown') === pickedMode)) ||
    (onMachine.includes(current) ? current : onMachine[0])
  const plannedFor = (m) => onMachine.find((exercise) => (exercise.mode ?? 'pulldown') === m)
  // The 2-in-1 station is listed as "Lat pulldown / Seated row (2-in-1)" on screen 6. With nothing
  // planned it opens in row mode, the way the station is left set up; the card's switch changes it.
  const isStation = machine?.id === 'pulldown-row'
  const [mode, setMode] = useState(() => pickedMode ?? (plannedExercise ? (plannedExercise.mode ?? 'pulldown') : 'row'))
  // Last time on this machine. On the 2-in-1 each movement keeps its own last weight (issue 22).
  const past = getHistory().toReversed().flatMap((entry) => entry.exercises)
  const lastFor = (m) => past.find((ex) => ex.machine === machine?.id && (!isStation || (ex.mode ?? 'pulldown') === m))?.sets?.at(-1)
  const previousSet = lastFor(mode)
  const seed = isStation && mode === 'pulldown' ? null : machine // the seed "last time" is the row
  const lastPlate = previousSet?.plate ?? seed?.lastPlate
  const lastEffort = previousSet?.effort ?? seed?.lastEffort
  const minPlate = machine?.setupMinPlate ?? 1
  const maxPlate = machine?.setupMaxPlate ?? machine?.plates ?? 1
  const clamp = (p) => Math.min(maxPlate, Math.max(minPlate, p))
  const startFor = (m) => {
    if (!isStation) return clamp(plannedExercise?.plate ?? lastFor(m)?.plate ?? seed?.lastPlate ?? minPlate)
    const planned = plannedFor(m)
    return clamp(planned?.plate ?? lastFor(m)?.plate ?? (m === 'row' ? machine?.lastPlate : null) ?? minPlate)
  }
  const [plate, setPlate] = useState(() => startFor(mode))
  const [startPlateNo, setStartPlateNo] = useState(plate) // what Undo goes back to
  const changePlate = (p) => setPlate(clamp(p))
  const switchMode = (m) => {
    setMode(m)
    const p = isStation ? startFor(m) : plate
    setPlate(p)
    setStartPlateNo(p)
  }
  const setupKey = isStation && mode === 'row' ? 'seated-row' : machine?.id
  const steps = SETUP[setupKey] ?? SETUP['lat-pulldown']
  const limit = plate <= minPlate ? 'This is the lightest plate on this stack.' : plate >= maxPlate ? 'This is the heaviest plate on this stack.' : null

  return (
    <section className="machine-setup-screen">
      <div className="machine-screen-heading">
        <a className="premium-back-button" href={`#${openedFrom}`}>‹ <span>Back</span></a>
        <h1>Set up the machine</h1>
        <a className="machine-page-help" href="#/help" aria-label="Help">?</a>
      </div>

      <div className="setup-machine-name">
        <strong>✓ {machine?.name ?? 'Machine'}</strong>
        <a href="#/pick">Not this machine?</a>
      </div>

      {isStation && (
        <div className="setup-mode" role="group" aria-label="Set it up for">
          {[['row', 'Seated row'], ['pulldown', 'Lat pulldown']].map(([id, name]) => (
            <button key={id} className={mode === id ? 'active' : ''} onClick={() => switchMode(id)} aria-pressed={mode === id}>
              {name}
            </button>
          ))}
        </div>
      )}

      <SetupDiagram machine={isStation && mode === 'row' ? machineById('seated-row') : machine} />

      <ol className="setup-steps">
        {steps.map((step) => <li key={step}>{step}</li>)}
      </ol>

      <div className="setup-weight">
        <span className="setup-weight-number">4</span>
        <div>
          <small>Weight pin</small>
          <strong>Plate {plate} · {plateKg(machine?.id, plate)} kg</strong>
          {lastPlate ? <small>Last time plate {lastPlate}{lastEffort ? `, rated ${lastEffort}` : ''}</small> : plannedExercise && <small>Planned plate {plannedExercise.plate}</small>}
        </div>
        <button onClick={() => changePlate(plate - 1)} disabled={plate <= minPlate} aria-label="Decrease plate">−</button>
        <button onClick={() => changePlate(plate + 1)} disabled={plate >= maxPlate} aria-label="Increase plate">+</button>
      </div>

      {/* Issue 20: say what changed and offer Undo, instead of saving silently. */}
      <p className="setup-changed" role="status">
        {plate !== startPlateNo && (
          <>
            <strong>Plate changed to {plate} ({plateKg(machine?.id, plate)} kg).</strong>
            <button className="text-link" onClick={() => setPlate(startPlateNo)}>Undo</button>
          </>
        )}
      </p>
      <p className="setup-note" aria-live="polite">
        {limit ?? `Only plates on this stack (${minPlate} to ${maxPlate}).`} Tap Done to use this machine and plate for your next set.
      </p>
      <aside className="setup-phone-tip">
        <span aria-hidden="true">▣</span>
        <div>
          <strong>Next: place your phone</strong>
          <p>Set it about two metres away with your upper body in view. SetSense will check the view before you begin.</p>
        </div>
      </aside>
      <BigButton to="/ready" onClick={() => machine && startOnMachine(machine.id, plate, isStation ? mode : null)}>
        Done, place your phone
      </BigButton>
    </section>
  )
}
