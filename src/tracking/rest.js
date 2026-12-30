// Rest countdown (10, 10b). The end time is saved with the workout, so it keeps going across screens.
import { useEffect, useRef, useState } from 'react'
import { restEndsAt } from '../data/workout.js'
import { CUES } from './cues.js'

export const clock = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`

// The current time, four times a second. It keeps going after the rest is over, so the lock
// screen's clock and Rest's Undo time limit stay current too.
export function useNow() {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 250)
    return () => clearInterval(id)
  }, [])
  return now
}

/** Seconds of rest left at `now`. @param {number} now */
export const restLeft = (now) => Math.max(0, Math.ceil((restEndsAt() - now) / 1000))

// Seconds of rest left, for screens that show the countdown (10, 10c).
export const useRestLeft = () => restLeft(useNow())

// The rest-over beep, run once by Layout so it plays whichever screen is open: Rest, the replay,
// Edit a set, Help or Today's plan. It beeps once per rest, and only for a rest it saw running,
// so reopening the app after a rest ended long ago stays quiet. It follows "a rest was running"
// rather than one end time, so a rest shortened to zero with − 30 s still beeps. End rest and
// Next set clear the rest (end time 0), which stays silent.
export function useRestEndCue() {
  const running = useRef(false)
  useEffect(() => {
    const id = setInterval(() => {
      const end = restEndsAt()
      if (!end) {
        running.current = false
      } else if (Date.now() < end) {
        running.current = true
      } else if (running.current) {
        running.current = false
        CUES.restOver.play()
      }
    }, 250)
    return () => clearInterval(id)
  }, [])
}
