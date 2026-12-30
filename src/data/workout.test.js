import assert from 'node:assert/strict'
import { beforeEach, test } from 'node:test'

const store = new Map()
globalThis.localStorage = {
  getItem: (k) => store.get(k) ?? null,
  setItem: (k, v) => store.set(k, v),
  removeItem: (k) => store.delete(k),
}
const w = await import('./workout.js')

const set = (reps, effort = 'About right') => ({ reps, plate: 7, effort, repMs: [], flags: [] })
const entry = (machine, plate, extra) => ({ machine, plate, targetReps: 10, targetSets: 3, ...extra })
const LEGS = entry('leg-press', 7)
const CHEST = entry('chest-press', 5)
const LATS = entry('lat-pulldown', 6)

const order = () => w.getWorkout().exercises.map((e) => e.machine)
const setCounts = () => w.getWorkout().exercises.map((e) => e.sets.length)
const logSets = (n) => {
  for (let i = 0; i < n; i++) w.saveSet(set(10))
}

// Every test starts with nothing stored: the default plan (leg press, chest press, lat pulldown) and no workout.
beforeEach(() => store.clear())

test('saving a set starts the rest, which can be changed and ended', () => {
  w.saveSet(set(10))
  const end = w.restEndsAt()
  assert.ok(end > Date.now())
  w.adjustRest(30)
  assert.equal(w.restEndsAt(), end + 30000)
  w.adjustRest(-30)
  assert.equal(w.restEndsAt(), end)
  w.skipRest()
  assert.equal(w.restEndsAt(), 0)
})

test('adding time once the rest is over counts from now', (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: 1_800_000_000_000 })
  w.saveSet(set(10))
  t.mock.timers.setTime(w.restEndsAt() + 5 * 60_000)
  w.adjustRest(30)
  assert.equal(w.restEndsAt(), Date.now() + 30000, 'a rest that ran out')
  w.skipRest()
  w.adjustRest(30)
  assert.equal(w.restEndsAt(), Date.now() + 30000, 'a rest ended early')
  w.adjustRest(-60)
  assert.equal(w.restEndsAt(), Date.now(), 'never ends before now')
})

test('a set can be edited and deleted', () => {
  w.saveSet(set(10))
  w.saveSet(set(8))
  w.updateSet(1, { reps: 10, plate: 8 })
  assert.deepEqual(w.currentExercise().sets.map((s) => [s.reps, s.plate]), [[10, 7], [10, 8]])
  w.deleteSet(1)
  assert.equal(w.currentExercise().sets.length, 1)
})

test('a set needs at least one rep, when saved and when edited', () => {
  w.saveSet(set(0))
  assert.equal(w.currentExercise().sets.length, 0)
  w.saveSet(set(9))
  w.updateSet(0, { reps: 0 })
  assert.equal(w.currentExercise().sets[0].reps, 9)
})

test('the plate goes up when every set hits its target and none felt Hard', () => {
  w.saveSet(set(10))
  assert.equal(w.suggestedPlate(w.currentExercise()), 8)
  w.updateSet(0, { effort: 'Hard' })
  assert.equal(w.suggestedPlate(w.currentExercise()), 7)
  assert.equal(w.suggestedPlate({ ...w.currentExercise(), plate: 20, sets: [set(10)] }), 20, 'top of the stack')
})

test('finishing saves the workout to Logs and carries the suggested plates into the plan', () => {
  w.saveSet(set(10, 'Easy'))
  w.finishWorkout()
  assert.equal(w.getHistory().length, 1)
  assert.equal(w.getPlan()[0].plate, 8)
  assert.equal(w.getPlan()[1].plate, 5, 'untouched exercises keep their plate')
  assert.equal(w.currentExercise().sets.length, 0, 'the next workout starts empty')
})

test('reaching the summary and then tapping Done saves the workout once', () => {
  w.saveSet(set(10))
  w.archiveWorkout()
  w.archiveWorkout()
  assert.equal(w.getHistory().length, 1)
  assert.equal(w.getPlan()[0].plate, 8)
  w.finishWorkout()
  assert.equal(w.getHistory().length, 1)
})

test('a set logged after the summary starts a new workout', () => {
  w.saveSet(set(10))
  w.archiveWorkout()
  w.saveSet(set(8))
  assert.equal(w.getHistory().length, 1, 'the finished workout stays in Logs')
  assert.equal(w.currentExercise().sets.length, 1)
})

test('swapping up next brings the exercise after it forward', () => {
  assert.equal(w.swapUpNext(), true)
  assert.deepEqual(order(), ['leg-press', 'lat-pulldown', 'chest-press'])
  assert.equal(w.getWorkout().exercises[1].swapped, true)
  w.swapUpNext()
  assert.deepEqual(order(), ['leg-press', 'chest-press', 'lat-pulldown'], 'swapping again puts them back')
  assert.ok(!w.getWorkout().exercises.some((e) => e.swapped))
  w.startNextExercise()
  assert.equal(w.swapUpNext(), false, 'only one left: nothing to swap with')
})

