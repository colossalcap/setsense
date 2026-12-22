import { useEffect, useRef, useState } from 'react'
import BigButton from '../components/BigButton.jsx'
import { byWeek, headlineProgress, totals } from '../data/logs.js'
import { getHistory } from '../data/workout.js'
import { getScrollTop, runViewTransition } from '../navigation/transition.js'
import { WorkoutReport } from './WorkoutSummary.jsx'

/** @typedef {import('../data/logs.js').Workout} Workout */

// Screen 14. Two tiles, then past workouts by week, newest first. Tapping a workout reopens its summary.

const day = new Intl.DateTimeFormat('en-SG', { weekday: 'short', day: 'numeric', month: 'short' })

/** "Today, Thu 8 Oct" or "Mon 5 Oct". @param {number} time */
function dayLabel(time) {
  const label = day.format(time).replace(',', '') // en-SG gives "Mon, 5 Oct"
  return new Date(time).toDateString() === new Date().toDateString() ? `Today, ${label}` : label
}

/** @param {number} n @param {string} word */
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`

/** @param {{ workout: Workout, onOpen: (w: Workout) => void }} props */
function Session({ workout, onOpen }) {
  const { reps, flags } = totals([workout])

  return (
    <li className="card session session-tinted">
      <button className="session-row" onClick={() => onOpen(workout)}>
        <span>
          <strong>{dayLabel(workout.finished)}</strong>
          <span className="meta">
            {plural(workout.exercises.length, 'exercise')} · {reps} reps ·{' '}
            {flags > 0 ? <span className="flag-count">! {plural(flags, 'flag')}</span> : 'no flags'}
          </span>
        </span>
        <span className="chevron" aria-hidden="true">
          ›
        </span>
      </button>
    </li>
  )
}

/** @param {{ title: string, workouts: Workout[], onOpen: (w: Workout) => void }} props */
function SessionList({ title, workouts, onOpen }) {
  if (!workouts.length) return null
  return (
    <section>
      <h2 className="section-label">{title}</h2>
      <ul className="session-list">
        {workouts.map((w) => (
          <Session key={w.finished} workout={w} onOpen={onOpen} />
        ))}
      </ul>
    </section>
  )
}

export default function Logs({ covered = false }) {
  const history = getHistory()
  const [open, setOpen] = useState(/** @type {Workout | null} */ (null))
  const listScrollRef = useRef(0)

  const openSession = (workout) => {
    listScrollRef.current = getScrollTop()
    runViewTransition('forward', () => setOpen(workout), { scrollTop: 0 })
  }

  const closeSession = () => {
    runViewTransition('back', () => setOpen(null), { scrollTop: listScrollRef.current })
  }

  useEffect(() => {
    if (!open || covered) return
    const onBack = (e) => {
      e.preventDefault()
      runViewTransition('back', () => setOpen(null), { scrollTop: listScrollRef.current })
    }
    window.addEventListener('setsense:back', onBack)
    return () => window.removeEventListener('setsense:back', onBack)
  }, [open, covered])

  if (open) {
    const minutes = Math.round((open.finished - open.started) / 60000)
    const allDone = !open.notStarted?.length && open.exercises.every((ex) => ex.sets.length >= ex.targetSets)
    return (
      <>
        <header className="workout-detail-hero">
          <button className="workout-detail-back" onClick={closeSession}>
            ‹ Back to logs
          </button>
          <span className="screen-kicker">{allDone ? 'Completed session' : 'Session'}</span>
          <div className="workout-detail-title">
            <div>
              <h1>{dayLabel(open.finished)}</h1>
              <p>{minutes} min · Saved on this phone</p>
            </div>
            {allDone && <span className="workout-complete-mark" aria-hidden="true">✓</span>}
          </div>
        </header>
        <WorkoutReport exercises={[...open.exercises, ...(open.notStarted ?? [])]} />
      </>
    )
  }

  if (!history.length) {
    return (
      <>
        <header className="logs-intro">
          <span className="screen-kicker">Training history</span>
          <h1>Logs</h1>
          <p>Every session, set and improvement in one place.</p>
        </header>
        <section className="logs-empty card">
          <span className="logs-empty-icon" aria-hidden="true">↗</span>
          <h2>Your first session starts here</h2>
          <p className="meta">Finish a workout and your progress will appear here, saved on this phone only.</p>
          <BigButton to="/plan">View today's plan</BigButton>
        </section>
      </>
    )
  }

  const weeks = byWeek(history)
  const progress = headlineProgress(history)

  return (
    <>
      <header className="logs-intro">
        <span className="screen-kicker">Training history</span>
        <h1>Logs</h1>
        <p>Every session, set and improvement in one place.</p>
      </header>
      <div className="tiles premium-metrics">
        <div className="tile premium-metric workouts-metric">
          <span className="metric-icon" aria-hidden="true">↗</span>
          <strong>{weeks.thisWeek.length}</strong>
          <span>{weeks.thisWeek.length === 1 ? 'workout' : 'workouts'} this week</span>
        </div>
        {progress && (
          <div className="tile premium-metric strength-metric">
            <span className="metric-icon" aria-hidden="true">◆</span>
            <strong>
              Plate {progress.from === progress.to ? progress.to : `${progress.from} → ${progress.to}`}
            </strong>
            <span>{progress.name.toLowerCase()}</span>
          </div>
        )}
      </div>

      <SessionList title="This week" workouts={weeks.thisWeek} onOpen={openSession} />
      <SessionList title="Last week" workouts={weeks.lastWeek} onOpen={openSession} />
      <SessionList title="Earlier" workouts={weeks.earlier} onOpen={openSession} />
    </>
  )
}
