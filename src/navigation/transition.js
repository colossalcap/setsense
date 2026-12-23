import { flushSync } from 'react-dom'

let activeId = 0
let fallbackTimer = null

export const prefersReducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches

// On a laptop the phone frame (.layout) scrolls; on a phone the page does. Null when the page does.
function scrollingFrame() {
  const layout = document.querySelector('.layout')
  const scrolls = layout && layout.scrollHeight > layout.clientHeight && getComputedStyle(layout).overflowY !== 'visible'
  return scrolls ? layout : null
}

export const getScrollTop = () => scrollingFrame()?.scrollTop ?? window.scrollY

export function setScrollTop(y) {
  const frame = scrollingFrame()
  if (frame) frame.scrollTop = y
  window.scrollTo(0, y)
}

/**
 * Run a DOM state update inside an iOS-inspired View Transition (with a GPU-accelerated
 * CSS fallback when View Transitions are unavailable).
 * @param {'forward' | 'back' | 'tab' | 'sheet-open' | 'sheet-close'} direction
 * @param {() => void} update
 * @param {{ scrollTop?: number }} [options]
 */
export function runViewTransition(direction, update, options = {}) {
  const apply = () => {
    flushSync(update)
    if (options.scrollTop !== undefined) setScrollTop(options.scrollTop)
  }

  if (prefersReducedMotion()) {
    apply()
    return
  }

  const root = document.documentElement
  const id = ++activeId

  if (typeof document.startViewTransition === 'function') {
    root.dataset.nav = direction
    try {
      const vt = document.startViewTransition(apply)
      vt.finished.finally(() => {
        if (activeId === id) delete root.dataset.nav
      })
      return
    } catch {
      delete root.dataset.nav
    }
  }

  // Fallback for older browsers without View Transitions: smooth enter animation on .screen.
  apply()
  const screen = document.querySelector('.screen')
  if (!screen) return
  screen.classList.remove('nav-fb-forward', 'nav-fb-back', 'nav-fb-tab', 'nav-fb-sheet-open', 'nav-fb-sheet-close')
  void screen.offsetWidth
  const cls = `nav-fb-${direction}`
  screen.classList.add(cls)
  if (fallbackTimer !== null) clearTimeout(fallbackTimer)
  fallbackTimer = window.setTimeout(() => {
    screen.classList.remove(cls)
    fallbackTimer = null
  }, 380)
}
