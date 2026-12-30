// Self-check: node src/data/workout.check.js
import assert from 'node:assert/strict'

const store = {}
globalThis.localStorage = {
  getItem: (k) => store[k] ?? null,
  setItem: (k, v) => (store[k] = v),
  removeItem: (k) => delete store[k],
}
const w = await import('./workout.js')

const set = (reps, effort = 'About right') => ({ reps, plate: 7, effort, repMs: [], flags: [] })

w.saveSet(set(10))
assert.ok(w.restEndsAt() > Date.now(), 'saving a set starts rest')
const restBeforeAdjust = w.restEndsAt()
w.adjustRest(30)
assert.equal(w.restEndsAt(), restBeforeAdjust + 30000, '+30 seconds extends rest')
w.adjustRest(-30)
assert.equal(w.restEndsAt(), restBeforeAdjust, '-30 seconds shortens rest')
w.skipRest()
assert.equal(w.restEndsAt(), 0, 'skip rest ends the timer')
w.saveSet(set(8))
w.updateSet(1, { reps: 10, plate: 8 })
assert.deepEqual(w.currentExercise().sets.map((s) => [s.reps, s.plate]), [[10, 7], [10, 8]])
w.deleteSet(1)
assert.equal(w.currentExercise().sets.length, 1)
assert.equal(w.suggestedPlate(w.currentExercise()), 8, 'all sets hit target: up a plate')
w.updateSet(0, { effort: 'Hard' })
assert.equal(w.suggestedPlate(w.currentExercise()), 7, 'a Hard set: stay')
assert.equal(w.suggestedPlate({ ...w.currentExercise(), plate: 20, sets: [set(10)] }), 20, 'top of the stack')

w.updateSet(0, { effort: 'Easy' })
w.finishWorkout()
assert.equal(w.getHistory().length, 1)
assert.equal(w.getPlan()[0].plate, 8, 'plan carries the suggested plate')
assert.equal(w.getPlan()[1].plate, 5, 'untouched exercises keep their plate')
assert.equal(w.currentExercise().sets.length, 0, 'next workout starts empty')

// Swap: the two exercises after the current one change places; nothing to swap at the end.
const order = () => w.getWorkout().exercises.map((e) => e.machine)
const [a, b, c] = order()
assert.equal(w.swapUpNext(), true)
assert.deepEqual(order(), [a, c, b])
assert.equal(w.getWorkout().exercises[1].swapped, true, 'the exercise brought forward is marked swapped')
w.swapUpNext()
assert.deepEqual(order(), [a, b, c], 'swapping again puts them back')
assert.ok(!w.getWorkout().exercises.some((e) => e.swapped), 'swapping back leaves nothing marked swapped')
w.startNextExercise()
w.startNextExercise()
assert.equal(w.swapUpNext(), false, 'last exercise: nothing to swap with')

// Editing reps down drops replay reps that no longer exist.
const rep = (n, flag) => ({ n, flag, angles: [170, 90, 170] })
w.saveSet({ ...set(12), replay: { stepMs: 50, worst: rep(10, 'short'), good: rep(4), others: [rep(9, 'slow'), rep(11, 'slow')] } })
w.updateSet(0, { reps: 10 })
assert.deepEqual(w.currentExercise().sets[0].replay.others.map((r) => r.n), [9], 'rep 11 is gone')
w.updateSet(0, { reps: 9 })
assert.equal(w.currentExercise().sets[0].replay, undefined, 'the replayed rep is gone, so is the replay')
// Machine is taken (4a): swap, undo, do later.
const plan = [
  { machine: 'shoulder-press', plate: 5, targetReps: 10, targetSets: 3 },
  { machine: 'leg-press', plate: 9, targetReps: 10, targetSets: 3 },
]
const swapped = w.swapInPlan(plan, 0, 'chest-press')
assert.deepEqual([swapped[0].machine, swapped[0].swappedFrom], ['chest-press', { machine: 'shoulder-press', plate: 5 }])
assert.deepEqual(w.swapInPlan(swapped, 0, 'pec-fly')[0].swappedFrom.machine, 'shoulder-press', 'a second swap still undoes to the original')
assert.deepEqual(w.undoSwap(swapped, 0), plan)
assert.equal(w.undoSwap(plan, 0), plan, 'nothing to undo')
assert.deepEqual(w.doLater(plan, 0).map((p) => p.machine), ['leg-press', 'shoulder-press'])
// Delete a set: Undo puts it back in place, until 15 s have passed.
w.saveSet(set(8))
const count = () => w.currentExercise().sets.length
const before = count()
w.deleteSet(before - 1)
assert.equal(count(), before - 1)
assert.equal(w.undoableDelete().set.reps, 8)
w.undoDelete()
assert.equal(count(), before, 'undo restores the set')
assert.equal(w.undoableDelete(), null, 'nothing left to undo')
w.deleteSet(before - 1)
const realNow = Date.now
Date.now = () => realNow() + 16000
assert.equal(w.undoableDelete(), null, 'undo times out after 15 s')
w.undoDelete()
assert.equal(count(), before - 1, 'an expired undo does nothing')
Date.now = realNow

