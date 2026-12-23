import { useState } from 'react'
import BigButton from '../components/BigButton.jsx'
import CueGuide from '../components/CueGuide.jsx'
import { getSettings } from '../data/settings.js'
import { skipRest } from '../data/workout.js'
import { CUES, unlockAudio } from '../tracking/cues.js'
import { useInView } from '../tracking/simulatedPose.js'
import '../styles/get-ready.css'

// Screen 8. Checks SetSense can see you before the set starts. The camera feed is never shown:
// only the stick figure and the dashed frame your upper body has to fit in.

// The cues that play during a set (rest-over plays on Rest).
const SET_CUES = [CUES.slow, CUES.short, CUES.twoLeft, CUES.done]

/** @param {{ inView: boolean }} props */
function StickFigure({ inView }) {
  return (
    <svg className="figure" viewBox="0 0 140 105" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true">
      {/* Out of view: the figure sits low, hips and legs below the frame. */}
      <g transform={inView ? 'translate(20 18)' : 'translate(20 46)'}>
        <circle cx="50" cy="22" r="6" />
        <path d="M50 28v22M50 34l-11-12M50 34l11-12M50 50l-7 16M50 50l7 16" />
      </g>
    </svg>
  )
}

export default function GetReady() {
  const settings = getSettings()
  const simulated = useInView()
  // ponytail: simulated view, tapping it flips in and out of view for testing.
  const [override, setOverride] = useState(/** @type {boolean | null} */ (null))
  const inView = override ?? simulated

  return (
    <>
      <div className="ready-heading">
        <a className="premium-back-button" href="#/setup">‹ <span>Back</span></a>
        <h1>Get ready</h1>
      </div>

      <button
        className={`camera-view ${inView ? 'good' : 'check'}`}
        onClick={() => setOverride(!inView)}
        aria-label="Camera view. Tap to switch the test between in view and out of view."
      >
        <span className="frame" />
        <StickFigure inView={inView} />
        <span className="camera-label">{inView ? '✓ Upper body in view' : 'Body partly out of view'}</span>
      </button>

      <p className="interaction-hint">Tap the camera area to test framing.</p>

      {/* One live region, so a screen reader hears each change once. */}
      <div aria-live="polite">
        {inView ? (
          <p className="visually-hidden">Upper body in view. You can start the set.</p>
        ) : (
          <div className="ready-warning">
            <span className="status-dot check" aria-hidden="true">
              !
            </span>
            <p>
              <strong>We can't see your hips and elbows.</strong> Move the phone back about one step, or tilt it down.
            </p>
          </div>
        )}
      </div>

      <ul className="info-chips">
        <li>Cues {settings.cueOutput === 'earbuds' ? 'in earbuds' : 'on speaker'}</li>
        <li>Only you, no video</li>
        <li>Heart rate {settings.heartRate ? 'on' : 'off'}</li>
      </ul>

      <section className="card ready-sounds" aria-labelledby="ready-sounds">
        <h2 id="ready-sounds">
          <span aria-hidden="true">🔈</span> Sounds you'll hear while lifting
        </h2>
        <CueGuide cues={SET_CUES} playLabel="Hear the sounds again" />
      </section>

      <div className="ready-actions">
        <BigButton to="/log-set" variant="secondary">
          Log by hand
        </BigButton>
        {/* Greyed out until SetSense can see you, so a set never starts uncounted. */}
        <BigButton to={inView ? '/set' : undefined} disabled={!inView} onClick={() => { unlockAudio(); skipRest() }}>
          Start set now
        </BigButton>
      </div>
    </>
  )
}
