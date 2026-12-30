import assert from 'node:assert/strict'
import { test } from 'node:test'
import { baselineOf, checkRep, createRepCounter } from './repCounter.js'
import { angleAt, createRepRecorder, explain, moveOf, pickReplay } from './replay.js'
import { simulatedKneeAngle } from './simulatedPose.js'

// Run the simulated set the same way screen 9 does.
const update = createRepCounter()
const recorder = createRepRecorder()
const reps = []
for (let t = 0; reps.length < 10; t += 16) {
  const angle = simulatedKneeAngle(t)
  recorder.add(angle, t)
  const rep = update(angle, t)
  if (rep) {
    rep.angles = recorder.take(rep.ms)
    const clean = reps.filter((r) => !r.flag)
    const baseline = clean.length ? baselineOf(clean.slice(0, 2)) : null
    reps.push({ ...rep, flag: checkRep(rep, baseline) })
  }
}

test('each recorded rep starts and ends at the top', () => {
  // Each rep's angles start and end near the top and dip to the bottom.
  for (const r of reps) {
    assert.ok(Math.abs(r.angles.length * 40 - r.ms) <= 40, 'one angle every 40 ms')
    assert.ok(r.angles[0] >= 155 && r.angles.at(-1) >= 155, 'starts and ends at the top')
  }
})

test('the replay compares a flagged rep with a good one', () => {
  // Ending early at rep 4 gives a full comparison replay (reps 3 and 4 short vs clean baseline).
  const earlyBaseline = baselineOf(reps.slice(0, 2))
  const earlyReplay = pickReplay(reps.slice(0, 4), earlyBaseline)
  assert.ok(earlyReplay.worst.n === 3 || earlyReplay.worst.n === 4, 'rep 3 or 4 short-range is picked')
  assert.equal(earlyReplay.worst.flag, 'short')
  assert.equal(earlyReplay.good.flag, null)
  assert.equal(earlyReplay.others.length, 1)
  assert.equal(earlyReplay.others[0].flag, 'short')
  assert.ok(JSON.stringify(earlyReplay).length < 2000, 'small enough to keep with every set')

  assert.match(explain(earlyReplay, 'legPress').sentence, /^On rep [34] your knees bent about 30° less/)

  // Holds the last pose after the rep ends.
  assert.equal(angleAt(earlyReplay.worst, 40, 1e6), earlyReplay.worst.angles.at(-1))
})

test('a set with no flags replays its last rep', () => {
  const cleanOnly = pickReplay(reps.slice(0, 1))
  assert.equal(cleanOnly.worst.n, 1)
  assert.equal(cleanOnly.worst.flag, null)
  assert.equal(cleanOnly.good, null)
  assert.match(explain(cleanOnly, 'legPress').sentence, /^Rep 1 looked steady/)
})

test('each machine has its own drawing', () => {
  assert.equal(moveOf({ name: 'Leg press' }), 'legPress')
  assert.equal(moveOf({ machine: 'pulldown-row', name: '2-in-1 pulldown and row' }), 'pulldown')
  assert.equal(moveOf({ machine: 'pulldown-row', mode: 'row', name: 'Seated row (2-in-1)' }), 'row', 'row mode draws a row')
  assert.equal(moveOf({ machine: 'seated-row' }), 'row')
})

test('with every rep flagged, no good rep is invented', () => {
  const allFlagged = reps.slice(8).map((r) => ({ ...r, flag: r.flag ?? 'slow' }))
  const lone = pickReplay(allFlagged)
  assert.equal(lone.good, null)
  assert.doesNotMatch(Object.values(explain(lone, 'legPress')).join(' '), /good rep|faint figure|dashed green figure/)
})

test('the worst rep is ranked against the yardstick the flags came from', () => {
  const fake = (ms, range, flag) => ({ ms, range, flag, angles: [170, 120, 170] })
  const ranked = [fake(2000, 80, null), fake(2100, 60, 'short'), fake(3500, 80, 'slow')]
  assert.equal(pickReplay(ranked, { ms: 2000, range: 80 }).worst.n, 3, 'slow rep is 2.9x past the limit, short rep 1.25x')
})

test('a rep longer than the history kept has no frames', () => {
  const gap = createRepRecorder(15000)
  gap.add(170, 0)
  gap.add(170, 30 * 60 * 1000)
  assert.deepEqual(gap.take(30 * 60 * 1000), [])
})
