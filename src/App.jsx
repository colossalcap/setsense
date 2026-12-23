import { useEffect, useRef, useState } from 'react'
import Layout from './components/Layout.jsx'
import Welcome from './screens/Welcome.jsx'
import HowCameraWorks from './screens/HowCameraWorks.jsx'
import AudioCues from './screens/AudioCues.jsx'
import TodaysPlan from './screens/TodaysPlan.jsx'
import ScanMachine from './screens/ScanMachine.jsx'
import PickFromList from './screens/PickFromList.jsx'
import MachineSetup from './screens/MachineSetup.jsx'
import GetReady from './screens/GetReady.jsx'
import DuringSet from './screens/DuringSet.jsx'
import Rest from './screens/Rest.jsx'
import FormReplay from './screens/FormReplay.jsx'
import LockScreen from './screens/LockScreen.jsx'
import IsThisYou from './screens/IsThisYou.jsx'
import EditSet, { LogSet } from './screens/EditSet.jsx'
import ExerciseDone from './screens/ExerciseDone.jsx'
import WorkoutSummary from './screens/WorkoutSummary.jsx'
import Logs from './screens/Logs.jsx'
import Profile from './screens/Profile.jsx'
import Help from './screens/Help.jsx'
import { getSettings } from './data/settings.js'
import { currentExercise } from './data/workout.js'
import { getScrollTop, runViewTransition } from './navigation/transition.js'
import './styles/transitions.css'

// path -> [screen, section]. Onboarding (1 to 3) hides the bottom bar; workout screens (5 to 13)
// get the exercise and "Finish workout" in the top bar, the one way to end a workout.
const routes = {
  '/': [Welcome, 'onboarding'],
  '/camera': [HowCameraWorks, 'onboarding'],
  '/audio': [AudioCues, 'onboarding'],
  '/plan': [TodaysPlan],
  '/scan': [ScanMachine, 'workout'],
  '/pick': [PickFromList, 'workout'],
  '/setup': [MachineSetup, 'workout'],
  '/ready': [GetReady, 'workout'],
  '/set': [DuringSet, 'workout'],
  '/rest': [Rest, 'workout'],
  '/replay': [FormReplay, 'workout'],
  '/lock': [LockScreen, 'workout'],
  '/is-this-you': [IsThisYou, 'workout'],
  '/edit-set': [EditSet, 'workout'],
  '/log-set': [LogSet, 'workout'],
  '/exercise-done': [ExerciseDone, 'workout'],
  '/summary': [WorkoutSummary, 'workout'],
  '/logs': [Logs],
  '/profile': [Profile],
  '/help': [Help],
}

// These show or log the current exercise, so with every exercise removed they lead to Today's plan.
const NEEDS_EXERCISE = new Set(['/set', '/rest', '/lock', '/is-this-you', '/edit-set', '/log-set', '/exercise-done'])

// Hash routing (#/plan) works on any static host, no router library needed.
// With no hash, first launch opens onboarding and later launches open Today's plan.
const rootPath = () => (getSettings().onboarded ? '/plan' : '/')
const currentPath = () => {
  const raw = location.hash.slice(1)
  if (NEEDS_EXERCISE.has(raw) && !currentExercise()) return '/plan'
  return routes[raw] ? raw : rootPath()
}

function initialStack() {
  const start = currentPath()
  const root = rootPath()
  return start === root ? [start] : [root, start]
}

function nextStack(stack, nextPath) {
  if (nextPath === '/plan') return ['/plan']
  if (nextPath === '/') return ['/']
  if (nextPath === '/summary') return ['/plan', '/summary']
  if (stack.at(-1) === nextPath) return stack
  if (stack.length >= 2 && stack.at(-2) === nextPath) return stack.slice(0, -1)
  if (nextPath === '/rest' && stack.at(-1) === '/set') {
    const base = stack.slice(0, -1)
    return base.at(-1) === '/rest' ? base : [...base, '/rest']
  }
  return [...stack, nextPath]
}