test('setting up the machine brought forward keeps the swapped order', () => {
  w.saveSet(set(10))
  w.swapUpNext()
  w.startNextExercise()
  w.startOnMachine('lat-pulldown', 6)
  assert.deepEqual(order(), ['leg-press', 'lat-pulldown', 'chest-press'])
  assert.deepEqual([w.getWorkout().current, w.currentExercise().swapped], [1, true])
})

test('up next passes over exercises that are already done', () => {
  w.savePlan([LEGS, CHEST, LATS, entry('leg-curl', 5)])
  w.goToExercise(1)
  logSets(3)
  w.goToExercise(0)
  logSets(3)
  assert.equal(w.nextUnfinished(w.getWorkout()), 2, 'chest press was done first')
  w.swapUpNext()
  assert.deepEqual(order(), ['leg-press', 'chest-press', 'leg-curl', 'lat-pulldown'])
  w.startNextExercise()
  assert.equal(w.currentExercise().machine, 'leg-curl')
  w.startNextExercise()
  w.startNextExercise()
  assert.equal(w.currentExercise().machine, 'lat-pulldown', 'nothing after it: stays')
  assert.equal(w.nextUnfinished(w.getWorkout()), -1)
})

test('a taken machine can be swapped, swapped back or left for later', () => {
  const plan = [entry('shoulder-press', 5), entry('leg-press', 9)]
  const swapped = w.swapInPlan(plan, 0, 'chest-press')
  assert.deepEqual([swapped[0].machine, swapped[0].swappedFrom], ['chest-press', { machine: 'shoulder-press', plate: 5 }])
  assert.equal(w.swapInPlan(swapped, 0, 'pec-fly')[0].swappedFrom.machine, 'shoulder-press', 'a second swap still undoes to the original')
  assert.deepEqual(w.undoSwap(swapped, 0), plan)
  assert.equal(w.undoSwap(plan, 0), plan, 'nothing to undo')
  assert.deepEqual(w.doLater(plan, 0).map((p) => p.machine), ['leg-press', 'shoulder-press'])
})

test('lowering the reps drops the replay of reps that no longer exist', () => {
  const rep = (n, flag) => ({ n, flag, angles: [170, 90, 170] })
  w.saveSet({ ...set(12), replay: { stepMs: 50, worst: rep(10, 'short'), good: rep(4), others: [rep(9, 'slow'), rep(11, 'slow')] } })
  w.updateSet(0, { reps: 10 })
  assert.deepEqual(w.currentExercise().sets[0].replay.others.map((r) => r.n), [9], 'rep 11 is gone')
  w.updateSet(0, { reps: 9 })
  assert.equal(w.currentExercise().sets[0].replay, undefined, 'the replayed rep is gone, so is the replay')
})

test('lowering the reps drops the speeds and form flags of the reps removed', () => {
  const repFlags = [...Array(8).fill(null), 'slow', 'short']
  w.saveSet({ ...set(10), repMs: [2, 2, 2, 2, 2, 2, 2, 2, 3, 3], repFlags, flags: ['slow', 'short'] })
  w.updateSet(0, { reps: 9 })
  const [saved] = w.currentExercise().sets
  assert.deepEqual([saved.flags, saved.repMs.length], [['slow'], 9])
})

test('a deleted set can be brought back for 15 seconds', (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: 1_800_000_000_000 })
  w.saveSet(set(10))
  w.saveSet(set(8))
  w.deleteSet(1)
  assert.equal(w.undoableDelete().set.reps, 8)
  w.undoDelete()
  assert.deepEqual(w.currentExercise().sets.map((s) => s.reps), [10, 8])
  assert.equal(w.undoableDelete(), null, 'nothing left to undo')
  w.deleteSet(1)
  t.mock.timers.tick(16_000)
  assert.equal(w.undoableDelete(), null)
  w.undoDelete()
  assert.equal(w.currentExercise().sets.length, 1, 'an expired undo does nothing')
})

test('deleting the same set twice still brings it back', () => {
  w.saveSet(set(10))
  w.saveSet(set(8))
  w.deleteSet(1)
  w.deleteSet(1)
  w.undoDelete()
  assert.deepEqual(w.currentExercise().sets.map((s) => s.reps), [10, 8])
})

test('undo returns a set to its own exercise after moving on or reordering', () => {
  w.saveSet(set(10))
  w.deleteSet(0)
  w.startNextExercise()
  w.saveSet(set(9))
  w.undoDelete()
  assert.deepEqual(setCounts(), [1, 1, 0], 'moved on')

  store.clear()
  w.saveSet(set(10))
  w.saveSet(set(9))
  w.deleteSet(1)
  w.savePlan(w.doLater(w.getPlan(), 0))
  w.undoDelete()
  assert.equal(w.getWorkout().exercises.find((e) => e.machine === 'leg-press').sets.length, 2, 'reordered')
})

