import { backStackDepth, DEPTH_KEY } from '@present-day/back-stack'

// First, so its popstate listener has noted the browser's own back animation
// by the time the one here closes a level.
import './browserBack'

export type UrlStackLevel = {
  /** What the level shows, such as `table`. */
  type: string
  /** What it shows it for. The app looks these up; the URL carries only ids. */
  ids: string[]
}

type Below = { param: string; levels: number[] }

/**
 * On each entry a stack pushes: how many levels were open on each entry
 * under it, so closing a level can step back to where it was opened from.
 */
const BELOW_KEY = '__drillDownBelow'
const OVERLAY_ENTRY_KEY = '__sheetBackCloseEntry'
const STEP_TIMEOUT_MS = 1000

const historyState = () =>
  (typeof window === 'undefined' ? null : window.history.state) as Record<
    string,
    unknown
  > | null

function decode(part: string) {
  try {
    return decodeURIComponent(part)
  } catch {
    return part
  }
}

/** Reads `type:id,id|type:id`. Empty and malformed parts are dropped. */
export function decodeStack(value: string | null | undefined): UrlStackLevel[] {
  if (!value) return []
  return value.split('|').flatMap((part) => {
    const [type, ids = ''] = part.trim().split(':')
    if (!type) return []
    return [
      { type: decode(type), ids: ids.split(',').filter(Boolean).map(decode) },
    ]
  })
}

/** Writes `type:id,id|type:id`, or an empty string for no levels. */
export function encodeStack(levels: readonly UrlStackLevel[]): string {
  return levels
    .map(({ type, ids }) =>
      ids.length > 0
        ? `${encodeURIComponent(type)}:${ids.map(encodeURIComponent).join(',')}`
        : encodeURIComponent(type),
    )
    .join('|')
}

export const readStack = (param: string) =>
  new URLSearchParams(window.location.search).get(param) ?? ''

function urlWith(param: string, value: string) {
  const { pathname, search, hash } = window.location
  // Other params stay exactly as written; URLSearchParams would re-encode them.
  const params = search
    .slice(1)
    .split('&')
    .filter((pair) => pair && !new URLSearchParams(pair).has(param))
  if (value) {
    const readable = encodeURIComponent(value)
      .replace(/%3A/g, ':')
      .replace(/%2C/g, ',')
    params.push(`${encodeURIComponent(param)}=${readable}`)
  }
  return `${pathname}${params.length > 0 ? `?${params.join('&')}` : ''}${hash}`
}

const listeners = new Set<() => void>()
const notify = () => {
  for (const listener of listeners) listener()
}

export function subscribe(listener: () => void) {
  listeners.add(listener)
  // Tells us when a router changes the URL, where the browser has it.
  const navigation = (window as { navigation?: EventTarget }).navigation
  // Late, for two reasons. A back gets here before popstate, which is what says
  // whether the browser has already animated the page away. And Next.js writes
  // history in an insertion effect, where React drops updates.
  const onEntryChange = () => setTimeout(listener, 0)
  navigation?.addEventListener('currententrychange', onEntryChange)
  return () => {
    listeners.delete(listener)
    navigation?.removeEventListener('currententrychange', onEntryChange)
  }
}

function belowOf(param: string): number[] | undefined {
  const below = historyState()?.[BELOW_KEY] as Below | undefined
  return below?.param === param ? below.levels : undefined
}

function pushLevels(param: string, next: UrlStackLevel[]) {
  const current = decodeStack(readStack(param))
  const shared = next.findIndex(
    (level, index) =>
      !current[index] || encodeStack([level]) !== encodeStack([current[index]]),
  )
  const kept = shared === -1 ? next.length : shared
  const levels = [...(belowOf(param) ?? []), current.length].map((count) =>
    // An entry showing levels the new stack doesn't have is not one to step
    // back to.
    count <= kept ? count : -1,
  )
  const depth = backStackDepth(historyState())
  window.history.pushState(
    {
      [BELOW_KEY]: { param, levels } satisfies Below,
      // Without it, an overlay open under the stack takes a step back onto
      // this entry for its own Back.
      ...(depth > 0 && { [DEPTH_KEY]: depth }),
    },
    '',
    urlWith(param, encodeStack(next)),
  )
  notify()
}

