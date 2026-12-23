import { useMemo, useState } from 'react'
import { MACHINES, chooseMachine } from '../data/machines.js'
import { MACHINE_ART } from '../data/machineArt.js'
import { currentGym } from '../data/settings.js'
import { getPlan } from '../data/workout.js'

const GROUPS = ['All', 'Back', 'Chest', 'Legs', 'Shoulders']
const DISPLAY_ORDER = ['pulldown-row', 'lat-pulldown', 'chest-press', 'seated-row', 'shoulder-press', 'leg-press']
const orderedMachines = [...MACHINES].sort((a, b) => {
  const ai = DISPLAY_ORDER.indexOf(a.id)
  const bi = DISPLAY_ORDER.indexOf(b.id)
  return (ai < 0 ? Infinity : ai) - (bi < 0 ? Infinity : bi)
})

const listName = (machine) => machine.listName ?? machine.name

function MachineRow({ machine }) {
  return (
    <a href="#/setup" onClick={() => chooseMachine(machine.id)}>
      <span className="machine-list-icon machine-list-photo" aria-hidden="true">
        <img src={MACHINE_ART[machine.id]} alt="" />
      </span>
      <span>
        <strong>{listName(machine)}</strong>
        <small>{machine.group}</small>
      </span>
      <span className="machine-list-arrow" aria-hidden="true">›</span>
    </a>
  )
}

export default function PickFromList({ back = '/scan' }) {
  const [openedFrom] = useState(back)
  const [gym] = useState(currentGym)
  const [query, setQuery] = useState('')
  const [group, setGroup] = useState('All')
  const [planned] = useState(() => getPlan().map((p) => p.machine))
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase()
    return orderedMachines.filter((machine) => (group === 'All' || machine.group === group) && (!q || listName(machine).toLowerCase().includes(q)))
  }, [group, query])
  const inPlan = shown.filter((m) => planned.includes(m.id))
  const others = shown.filter((m) => !planned.includes(m.id))

  return (
    <section className="machine-list-screen">
      <div className="machine-screen-heading">
        <a className="premium-back-button" href={`#${openedFrom}`} aria-label="Back">‹ <span>Back</span></a>
        <h1>Machines at this gym</h1>
        <a className="machine-page-help" href="#/help" aria-label="Help">?</a>
      </div>

      <p className="screen-no">
        {gym.name}
        {gym.hasMachines && ` · ${MACHINES.length} machines`}
      </p>
      {!gym.hasMachines ? (
        <p className="machine-empty">We don't have this gym's machine list yet. Log the set by hand.</p>
      ) : (
        <>
          <label className="machine-search">
            <span className="visually-hidden">Search for a machine</span>
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search, for example row" />
          </label>

          <div className="machine-filters" aria-label="Filter machines by muscle group">
            {GROUPS.map((name) => (
              <button key={name} className={group === name ? 'active' : ''} onClick={() => setGroup(name)} aria-pressed={group === name}>
                {name}
              </button>
            ))}
          </div>

          <div className="machine-list" aria-live="polite">
            {inPlan.length > 0 && <h2 className="section-label">In today's plan</h2>}
            {inPlan.map((machine) => <MachineRow key={machine.id} machine={machine} />)}
            {inPlan.length > 0 && others.length > 0 && <h2 className="section-label">All machines</h2>}
            {others.map((machine) => <MachineRow key={machine.id} machine={machine} />)}
            {!shown.length && <p className="machine-empty">No matching machines found.</p>}
          </div>
        </>
      )}

      <p className="machine-list-help">Can't find it? <a href="#/log-set">Log by hand</a></p>
    </section>
  )
}
