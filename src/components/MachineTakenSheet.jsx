import { useEffect, useRef } from 'react'
import { MACHINES, machineById } from '../data/machines.js'

/** @typedef {import('../data/workout.js').PlanEntry} PlanEntry */

// Machine is taken (4a): a pop-up over Today's plan. Offers this gym's other machines for the
// same muscles, or doing it later. Uses the same bottom sheet as "Finish workout?".
/**
 * @param {{ entry: PlanEntry | null, plan: PlanEntry[], onSwap: (machine: string) => void,
 *   onLater: () => void, onClose: () => void }} props entry: the taken exercise, null when closed.
 */
export default function MachineTakenSheet({ entry, plan, onSwap, onLater, onClose }) {
  const dialog = useRef(/** @type {HTMLDialogElement | null} */ (null))

  useEffect(() => {
    if (entry && !dialog.current?.open) dialog.current?.showModal()
    if (!entry && dialog.current?.open) dialog.current.close()
  }, [entry])

  const machine = entry && machineById(entry.machine)
  const name = machine?.name ?? entry?.machine ?? ''
  const others = MACHINES.filter((m) => m.group === machine?.group && !plan.some((p) => p.machine === m.id))

  return (
    // Escape and tapping the dimmed area close it, like Cancel.
    <dialog
      ref={dialog}
      className="sheet"
      aria-labelledby="taken-title"
      onClose={onClose}
      onClick={(e) => e.target === dialog.current && onClose()}
    >
      {entry && (
        <div className="sheet-body">
          <span className="sheet-grip" aria-hidden="true" />
          <h2 id="taken-title">{name} is taken</h2>
          <p className="meta">
            {others.length
              ? `Pick another exercise for your ${machine?.group.toLowerCase()}, or come back to it later.`
              : 'Come back to it later.'}
          </p>
          {others.map((m) => (
            <button key={m.id} className="sheet-option" onClick={() => onSwap(m.id)}>
              <span>
                <strong>{m.name}</strong>
                <span className="meta">Machine · Scan it to see setup</span>
              </span>
              <span aria-hidden="true">›</span>
            </button>
          ))}
          <button className="sheet-option" onClick={onLater}>
            <span>
              <strong>Do it later</strong>
              <span className="meta">Moves {name.toLowerCase()} to the end of today's list</span>
            </span>
            <span aria-hidden="true">›</span>
          </button>
          {others.length > 0 && <p className="meta small-note">You can undo a swap from Today's plan.</p>}
          <button className="big-button secondary" onClick={onClose}>
            Cancel
          </button>
        </div>
      )}
    </dialog>
  )
}
