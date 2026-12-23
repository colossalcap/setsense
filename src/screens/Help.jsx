import { useEffect, useState } from 'react'
import BigButton from '../components/BigButton.jsx'
import CueGuide from '../components/CueGuide.jsx'
import { StickFigure } from './HowCameraWorks.jsx'
import { CUES } from '../tracking/cues.js'
import { runViewTransition, setScrollTop } from '../navigation/transition.js'

// Screen 16. Opened from the "?" on any screen or from Profile, so Back and Close return to where you were.
// The cue list comes from CUES, so it always matches the sounds the app really plays.

// Help opens at the section for the screen it came from.
const SECTION_FOR = {
  '/scan': 'help-tips',
  '/ready': 'help-phone',
  '/set': 'help-cues',
  '/rest': 'help-decides',
  '/edit-set': 'help-tips',
}

// Phone at your side, about 2 m from you.
function PhonePlacement() {
  return (
    <svg className="placement" viewBox="0 0 56 32" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <rect x="2" y="4" width="14" height="24" rx="2" />
      <circle cx="9" cy="16" r="2.5" />
      <path d="M16 16h32" strokeDasharray="2 3" />
      <circle cx="51" cy="16" r="3" />
    </svg>
  )
}

// back: the screen Help was opened from (App), so closing it never drops you out of a workout.
/** @param {{ back: string }} props */
export default function Help({ back }) {
  const close = () => (location.hash = `#${back}`)
  const [showCard, setShowCard] = useState(false)

  useEffect(() => {
    const section = document.getElementById(SECTION_FOR[back])
    if (section) section.scrollIntoView()
    else setScrollTop(0)
  }, [back])

  useEffect(() => {
    if (!showCard) return
    const onBack = (e) => {
      e.preventDefault()
      runViewTransition('back', () => setShowCard(false))
    }
    window.addEventListener('setsense:back', onBack)
    return () => window.removeEventListener('setsense:back', onBack)
  }, [showCard])

  // Full screen and large, to hold up for people nearby.
  if (showCard) {
    return (
      <div className="no-video-card">
        <h1>No video recorded</h1>
        <div className="camera-frame">
          <StickFigure />
          <span>You</span>
        </div>
        <p>Nothing is filmed or saved, and other people are not tracked.</p>
        <BigButton onClick={() => runViewTransition('back', () => setShowCard(false))}>Done</BigButton>
      </div>
    )
  }

  return (
    <>
      <div className="help-header">
        <button className="premium-back-button back-link" onClick={close}>
          ‹ <span>Back</span>
        </button>
        <h1>Help</h1>
      </div>

      <section className="card help-card" aria-labelledby="help-cues">
        <h2 id="help-cues">What the cues mean</h2>
        <CueGuide cues={Object.values(CUES)} playLabel="Play the sounds" />
      </section>

      <section className="card help-card" aria-labelledby="help-tips">
        <h2 id="help-tips">If something goes wrong</h2>
        <p><strong>Reps counted wrong:</strong> tap Edit on the rest screen and fix the count.</p>
        <p><strong>Camera can't see me:</strong> move the phone back about one step, or tilt it down.</p>
        <p><strong>Can't detect machine:</strong> turn on the light, or pick it from the list.</p>
      </section>

      <section className="card help-card" aria-labelledby="help-decides">
        <h2 id="help-decides">How SetSense decides</h2>
        <p><strong>Rest:</strong> your default rest from Profile. Use − 30 s and + 30 s to change it.</p>
        <p><strong>Next plate:</strong> up one plate when every set hit its target and none felt Hard.</p>
      </section>

      <section className="card help-card" aria-labelledby="help-phone">
        <h2 id="help-phone">Placing your phone</h2>
        <div className="icon-row">
          <PhonePlacement />
          <p>At your side, about 2 m away, facing a wall. Keep your upper body in the frame.</p>
        </div>
      </section>

      <section className="card help-card" aria-labelledby="help-symbols">
        <h2 id="help-symbols">Colours and symbols</h2>
        <div className="icon-row">
          <span className="status-dot good" aria-hidden="true">
            ✓
          </span>
          <p>Green with a tick: all good</p>
        </div>
        <div className="icon-row">
          <span className="status-dot check" aria-hidden="true">
            !
          </span>
          <p>Orange with ! and dashed lines: check this</p>
        </div>
      </section>

      <section className="card help-card no-video" aria-labelledby="help-no-video">
        <h2 id="help-no-video">No video recorded</h2>
        <p>SetSense only sees a stick figure. Nothing is filmed or saved.</p>
        <BigButton variant="secondary" onClick={() => runViewTransition('forward', () => setShowCard(true), { scrollTop: 0 })}>
          Show others
        </BigButton>
      </section>

      <section className="card help-card" aria-labelledby="help-data">
        <h2 id="help-data">Your data</h2>
        <p>
          You appear only as a stick figure. Video is never saved, and your log stays on this phone unless you turn on
          sharing.
        </p>
      </section>

      <button className="big-button secondary close-help" onClick={close}>
        Close help
      </button>
    </>
  )
}