const MAIN_TABS = new Set(['/plan', '/logs', '/profile'])
const scrollPositions = new Map()

function transitionDirection(prevStack, next, prevPath, nextPath) {
  if (nextPath === '/help') return 'sheet-open'
  if (prevPath === '/help') return 'sheet-close'
  if (prevPath === '/audio' && nextPath === '/plan') return 'forward'
  if (prevPath === '/set' && nextPath === '/rest') return 'forward'
  if (MAIN_TABS.has(prevPath) && MAIN_TABS.has(nextPath)) return 'tab'
  if (next.length < prevStack.length) return 'back'
  if (nextPath === '/' && prevPath !== '/') return 'back'
  return 'forward'
}

export default function App() {
  const [stack, setStack] = useState(initialStack)
  const stackRef = useRef(stack)

  useEffect(() => {
    const navigateTo = (next, direction) => {
      const prevStack = stackRef.current
      const prevPath = prevStack.at(-1)
      const nextPath = next.at(-1)
      if (!nextPath || prevPath === nextPath) return

      if (prevPath && (direction === 'forward' || direction === 'sheet-open')) {
        scrollPositions.set(prevPath, getScrollTop())
      }
      const goingBack = direction === 'back' || direction === 'sheet-close'
      const scrollTop = goingBack ? (scrollPositions.get(nextPath) ?? 0) : 0
      stackRef.current = next
      // Help scrolls itself, to the section for the screen it came from.
      runViewTransition(direction, () => setStack(next), direction === 'sheet-open' ? {} : { scrollTop })
    }

    const onHash = () => {
      const prevStack = stackRef.current
      const prevPath = prevStack.at(-1)
      const nextPath = currentPath()
      if (nextPath === prevPath) return
      const next = nextStack(prevStack, nextPath)
      const dir = transitionDirection(prevStack, next, prevPath, nextPath)
      navigateTo(next, dir)
    }

    // Called by MainActivity on Android's universal back swipe / back button.
    // Returns true if handled inside the app, false only at the root screen so Android can exit.
    window.__setsenseBack = () => {
      const openDialogs = document.querySelectorAll('dialog[open]')
      if (openDialogs.length) {
        openDialogs[openDialogs.length - 1].close()
        return true
      }

      const backEvent = new CustomEvent('setsense:back', { cancelable: true })
      if (!window.dispatchEvent(backEvent)) return true

      const current = stackRef.current
      if (current.length > 1) {
        const popped = current.slice(0, -1)
        const target = popped.at(-1)
        const dir = current.at(-1) === '/help' ? 'sheet-close' : 'back'
        navigateTo(popped, dir)
        if (location.hash !== `#${target}`) location.hash = `#${target}`
        return true
      }

      const root = rootPath()
      if (current[0] !== root) {
        navigateTo([root], 'back')
        if (location.hash !== `#${root}`) location.hash = `#${root}`
        return true
      }

      return false
    }

    addEventListener('hashchange', onHash)
    return () => {
      removeEventListener('hashchange', onHash)
      delete window.__setsenseBack
    }
  }, [])

  // Help opens over the screen it came from, which stays mounted (hidden) underneath, so a set in
  // progress keeps its reps and a half-filled screen keeps its choices when Help is closed.
  const path = stack.at(-1) ?? rootPath()
  const isHelp = path === '/help'
  const shownIdx = isHelp ? Math.max(0, stack.length - 2) : stack.length - 1
  const rawShown = stack[shownIdx]
  const shownPath = rawShown && rawShown !== '/help' && routes[rawShown] ? rawShown : rootPath()
  const screenBack = shownIdx > 0 ? stack[shownIdx - 1] : rootPath()
  const [Screen, section] = routes[shownPath]

  return (
    <Layout path={path} section={section}>
      <div key={shownPath} style={{ display: isHelp ? 'none' : 'contents' }}>
        <Screen back={screenBack} covered={isHelp} />
      </div>
      {isHelp && <Help back={shownPath} />}
    </Layout>
  )
}