// Undo goes back to the exercise the set was deleted from, even after moving on.
w.finishWorkout()
w.saveSet(set(10))
w.deleteSet(0)
w.startNextExercise()
w.saveSet(set(9))
w.undoDelete()
assert.deepEqual(w.getWorkout().exercises.slice(0, 2).map((e) => e.sets.length), [1, 1], 'undo restores into the first exercise')

// A set needs at least one rep, when saved and when edited.
const setsNow = w.currentExercise().sets.length
w.saveSet(set(0))
assert.equal(w.currentExercise().sets.length, setsNow, 'a 0-rep set is not saved')
w.updateSet(0, { reps: 0 })
assert.equal(w.currentExercise().sets[0].reps, 9, 'reps cannot be edited down to 0')

// Lowering reps drops speeds and form flags of the reps removed.
w.saveSet({ ...set(10), repMs: [2, 2, 2, 2, 2, 2, 2, 2, 3, 3], repFlags: [null, null, null, null, null, null, null, null, 'slow', 'short'], flags: ['slow', 'short'] })
const last = () => w.currentExercise().sets.at(-1)
w.updateSet(w.currentExercise().sets.length - 1, { reps: 9 })
assert.deepEqual([last().flags, last().repMs.length], [['slow'], 9], 'rep 10 and its flag are gone')

// Machine setup (7): the chosen machine and plate become the next set's, even if not first in the plan.
w.finishWorkout()
w.savePlan([
  { machine: 'leg-press', plate: 7, targetReps: 10, targetSets: 3 },
  { machine: 'lat-pulldown', plate: 6, targetReps: 10, targetSets: 3 },
])
w.startOnMachine('lat-pulldown', 8)
assert.deepEqual([w.currentExercise().machine, w.currentExercise().plate], ['lat-pulldown', 8], 'lat pulldown at plate 8 is up next')
w.saveSet(set(10))
assert.equal(w.getWorkout().exercises[1].sets.length, 1, 'the set is logged on lat pulldown, not leg press')
// A machine outside the plan is added, and the 2-in-1 station is named after its movement.
w.startOnMachine('pulldown-row', 7, 'row')
assert.equal(w.currentExercise().name, 'Seated row (2-in-1)')
assert.equal(w.getPlan().at(-1).machine, 'pulldown-row', 'added to the plan')
w.startOnMachine('pulldown-row', 7, 'pulldown')
assert.equal(w.currentExercise().name, 'Lat pulldown (2-in-1)', 'switching before any set renames it')
assert.equal(w.getWorkout().exercises.filter((e) => e.machine === 'pulldown-row').length, 1)

// Changing the plan mid-workout reaches exercises not started yet, and keeps logged sets.
w.finishWorkout()
w.savePlan([
  { machine: 'leg-press', plate: 7, targetReps: 10, targetSets: 3 },
  { machine: 'chest-press', plate: 5, targetReps: 10, targetSets: 3 },
  { machine: 'lat-pulldown', plate: 6, targetReps: 10, targetSets: 3 },
])
w.saveSet(set(10))
w.savePlan(w.doLater(w.getPlan(), 1))
assert.deepEqual(order(), ['leg-press', 'lat-pulldown', 'chest-press'], 'Do it later reaches the workout')
w.savePlan([...w.getPlan(), { machine: 'shoulder-press', plate: 5, targetReps: 10, targetSets: 3 }])
assert.equal(w.getWorkout().exercises.at(-1).machine, 'shoulder-press', 'an added exercise reaches the workout')
assert.equal(w.getWorkout().exercises[0].sets.length, 1, 'logged sets are kept')
assert.equal(w.currentExercise().machine, 'leg-press', 'the exercise in progress stays current')
w.savePlan(w.swapInPlan(w.getPlan(), 0, 'pec-fly'))
assert.equal(w.getWorkout().exercises[0].sets.length, 1, 'a started exercise swapped away keeps its sets')

// Reaching the summary saves to Logs and moves plates up. Done saves it once.
w.finishWorkout()
const logsBefore = w.getHistory().length
const planPlate = w.getPlan()[0].plate
w.saveSet(set(10))
w.archiveWorkout()
w.archiveWorkout()
assert.equal(w.getHistory().length, logsBefore + 1, 'saved to Logs once on reaching the summary')
assert.equal(w.getPlan()[0].plate, planPlate + 1, 'suggested plate carried into the plan')
w.finishWorkout()
assert.equal(w.getHistory().length, logsBefore + 1, 'Done keeps exactly one copy')

// Regression 1: leaving the summary by the bottom bar and logging another set keeps the
// finished workout in Logs and starts a new one.
w.saveSet(set(10))
w.archiveWorkout()
const logged = w.getHistory().length
w.saveSet(set(8))
assert.equal(w.getHistory().length, logged, 'the finished workout stays in Logs')
assert.equal(w.currentExercise().sets.length, 1, 'the new set starts a fresh workout')
w.finishWorkout()

