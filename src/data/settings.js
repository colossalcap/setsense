// App settings, kept on this phone. Onboarding (1 to 3) fills them in, Profile (#18) changes them.
// Only SIT Punggol has a machine list (machines.js); at other gyms people scan or log by hand.
const KEY = 'setsense.settings'

export const GYMS = [
  { id: 'sit-punggol', name: 'SIT Punggol Campus Gym', short: 'SIT Punggol', note: 'Nearest', hasMachines: true },
  { id: 'activesg-punggol', name: 'ActiveSG Gym, Punggol', short: 'ActiveSG Punggol' },
  { id: 'other', name: 'Another gym', short: 'Other gym' },
]

// The chosen gym, and whether machines.js has its machine list.
export const currentGym = () => GYMS.find((g) => g.id === getSettings().gym) ?? GYMS[0]

/**
 * Where cues play. Shared by Audio cues (3) and Profile (15).
 * @type {[Settings['cueOutput'], string][]}
 */
export const CUE_OUTPUTS = [
  ['earbuds', 'Earbuds'],
  ['speaker', 'Phone speaker'],
]

/**
 * @typedef {object} Settings
 * @property {string} gym id from GYMS
 * @property {null | 'allowed' | 'manual'} camera null: not asked yet; 'manual': log by hand. Simulated: nothing opens the real camera.
 * @property {'earbuds' | 'speaker'} cueOutput
 * @property {boolean} onboarded
 * @property {number} restSec default rest between sets
 * @property {'low' | 'medium' | 'high'} cueVolume
 * @property {string | null} heartRate paired device's name, null when not connected
 * @property {boolean} shareWorkouts off by default (privacy)
 */

/** @type {Settings} */
const defaults = {
  gym: GYMS[0].id,
  camera: null,
  cueOutput: 'earbuds',
  onboarded: false,
  restSec: 120,
  cueVolume: 'medium',
  heartRate: null,
  shareWorkouts: false,
}

/** @returns {Settings} */
export function getSettings() {
  try {
    return { ...defaults, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }
  } catch {
    return { ...defaults }
  }
}

/**
 * @param {Partial<Settings>} patch
 * @returns {Settings}
 */
export function saveSettings(patch) {
  const settings = { ...getSettings(), ...patch }
  try {
    localStorage.setItem(KEY, JSON.stringify(settings))
  } catch {
    // Storage blocked (private mode): settings just aren't kept between reloads.
  }
  return settings
}

// "Delete my data" on Profile: removes everything SetSense keeps on this phone.
export function deleteAllData() {
  try {
    Object.keys(localStorage)
      .filter((k) => k.startsWith('setsense.'))
      .forEach((k) => localStorage.removeItem(k))
  } catch {
    // Storage blocked: nothing was kept.
  }
}
