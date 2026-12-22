// Counts reps from one joint angle per frame (degrees, e.g. the knee on a leg press).
// A rep starts when the angle leaves the top and ends when it comes back to the top
// after passing the bottom. ponytail: fixed thresholds per joint, tune on real lifts.
export function createRepCounter({ top = 160, bottom = 125 } = {}) {
  let phase = 'top'
  let start = null
  let min = Infinity
  let max = -Infinity

  return function update(angle, t) {
    min = Math.min(min, angle)
    max = Math.max(max, angle)
    if (phase === 'top') {
      if (angle >= top || start === null) {
        start = t
        min = max = angle
      } else if (angle < bottom) {
        phase = 'bottom'
      }
      return null
    }
    if (angle < top) return null
    const rep = { ms: t - start, range: max - min }
    phase = 'top'
    start = t
    min = max = angle
    return rep
  }
}

// Angle at joint b (degrees) from three MediaPipe landmarks {x, y}, e.g. hip, knee, ankle.
export function jointAngle(a, b, c) {
  const deg = Math.abs(
    (Math.atan2(c.y - b.y, c.x - b.x) - Math.atan2(a.y - b.y, a.x - b.x)) * (180 / Math.PI),
  )
  return deg > 180 ? 360 - deg : deg
}

const median = (xs) => {
  const s = [...xs].sort((p, q) => p - q)
  const m = s.length >> 1
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2
}

// Typical rep from a list of reps, used as the "first set" yardstick.
export const baselineOf = (reps) => ({
  ms: median(reps.map((r) => r.ms)),
  range: median(reps.map((r) => r.range)),
})

// 'short' when range drops below 80% of the baseline, 'slow' when a rep takes 40% longer.
export function checkRep(rep, baseline) {
  if (!baseline) return null
  if (rep.range < baseline.range * 0.8) return 'short'
  if (rep.ms > baseline.ms * 1.4) return 'slow'
  return null
}