// Regression 2: reopening a 2-in-1 movement that already has sets never duplicates it.
w.savePlan([{ machine: 'leg-press', plate: 7, targetReps: 10, targetSets: 3 }])
w.startOnMachine('pulldown-row', 7, 'row')
w.saveSet(set(10))
w.startOnMachine('pulldown-row', 8, 'pulldown')
w.saveSet(set(10))
w.startOnMachine('pulldown-row', 8, 'pulldown')
w.startOnMachine('pulldown-row', 7, 'row')
const station = w.getWorkout().exercises.filter((e) => e.machine === 'pulldown-row')
assert.deepEqual(station.map((e) => [e.mode, e.sets.length]), [['row', 1], ['pulldown', 1]], 'one entry per movement, sets counted once')
assert.equal(w.getPlan().filter((p) => p.machine === 'pulldown-row').length, 2)
w.finishWorkout()
assert.equal(w.getHistory().at(-1).exercises.reduce((n, e) => n + e.sets.length, 0), 2, 'Logs counts 2 sets, not 3')

// Regression 3: Undo after reordering the plan goes back to the right exercise.
w.savePlan([
  { machine: 'leg-press', plate: 7, targetReps: 10, targetSets: 3 },
  { machine: 'chest-press', plate: 5, targetReps: 10, targetSets: 3 },
])
w.saveSet(set(10))
w.saveSet(set(9))
w.deleteSet(1)
w.savePlan(w.doLater(w.getPlan(), 0))
w.undoDelete()
const byMachine = (m) => w.getWorkout().exercises.find((e) => e.machine === m).sets.length
assert.deepEqual([byMachine('leg-press'), byMachine('chest-press')], [2, 0], 'restored into leg press after the reorder')
w.finishWorkout()

// Log by hand: up next moves on once an exercise has all its sets, logged or skipped.
w.savePlan([
  { machine: 'leg-press', plate: 7, targetReps: 10, targetSets: 3 },
  { machine: 'chest-press', plate: 5, targetReps: 10, targetSets: 3 },
])
w.goToExercise(0)
w.saveSet(set(10))
w.saveSet(set(10))
w.moveOnIfDone()
assert.equal(w.currentExercise().machine, 'leg-press', 'two of three sets: stays on leg press')
assert.ok(!w.workoutDone(), 'sets left: not done')
w.skipSet()
assert.equal(w.currentExercise().machine, 'chest-press', 'skipping the last set moves on')
const legPress = w.getWorkout().exercises.find((e) => e.machine === 'leg-press')
assert.deepEqual([legPress.sets.length, legPress.skipped], [2, 1], 'a skipped set is not a logged set')
w.saveSet(set(10))
w.saveSet(set(10))
w.saveSet(set(10))
w.moveOnIfDone()
assert.equal(w.currentExercise().machine, 'chest-press', 'nothing left: stays on the last one')
assert.ok(w.workoutDone(), 'every set logged or skipped: the workout is done')
w.finishWorkout()

// Swapping what's up next also swaps the plan, so setting up the machine brought forward keeps both the
// new order and its "swapped" mark, and the machine put off is still up next afterwards.
const entry = (machine, plate, extra) => ({ machine, plate, targetReps: 10, targetSets: 3, ...extra })
w.savePlan([entry('leg-press', 7), entry('chest-press', 5), entry('lat-pulldown', 6)])
w.saveSet(set(10))
w.swapUpNext()
w.startNextExercise()
w.startOnMachine('lat-pulldown', 6)
assert.deepEqual(order(), ['leg-press', 'lat-pulldown', 'chest-press'], 'setup keeps the swapped order')
assert.deepEqual([w.getWorkout().current, w.currentExercise().swapped], [1, true])
w.finishWorkout()

// Skipped sets survive a plan change, so a skipped exercise doesn't come back as up next.
w.savePlan([entry('leg-press', 7), entry('chest-press', 5)])
for (let i = 0; i < 3; i++) w.skipSet()
w.savePlan([...w.getPlan(), entry('leg-curl', 5)])
assert.equal(w.currentExercise().machine, 'chest-press', 'the skipped exercise stays skipped')
w.finishWorkout()

// 2-in-1 station: with no movement chosen it is the pulldown, and each movement has its own last plate.
w.savePlan([entry('pulldown-row', 9)])
w.saveSet({ ...set(10), plate: 9 })
w.startOnMachine('pulldown-row', 9, 'pulldown')
assert.equal(w.getWorkout().exercises.length, 1, 'choosing pulldown is not a second exercise')
assert.equal(w.suggestedPlate(w.currentExercise()), 9, 'never suggests a plate setup cannot offer')
w.finishWorkout()
assert.match(w.plateLine(entry('pulldown-row', 5, { mode: 'pulldown' })), /^Last time plate 9 /)
assert.match(w.plateLine(entry('pulldown-row', 5, { mode: 'row' })), /^Last time plate 7 /, 'the row keeps the plate logged earlier')

// Swapping the station away and back keeps its movement, and leaves none on the other machine.
const row = [entry('pulldown-row', 6, { mode: 'row' })]
assert.equal(w.swapInPlan(row, 0, 'seated-row')[0].mode, undefined)
assert.deepEqual(w.undoSwap(w.swapInPlan(row, 0, 'seated-row'), 0), row)
console.log('workout ok')