function replaceLevels(param: string, next: readonly UrlStackLevel[]) {
  // Next.js ignores a replaceState whose state carries its own marks.
  const { __NA, _N, ...state } = historyState() ?? {}
  window.history.replaceState(state, '', urlWith(param, encodeStack(next)))
  notify()
}

let loadedOverlayEntry = historyState()?.[OVERLAY_ENTRY_KEY]

/** Whether an overlay opened over the stack still has its entry on top. */
function isUnderOverlay(param: string) {
  const state = historyState()
  return (
    backStackDepth(state) > 0 &&
    belowOf(param) === undefined &&
    // Left over from before a reload; nothing is open to take it away.
    state?.[OVERLAY_ENTRY_KEY] !== loadedOverlayEntry
  )
}

/** Runs until it returns true, once now and again after each step lands. */
type Task = (timedOut: boolean) => boolean

// Stepping through history is asynchronous, so whatever is asked for
// meanwhile waits its turn: a second step taken from the same entry would
// leave the page.
const tasks: Task[] = []
let stepTimer: ReturnType<typeof setTimeout> | undefined

function runTasks(timedOut = false) {
  clearTimeout(stepTimer)
  stepTimer = undefined
  let late = timedOut
  while (tasks[0]) {
    let done = true
    try {
      done = tasks[0](late)
    } catch (error) {
      tasks.shift()
      // Whatever was waiting behind it still runs.
      if (tasks[0]) stepTimer = setTimeout(() => runTasks(), 0)
      throw error
    }
    if (!done) {
      stepTimer = setTimeout(() => runTasks(true), STEP_TIMEOUT_MS)
      return
    }
    late = false
    tasks.shift()
  }
}

function enqueue(task: Task) {
  tasks.push(task)
  if (stepTimer === undefined) runTasks()
}

export function push(param: string, level: UrlStackLevel) {
  enqueue(() => {
    pushLevels(param, [...decodeStack(readStack(param)), level])
    return true
  })
}

export function open(param: string, levels: UrlStackLevel[]) {
  enqueue(() => {
    if (encodeStack(levels) !== readStack(param)) pushLevels(param, levels)
    return true
  })
}

export function replace(param: string, levels: UrlStackLevel[]) {
  enqueue(() => {
    if (encodeStack(levels) !== readStack(param)) replaceLevels(param, levels)
    return true
  })
}

export function closeTo(param: string, count: number) {
  const { pathname } = window.location
  let wanted: UrlStackLevel[] | undefined
  enqueue((timedOut) => {
    if (window.location.pathname !== pathname) return true
    const levels = decodeStack(readStack(param))
    if (!wanted) {
      if (levels.length <= count) return true
      wanted = levels.slice(0, count)
    }
    if (levels.length < count || encodeStack(levels) === encodeStack(wanted))
      return true

    if (!timedOut) {
      // An overlay closing in the same tap is about to step off its entry.
      if (isUnderOverlay(param)) return false

      // The entry these levels were opened from, or else the lowest one that
      // shows more than it should, which is then rewritten.
      const below = belowOf(param) ?? []
      const last = below.reduce(
        (found, shown, index) => (shown >= 0 && shown <= count ? index : found),
        -1,
      )
      const to = below[last] === count ? last : last + 1
      if (to < below.length) {
        window.history.go(to - below.length)
        return false
      }
    }
    replaceLevels(param, wanted)
    return true
  })
}

if (typeof window !== 'undefined') {
  // Capturing and registered at load, so the URL is settled before a router
  // reads it, and before back-stack hides an overlay's own step from others.
  window.addEventListener(
    'popstate',
    () => {
      loadedOverlayEntry = undefined
      if (stepTimer !== undefined) runTasks()
      notify()
    },
    true,
  )
}
