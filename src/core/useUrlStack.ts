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
   * The query string to render on the server and while hydrating, such as
   * `useSearchParams().toString()` in Next.js. After that the levels follow
   * the address bar. Without it, nothing is open until the page has hydrated.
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

/**
 * Keeps a stack of drill-down levels in a query param, as
 * `?param=type:id,id|type:id`, so Back, a reload and a shared link all restore
 * it. Give the panels it opens `backClose={false}`: the URL is their history.
 * A page can have several, under different params, open one at a time.
 */
export function useUrlStack(
  param: string,
  { search }: UrlStackOptions = {},
): UrlStack {
  // Not `search` on the client: Next.js leaves useSearchParams on the old query
  // when Back is pressed while it is still refetching the page for an earlier
  // one, and the level would stay open.
  const value = useSyncExternalStore(
    subscribe,
    () => readStack(param),
    () => new URLSearchParams(search).get(param) ?? '',
  )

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
