import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { prefersReducedMotion } from '../navigation/transition.js'

// Drag to reorder for a list whose rows are direct children with a `data-key`. A row is lifted by its
// handle straight away, or by holding it. The listeners sit on window, so moving rows in the DOM never
// drops the gesture. The lifted row follows the finger through the CSS variable --drag-y.

const HOLD_TO_DRAG_MS = 220
const HOLD_MOVE_CANCEL_PX = 8
const EDGE_PX = 22 // how far past the first and last row a lifted row can go
const EASE = 'cubic-bezier(0.2, 0.9, 0.2, 1)'

/** @typedef {{ pointerId: number, startX: number, startY: number, lastY: number, timerId: number }} Hold */
/** @typedef {{ pointerId: number, index: number, rowEl: HTMLElement, grabOffsetY: number, lastClientY: number, dragY: number }} Drag */

/** Run a CSS transition from the current inline styles, then clean up. @param {HTMLElement} el @param {string} transition */
function animateToRest(el, transition) {
  el.getBoundingClientRect() // apply the start position before the transition begins
  el.style.transition = transition
  el.style.transform = ''
  el.addEventListener('transitionend', () => (el.style.transition = ''), { once: true })
}

/**
 * @param {unknown[]} items the list as rendered; a new array means the rows may have moved
 * @param {(from: number, to: number) => boolean} onMove moves an item, or returns false if it can't
 */
