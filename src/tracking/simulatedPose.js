// Stand-in pose until real tracking, such as MediaPipe, supplies the real thing.
import { useEffect, useState } from 'react'

// Knee angle: reps 1-2 are clean baseline reps, reps 3-4 are short-range reps (triggering the
// spoken range form cue during demos), reps 5-8 are steady, rep 9 slows down and rep 10 is short-range.
const REP_MS = [1900, 1900, 2200, 2200, 2000, 2050, 2100, 2150, 2950, 2200]
const repMs = (i) => REP_MS[i] ?? 2000 * (1 + 0.06 * i)
const depth = (i) => (i === 2 || i === 3 || i === 9 ? 50 : 80)

export function simulatedKneeAngle(t) {
  let i = 0
  while (t >= repMs(i)) t -= repMs(i++)
  return 170 - (depth(i) * (1 - Math.cos((2 * Math.PI * t) / repMs(i)))) / 2
}

// Is the upper body in view? Pretends the person steps into frame 1.5 s after the screen opens.
export function useInView(initial = false) {
  const [inView, setInView] = useState(initial)
  useEffect(() => {
    const id = setTimeout(() => setInView(true), 1500)
    return () => clearTimeout(id)
  }, [])
  return inView
}
