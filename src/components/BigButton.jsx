import { useRef } from 'react'

const DOUBLE_TAP_MS = 600

// Links render as <a>, actions as <button>. One primary (filled) button per screen.
/**
 * @param {{
 *   to?: string,
 *   onClick?: (e: import('react').MouseEvent) => void,
 *   variant?: string,
 *   children: import('react').ReactNode,
 *   [attr: string]: unknown,
 * }} props `to` makes it a link. variant: 'primary' or 'secondary', optionally plus ' danger'.
 *   Other attributes (disabled, aria-label...) pass through.
 */
export default function BigButton({ to, onClick, variant = 'primary', children, ...rest }) {
  const className = `big-button ${variant}`
  // The next screen takes a moment to appear. Without this, a double tap on "Save set" saves two sets.
  const lastTap = useRef(-Infinity)
  const followOnce = (e) => {
    if (e.timeStamp - lastTap.current < DOUBLE_TAP_MS) {
      e.preventDefault()
      return
    }
    lastTap.current = e.timeStamp
    onClick?.(e)
  }
  if (to) {
    return (
      <a className={className} href={`#${to}`} onClick={followOnce} {...rest}>
        {children}
      </a>
    )
  }
  return (
    <button className={className} onClick={onClick} {...rest}>
      {children}
    </button>
  )
}
