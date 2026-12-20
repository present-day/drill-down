import type { ReactNode } from 'react'

/** A title with an optional second line, such as the place a form is for. */
export function DrillDownTitle({
  meta,
  children,
}: {
  meta?: ReactNode
  children: ReactNode
}) {
  return (
    <span className="dd-title-stack">
      <span className="dd-title-main">{children}</span>
      {meta ? <span className="dd-title-meta">{meta}</span> : null}
    </span>
  )
}
