// Stick-figure replay (10a). While a set runs, keep the last few seconds of joint angles so each
// counted rep can carry its own movement. When the set ends, keep only two reps for the replay:
// the rep that was furthest off, and a good rep to show dashed behind it. No video is involved,
// only the angles. One joint angle per frame for now; real pose tracking can pass its own angles in.
import { baselineOf } from './repCounter.js'

export const STEP_MS = 40 // one stored angle every 40 ms (25 per second) keeps a rep under 100 numbers

export function createRepRecorder(keepMs = 15000) {
  const frames = [] // [t, angle]
  return {
    add(angle, t) {
      frames.push([t, angle])
      while (frames[0][0] < t - keepMs) frames.shift()
    },
    // Angles over the last `ms`, one every STEP_MS. Read only, safe to call more than once.
    // Returns [] when the rep is longer than the history kept, rather than inventing frames.
    take(ms) {
      if (frames.length < 2) return []
      const end = frames.at(-1)[0]
      if (end - ms < frames[0][0] - STEP_MS) return []
      const out = []
      let j = 0
      for (let t = end - ms; t <= end; t += STEP_MS) {
        while (j < frames.length - 1 && frames[j + 1][0] < t) j++
        const [t0, a0] = frames[j]
        const [t1, a1] = frames[j + 1] ?? frames[j]
        const k = t1 > t0 ? Math.min(1, Math.max(0, (t - t0) / (t1 - t0))) : 0
        out.push(a0 + (a1 - a0) * k)
      }
      return out
    },
  }
}

// How far off a flagged rep is, on the same scale as checkRep: 1 means just past the limit.
function severity(rep, ref) {
  if (rep.flag === 'short') return (1 - rep.range / ref.range) / 0.2
  if (rep.flag === 'slow') return (rep.ms / ref.ms - 1) / 0.4
  return 0
}

const pack = ({ n, flag, ms, range, angles }) => ({
  n,
  flag: flag ?? null,
  ms: Math.round(ms),
  range: Math.round(range),
  angles: angles.map(Math.round),
})

// reps: [{ ms, range, flag, angles }] in the order they were done.
// baseline: the { ms, range } the reps were flagged against, so "worst" means the same thing as
// the flags. Always returns a replay when at least one rep has recorded angles (showing the last
// completed rep when no rep was flagged, so ending a set early still has a stick-figure replay).
export function pickReplay(reps, baseline) {
  const numbered = reps.map((r, i) => ({ ...r, n: i + 1 })).filter((r) => r.angles?.length > 1)
  if (!numbered.length) return undefined

  const flagged = numbered.filter((r) => r.flag)
  if (!flagged.length) {
    return {
      stepMs: STEP_MS,
      worst: pack(numbered.at(-1)),
      good: null,
      others: [],
    }
  }

  // The good rep is the clean rep closest to a typical one, not simply the best. When every rep
  // was flagged there is no good rep, and the replay shows the flagged rep on its own.
  const clean = numbered.filter((r) => !r.flag)
  let good = null
  if (clean.length) {
    const typical = baselineOf(clean)
    const offBy = (r) => Math.abs(r.ms / typical.ms - 1) + Math.abs(r.range / typical.range - 1)
    good = clean.reduce((a, b) => (offBy(b) < offBy(a) ? b : a))
  }

  const ref = baseline ?? good ?? baselineOf(numbered)
  const worst = flagged.reduce((a, b) => (severity(b, ref) > severity(a, ref) ? b : a))
  return {
    stepMs: STEP_MS,
    worst: pack(worst),
    good: good && pack(good),
    others: flagged.filter((r) => r !== worst).map((r) => ({ n: r.n, flag: r.flag })),
  }
}

// The newest set of an exercise that has a rep to replay. setNo counts from 1, latest is true
// when it is the set just done. Returns null when no set has a flagged rep yet.
export function latestReplay(ex) {
  const sets = ex?.sets ?? []
  const i = sets.findLastIndex((s) => s.replay)
  return i < 0 ? null : { replay: sets[i].replay, setNo: i + 1, latest: i === sets.length - 1 }
}

