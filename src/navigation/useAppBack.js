import { useEffect } from 'react'

/**
 * While `active`, the phone's back button runs `onBack` instead of leaving the screen. App.jsx sends
 * the event. Subscribes again after every render, so `onBack` always sees the current state.
 * @param {boolean} active @param {() => void} onBack
 */
export function useAppBack(active, onBack) {
  useEffect(() => {
    if (!active) return
    const handle = (e) => {
      e.preventDefault()
      onBack()
    }
    window.addEventListener('setsense:back', handle)
    return () => window.removeEventListener('setsense:back', handle)
  })
}
