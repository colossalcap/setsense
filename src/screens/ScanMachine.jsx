import { useEffect, useState } from 'react'
import BigButton from '../components/BigButton.jsx'
import StatusChip from '../components/StatusChip.jsx'
import { chooseMachine, machineById } from '../data/machines.js'
import { currentExercise } from '../data/workout.js'
import { runViewTransition } from '../navigation/transition.js'

// After this long without a match, say so and make the list the main button.
const FALLBACK_MS = 5000

// ponytail: simulated scan, no camera or text reading. It always fails after 5 s, so the error
// state can be tried; tapping the view stands in for a good scan.
export default function ScanMachine({ covered = false }) {
  const [found, setFound] = useState(null)
  const [failed, setFailed] = useState(false)
  const [light, setLight] = useState(false)

  useEffect(() => {
    if (found) return
    const timer = setTimeout(() => setFailed(true), FALLBACK_MS)
    return () => clearTimeout(timer)
  }, [found])

  useEffect(() => {
    if (!found || covered) return
    const onBack = (e) => {
      e.preventDefault()
      runViewTransition(
        'back',
        () => {
          setFound(null)
          setFailed(false)
        },
        { scrollTop: 0 },
      )
    }
    window.addEventListener('setsense:back', onBack)
    return () => window.removeEventListener('setsense:back', onBack)
  }, [found, covered])

  const scanAgain = () => {
    runViewTransition(
      'back',
      () => {
        setFound(null)
        setFailed(false)
      },
      { scrollTop: 0 },
    )
  }

  if (found) {
    return (
      <>
        <h1>Scan machine</h1>
        <StatusChip status="good">Found: {found.name}</StatusChip>
        <p className="meta">{found.group}</p>
        <BigButton to="/setup" onClick={() => chooseMachine(found.id)}>
          Set up {found.name}
        </BigButton>
        <BigButton variant="secondary" onClick={scanAgain}>
          Not this one, scan again
        </BigButton>
        <BigButton to="/pick" variant="secondary">
          Pick from list
        </BigButton>
      </>
    )
  }

  return (
    <>
      <h1>Scan machine</h1>
      <p className="meta">Point the camera at the name plate on the machine. Hold the phone about an arm's length away.</p>
      <button
        className={`viewfinder${light ? ' lit' : ''}`}
        onClick={() => runViewTransition('forward', () => setFound(machineById(currentExercise()?.machine)), { scrollTop: 0 })}
        aria-label="Camera view. Tap to test a successful scan."
      >
        <span className="viewfinder-box" />
      </button>
      <p className="interaction-hint">Tap the camera area to simulate recognition.</p>
      {failed ? (
        <>
          <StatusChip status="check">Can't detect machine</StatusChip>
          <p className="meta" role="status">Turn on the light or pick from list.</p>
        </>
      ) : (
        <p className="cue" aria-live="polite">Looking for a name plate…</p>
      )}
      <BigButton variant={light ? 'secondary torch-on' : 'secondary'} onClick={() => setLight(!light)} aria-pressed={light}>
        🔦 Light: {light ? 'on' : 'off'}
      </BigButton>
      <BigButton to="/pick" variant={failed ? 'primary' : 'secondary'}>
        Pick from list
      </BigButton>
      {!failed && <p className="meta">No name plate? Pick from the list instead.</p>}
    </>
  )
}
