import { onHistoryStep } from '@present-day/back-stack'
import { useState } from 'react'

// A back swipe in Chromium slides the page away itself, then fires popstate
// with hasUAVisualTransition. A panel the app closes in reply has already left
// the screen, so playing its own exit on top shows it a second time.
const WINDOW_MS = 1000

let animatedBackAt = Number.NEGATIVE_INFINITY

// Through back-stack, whose listener runs first and closes panels from
// inside it: a listener added to the window here would record the flag only
// after the close had rendered.
onHistoryStep((event) => {
  animatedBackAt = (
    event as PopStateEvent & {
      hasUAVisualTransition?: boolean
    }
  ).hasUAVisualTransition
    ? performance.now()
    : Number.NEGATIVE_INFINITY
})

if (typeof window !== 'undefined') {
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
