import { getSettings } from '../data/settings.js'

// Audio cues. One place for what each cue sounds like, so Help (#15) can list and play them.
let ctx

// Cue volume set on Profile (15): beep gain and speech volume for each level.
const VOLUME = {
  low: { beep: 0.08, speech: 0.4 },
  medium: { beep: 0.2, speech: 0.7 },
  high: { beep: 0.4, speech: 1 },
}
const volume = () => VOLUME[getSettings().cueVolume] ?? VOLUME.medium

/** Unlock Web Audio inside a tap gesture so mid-set cues always play on mobile WebViews. */
export function unlockAudio() {
  try {
    ctx ??= new AudioContext()
    if (ctx.state === 'suspended') ctx.resume()
  } catch {
    // Audio unavailable in this environment.
  }
}

/** @param {number} ms @param {number} [delay] seconds */
export function beep(ms, delay = 0) {
  ctx ??= new AudioContext()
  if (ctx.state === 'suspended') ctx.resume()
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  osc.frequency.value = 880
  gain.gain.value = volume().beep
  osc.connect(gain).connect(ctx.destination)
  const t = ctx.currentTime + delay
  osc.start(t)
  osc.stop(t + ms / 1000)
}

/** @param {string} text */
export function say(text) {
  if (window.AndroidTTS?.speak) {
    window.AndroidTTS.speak(text, volume().speech)
    return
  }
  if (!('speechSynthesis' in window)) return
  speechSynthesis.cancel()
  const utterance = new SpeechSynthesisUtterance(text)
  utterance.volume = volume().speech
  speechSynthesis.speak(utterance)
}

const twoShortBeeps = () => {
  beep(120)
  beep(120, 0.22)
}

// text: shown on screen 9. when: what the sound means, for onboarding (3), Get ready (8) and Help (16).
/** @typedef {{ text: string, sound: string, when: string, play: () => void }} Cue */
export const CUES = {
  slow: {
    text: 'Steady, keep it smooth',
    sound: 'Two short beeps',
    when: 'Your reps are slowing down',
    play: twoShortBeeps,
  },
  short: {
    text: 'Go deeper, full range',
    sound: 'Spoken "go deeper, full range"',
    when: "That rep didn't go the full range",
    play: () => say('Go deeper, full range'),
  },
  twoLeft: { text: 'Two left', sound: 'Spoken "two left"', when: 'Two reps to go', play: () => say('two left') },
  done: { text: 'Target reached', sound: 'Spoken "done"', when: 'You hit your target reps', play: () => say('done') },
  restOver: {
    text: 'Rest over',
    sound: 'Three beeps',
    when: 'Rest is over, time for your next set',
    play: () => [0, 0.3, 0.6].forEach((d) => beep(200, d)),
  },
}

// Which cue (if any) follows a rep. Form flags win over the countdown.
export function cueAfterRep(flag, repsLeft) {
  if (flag) return CUES[flag]
  if (repsLeft === 2) return CUES.twoLeft
  if (repsLeft === 0) return CUES.done
  return null
}