test('machine setup makes the chosen machine and plate the next set', () => {
  w.savePlan([LEGS, LATS])
  w.startOnMachine('lat-pulldown', 8)
  assert.deepEqual([w.currentExercise().machine, w.currentExercise().plate], ['lat-pulldown', 8])
  w.saveSet(set(10))
  assert.deepEqual(setCounts(), [0, 1])
})

test('machine setup adds a machine that is not in the plan, named after its movement', () => {
  w.savePlan([LEGS])
  w.startOnMachine('pulldown-row', 7, 'row')
  assert.equal(w.currentExercise().name, 'Seated row (2-in-1)')
  assert.equal(w.getPlan().at(-1).machine, 'pulldown-row')
  w.startOnMachine('pulldown-row', 7, 'pulldown')
  assert.equal(w.currentExercise().name, 'Lat pulldown (2-in-1)', 'switching before any set renames it')
  assert.deepEqual(order(), ['leg-press', 'pulldown-row'])
})

test('changing the plan mid-workout reaches exercises not started, and keeps logged sets', () => {
  w.savePlan([LEGS, CHEST, LATS])
  w.saveSet(set(10))
  w.savePlan(w.doLater(w.getPlan(), 1))
  assert.deepEqual(order(), ['leg-press', 'lat-pulldown', 'chest-press'])
  w.savePlan([...w.getPlan(), entry('shoulder-press', 5)])
  assert.equal(order().at(-1), 'shoulder-press')
  assert.equal(w.currentExercise().machine, 'leg-press', 'the exercise in progress stays current')
  w.savePlan(w.swapInPlan(w.getPlan(), 0, 'pec-fly'))
  assert.equal(setCounts()[0], 1, 'a started exercise swapped away keeps its sets')
})

test('logging by hand moves on once every set is logged or skipped', () => {
  w.savePlan([LEGS, CHEST])
  logSets(2)
  w.moveOnIfDone()
  assert.equal(w.currentExercise().machine, 'leg-press', 'a set left: stays')
  assert.ok(!w.workoutDone())
  w.skipSet()
  assert.equal(w.currentExercise().machine, 'chest-press')
  const [legs] = w.getWorkout().exercises
  assert.deepEqual([legs.sets.length, legs.skipped], [2, 1], 'a skipped set is not a logged set')
  logSets(3)
  w.moveOnIfDone()
  assert.equal(w.currentExercise().machine, 'chest-press', 'nothing left: stays on the last one')
  assert.ok(w.workoutDone())
})

test('a skipped exercise stays skipped when the plan changes', () => {
  w.savePlan([LEGS, CHEST])
  for (let i = 0; i < 3; i++) w.skipSet()
  w.savePlan([...w.getPlan(), entry('leg-curl', 5)])
  assert.equal(w.currentExercise().machine, 'chest-press')
})

test('the 2-in-1 station keeps one exercise per movement', () => {
  w.savePlan([LEGS])
  w.startOnMachine('pulldown-row', 7, 'row')
  w.saveSet(set(10))
  w.startOnMachine('pulldown-row', 8, 'pulldown')
  w.saveSet(set(10))
  w.startOnMachine('pulldown-row', 8, 'pulldown')
  w.startOnMachine('pulldown-row', 7, 'row')
  const station = w.getWorkout().exercises.filter((e) => e.machine === 'pulldown-row')
  assert.deepEqual(station.map((e) => [e.mode, e.sets.length]), [['row', 1], ['pulldown', 1]])
  assert.equal(w.getPlan().filter((p) => p.machine === 'pulldown-row').length, 2)
  w.finishWorkout()
  assert.equal(w.getHistory()[0].exercises.flatMap((e) => e.sets).length, 2, 'Logs counts each set once')
})

test('the 2-in-1 station is the pulldown until a movement is chosen, with its own last plate', () => {
  w.savePlan([entry('pulldown-row', 7, { mode: 'row' })])
  w.saveSet(set(10))
  w.finishWorkout()
  w.savePlan([entry('pulldown-row', 9)])
  w.saveSet({ ...set(10), plate: 9 })
  w.startOnMachine('pulldown-row', 9, 'pulldown')
  assert.equal(order().length, 1, 'choosing pulldown is not a second exercise')
  assert.equal(w.suggestedPlate(w.currentExercise()), 9, 'never suggests a plate setup cannot offer')
  w.finishWorkout()
  assert.match(w.plateLine(entry('pulldown-row', 5, { mode: 'pulldown' })), /^Last time plate 9 /)
  assert.match(w.plateLine(entry('pulldown-row', 5, { mode: 'row' })), /^Last time plate 7 /)
})

test('swapping the 2-in-1 station away and back keeps its movement', () => {
  const row = [entry('pulldown-row', 6, { mode: 'row' })]
  const swapped = w.swapInPlan(row, 0, 'seated-row')
  assert.equal(swapped[0].mode, undefined, 'the other machine has no movement')
  assert.deepEqual(w.undoSwap(swapped, 0), row)
})
