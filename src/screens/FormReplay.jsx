import { useEffect, useState } from 'react'
import BigButton from '../components/BigButton.jsx'
import RepBadge from '../components/RepBadge.jsx'
import ReplayFigure from '../components/ReplayFigure.jsx'
import StatusChip from '../components/StatusChip.jsx'
import { currentExercise } from '../data/workout.js'
import { FLAG_LABEL, angleAt, deepestAt, explain, latestReplay, moveOf } from '../tracking/replay.js'
import '../styles/replay.css'

const HOLD_MS = 900 // pause on the last pose before the replay loops

const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches
const secs = (ms) => `${(ms / 1000).toFixed(1)} s`

// Replay clock in ms. Loops every `loopMs`. Stopped, it stays where it was.
function useReplayClock(loopMs, playing, speed, start) {
  const [t, setT] = useState(start)
  useEffect(() => {
    if (!playing) return
    let last = performance.now()
    let id
    const tick = (now) => {
      setT((prev) => (prev + (now - last) * speed) % loopMs)
      last = now
      id = requestAnimationFrame(tick)
    }
    id = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(id)
  }, [loopMs, playing, speed])
  return t
}

export default function FormReplay() {
  const [ex] = useState(currentExercise)
  const done = ex?.sets.length ?? 0
  // Show the set just done, or the last set before it that had a rep to check.
  const found = latestReplay(ex)

  return (
    <>
      <p className="screen-no">
        {ex?.name}
        {found && ` · Set ${found.setNo}`}
      </p>
      <h1>Stick-figure replay</h1>
      <p className="meta">Made from your movement points, not video.</p>
      {found && !found.latest && (
        <StatusChip status="good">
          Set {done} looked steady, so this is set {found.setNo}
        </StatusChip>
      )}
      {found ? (
        <Replay replay={found.replay} moveKey={moveOf(ex)} />
      ) : (
        <div className="card">
          <strong>{done > 0 ? 'No reps to check yet' : 'No sets done yet'}</strong>
          <p className="meta">
            {done > 0 ? 'Every rep so far looked steady. ' : ''}A rep gets flagged when it is clearly slower or shorter
            than your first reps. When that happens, you can replay it here.
          </p>
        </div>
      )}
      <StatusChip status="good">No video recorded</StatusChip>
      {/* ponytail: once Lennon's rest countdown is in, say here that it keeps running while you watch. */}
      <BigButton to="/rest">Got it, back to rest</BigButton>
    </>
  )
}

function Replay({ replay, moveKey }) {
  const { worst, good, others, stepMs } = replay
  const loopMs = Math.max(worst.ms, good?.ms ?? 0) + HOLD_MS
  const [playing, setPlaying] = useState(() => !reducedMotion())
  const [slow, setSlow] = useState(false)
  // With reduced motion, start on the deepest point of the rep to check instead of moving.
  const t = useReplayClock(loopMs, playing, slow ? 0.5 : 1, deepestAt(worst, stepMs))
  const { sentence, tip } = explain(replay, moveKey)

  return (
    <>
      <div className="card replay-card">
        <ReplayFigure
          move={moveKey}
          angle={angleAt(worst, stepMs, t)}
          goodAngle={good ? angleAt(good, stepMs, t) : null}
          goodDeepest={good && worst.flag === 'short' ? Math.min(...good.angles) : null}
          flagged={Boolean(worst.flag)}
          label={`Stick figure of rep ${worst.n}${good ? ` moving over a dashed figure of rep ${good.n}` : ''}`}
        />
        <ul className="replay-legend">
          <li>
            <span className={`swatch ${worst.flag ? 'check' : 'clean'}`} aria-hidden="true" />
            <RepBadge n={worst.n} flag={worst.flag} />
          </li>
          {good && (
            <li>
              <span className="swatch good" aria-hidden="true" />
              <span>Good rep (rep {good.n}), dashed</span>
            </li>
          )}
          {worst.flag === 'short' && good && (
            <li>
              <span className="swatch depth" aria-hidden="true" />
              <span>How far your good rep went</span>
            </li>
          )}
        </ul>

        {/* Each rep fills its bar in real time, so a slow rep visibly finishes last. */}
        <div className="replay-times" aria-hidden="true">
          <p className="meta">Time for each rep</p>
          <TimeBar label={`Rep ${worst.n}`} ms={worst.ms} t={t} check={Boolean(worst.flag)} />
          {good && <TimeBar label={`Rep ${good.n}`} ms={good.ms} t={t} />}
        </div>
      </div>

      <div className="replay-controls">
        <BigButton variant="secondary" onClick={() => setPlaying((p) => !p)}>
          {playing ? '❚❚ Pause' : '▶ Play'}
        </BigButton>
        <BigButton variant="secondary" onClick={() => setSlow((s) => !s)} aria-pressed={slow}>
          {slow ? '✓ Slow motion' : 'Slow motion'}
        </BigButton>
      </div>

      <section className="card" aria-labelledby="replay-what">
        <h2 id="replay-what" className="replay-heading">
          What happened
        </h2>
        <p className="replay-sentence">{sentence}</p>
        <p className="meta">{tip}</p>
        {others.length > 0 && (
          <p className="meta">
            Also flagged:{' '}
            {others.map((o) => `rep ${o.n} (${FLAG_LABEL[o.flag].toLowerCase()})`).join(', ')}. This replay shows the rep
            that was furthest off.
          </p>
        )}
      </section>
    </>
  )
}

function TimeBar({ label, ms, t, check = false }) {
  const done = Math.min(t, ms)
  return (
    <div className="speed">
      <span className="replay-time-label">{label}</span>
      <div className={`speed-bar ${check ? 'check' : 'good'}`}>
        <div className="replay-fill" style={{ width: `${(done / ms) * 100}%` }} />
      </div>
      <span className="replay-time-value">{secs(ms)}</span>
    </div>
  )
}
