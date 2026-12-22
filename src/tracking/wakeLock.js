// Keep the screen on while a screen is open, so the phone doesn't lock mid-set or mid-rest
// (a web app can't draw on the real lock screen). The browser drops the lock when the tab is
// hidden, so take it again on return. Where unsupported, the screen just locks as usual.
import { useEffect } from 'react'

export function useWakeLock() {
  useEffect(() => {
    let lock
    let left = false
    const take = async () => {
      try {
        lock = await navigator.wakeLock?.request('screen')
        if (left) lock?.release()
      } catch {
        // Refused, e.g. on low battery: the screen may lock.
      }
    }
    const onVisible = () => document.visibilityState === 'visible' && take()
    take()
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      left = true
      document.removeEventListener('visibilitychange', onVisible)
      lock?.release()
    }
  }, [])
}
