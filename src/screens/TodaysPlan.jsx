import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import BigButton from '../components/BigButton.jsx'
import FinishWorkout from '../components/FinishWorkout.jsx'
import MachineTakenSheet from '../components/MachineTakenSheet.jsx'
import { MACHINE_ART } from '../data/machineArt.js'
import { MACHINES, chooseMachine, machineById, plateKg } from '../data/machines.js'
import { GYMS, getSettings, saveSettings } from '../data/settings.js'
import {
  doLater,
  exerciseKey,
  exerciseName,
  getPlan,
  getWorkout,
  plateLine,
  sameExercise,
  savePlan,
  startPlate,
  swapInPlan,
  undoSwap,
  workoutDone,
} from '../data/workout.js'
import '../styles/plan.css'

/** @typedef {import('../data/workout.js').PlanEntry} PlanEntry */

// Screen 4. Today's exercises in order, with the one up next highlighted. Tap an exercise to open
// its machine setup; hold an exercise or drag ≡ (or use the arrow keys on it) to reorder.

const today = new Intl.DateTimeFormat('en-SG', { weekday: 'short', day: 'numeric', month: 'short' })
const HOLD_TO_DRAG_MS = 220
const HOLD_MOVE_CANCEL_PX = 8

/** Move one item in a list. @template T @param {T[]} list @param {number} from @param {number} to */
function moved(list, from, to) {
  const next = [...list]
  next.splice(to, 0, ...next.splice(from, 1))
  return next
}

/** @param {PlanEntry} entry */
function openMachineSetup(entry) {
  chooseMachine(entry.machine, entry.mode ?? null)
  location.hash = '#/setup'
}

