import assert from 'node:assert/strict'
import { test } from 'node:test'
import { byWeek, headlineProgress, plateProgress, totals, weekStart } from './logs.js'

const at = (y, m, d, h = 18) => new Date(y, m - 1, d, h).getTime()
const set = (reps, plate, flags = []) => ({ reps, plate, effort: 'About right', repMs: [], flags })
const workout = (time, exercises) => ({ started: time - 3600e3, finished: time, exercises })

test('weeks start on Monday', () => {
  // Wed 29 Oct 2026 -> Mon 26 Oct; a Sunday belongs to the week that started the Monday before.
  assert.equal(weekStart(at(2026, 10, 29)), at(2026, 10, 26, 0))
  assert.equal(weekStart(at(2026, 11, 1)), at(2026, 10, 26, 0))
  assert.equal(weekStart(at(2026, 10, 26, 0)), at(2026, 10, 26, 0))
})

const history = [
  workout(at(2026, 10, 14), [{ machine: 'leg-press', name: 'Leg press', sets: [set(10, 7), set(10, 7)] }]),
  workout(at(2026, 10, 21), [{ machine: 'leg-press', name: 'Leg press', sets: [set(10, 7), set(9, 7, ['slow'])] }]),
  workout(at(2026, 10, 26), [
    { machine: 'leg-press', name: 'Leg press', sets: [set(10, 8), set(8, 8)] },
    { machine: 'chest-press', name: 'Chest press', sets: [set(10, 5)] },
  ]),
  workout(at(2026, 10, 28), [{ machine: 'chest-press', name: 'Chest press', sets: [set(10, 5, ['short', 'slow'])] }]),
]

test('workouts are grouped by week, newest first, and totalled', () => {
  const weeks = byWeek(history, at(2026, 10, 29))
  assert.deepEqual(weeks.thisWeek.map((w) => w.finished), [at(2026, 10, 28), at(2026, 10, 26)]) // newest first
  assert.deepEqual(weeks.lastWeek.map((w) => w.finished), [at(2026, 10, 21)])
  assert.deepEqual(weeks.earlier.map((w) => w.finished), [at(2026, 10, 14)])

  assert.deepEqual(totals(weeks.thisWeek), { reps: 38, flags: 2 })
  assert.deepEqual(totals([]), { reps: 0, flags: 0 })
})

test('plate progress runs from the first to the latest top plate', () => {
  assert.deepEqual(plateProgress(history), [
    { machine: 'leg-press', mode: null, name: 'Leg press', from: 7, to: 8 },
    { machine: 'chest-press', mode: null, name: 'Chest press', from: 5, to: 5 },
  ])
})

test('the headline is the biggest move up, else the machine used last', () => {
  assert.deepEqual(headlineProgress(history), { machine: 'leg-press', mode: null, name: 'Leg press', from: 7, to: 8 })
  assert.deepEqual(headlineProgress(history.slice(3)), { machine: 'chest-press', mode: null, name: 'Chest press', from: 5, to: 5 })
  assert.equal(headlineProgress([]), undefined)
})

test('the 2-in-1 station keeps separate progress for each movement', () => {
  const st = (mode, plate) => ({ machine: 'pulldown-row', mode, name: mode, sets: [{ reps: 10, plate, effort: 'About right', repMs: [], flags: [] }] })
  const stationHistory = [{ started: 1, finished: 2, exercises: [st('row', 5), st('pulldown', 8)] }, { started: 3, finished: 4, exercises: [st('row', 6), st('pulldown', 8)] }]
  assert.deepEqual(plateProgress(stationHistory).map((p) => [p.mode, p.from, p.to]), [['row', 5, 6], ['pulldown', 8, 8]])
  assert.equal(headlineProgress(stationHistory).mode, 'row', 'row moved up, so it is the headline')
})
