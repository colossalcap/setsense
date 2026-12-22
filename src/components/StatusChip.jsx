// Colour never carries meaning alone: good = green + tick, check = orange + "!" + dashed border.
export default function StatusChip({ status = 'good', children }) {
  return (
    <span className={`status-chip ${status}`}>
      <span aria-hidden="true">{status === 'good' ? '✓' : '!'}</span> {children}
    </span>
  )
}
