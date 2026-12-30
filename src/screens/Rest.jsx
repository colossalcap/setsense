import { useState } from 'react'
import BigButton from '../components/BigButton.jsx'
import ReplayFigure from '../components/ReplayFigure.jsx'
import { plateKg } from '../data/machines.js'
import { getSettings } from '../data/settings.js'
import { EFFORTS, adjustRest, currentExercise, justUpdated, skipRest, undoDelete, undoableDelete, updateSet } from '../data/workout.js'
import { FLAG_LABEL, explain, moveOf } from '../tracking/replay.js'
import { unlockAudio } from '../tracking/cues.js'
import { clock, useRestLeft } from '../tracking/rest.js'
import { useWakeLock } from '../tracking/wakeLock.js'

export default function Rest() {
  const [ex, setEx] = useState(currentExercise)
  const left = useRestLeft()
  useWakeLock()
  const i = ex.sets.length - 1
  const set = ex.sets[i]
  const allDone = ex.sets.length >= ex.targetSets
  const restTotal = ex.restSec ?? getSettings().restSec
  const progress = Math.min(100, Math.max(0, (left / restTotal) * 100))
  const replayInfo = set?.replay ? explain(set.replay, moveOf(ex)) : null
  const resting = left > 0

  const deleted = undoableDelete() // Rest keeps re-rendering with the countdown, so Undo times out
  const undo = () => {
    undoDelete()
    setEx(currentExercise())
  }

  const setEffort = (effort) => {
    updateSet(i, { effort })
    setEx(currentExercise())
  }

  return (
    <section className="rest-screen">
      <div className="rest-overview">
        <div className="rest-timer" style={{ '--rest-progress': `${progress * 3.6}deg` }} role="timer" aria-label={left ? `${clock(left)} rest left` : 'Rest over'}>
          <strong>{clock(left)}</strong>
          <small>rest left</small>
        </div>
        <div>
          <strong>Next: set {Math.min(ex.sets.length + 1, ex.targetSets)} of {ex.targetSets}</strong>
          <p className="meta">{set?.flags?.includes('slow') ? 'Your reps slowed, so take your full rest.' : 'Rest before your next set.'} A beep tells you when to go.</p>
        </div>
      </div>

      <div className="rest-controls" aria-label="Adjust rest time">
        <button onClick={() => adjustRest(-30)} disabled={left < 30}>− 30 s</button>
        <button onClick={() => adjustRest(30)}>+ 30 s</button>
      </div>

      {deleted && (
        <p className="rest-undo" role="status">
          Set {deleted.i + 1} deleted.{' '}
          <button className="text-link" onClick={undo}>Undo</button>
        </p>
      )}

      {set ? (
        <section className="rest-saved-card">
          <div>
            {/* After Save changes on Edit a set, say it was updated. */}
            <strong role="status">✓ Set {i + 1} {justUpdated() === i ? 'updated' : 'saved'}</strong>
            <small>{set.reps} reps · Plate {set.plate} / {plateKg(ex.machine, set.plate)} kg</small>
          </div>
          <a href="#/edit-set">Edit</a>
        </section>
      ) : (
        <section className="rest-empty-card">
          <span aria-hidden="true">◎</span>
          <div>
            <strong>Ready for your first set</strong>
            <p>Use this moment to check your position and breathing. Start when you feel settled.</p>
          </div>
        </section>
      )}

      {set && (
        <fieldset className="choices row">
          <legend>How did that set feel?</legend>
          {EFFORTS.map((e) => (
            <label key={e} className="choice">
              <input type="radio" name="effort" value={e} checked={set.effort === e} onChange={() => setEffort(e)} />
              {e}
            </label>
          ))}
        </fieldset>
      )}

      {set?.replay ? (
        <section className="rest-replay-card">
          <div className="rest-replay-preview">
            <ReplayFigure
              move={moveOf(ex)}
              angle={Math.min(...set.replay.worst.angles)}
              goodAngle={set.replay.good ? Math.min(...set.replay.good.angles) : null}
              goodDeepest={set.replay.good && set.replay.worst.flag === 'short' ? Math.min(...set.replay.good.angles) : null}
              flagged={Boolean(set.replay.worst.flag)}
              label={`Quick replay of ${set.replay.worst.flag ? `flagged rep ${set.replay.worst.n}` : `rep ${set.replay.worst.n}`}`}
            />
            <a href="#/replay">▶ Stick-figure replay</a>
          </div>
          <div className="rest-replay-copy">
            <strong>
              {set.replay.worst.flag
                ? `! Rep ${set.replay.worst.n}: ${FLAG_LABEL[set.replay.worst.flag]}`
                : `✓ Rep ${set.replay.worst.n}: Good form`}
            </strong>
            <p>{replayInfo.sentence}</p>
            <p className="meta">{replayInfo.tip}</p>
            {set.replay.good && <small>Solid orange: rep {set.replay.worst.n} · Dashed green: your best rep</small>}
          </div>
        </section>
      ) : set?.flags?.length ? (
        // Editing the count can remove the replayed rep while other flagged reps stay.
        <p className="meta">
          ! {set.flags.length} {set.flags.length === 1 ? 'rep' : 'reps'} to check. No replay after the rep count was changed.
        </p>
      ) : set && <p className="meta">No form flags in this set.</p>}

      {/* Simulated. The real app goes to 10b when the phone is left alone and to 10c
          when the camera sees someone moving; these buttons trigger them for testing. */}
      {resting && (
        <div className="prototype-row">
          <a className="prototype-control" href="#/lock">Test lock screen</a>
          {/* "Is this you?" asks about the next set, so it needs one to be left. */}
          {!allDone && <a className="prototype-control" href="#/is-this-you">Test walk-past</a>}
        </div>
      )}

      <p className="rest-held-note">Messages are held until your rest ends</p>
      {/* Pinned to the bottom of Rest, in thumb reach, so Next set is never scrolled out of view. */}
      <div className="rest-actions">
        {allDone ? (
          <BigButton to="/exercise-done">Finish exercise</BigButton>
        ) : (
          <>
            <BigButton to="/set" onClick={() => { unlockAudio(); skipRest() }}>Next set</BigButton>
            <div className="rest-end-row">
              {left > 0 && <button className="big-button secondary" onClick={skipRest}>End rest</button>}
              <a className="end-exercise" href="#/exercise-done">End exercise</a>
            </div>
          </>
        )}
      </div>
    </section>
  )
}