// Angle at time t (ms) into a stored rep. Holds the last pose once the rep is over.
export function angleAt(rep, stepMs, t) {
  const a = rep.angles
  const i = Math.max(0, t / stepMs)
  const lo = Math.min(Math.floor(i), a.length - 1)
  const hi = Math.min(lo + 1, a.length - 1)
  return a[lo] + (a[hi] - a[lo]) * (i - lo)
}

// Time (ms) of the deepest point of a rep, used for the still frame.
export function deepestAt(rep, stepMs) {
  return rep.angles.indexOf(Math.min(...rep.angles)) * stepMs
}

// Which drawing and which words fit the exercise. Matches on the machine id or the name.
export const MOVES = {
  legPress: {
    joint: 'knees',
    short: 'the sled stopped short',
    fix: 'lower the sled until your knees bend to about a right angle',
  },
  chestPress: {
    joint: 'elbows',
    short: "the handles didn't come all the way back",
    fix: 'let the handles come back until your hands are level with your chest',
  },
  shoulderPress: {
    joint: 'elbows',
    short: "the handles didn't come all the way down",
    fix: 'lower the handles to shoulder height before pressing up again',
  },
  pulldown: {
    joint: 'elbows',
    short: 'the bar stopped above your chin',
    fix: 'pull the bar down to your upper chest',
  },
  row: {
    joint: 'elbows',
    short: 'the handles stopped short of your body',
    fix: 'pull the handles in until they reach your stomach',
  },
}

export function moveOf(ex) {
  // The 2-in-1 station's id contains both words, so its saved movement decides.
  if (ex?.machine === 'pulldown-row') return ex.mode === 'row' ? 'row' : 'pulldown'
  const s = `${ex?.machine ?? ''} ${ex?.name ?? ''}`.toLowerCase()
  if (s.includes('leg')) return 'legPress'
  if (s.includes('shoulder')) return 'shoulderPress'
  if (s.includes('pulldown') || s.includes('pull')) return 'pulldown'
  if (s.includes('row')) return 'row'
  return 'chestPress'
}

export const FLAG_LABEL = { short: 'Short range', slow: 'Slowed down' }

const roundTo5 = (x) => Math.max(5, Math.round(x / 5) * 5)
const secs = (ms) => (ms / 1000).toFixed(1)

// One plain sentence on what went wrong (or went well), and one tip for the next set.
export function explain({ worst, good }, moveKey) {
  const move = MOVES[moveKey]
  if (!worst.flag) {
    return {
      sentence: `Rep ${worst.n} looked steady (${secs(worst.ms)} seconds) with full range of motion.`,
      tip: 'Keep this smooth pace and full range on your next set.',
    }
  }
  if (worst.flag === 'short') {
    // Only quote a difference when the good rep really went further.
    const sentence = good && good.range - worst.range >= 5
      ? `On rep ${worst.n} your ${move.joint} bent about ${roundTo5(good.range - worst.range)}° less than on your good reps, so ${move.short}.`
      : `On rep ${worst.n} your ${move.joint} didn't bend as far as usual, so ${move.short}.`
    return { sentence, tip: `Next set, ${move.fix}${good ? ', like the dashed green figure' : ''}.` }
  }
  const sentence = good && worst.ms - good.ms >= 100
    ? `Rep ${worst.n} took ${secs(worst.ms)} seconds, ${secs(worst.ms - good.ms)} seconds longer than your good reps, which usually means the weight is close to your limit.`
    : `Rep ${worst.n} took ${secs(worst.ms)} seconds, slower than usual, which usually means the weight is close to your limit.`
  return {
    sentence,
    tip: 'Keep each rep smooth and stop at your target. If your last reps keep slowing down, stay on this plate next time.',
  }
}
