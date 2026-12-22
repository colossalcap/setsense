// Side-on stick figure on a machine, posed from one joint angle (degrees, 180 = straight).
// Used by the stick-figure replay (10a): the rep to check in orange, a good rep faint behind it.
// ponytail: drawn from a single joint angle; once #6 keeps real pose points, draw those instead.

const rad = (d) => (d * Math.PI) / 180
const dir = (deg) => ({ x: Math.cos(rad(deg)), y: Math.sin(rad(deg)) }) // SVG y points down
const move = (p, deg, len) => ({ x: p.x + dir(deg).x * len, y: p.y + dir(deg).y * len })

// Two-part limb (thigh and shin, or upper arm and forearm) fixed at `root`. The end slides along
// `axis` (degrees), like a foot on the sled or a hand on a handle. bend: +1 or -1, which way the
// middle joint points.
function limb(root, len, angle, axis, bend) {
  const theta = rad(Math.min(178, Math.max(40, angle)))
  const reach = Math.sqrt(2 * len * len * (1 - Math.cos(theta)))
  const alpha = (Math.acos(Math.min(1, reach / (2 * len))) * 180) / Math.PI
  return { mid: move(root, axis + bend * alpha, len), end: move(root, axis, reach) }
}

const seated = { hip: { x: 130, y: 168 }, shoulder: { x: 130, y: 96 } }

// How far through the movement a joint angle is: 0 at the top (170°), 1 at full depth (90°).
const depthOf = (angle) => Math.min(1, Math.max(0, (170 - angle) / 80))

// For each exercise: the body at a given angle, plus the machine around it.
// pose(angle) returns { lines: [[p, q]], head, end } where end is the hand or foot that moves.
const SCENES = {
  legPress: {
    viewBox: '0 40 320 196', // reclined, so less height needed
    pose(angle) {
      const hip = { x: 118, y: 170 }
      const shoulder = move(hip, -122, 74)
      const leg = limb(hip, 72, angle, -16, -1)
      // Hands rest on the side handles beside the seat.
      const elbow = move(shoulder, 62, 38)
      const hand = move(elbow, 8, 30)
      return {
        lines: [
          [shoulder, hip],
          [hip, leg.mid],
          [leg.mid, leg.end],
          [shoulder, elbow],
          [elbow, hand],
        ],
        head: move(shoulder, -122, 20),
        end: leg.end,
        axis: -16,
      }
    },
    machine: (
      <>
        <path d="M58 70 L104 188 L150 188" />
        <path d="M118 196 L300 144" strokeDasharray="4 6" />
      </>
    ),
    // Footplate rides with the foot.
    handle: (end) => {
      const a = move(end, 74, 26)
      const b = move(end, -106, 26)
      return <path d={`M${a.x} ${a.y} L${b.x} ${b.y}`} />
    },
  },
  // Hand paths run from the top of the rep to full depth, offsets from the shoulder. At full depth
  // the hands end where each tip says: chest, shoulders, upper chest or stomach.
  chestPress: {
    pose: (angle) => arms(angle, { x: 98, y: 0 }, { x: 24, y: 14 }, (e) => e.y),
    machine: <path d="M112 70 L112 178 M96 182 L176 182 M140 182 L140 220" />,
    handle: (end) => <path d={`M${end.x} ${end.y - 12} L${end.x} ${end.y + 12} M${end.x} ${end.y} L${end.x + 40} ${end.y}`} />,
  },
  shoulderPress: {
    viewBox: '0 -44 320 280',
    pose: (angle) => arms(angle, { x: 12, y: -98 }, { x: 24, y: -6 }, (e) => e.y + 0.3 * e.x),
    machine: <path d="M112 60 L112 178 M96 182 L176 182 M140 182 L140 220" />,
    handle: (end) => <path d={`M${end.x - 14} ${end.y} L${end.x + 14} ${end.y} M${end.x + 14} ${end.y} L${end.x + 40} ${end.y + 30}`} />,
  },
  pulldown: {
    viewBox: '0 -44 320 280',
    pose: (angle) => arms(angle, { x: 14, y: -98 }, { x: 26, y: 6 }, (e) => e.y + 0.3 * e.x),
    machine: <path d="M96 182 L176 182 M140 182 L140 220 M150 150 L196 150 M140 -36 L250 -36 L250 220" />,
    handle: (end) => <path d={`M${end.x - 34} ${end.y} L${end.x + 34} ${end.y} M${end.x} ${end.y} L${end.x} -36`} />,
  },
  row: {
    pose: (angle) => arms(angle, { x: 96, y: 24 }, { x: 20, y: 36 }, (e) => -e.x),
    machine: <path d="M96 182 L176 182 M140 182 L140 220 M232 150 L232 220 L290 220 L290 120" />,
    handle: (end) => <path d={`M${end.x} ${end.y - 10} L${end.x} ${end.y + 10} M${end.x} ${end.y} L290 ${end.y + 8}`} />,
  },
}

