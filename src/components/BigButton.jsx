// Links render as <a>, actions as <button>. One primary (filled) button per screen.
/**
 * @param {{
 *   to?: string,
 *   onClick?: () => void,
 *   variant?: string,
 *   children: import('react').ReactNode,
 *   [attr: string]: unknown,
 * }} props `to` makes it a link. variant: 'primary' or 'secondary', optionally plus ' danger'.
 *   Other attributes (disabled, aria-label...) pass through.
 */
export default function BigButton({ to, onClick, variant = 'primary', children, ...rest }) {
  const className = `big-button ${variant}`
  if (to) {
    return (
      <a className={className} href={`#${to}`} onClick={onClick} {...rest}>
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
