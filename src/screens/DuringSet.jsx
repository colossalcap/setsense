import { useEffect, useRef, useState } from 'react'
import { createRepRecorder, pickReplay } from '../tracking/replay.js'
import BigButton from '../components/BigButton.jsx'
import StatusChip from '../components/StatusChip.jsx'
import { plateKg } from '../data/machines.js'
import { currentExercise, saveSet } from '../data/workout.js'
import { beep, cueAfterRep } from '../tracking/cues.js'
import { baselineOf, checkRep, createRepCounter } from '../tracking/repCounter.js'
import { simulatedKneeAngle } from '../tracking/simulatedPose.js'
import { useWakeLock } from '../tracking/wakeLock.js'

const STOP_SECONDS = 3

// covered: Help (16) is open over this screen. Counting and the auto end wait until it closes,
// so reading Help mid-set never ends the set or jumps to Rest behind the user's back.
/** @param {{ covered?: boolean }} props */
export default function DuringSet({ covered = false }) {
  const [ex] = useState(currentExercise)
  const [reps, setReps] = useState([]) // { ms, range, flag }
  const [paused, setPaused] = useState(false)
  // In view when they leave Get ready (8). Simulated: the link below flips it for testing.
  const [inView, setInView] = useState(true)
  const [keptGoing, setKeptGoing] = useState(false) // "Keep going" cancelled the auto end
  const [ending, setEnding] = useState(STOP_SECONDS)
  useWakeLock() // the phone sits on the machine, untouched, for the whole set
  // Simulated reps never stop, so reaching the target stands in for "stopped moving".
  const stopped = reps.length >= ex.targetReps && !keptGoing && !paused && inView && !covered
  const counting = inView && !paused && !stopped && !covered
  const counter = useRef(createRepCounter())
  const elapsed = useRef(0)
  const recorder = useRef(createRepRecorder()) // recent angles, so the replay (10a) can redraw a rep

  // Feed the rep counter one angle per frame. Real pose tracking would replace simulatedKneeAngle.
  useEffect(() => {
    if (!counting) return
    let last = performance.now()
    let id
    const tick = (now) => {
      elapsed.current += Math.min(now - last, 100) // a hidden tab stops frames: treat the gap as a pause
      last = now
      const angle = simulatedKneeAngle(elapsed.current)
      recorder.current.add(angle, elapsed.current)
      const rep = counter.current(angle, elapsed.current)
      if (rep) {
        rep.angles = recorder.current.take(rep.ms)
        setReps((prev) => {
          // Use clean rep(s) as the yardstick starting from rep 1 so form cues trigger by rep 2.
          const clean = prev.filter((r) => !r.flag)
          const baseline = ex.baseline ?? (clean.length ? baselineOf(clean.slice(0, 2)) : null)
          return [...prev, { ...rep, flag: checkRep(rep, baseline) }]
        })
      }
      id = requestAnimationFrame(tick)
    }
    id = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(id)
  }, [counting, ex])

  const lastRep = reps.at(-1)
  const repCue = lastRep && cueAfterRep(lastRep.flag, ex.targetReps - reps.length)
  const cue = lastRep ? (repCue?.text ?? 'Good') : 'Start when ready'
  // Play once per rep: lastRep only changes when a new rep is counted.
  useEffect(() => {
    if (lastRep) cueAfterRep(lastRep.flag, ex.targetReps - reps.length)?.play()
  }, [lastRep]) // eslint-disable-line react-hooks/exhaustive-deps

  // The auto end and a tap on End set can land together: save the set only once.
  const saved = useRef(false)
  const endSet = () => {
    if (saved.current) return
    saved.current = true
    const cleanReps = reps.filter((r) => !r.flag)
    const refBaseline = ex.baseline ?? (cleanReps.length ? baselineOf(cleanReps.slice(0, 2)) : undefined)
    saveSet(
      {
        reps: reps.length,
        plate: ex.plate,
        effort: 'About right',
        repMs: reps.map((r) => Math.round(r.ms)),
        flags: reps.map((r) => r.flag).filter(Boolean),
        repFlags: reps.map((r) => r.flag ?? null), // per rep, so editing the count can drop the right flags
        // Worst rep and a good rep as angles only, for 10a, ranked against the same yardstick as the flags.
        replay: pickReplay(reps, refBaseline),
      },
      cleanReps.length ? baselineOf(cleanReps) : reps.length ? baselineOf(reps) : undefined,
    )
  }

  useEffect(() => {
    if (!inView) beep(500)
  }, [inView])

  useEffect(() => {
    if (!stopped) return
    const id = setInterval(() => setEnding((n) => n - 1), 1000)
    return () => {
      clearInterval(id)
      setEnding(STOP_SECONDS)
    }
  }, [stopped])

  useEffect(() => {
    if (ending > 0) return
    endSet()
    location.hash = '#/rest'
  }, [ending]) // eslint-disable-line react-hooks/exhaustive-deps

  const baselineMs = ex.baseline?.ms ?? reps[0]?.ms
  const speed = lastRep && baselineMs ? Math.min(1, baselineMs / lastRep.ms) : 1
  const repProgress = ex.targetReps ? Math.min(360, (reps.length / ex.targetReps) * 360) : 0

  return (
    <>
      <p className="meta">
        Target {ex.targetReps} reps · Plate {ex.plate} ({plateKg(ex.machine, ex.plate)} kg)
      </p>
      <div
        className="rep-counter"
        style={{ '--rep-progress': `${repProgress}deg` }}
        role="status"
        aria-live="polite"
        aria-label={`${reps.length} of ${ex.targetReps} reps`}
      >
        <span className="rep-counter-label">Rep</span>
        <strong>{reps.length}</strong>
        <span className="rep-counter-target">{reps.length} of {ex.targetReps}</span>
      </div>
      <p className="cue" aria-live="assertive">
        {lastRep?.flag ? <StatusChip status="check">{cue}</StatusChip> : cue}
      </p>
      <div className="speed">
        <span>Rep speed</span>
        <div className={`speed-bar ${lastRep?.flag === 'slow' ? 'check' : 'good'}`}>
          <div style={{ width: `${speed * 100}%` }} />
        </div>
      </div>
      {stopped && (
        <div className="set-note" role="status">
          <strong>You stopped moving</strong>
          <p>Ending set in {ending}…</p>
          <BigButton variant="secondary" onClick={() => setKeptGoing(true)}>
            Keep going
          </BigButton>
        </div>
      )}
      {!inView && (
        <div className="set-note" role="alert">
          <strong>! Can't see you, set paused</strong>
          <p>Step back until your upper body is in view. Counting carries on when SetSense sees you.</p>
        </div>
      )}
      {paused && (
        <div className="set-note" role="status">
          <strong>❚❚ Set paused</strong>
          <p>Cues are off.</p>
          <BigButton onClick={() => setPaused(false)}>Resume set</BigButton>
        </div>
      )}
      <div className="button-pair">
        {!paused && (
          <BigButton variant="secondary" onClick={() => setPaused(true)}>
            Pause set
          </BigButton>
        )}
        {reps.length ? (
          <BigButton to="/rest" variant={paused ? 'secondary' : 'primary'} onClick={endSet}>
            End set
          </BigButton>
        ) : (
          // Nothing counted yet: there is no set to save, so offer a way back instead.
          <BigButton to="/ready" variant="secondary">
            Cancel set
          </BigButton>
        )}
      </div>
      <button className="prototype-control" onClick={() => setInView(!inView)}>
        Test {inView ? 'out-of-frame detection' : 'returning to frame'}
      </button>
    </>
  )
}
