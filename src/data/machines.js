// This gym's machines, and the one picked for the current exercise (by scan on 5 or from the list on 6).
// Seed data: SIT Punggol Campus Gym, the only gym with a machine list so far.
// listName: what Pick from list (6) shows, when it differs from name.
// plates: pins on the weight stack. kgPerPlate is what each numbered plate adds.
// setupMinPlate/setupMaxPlate limit the range shown on setup when only part of a stack is available.
const KEY = 'setsense.machine'
const MODE_KEY = 'setsense.machineMode'

export const MACHINES = [
  { id: 'pulldown-row', name: '2-in-1 pulldown and row', listName: 'Lat pulldown / Seated row (2-in-1)', group: 'Back', plates: 16, kgPerPlate: 5, setupMinPlate: 5, setupMaxPlate: 9, lastPlate: 7, lastEffort: 'Hard' },
  { id: 'lat-pulldown', name: 'Lat pulldown', group: 'Back', plates: 18, kgPerPlate: 5 },
  { id: 'seated-row', name: 'Seated row', group: 'Back', plates: 18, kgPerPlate: 5 },
  { id: 'chest-press', name: 'Chest press', group: 'Chest', plates: 18, kgPerPlate: 5 },
  { id: 'pec-fly', name: 'Pec fly / rear delt', group: 'Chest', plates: 16, kgPerPlate: 5 },
  { id: 'shoulder-press', name: 'Shoulder press', group: 'Shoulders', plates: 16, kgPerPlate: 5 },
  { id: 'leg-press', name: 'Leg press', group: 'Legs', plates: 20, kgPerPlate: 10 },
  { id: 'leg-extension', name: 'Leg extension', group: 'Legs', plates: 16, kgPerPlate: 5 },
  { id: 'leg-curl', name: 'Seated leg curl', group: 'Legs', plates: 16, kgPerPlate: 5 },
]

export const machineById = (id) => MACHINES.find((m) => m.id === id)

export const plateKg = (machineId, plate) => {
  const machine = machineById(machineId)
  return plate * (machine?.kgPerPlate ?? 5)
}

export function chooseMachine(id, mode = null) {
  try {
    localStorage.setItem(KEY, id)
    if (mode) localStorage.setItem(MODE_KEY, mode)
    else localStorage.removeItem(MODE_KEY)
  } catch {
    // Storage blocked (private mode): setup (7) falls back to the plan's machine.
  }
}

export function chosenMachine() {
  try {
    return machineById(localStorage.getItem(KEY))
  } catch {
    return undefined
  }
}

export function chosenMode() {
  try {
    return localStorage.getItem(MODE_KEY) || null
  } catch {
    return null
  }
}
