import { MACHINE_ART } from '../data/machineArt.js'
import { machineById, plateKg } from '../data/machines.js'
import { exerciseKey, exerciseName, plateLine } from '../data/workout.js'

/** @typedef {import('../data/workout.js').PlanEntry} PlanEntry */
/** @typedef {import('../data/workout.js').LoggedSet} LoggedSet */

/** Left mouse button, touch or pen. @param {import('react').PointerEvent} e */
const isMainPress = (e) => e.pointerType !== 'mouse' || e.button === 0

// The start of a row: ≡ to drag it (or move it with the arrow keys), or a padlock once it has sets.
function RowHandle({ name, index, count, locked, onDrag, onMove }) {
  if (locked) {
    return (
      <span className="drag-handle locked" aria-label={`${name} has sets logged, so it stays in place`} title="Started, stays in place">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <rect x="5" y="10.5" width="14" height="10" rx="2.5" />
          <path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" />
        </svg>
      </span>
    )
  }
  return (
    <button
      type="button"
      className="drag-handle"
      aria-label={`Move ${name}, position ${index + 1} of ${count}. Drag or use the up and down arrow keys.`}
      onPointerDown={(e) => {
        if (!isMainPress(e)) return
        e.stopPropagation()
        e.preventDefault()
        onDrag(e, e.currentTarget.closest('li'))
      }}
      onKeyDown={(e) => {
        if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return
        e.preventDefault()
        onMove(index, e.key === 'ArrowUp' ? index - 1 : index + 1)
      }}
    >
      ≡
    </button>
  )
}

/**
 * One exercise on Today's plan (4).
 * @param {{
 *   entry: PlanEntry, index: number, count: number,
 *   sets: LoggedSet[], next: boolean, showPlates: boolean,
 *   dragging: boolean, onDrag: (e: import('react').PointerEvent<HTMLElement>, row: HTMLElement) => void,
 *   onHold: (e: import('react').PointerEvent<HTMLElement>) => void, onOpen: () => void, onMove: (from: number, to: number) => void, onRemove: () => void,
 *   onTaken: () => void, onUndoSwap: () => void,
 * }} props sets: logged today. next: it is up next. showPlates: this gym has a machine list.
 *   onDrag and onHold: from useReorder.
 */
export default function PlanRow({
  entry, index, count, sets, next, showPlates, dragging,
  onDrag, onHold, onOpen, onMove, onRemove, onTaken, onUndoSwap,
}) {
  const name = exerciseName(entry.machine, entry.mode)
  const started = sets.length > 0
  // After a set today, show the plate it was on: the next set starts there too (Log by hand).
  const lastPlate = sets.at(-1)?.plate
  const plateText = lastPlate ? `Now on plate ${lastPlate} (${plateKg(entry.machine, lastPlate)} kg)` : plateLine(entry)

  return (
    <li
      data-key={exerciseKey(entry)}
      className={`plan-row${next ? ' next' : ''}${dragging ? ' dragging' : ''}`}
      onPointerDown={(e) => {
        if (started || !isMainPress(e)) return
        if (/** @type {HTMLElement} */ (e.target).closest('.drag-handle, .remove-link, .taken-link, .undo-link')) return
        onHold(e)
      }}
      onClick={(e) => {
        if (!(/** @type {HTMLElement} */ (e.target).closest('button, a'))) onOpen()
      }}
    >
      <RowHandle name={name} index={index} count={count} locked={started} onDrag={onDrag} onMove={onMove} />
      <span className="plan-machine-art" aria-hidden="true">
        <img src={MACHINE_ART[entry.machine]} alt="" />
      </span>
      <div className="plan-info">
        <button type="button" className="plan-open-trigger" onClick={onOpen} aria-label={`Open ${name} setup`}>
          <strong>
            {index + 1}. {name}
          </strong>
          <span className="plan-chevron" aria-hidden="true">›</span>
        </button>
        <span className="meta">
          {entry.targetSets} sets · {showPlates ? plateText : 'Scan the machine to see its setup'}
          {started && ` · ${sets.length} logged`}
        </span>
        {next && <span className="up-next">Up next</span>}
        {entry.swappedFrom && (
          <span className="swapped-note">
            Instead of {machineById(entry.swappedFrom.machine)?.name.toLowerCase()} ·{' '}
            <button type="button" className="undo-link" onClick={onUndoSwap}>
              Undo
            </button>
          </span>
        )}
      </div>
      {/* Nothing logged yet: it can be removed, or swapped if the machine is taken. Once started,
          neither makes sense, so the row just shows its progress. */}
      {!started && (
        <div className="plan-row-actions">
          <button type="button" className="remove-link" onClick={onRemove} aria-label={`Remove ${name}`}>
            Remove
          </button>
          <button type="button" className="taken-link" onClick={onTaken}>
            <span aria-hidden="true">↻</span> Taken? Swap
          </button>
        </div>
      )}
    </li>
  )
}
