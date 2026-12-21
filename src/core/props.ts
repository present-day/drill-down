import type { CSSProperties, ReactNode } from 'react'

export const DRILL_DOWN_SIDE = {
  LEFT: 'left',
  RIGHT: 'right',
} as const
export type DrillDownSide =
  (typeof DRILL_DOWN_SIDE)[keyof typeof DRILL_DOWN_SIDE]

export type DrillDownLabels = {
  /** Accessible name of the header's back button. Defaults to "Back". */
  back?: string
  /** Accessible name of the header's close button. Defaults to "Close". */
  close?: string
}

export type DrillDownIcons = {
  /** Drawn inside the header's back button in place of the chevron. */
  back?: ReactNode
  /** Drawn inside the header's close button in place of the cross. */
  close?: ReactNode
}

export type DrillDownProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Edge the panel slides in from. Defaults to `right`. */
  side?: DrillDownSide
  title?: ReactNode
  /** Read by screen readers only. */
  description?: ReactNode
  /** Replaces the back button at the header's start. */
  headerPrefix?: ReactNode
  /** Replaces the close button at the header's end. */
  headerSuffix?: ReactNode
  /**
   * Shows a back button in the header. With `level` above 0, Back in the
   * browser calls it too, one level at a time.
   */
  onBack?: () => void
  /**
   * How many steps the person has drilled in, starting at 0. Each level above
   * 0 gets its own history entry, so Back goes up a level (through `onBack`)
   * before it closes the panel. Defaults to 0.
   */
  level?: number
  /** Sticks to the bottom and slides away before `onBack` runs. */
  footer?: ReactNode
  children?: ReactNode
  className?: string
  style?: CSSProperties
  /**
   * Defaults to true: focus stays in the panel and the page behind it can't
   * scroll. `false` leaves the page scrollable and interactive.
   */
  modal?: boolean
  /** Dims the page behind the panel. Defaults to false. */
  overlay?: boolean
  /**
   * Defaults to true: a modal panel locks page scroll. Pass false when the app
   * locks scroll itself; focus still stays in the panel. Under Radix a visible
   * `overlay` locks scroll anyway. Under Base UI the page behind also takes
   * presses again (its `modal="trap-focus"`).
   */
  scrollLock?: boolean
  /**
   * Asked with the element outside the panel that was pressed or took focus,
   * when that would close the panel. Return true to keep it open, as for a
   * toast.
   */
  keepOpenOnInteractOutside?: (target: Element) => boolean
  /**
   * Asked when an Escape inside the panel would close it. Return true to keep
   * it open, as while something of the app's own is open over the panel.
   */
  keepOpenOnEscape?: (event: KeyboardEvent) => boolean
  /** Lifts the footer above the on-screen keyboard. Defaults to false. */
  keyboardAware?: boolean
  /**
   * Defaults to true: Back closes the panel instead of leaving the page. Pass
   * false when the open state already lives in the URL, so the router owns
   * Back.
   */
  backClose?: boolean
  /** Checked when Back would close the panel. */
  isDirty?: () => boolean
  /** Called instead of closing when Back arrives while `isDirty` is true. */
  onDirtyBack?: () => void
  labels?: DrillDownLabels
  icons?: DrillDownIcons
  /** Element the panel renders into. Defaults to `document.body`. */
  container?: HTMLElement | null
}
