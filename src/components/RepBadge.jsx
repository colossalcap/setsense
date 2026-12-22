import StatusChip from './StatusChip.jsx'
import { FLAG_LABEL } from '../tracking/replay.js'
import '../styles/replay.css'

// Names a flagged rep. Report issue 13: "!" is kept for form problems only, so a short-range rep
// gets the orange "!" chip, while a rep that slowed down (effort) is a plain word badge.
export default function RepBadge({ n, flag }) {
  if (!flag) return <StatusChip status="good">{`Rep ${n}: Good form`}</StatusChip>
  const text = `Rep ${n}: ${FLAG_LABEL[flag]}`
  return flag === 'short' ? <StatusChip status="check">{text}</StatusChip> : <span className="effort-badge">{text}</span>
}
