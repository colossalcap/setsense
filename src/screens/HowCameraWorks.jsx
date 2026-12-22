import { useRef, useState } from 'react'
import BigButton from '../components/BigButton.jsx'
import StatusChip from '../components/StatusChip.jsx'
import StepHeader from '../components/StepHeader.jsx'
import { getSettings, saveSettings } from '../data/settings.js'

// What the user sees on screen 9: a stick figure, never the video.
export function StickFigure() {
  return (
    <svg viewBox="0 0 40 50" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true">
      <circle cx="20" cy="8" r="5" />
      <path d="M20 13v17M20 18l-9 7M20 18l9 7M20 30l-7 14M20 30l7 14" />
    </svg>
  )
}

// ponytail: the UI prototype opens no real camera, "Allow camera" is only a saved choice.
// Real pose tracking would ask for permission here.
export default function HowCameraWorks() {
  const [allowed, setAllowed] = useState(() => getSettings().camera === 'allowed')
  const popup = useRef(/** @type {HTMLDialogElement | null} */ (null))

  const allow = () => {
    popup.current?.close()
    saveSettings({ camera: 'allowed' })
    setAllowed(true)
  }

  return (
    <>
      <StepHeader step={2} back="/" />
      <h1>How the camera works</h1>
      <div className={`camera-frame${allowed ? ' live' : ''}`}>
        <StickFigure />
        <span>{allowed ? 'This is you, live' : 'You'}</span>
      </div>

      {allowed ? (
        <>
          <StatusChip status="good">No video is recorded or saved</StatusChip>
          <p className="meta">This stick figure is all SetSense ever shows. Only the person in the middle of the frame is tracked.</p>
          <BigButton to="/audio">Continue</BigButton>
        </>
      ) : (
        <>
          <ul className="promise-list">
            <li>You appear only as a stick figure. No video is recorded or saved.</li>
            <li>Only the person in the middle of the frame is tracked.</li>
            <li>SetSense counts reps and gives cues, but it can't catch a weight. Lift what you can control.</li>
          </ul>
          <BigButton onClick={allow}>Allow camera</BigButton>
          <BigButton variant="secondary" onClick={() => popup.current?.showModal()}>
            Not now, I'll log by hand
          </BigButton>
        </>
      )}

      <dialog ref={popup} className="sheet" aria-labelledby="by-hand-title">
        <div className="sheet-body">
          <h2 id="by-hand-title">Log by hand instead?</h2>
          <p className="meta">Without the camera, SetSense can't count reps or check your form, and there are no effort or form cues.</p>
          <BigButton onClick={allow}>Allow camera</BigButton>
          <BigButton to="/audio" variant="secondary" onClick={() => saveSettings({ camera: 'manual' })}>
            Log by hand anyway
          </BigButton>
        </div>
      </dialog>
    </>
  )
}