export function useReorder(items, onMove) {
  const [draggingKey, setDraggingKey] = useState(/** @type {string | null} */ (null))
  const list = useRef(/** @type {HTMLOListElement | null} */ (null))
  const hold = useRef(/** @type {Hold | null} */ (null))
  const drag = useRef(/** @type {Drag | null} */ (null))
  const topsBefore = useRef(/** @type {Map<string, number> | null} */ (null))
  const dropped = useRef(/** @type {{ rowEl: HTMLElement, fromY: number } | null} */ (null))
  const ignoreClicksUntil = useRef(0)
  const latestOnMove = useRef(onMove)

  useEffect(() => {
    latestOnMove.current = onMove
  })

  const cancelHold = () => {
    if (hold.current) clearTimeout(hold.current.timerId)
    hold.current = null
  }

  /** @param {number} pointerId @param {HTMLElement} rowEl @param {number} clientY */
  const lift = (pointerId, rowEl, clientY) => {
    cancelHold()
    const index = [...(list.current?.children ?? [])].indexOf(rowEl)
    if (index < 0) return
    rowEl.style.setProperty('--drag-y', '0px')
    drag.current = {
      pointerId,
      index,
      rowEl,
      grabOffsetY: clientY - rowEl.getBoundingClientRect().top,
      lastClientY: clientY,
      dragY: 0,
    }
    ignoreClicksUntil.current = performance.now() + 600
    navigator.vibrate?.(18)
    setDraggingKey(rowEl.dataset.key ?? null)
  }

  // After a move, keep the lifted row under the finger and slide the others into their new slots.
  useLayoutEffect(() => {
    const listEl = list.current
    const before = topsBefore.current
    topsBefore.current = null
    if (!before || !listEl) return
    const active = drag.current
    if (active) {
      const slotTop = listEl.getBoundingClientRect().top + active.rowEl.offsetTop
      active.dragY = active.lastClientY - active.grabOffsetY - slotTop
      active.rowEl.style.setProperty('--drag-y', `${active.dragY}px`)
    }
    if (prefersReducedMotion()) return
    for (const el of /** @type {HTMLElement[]} */ ([...listEl.children])) {
      const oldTop = before.get(el.dataset.key ?? '')
      if (el === active?.rowEl || oldTop === undefined) continue
      const deltaY = oldTop - el.getBoundingClientRect().top
      if (Math.abs(deltaY) < 0.5) continue
      el.style.transition = 'none'
      el.style.transform = `translate3d(0, ${deltaY}px, 0)`
      animateToRest(el, `transform 220ms ${EASE}`)
    }
  }, [items])

  // Settle the dropped row from where it was let go into its slot.
  useLayoutEffect(() => {
    if (draggingKey !== null || !dropped.current) return
    const { rowEl, fromY } = dropped.current
    dropped.current = null
    if (prefersReducedMotion()) return
    rowEl.style.transition = 'none'
    rowEl.style.transform = `translate3d(0, ${fromY - 4}px, 0) scale(1.03)`
    animateToRest(rowEl, `transform 210ms ${EASE}, box-shadow 210ms ease`)
  }, [draggingKey])

  useEffect(() => {
    /** @param {PointerEvent} e */
    const onPointerMove = (e) => {
      const pending = hold.current
      if (pending && e.pointerId === pending.pointerId) {
        pending.lastY = e.clientY
        // Moving before the hold is up means scrolling, not dragging.
        if (Math.hypot(e.clientX - pending.startX, e.clientY - pending.startY) > HOLD_MOVE_CANCEL_PX) cancelHold()
        return
      }

      const active = drag.current
      const listEl = list.current
      if (!active || !listEl || e.pointerId !== active.pointerId) return

      const { rowEl } = active
      const listRect = listEl.getBoundingClientRect()
      const slotTop = listRect.top + rowEl.offsetTop
      const top = Math.min(
        listRect.bottom - rowEl.offsetHeight + EDGE_PX,
        Math.max(listRect.top - EDGE_PX, e.clientY - active.grabOffsetY),
      )
      active.lastClientY = e.clientY
      active.dragY = top - slotTop
      rowEl.style.setProperty('--drag-y', `${active.dragY}px`)

      // The new position is past every row whose middle the lifted row's middle has crossed.
      const rows = /** @type {HTMLElement[]} */ ([...listEl.children])
      const middle = top + rowEl.offsetHeight / 2
      const middleOf = (row) => listRect.top + row.offsetTop + row.offsetHeight / 2
      let target = active.index
      while (target > 0 && middle < middleOf(rows[target - 1])) target--
      while (target < rows.length - 1 && middle > middleOf(rows[target + 1])) target++
      if (target === active.index) return

      const tops = new Map(rows.map((row) => [row.dataset.key ?? '', row.getBoundingClientRect().top]))
      if (!latestOnMove.current(active.index, target)) return
      topsBefore.current = tops
      active.index = target
      navigator.vibrate?.(10)
    }

    /** @param {PointerEvent} e */
    const onPointerEnd = (e) => {
      if (e.pointerId === hold.current?.pointerId) cancelHold()
      const active = drag.current
      if (!active || e.pointerId !== active.pointerId) return
      drag.current = null
      ignoreClicksUntil.current = performance.now() + 350
      dropped.current = { rowEl: active.rowEl, fromY: active.dragY }
      active.rowEl.style.removeProperty('--drag-y')
      setDraggingKey(null)
    }

    // Keep the page from scrolling, and the long-press menu from opening, while a row is lifted.
    /** @param {TouchEvent} e */
    const onTouchMove = (e) => {
      if (drag.current) e.preventDefault()
    }
    /** @param {Event} e */
    const onContextMenu = (e) => {
      if (drag.current || hold.current) e.preventDefault()
    }

    window.addEventListener('pointermove', onPointerMove)
    window.addEventListener('pointerup', onPointerEnd)
    window.addEventListener('pointercancel', onPointerEnd)
    window.addEventListener('touchmove', onTouchMove, { passive: false })
    window.addEventListener('contextmenu', onContextMenu)
    return () => {
      cancelHold()
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerup', onPointerEnd)
      window.removeEventListener('pointercancel', onPointerEnd)
      window.removeEventListener('touchmove', onTouchMove)
      window.removeEventListener('contextmenu', onContextMenu)
    }
  }, [])

  return {
    list,
    draggingKey,
    /** Lift a row at once, for its drag handle. @param {import('react').PointerEvent<HTMLElement>} e @param {HTMLElement} rowEl */
    startDrag: (e, rowEl) => lift(e.pointerId, rowEl, e.clientY),
    /** Lift a row once it has been held for a moment. @param {import('react').PointerEvent<HTMLElement>} e */
    startHold: (e) => {
      const { pointerId, clientX, clientY, currentTarget: rowEl } = e
      cancelHold()
      const timerId = window.setTimeout(() => {
        if (hold.current?.pointerId === pointerId) lift(pointerId, rowEl, hold.current.lastY)
      }, HOLD_TO_DRAG_MS)
      hold.current = { pointerId, startX: clientX, startY: clientY, lastY: clientY, timerId }
    },
    /** True just after a drag, when the click that ends it should do nothing. */
    justDragged: () => performance.now() < ignoreClicksUntil.current,
  }
}