export default function TodaysPlan({ covered = false }) {
  const [plan, setPlan] = useState(getPlan)
  const [gym, setGym] = useState(() => getSettings().gym)
  const [manual, setManual] = useState(() => getSettings().camera === 'manual') // log by hand, no scan or tracking
  const [date] = useState(() => today.format(Date.now()).replace(',', '')) // "Thu 8 Oct"
  const [adding, setAdding] = useState(false)
  const [taken, setTaken] = useState(/** @type {number | null} */ (null)) // row whose machine is taken (4a)
  const [draggingKey, setDraggingKey] = useState(/** @type {string | null} */ (null))
  const [announce, setAnnounce] = useState('')
  const list = useRef(/** @type {HTMLOListElement | null} */ (null))
  const planRef = useRef(plan)
  const dragRef = useRef(
    /**
     * @type {{
     *   pointerId: number,
     *   key: string,
     *   index: number,
     *   rowEl: HTMLElement,
     *   grabOffsetY: number,
     *   rowHeight: number,
     *   lastClientY: number,
     *   currentDragY: number,
     * } | null}
     */ (null),
  )
  const holdRef = useRef(
    /**
     * @type {{
     *   pointerId: number,
     *   key: string,
     *   rowEl: HTMLElement,
     *   startX: number,
     *   startY: number,
     *   lastY: number,
     *   timerId: number,
     * } | null}
     */ (null),
  )
  const flipRectsRef = useRef(/** @type {Map<string, number> | null} */ (null))
  const dropSettleRef = useRef(/** @type {{ rowEl: HTMLElement, fromY: number } | null} */ (null))
  const suppressClickRef = useRef(false)
  const suppressTimerRef = useRef(/** @type {number | null} */ (null))

  const { cueOutput, heartRate } = getSettings()
  const workout = getWorkout()
  const upNextEx = workout.exercises[workout.current]
  const anyLogged = workout.exercises.some((ex) => ex.sets.length > 0)
  // Plates and kg come from the gym's machine list (machines.js); other gyms scan the machine first.
  const hasMachines = GYMS.find((g) => g.id === gym)?.hasMachines

  useEffect(() => {
    if (!adding || covered) return
    const onBack = (e) => {
      e.preventDefault()
      setAdding(false)
    }
    window.addEventListener('setsense:back', onBack)
    return () => window.removeEventListener('setsense:back', onBack)
  }, [adding, covered])

  /** @param {PlanEntry[]} next */
  const update = (next) => {
    planRef.current = next
    setPlan(next)
    savePlan(next)
  }

  // An exercise with a set logged keeps its place: it can't be dragged, and nothing moves past it.
  /** @param {PlanEntry} entry */
  const started = (entry) => getWorkout().exercises.some((ex) => sameExercise(ex, entry) && ex.sets.length > 0)

  /** @param {number} from @param {number} to */
  const canMove = (from, to) => {
    const current = planRef.current
    if (to < 0 || to >= current.length || to === from) return false
    return !current.slice(Math.min(from, to), Math.max(from, to) + 1).some(started)
  }

  /** @param {number} from @param {number} to */
  const move = (from, to) => {
    if (!canMove(from, to)) return false
    const current = planRef.current
    const moving = current[from]
    update(moved(current, from, to))
    setAnnounce(`${exerciseName(moving.machine, moving.mode)} moved to position ${to + 1}`)
    return true
  }

  const suppressClicksBriefly = (ms) => {
    suppressClickRef.current = true
    if (suppressTimerRef.current !== null) clearTimeout(suppressTimerRef.current)
    suppressTimerRef.current = window.setTimeout(() => {
      suppressClickRef.current = false
      suppressTimerRef.current = null
    }, ms)
  }

  /** @param {PlanEntry} entry */
  const openExercise = (entry) => {
    if (suppressClickRef.current) return
    openMachineSetup(entry)
  }

  const cancelHold = () => {
    if (!holdRef.current) return
    clearTimeout(holdRef.current.timerId)
    holdRef.current = null
  }

  /** @param {number} pointerId @param {string} key @param {number} index @param {HTMLElement} rowEl @param {number} clientY */
  const beginDrag = (pointerId, key, index, rowEl, clientY) => {
    cancelHold()
    const rect = rowEl.getBoundingClientRect()
    rowEl.style.setProperty('--drag-y', '0px')
    dragRef.current = {
      pointerId,
      key,
      index,
      rowEl,
      grabOffsetY: clientY - rect.top,
      rowHeight: rect.height,
      lastClientY: clientY,
      currentDragY: 0,
    }
    suppressClicksBriefly(600)
    navigator.vibrate?.(18)
    setDraggingKey(key)
  }

  // Smoothly FLIP sibling cards into their new slots and keep the floating card anchored to the finger.
  useLayoutEffect(() => {
    const listEl = list.current
    const prevRects = flipRectsRef.current
    if (prevRects && listEl) {
      flipRectsRef.current = null
      const active = dragRef.current
      if (active) {
        const listRect = listEl.getBoundingClientRect()
        const newLayoutTop = listRect.top + active.rowEl.offsetTop
        const newDragY = active.lastClientY - active.grabOffsetY - newLayoutTop
        active.rowHeight = active.rowEl.offsetHeight
        active.currentDragY = newDragY
        active.rowEl.style.setProperty('--drag-y', `${newDragY}px`)
      }

      const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
      if (!reduced) {
        for (const child of listEl.children) {
          const el = /** @type {HTMLElement} */ (child)
          if (active && el === active.rowEl) continue
          const oldTop = prevRects.get(el.dataset.key ?? '')
          if (oldTop === undefined) continue
          const deltaY = oldTop - el.getBoundingClientRect().top
          if (Math.abs(deltaY) < 0.5) continue
          el.style.transition = 'none'
          el.style.transform = `translate3d(0, ${deltaY}px, 0)`
          el.getBoundingClientRect()
          el.style.transition = 'transform 220ms cubic-bezier(0.2, 0.9, 0.2, 1)'
          el.style.transform = ''
          const cleanup = () => {
            el.style.transition = ''
            el.removeEventListener('transitionend', cleanup)
          }
          el.addEventListener('transitionend', cleanup)
        }
      }
    }
  }, [plan])

  // Gently settle the dropped card from its floating offset back into its final resting slot.
  useLayoutEffect(() => {
    if (draggingKey !== null) return
    const drop = dropSettleRef.current
    if (!drop) return
    dropSettleRef.current = null
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const { rowEl, fromY } = drop
    rowEl.style.transition = 'none'
    rowEl.style.transform = `translate3d(0, ${fromY - 4}px, 0) scale(1.03)`
    rowEl.getBoundingClientRect()
    rowEl.style.transition = 'transform 210ms cubic-bezier(0.2, 0.9, 0.2, 1), box-shadow 210ms ease'
    rowEl.style.transform = ''
    const cleanup = () => {
      rowEl.style.transition = ''
      rowEl.removeEventListener('transitionend', cleanup)
    }
    rowEl.addEventListener('transitionend', cleanup)
  }, [draggingKey])

  // Track active drags and pending long-press holds on window so DOM reordering never drops the gesture.
  useEffect(() => {
    const finishDrag = () => {
      const active = dragRef.current
      if (!active) return
      dragRef.current = null
      suppressClicksBriefly(350)
      dropSettleRef.current = { rowEl: active.rowEl, fromY: active.currentDragY }
      active.rowEl.style.removeProperty('--drag-y')
      setDraggingKey(null)
    }

    const onPointerMove = (e) => {
      const pending = holdRef.current
      if (pending && e.pointerId === pending.pointerId) {
        pending.lastY = e.clientY
        if (Math.hypot(e.clientX - pending.startX, e.clientY - pending.startY) > HOLD_MOVE_CANCEL_PX) {
          cancelHold()
        }
        return
      }

      const active = dragRef.current
      const listEl = list.current
      if (!active || !listEl || e.pointerId !== active.pointerId) return

      active.lastClientY = e.clientY
      const listRect = listEl.getBoundingClientRect()
      const layoutTop = listRect.top + active.rowEl.offsetTop
      const rawDragY = e.clientY - active.grabOffsetY - layoutTop
      const minTop = listRect.top - 22
      const maxTop = listRect.bottom - active.rowHeight + 22
      const clampedTop = Math.min(maxTop, Math.max(minTop, layoutTop + rawDragY))
      const dragY = clampedTop - layoutTop
      active.currentDragY = dragY
      active.rowEl.style.setProperty('--drag-y', `${dragY}px`)

      const rows = /** @type {HTMLElement[]} */ ([...listEl.children])
      const dragCenterY = layoutTop + dragY + active.rowHeight / 2
      let target = active.index
      while (target > 0) {
        const prevRow = rows[target - 1]
        const prevCenter = listRect.top + prevRow.offsetTop + prevRow.offsetHeight / 2
        if (dragCenterY < prevCenter) target--
        else break
      }
      while (target < rows.length - 1) {
        const nextRow = rows[target + 1]
        const nextCenter = listRect.top + nextRow.offsetTop + nextRow.offsetHeight / 2
        if (dragCenterY > nextCenter) target++
        else break
      }

      if (target !== active.index && canMove(active.index, target)) {
        const rects = new Map()
        for (const row of rows) rects.set(row.dataset.key ?? '', row.getBoundingClientRect().top)
        flipRectsRef.current = rects
        if (move(active.index, target)) {
          active.index = target
          navigator.vibrate?.(10)
        } else {
          flipRectsRef.current = null
        }
      }
    }

    const onPointerEnd = (e) => {
      if (holdRef.current && e.pointerId === holdRef.current.pointerId) cancelHold()
      if (dragRef.current && e.pointerId === dragRef.current.pointerId) finishDrag()
    }

    // Keep scrolling locked while a card is actively lifted and dragged on touch screens.
    const onTouchMove = (e) => {
      if (dragRef.current) e.preventDefault()
    }

    const onContextMenu = (e) => {
      if (dragRef.current || holdRef.current) e.preventDefault()
    }

    window.addEventListener('pointermove', onPointerMove)
    window.addEventListener('pointerup', onPointerEnd)
    window.addEventListener('pointercancel', onPointerEnd)
    window.addEventListener('touchmove', onTouchMove, { passive: false })
    window.addEventListener('contextmenu', onContextMenu)
    return () => {
      cancelHold()
      if (suppressTimerRef.current !== null) clearTimeout(suppressTimerRef.current)
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerup', onPointerEnd)
      window.removeEventListener('pointercancel', onPointerEnd)
      window.removeEventListener('touchmove', onTouchMove)
      window.removeEventListener('contextmenu', onContextMenu)
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // Removing the last exercise with sets left finishes the workout, like logging its last set does.
  /** @param {number} i */
  const remove = (i) => {
    update(plan.filter((_, j) => j !== i))
    if (workoutDone() && getWorkout().exercises.some((ex) => ex.sets.length > 0)) location.hash = '#/summary'
  }

  const notInPlan = MACHINES.filter((m) => !plan.some((p) => p.machine === m.id))

  return (
    <>
      <section className="plan-hero" aria-labelledby="plan-title">
        <img className="plan-hero-art" src="./setsense-athlete.webp" alt="" />
        <span className="plan-eyebrow">Your workout</span>
        <div className="plan-title-row">
          <h1 id="plan-title">Today's plan</h1>
        </div>
        <div className="plan-meta">
          {/* A clear chip over a real <select>, so the phone's own picker opens. */}
          <label className="gym-chip">
            {GYMS.find((g) => g.id === gym)?.short} ▾ Change
            <select
              aria-label="Change gym"
              value={gym}
              onChange={(e) => {
                setGym(e.target.value)
                saveSettings({ gym: e.target.value })
              }}
            >
              {GYMS.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </select>
          </label>
          <span className="plan-date">{date}</span>
        </div>
        <ul className="info-chips">
          <li>
            <span aria-hidden="true">🎧</span> Cues {cueOutput === 'earbuds' ? 'in earbuds' : 'on speaker'}
          </li>
          <li>Heart rate {heartRate ? 'on' : 'off'}</li>
        </ul>
      </section>

      {!plan.length ? (
        // Nothing to scan or log yet: say so, and open the list of machines to add.
        <section className="card plan-empty" aria-live="polite">
          <strong>No exercises yet</strong>
          <p className="meta">Add an exercise first, then scan its machine or log a set by hand.</p>
          {!adding && <BigButton onClick={() => setAdding(true)}>+ Add exercise</BigButton>}
        </section>
      ) : manual ? (
        <>
          <div className="ready-warning">
            <span className="status-dot check" aria-hidden="true">
              !
            </span>
            <p>
              <strong>Manual mode: camera off.</strong> No form or effort cues.{' '}
              <button
                className="text-link"
                onClick={() => {
                  saveSettings({ camera: 'allowed' })
                  setManual(false)
                }}
              >
                Turn camera on
              </button>
            </p>
          </div>
          <BigButton to="/log-set">+ Log a set</BigButton>
        </>
      ) : (
        <BigButton to="/scan">
          <span className="scan-icon-wrap" aria-hidden="true">
            <svg className="scan-icon" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M2 7V2h5M13 2h5v5M18 13v5h-5M7 18H2v-5M6 10h8" />
            </svg>
          </span>
          <span className="scan-button-copy">
            <small>Ready for your next set?</small>
            <strong>Scan a machine</strong>
          </span>
          <span className="scan-button-arrow" aria-hidden="true">→</span>
        </BigButton>
      )}

      {plan.length > 0 && (
        <div className="plan-heading">
          <h2>Exercises</h2>
          <span className="meta">Hold or drag ≡ to reorder</span>
        </div>
      )}
      <p className="visually-hidden" aria-live="polite">
        {announce}
      </p>
      <ol className={`plan-list${draggingKey ? ' is-dragging' : ''}`} ref={list}>
        {plan.map((entry, i) => {
          // Machine plus movement, so the 2-in-1's row and pulldown are separate rows with their own status.
          const key = exerciseKey(entry)
          const name = exerciseName(entry.machine, entry.mode)
          const next = !!upNextEx && sameExercise(entry, upNextEx)
          const sets = workout.exercises.find((ex) => sameExercise(ex, entry))?.sets ?? []
          const logged = sets.length
          const isDragging = draggingKey === key
          // After a set today, show the plate it was on: the next set starts there too (Log by hand).
          const lastPlate = sets.at(-1)?.plate
          const plateText = lastPlate ? `Now on plate ${lastPlate} (${plateKg(entry.machine, lastPlate)} kg)` : plateLine(entry.machine, entry.plate)
          return (
            <li
              key={key}
              data-key={key}
              className={`plan-row${next ? ' next' : ''}${isDragging ? ' dragging' : ''}`}
              onPointerDown={(e) => {
                if (logged > 0) return
                if (e.pointerType === 'mouse' && e.button !== 0) return
                const target = /** @type {HTMLElement} */ (e.target)
                if (target.closest('.drag-handle, .remove-link, .taken-link, .undo-link')) return
                const rowEl = e.currentTarget
                const pointerId = e.pointerId
                const startX = e.clientX
                const startY = e.clientY
                cancelHold()
                const timerId = window.setTimeout(() => {
                  const latestHold = holdRef.current
                  if (!latestHold || latestHold.pointerId !== pointerId) return
                  const currentIndex = planRef.current.findIndex((p) => exerciseKey(p) === key)
                  if (currentIndex < 0 || started(planRef.current[currentIndex])) {
                    cancelHold()
                    return
                  }
                  beginDrag(pointerId, key, currentIndex, rowEl, latestHold.lastY)
                }, HOLD_TO_DRAG_MS)
                holdRef.current = { pointerId, key, rowEl, startX, startY, lastY: startY, timerId }
              }}
              onClick={(e) => {
                if (suppressClickRef.current) return
                const target = /** @type {HTMLElement} */ (e.target)
                if (target.closest('button, a')) return
                openExercise(entry)
              }}
            >
              {logged > 0 ? (
                <span className="drag-handle locked" aria-label={`${name} has sets logged, so it stays in place`} title="Started, stays in place">
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <rect x="5" y="10.5" width="14" height="10" rx="2.5" />
                    <path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" />
                  </svg>
                </span>
              ) : (
              <button
                type="button"
                className="drag-handle"
                aria-label={`Move ${name}, position ${i + 1} of ${plan.length}. Drag or use the up and down arrow keys.`}
                onPointerDown={(e) => {
                  if (e.pointerType === 'mouse' && e.button !== 0) return
                  e.stopPropagation()
                  e.preventDefault()
                  const rowEl = e.currentTarget.closest('li')
                  if (rowEl) beginDrag(e.pointerId, key, i, rowEl, e.clientY)
                }}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
                    e.preventDefault()
                    move(i, e.key === 'ArrowUp' ? i - 1 : i + 1)
                  }
                }}
              >
                ≡
              </button>
              )}
              <span className="plan-machine-art" aria-hidden="true">
                <img src={MACHINE_ART[entry.machine]} alt="" />
              </span>
              <div className="plan-info">
                <button
                  type="button"
                  className="plan-open-trigger"
                  onClick={() => openExercise(entry)}
                  aria-label={`Open ${name} setup`}
                >
                  <strong>
                    {i + 1}. {name}
                  </strong>
                  <span className="plan-chevron" aria-hidden="true">›</span>
                </button>
                <span className="meta">
                  {entry.targetSets} sets · {hasMachines ? plateText : 'Scan the machine to see its setup'}
                  {logged > 0 && ` · ${logged} logged`}
                </span>
                {next && <span className="up-next">Up next</span>}
                {entry.swappedFrom && (
                  <span className="swapped-note">
                    Instead of {machineById(entry.swappedFrom.machine)?.name.toLowerCase()} ·{' '}
                    <button type="button" className="undo-link" onClick={() => update(undoSwap(plan, i))}>
                      Undo
                    </button>
                  </span>
                )}
              </div>
              {/* Nothing logged yet: it can be removed, or swapped if the machine is taken. Once started,
                  neither makes sense, so the row just shows its progress. */}
              {!logged && (
                <div className="plan-row-actions">
                  <button type="button" className="remove-link" onClick={() => remove(i)} aria-label={`Remove ${name}`}>
                    Remove
                  </button>
                  <button type="button" className="taken-link" onClick={() => setTaken(i)}>
                    <span aria-hidden="true">↻</span> Taken? Swap
                  </button>
                </div>
              )}
            </li>
          )
        })}
      </ol>

      {adding && (
        <div className="card add-list">
          <strong>Add an exercise</strong>
          {notInPlan.map((m) => (
            <button
              key={m.id}
              className="add-option"
              onClick={() => {
                update([...plan, { machine: m.id, plate: startPlate(m.id), targetReps: 10, targetSets: 3 }])
                setAdding(false)
              }}
            >
              {m.name} <span className="meta">{m.group}</span>
            </button>
          ))}
          {!notInPlan.length && <p className="meta">Every machine at this gym is already in your plan.</p>}
        </div>
      )}

      <div className="plan-actions">
        {/* With an empty plan the card above has the Add button; this one is only Cancel then. */}
        {(plan.length > 0 || adding) && (
          <BigButton variant="secondary" onClick={() => setAdding(!adding)} aria-expanded={adding}>
            <span className="button-icon" aria-hidden="true">{adding ? '×' : '+'}</span>
            {adding ? 'Cancel' : 'Add exercise'}
          </BigButton>
        )}
        {manual ? (
          anyLogged && <FinishWorkout className="big-button secondary" />
        ) : plan.length > 0 && (
          <BigButton to="/log-set" variant="secondary">
            <span className="button-icon" aria-hidden="true">✎</span>
            Log by hand
          </BigButton>
        )}
      </div>

      <MachineTakenSheet
        entry={taken === null ? null : plan[taken]}
        plan={plan}
        onSwap={(machine) => {
          if (taken !== null) update(swapInPlan(plan, taken, machine))
          setTaken(null)
        }}
        onLater={() => {
          if (taken !== null) update(doLater(plan, taken))
          setTaken(null)
        }}
        onClose={() => setTaken(null)}
      />
    </>
  )
}