// Seated upright, legs still. The hand moves from `top` to `bottom` (offsets from the shoulder)
// as the rep deepens, and the elbow sits where the upper arm and forearm meet. Of the two places
// it could go, `prefer` picks the one that scores higher, e.g. lower down or further back.
function arms(angle, top, bottom, prefer) {
  const { hip, shoulder } = seated
  const k = depthOf(angle)
  const end = { x: shoulder.x + top.x + (bottom.x - top.x) * k, y: shoulder.y + top.y + (bottom.y - top.y) * k }
  const arm = { end, mid: elbowFor(shoulder, end, 50, prefer) }
  const axis = (Math.atan2(bottom.y - top.y, bottom.x - top.x) * 180) / Math.PI
  const knee = { x: 188, y: 168 }
  return {
    lines: [
      [shoulder, hip],
      [hip, knee],
      [knee, { x: 190, y: 218 }],
      [shoulder, arm.mid],
      [arm.mid, arm.end],
    ],
    head: { x: 120, y: 70 },
    end: arm.end,
    axis,
  }
}

function elbowFor(shoulder, hand, len, prefer) {
  const dx = hand.x - shoulder.x
  const dy = hand.y - shoulder.y
  const d = Math.min(Math.hypot(dx, dy), 2 * len - 0.01)
  const h = Math.sqrt(len * len - (d / 2) ** 2)
  const mid = { x: (shoulder.x + hand.x) / 2, y: (shoulder.y + hand.y) / 2 }
  const n = { x: -dy / (Math.hypot(dx, dy) || 1), y: dx / (Math.hypot(dx, dy) || 1) }
  const a = { x: mid.x + n.x * h, y: mid.y + n.y * h }
  const b = { x: mid.x - n.x * h, y: mid.y - n.y * h }
  return prefer(a) >= prefer(b) ? a : b
}

function Figure({ scene, angle, className }) {
  const p = scene.pose(angle)
  return (
    <g className={className}>
      <g className="replay-handle">{scene.handle(p.end)}</g>
      {p.lines.map(([a, b], i) => (
        <line key={i} x1={a.x} y1={a.y} x2={b.x} y2={b.y} />
      ))}
      <line x1={p.lines[0][0].x} y1={p.lines[0][0].y} x2={p.head.x} y2={p.head.y + 13} />
      <circle cx={p.head.x} cy={p.head.y} r="13" />
    </g>
  )
}

// A short dashed line across the path of the moving hand or foot, at the good rep's deepest point.
function DepthMark({ scene, angle }) {
  const p = scene.pose(angle)
  const a = move(p.end, p.axis + 90, 22)
  const b = move(p.end, p.axis - 90, 22)
  return <path className="replay-depth" d={`M${a.x} ${a.y} L${b.x} ${b.y}`} />
}

export default function ReplayFigure({ move: moveKey, angle, goodAngle, goodDeepest, flagged = true, label }) {
  const scene = SCENES[moveKey] ?? SCENES.chestPress
  return (
    <svg className="replay-figure" viewBox={scene.viewBox ?? '0 0 320 236'} role="img" aria-label={label}>
      <g className="replay-machine">{scene.machine}</g>
      <line className="replay-floor" x1="16" y1="222" x2="304" y2="222" />
      {goodDeepest != null && <DepthMark scene={scene} angle={goodDeepest} />}
      {goodAngle != null && <Figure scene={scene} angle={goodAngle} className="replay-good" />}
      <Figure scene={scene} angle={angle} className={flagged ? 'replay-check' : 'replay-clean'} />
    </svg>
  )
}
