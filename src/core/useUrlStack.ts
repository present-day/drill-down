import { useMemo, useSyncExternalStore } from 'react'

import {
  closeTo,
  decodeStack,
  open,
  push,
  readStack,
  replace,
  subscribe,
  type UrlStackLevel,
} from './urlStack'

export type UrlStackOptions = {
  /**
   * The query string your router is rendering, such as
   * `useSearchParams().toString()` in Next.js. The levels then change together
   * with the page and are there on the server. Defaults to the address bar's.
   */
  search?: string
}

export type UrlStack = {
  /** Open levels, bottom first. Empty when nothing is open. */
  levels: UrlStackLevel[]
  /** Opens one more level on top. Back closes it. */
  push: (level: UrlStackLevel) => void
  /** Opens these levels in place of the current ones, as one step for Back. */
  open: (levels: UrlStackLevel[]) => void
  /**
   * Closes the level at `index` and everything above it, or the top level.
   * Steps back to the entry it was opened from, so the next Back doesn't
   * reopen it.
   */
  close: (index?: number) => void
  /** Rewrites the current entry, as when a level's ids changed. */
  replace: (levels: UrlStackLevel[]) => void
}

const serverValue = () => ''

/**
 * Keeps a stack of drill-down levels in a query param, as
 * `?param=type:id,id|type:id`, so Back, a reload and a shared link all restore
 * it. Give the panels it opens `backClose={false}`: the URL is their history.
 */
export function useUrlStack(
  param: string,
  { search }: UrlStackOptions = {},
): UrlStack {
  const current = useSyncExternalStore(
    subscribe,
    () => readStack(param),
    serverValue,
  )
  const value =
    search === undefined
      ? current
      : (new URLSearchParams(search).get(param) ?? '')

  const levels = useMemo(() => decodeStack(value), [value])
  const actions = useMemo(
    () => ({
      push: (level: UrlStackLevel) => push(param, level),
      open: (next: UrlStackLevel[]) => open(param, next),
      close: (index?: number) =>
        closeTo(
          param,
          Math.max(0, index ?? decodeStack(readStack(param)).length - 1),
        ),
      replace: (next: UrlStackLevel[]) => replace(param, next),
    }),
    [param],
  )

  return useMemo(() => ({ levels, ...actions }), [levels, actions])
}
