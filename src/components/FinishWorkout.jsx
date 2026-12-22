import { useRef, useState } from 'react'
import BigButton from './BigButton.jsx'
import { finishWorkout, getWorkout } from '../data/workout.js'

// The one way out of a workout, in the same place on every workout screen (5 to 12).
// It asks first and says what isn't done, so a stray tap can't end the workout.
function whatsLeft() {
  const { exercises } = getWorkout()
  if (!exercises.some((ex) => ex.sets.length > 0)) return { started: false, text: "You haven't done any sets yet." }
  const notDone = exercises.filter((ex) => ex.sets.length < ex.targetSets)
  const text = notDone.length
    ? `Not done yet: ${notDone.map((ex) => (ex.sets.length ? `${ex.name}, ${ex.sets.length}/${ex.targetSets} sets` : `${ex.name}, not started`)).join('; ')}.`
    : 'Every exercise is done.'
  return { started: true, text }
}

// className: the top bar's pill by default. Exercise done (12) and manual Today's plan (4) reuse this
// with their own look, so every "Finish workout" asks the same question first.
/** @param {{ className?: string }} props */
export default function FinishWorkout({ className = 'finish-link' }) {
  const dialog = useRef(null)
  const [left, setLeft] = useState(null)

  const open = () => {
    setLeft(whatsLeft())
    dialog.current.showModal()
  }
  const close = () => dialog.current.close()

  return (
    <>
      <button className={className} onClick={open}>
        Finish workout
      </button>
      {/* Tapping the dimmed area outside the card closes it, like Keep going. */}
      <dialog ref={dialog} className="sheet" aria-labelledby="finish-title" onClick={(e) => e.target === dialog.current && close()}>
        {left && (
          <div className="sheet-body">
            <h2 id="finish-title">Finish workout?</h2>
            <p className="meta">{left.text}</p>
            {left.started ? (
              <BigButton to="/summary" onClick={close}>
                Finish workout
              </BigButton>
            ) : (
              <BigButton
                to="/plan"
                onClick={() => {
                  finishWorkout()
                  close()
                }}
              >
                Finish workout
              </BigButton>
            )}
            <BigButton variant="secondary" onClick={close}>
              Keep going
            </BigButton>
          </div>
        )}
      </dialog>
    </>
  )
}
