import BottomBar from './BottomBar.jsx'
import FinishWorkout from './FinishWorkout.jsx'
import HelpButton from './HelpButton.jsx'
import { currentExercise } from '../data/workout.js'
import { useRestEndCue } from '../tracking/rest.js'

const REST_PATHS = ['/rest', '/replay', '/lock', '/is-this-you']

// The exercise and stage shown in the fixed top bar during a workout.
function workoutLabel(path) {
  const ex = currentExercise()
  if (!ex) return 'SetSense' // every exercise removed from today's plan
  if (REST_PATHS.includes(path)) return `${ex.name} · Rest`
  // Non-breaking spaces: a long label wraps after the dot, never mid "Set 2 of 3".
  if (path === '/set' || path === '/ready') return `${ex.name} · Set\u00a0${ex.sets.length + 1}\u00a0of\u00a0${ex.targetSets}`
  return ex.name
}

// section: 'onboarding' hides the bottom bar; 'workout' shows the exercise and "Finish workout" in
// a fixed top bar, except on the summary (13), which is where finishing leads.
// The bottom bar shows everywhere else except during a set (9), where a stray tap would lose it.
// Help (16) has its own Back header (a "?" there would open itself) and no bottom bar.
export default function Layout({ path, section, children }) {
  useRestEndCue()
  const isHelp = path === '/help'
  const isLock = path === '/lock' // 10b fills the screen like the phone's own lock screen
  const showFinish = section === 'workout' && path !== '/summary'
  const routeClass = `route-${path === '/' ? 'welcome' : path.slice(1).replaceAll('/', '-')}`
  return (
    <div className={`layout ${routeClass}`}>
      {!isHelp && !isLock && (
        <header className="top-bar">
          <span className="brand">{showFinish ? workoutLabel(path) : 'SetSense'}</span>
          <div className="top-actions">
            {showFinish && <FinishWorkout />}
            <HelpButton />
          </div>
        </header>
      )}
      <main className="screen">{children}</main>
      {section !== 'onboarding' && !isHelp && !isLock && path !== '/set' && <BottomBar path={path} />}
    </div>
  )
}
