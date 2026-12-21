import { useState } from 'react'

// A back swipe in Chromium slides the page away itself, then fires popstate
// with hasUAVisualTransition. A panel the app closes in reply has already left
// the screen, so playing its own exit on top shows it a second time.
const WINDOW_MS = 1000

let animatedBackAt = Number.NEGATIVE_INFINITY

if (typeof window !== 'undefined') {
  window.addEventListener(
    'popstate',
    (event) => {
      animatedBackAt = (
        event as PopStateEvent & {
          hasUAVisualTransition?: boolean
        }
      ).hasUAVisualTransition
        ? performance.now()
        : Number.NEGATIVE_INFINITY
    },
    true,
  )
  // The user doing anything else means a close from here on is theirs.
  const forget = () => {
    animatedBackAt = Number.NEGATIVE_INFINITY
  }
  window.addEventListener('pointerdown', forget, true)
  window.addEventListener('keydown', forget, true)
}

function browserAnimatedLastBack() {
  return performance.now() - animatedBackAt < WINDOW_MS
}

/** Whether the panel should leave without its exit animation, decided when `open` turns false. */
export function useSkipsExit(open: boolean) {
  const [wasOpen, setWasOpen] = useState(open)
  const [skips, setSkips] = useState(false)
  if (open !== wasOpen) {
    setWasOpen(open)
    setSkips(!open && browserAnimatedLastBack())
  }
  return skips
}
