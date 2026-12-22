import BigButton from '../components/BigButton.jsx'
import { currentExercise, skipRest } from '../data/workout.js'
import { clock, useRestLeft } from '../tracking/rest.js'

// Screen 10c. Movement in the frame before rest ends: start the next set only if it's you.
export default function IsThisYou() {
  const ex = currentExercise()
  const left = useRestLeft()
  const next = ex.sets.length + 1

  return (
    <section className="is-this-you-screen" aria-label="Rest">
      <div className="is-this-you-rest" aria-hidden="true">
        <strong>{ex.name} · Rest</strong>
        <span>{clock(left)}</span>
        <small>rest left</small>
      </div>

      <section className="is-this-you-sheet" role="dialog" aria-labelledby="is-this-you-title" aria-describedby="is-this-you-copy">
        <span className="is-this-you-handle" aria-hidden="true" />
        <div className="is-this-you-title-row">
          <svg className="is-this-you-person" viewBox="0 0 32 48" aria-hidden="true">
            <circle cx="16" cy="7" r="4" />
            <path d="M16 11v15m0-9L7 22m9-5 9 5M16 26 9 42m7-16 8 16" />
          </svg>
          <h1 id="is-this-you-title">Is this you starting set {next}?</h1>
        </div>
        <p id="is-this-you-copy">Someone started moving in the frame before your rest ended. Your rest timer keeps running.</p>
        <BigButton to="/set" onClick={skipRest}>Yes, start set {next}</BigButton>
        <BigButton to="/rest" variant="secondary">No, that's someone else</BigButton>
        <p className="is-this-you-privacy">Other people's movement is never added to your log.</p>
      </section>
    </section>
  )
}
