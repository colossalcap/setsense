const tabs = [
  ['Home', '/plan', 'home'],
  ['Logs', '/logs', 'logs'],
  ['Profile', '/profile', 'profile'],
]

function TabIcon({ name }) {
  if (name === 'home') {
    return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 10.5 12 3.8l8.5 6.7v9.7h-6v-6.1h-5v6.1h-6z" /></svg>
  }
  if (name === 'logs') {
    return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4v16h15M8.5 16l3.2-4 3 2.3 4.2-6" /></svg>
  }
  return <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="3.5" /><path d="M5.5 20c.8-4 3-6 6.5-6s5.7 2 6.5 6" /></svg>
}

export default function BottomBar({ path }) {
  return (
    <nav className="bottom-bar" aria-label="Main">
      {tabs.map(([label, to, icon]) => (
        <a key={to} href={`#${to}`} aria-current={path === to ? 'page' : undefined}>
          <TabIcon name={icon} />
          <span>{label}</span>
        </a>
      ))}
    </nav>
  )
}
