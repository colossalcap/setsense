import assert from 'node:assert/strict'
import { test } from 'node:test'
import { baselineOf, checkRep, createRepCounter, jointAngle } from './repCounter.js'
import { simulatedKneeAngle } from './simulatedPose.js'

test('joint angle from three points', () => {
  assert.equal(Math.round(jointAngle({ x: 0, y: 1 }, { x: 0, y: 0 }, { x: 1, y: 0 })), 90)
  assert.equal(Math.round(jointAngle({ x: -1, y: 0 }, { x: 0, y: 0 }, { x: 1, y: 0 })), 180)
})

test('the simulated set counts 10 reps and flags the short and slow ones', () => {
  const update = createRepCounter()
  const reps = []
  for (let t = 0; reps.length < 10; t += 33) {
    const rep = update(simulatedKneeAngle(t), t)
    if (rep) {
      const clean = reps.filter((r) => !r.flag)
      const baseline = clean.length ? baselineOf(clean.slice(0, 2)) : null
      reps.push({ ...rep, flag: checkRep(rep, baseline) })
    }
  }
  const flags = reps.map((r) => r.flag)

  assert.ok(reps[0].ms > 1000 && reps[0].ms < 2000, `first rep time, got ${reps[0].ms}`)
  assert.deepEqual(flags.slice(0, 2), [null, null], 'reps 1 and 2 are clean baseline reps')
  assert.deepEqual(flags.slice(2, 4), ['short', 'short'], 'reps 3 and 4 trigger the spoken range cue')
  assert.deepEqual(flags.slice(4, 8), Array(4).fill(null))
  assert.equal(flags[8], 'slow')
  assert.equal(flags[9], 'short')
})
