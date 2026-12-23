import { currentExercise } from '../data/workout.js'
import { getSettings } from '../data/settings.js'
import { clock, useRestLeft } from '../tracking/rest.js'
import { useWakeLock } from '../tracking/wakeLock.js'

const timeOfDay = new Intl.DateTimeFormat('en-SG', { hour: 'numeric', minute: '2-digit' })
const dayOfWeek = new Intl.DateTimeFormat('en-SG', { weekday: 'long', day: 'numeric', month: 'long' })

// Screen 10b: what the phone shows when it's left alone during rest, drawn like the phone's own
// lock screen with a SetSense rest card on it. The screen stays on, so the countdown is visible
// without unlocking the phone, and the end beep still plays.
export default function LockScreen() {
  const ex = currentExercise()
  const left = useRestLeft() // re-renders four times a second, which keeps the clock current too
  useWakeLock()
  const now = new Date()
  const allDone = ex.sets.length >= ex.targetSets
  const restTotal = ex.restSec ?? getSettings().restSec
  const progress = Math.min(100, Math.max(0, (left / restTotal) * 100))

  return (
    <section className="lock-screen" aria-label="Lock screen">
      <div className="lock-clock">
        <svg className="lock-padlock" viewBox="0 0 24 24" aria-hidden="true">
          <rect x="5" y="10.5" width="14" height="10" rx="2.5" />
          <path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" />
        </svg>
        <p>{dayOfWeek.format(now)}</p>
        <strong>{timeOfDay.format(now).replace(/\s?[ap]m$/i, '')}</strong>
      </div>

      <div className="lock-activity">
        <div className="lock-activity-head">
          <span className="lock-app-icon" aria-hidden="true" />
          <span>SetSense</span>
          <span>{left ? 'Resting' : 'Now'}</span>
        </div>
        <div className="lock-activity-body">
          <div>
            <p>{left ? 'Rest left' : 'Rest over'}</p>
            <strong role="timer" aria-label={left ? `${clock(left)} rest left` : 'Rest over'}>
              {clock(left)}
            </strong>
          </div>
          <p>
            {allDone
              ? `${ex.name}: all ${ex.targetSets} sets done`
              : `Next: ${ex.name}, set ${ex.sets.length + 1} of ${ex.targetSets} · plate ${ex.plate}`}
          </p>
        </div>
        <span className="lock-progress" style={{ '--rest-left': `${progress}%` }} aria-hidden="true" />
      </div>

      <div className="lock-actions">
        {!left && (allDone ? (
          // Every planned set is done, so there is no "set 4 of 3" to start.
          <a className="lock-button primary" href="#/exercise-done">Finish exercise</a>
        ) : (
          <a className="lock-button primary" href="#/set">Start set {ex.sets.length + 1}</a>
        ))}
        <a className="lock-button" href="#/rest">Open SetSense</a>
        <p>Screen stays on during rest</p>
      </div>
    </section>
  )
}
