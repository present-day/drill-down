import { createContext, forwardRef, useContext } from 'react'
import type { DrillDownProps } from '../src'
import { DrillDown as RadixDrillDown } from '../src'
import { DrillDown as BaseUIDrillDown } from '../src/base-ui'

/** The primitive library a story renders with, picked in the toolbar. */
export const ADAPTER = {
  RADIX: 'radix',
  BASE_UI: 'base-ui',
} as const
export type Adapter = (typeof ADAPTER)[keyof typeof ADAPTER]

const components = {
  [ADAPTER.RADIX]: RadixDrillDown,
  [ADAPTER.BASE_UI]: BaseUIDrillDown,
} satisfies Record<Adapter, unknown>

export const AdapterContext = createContext<Adapter>(ADAPTER.RADIX)

/** Renders the adapter picked in the toolbar; both take the same props. */
export const DrillDown = forwardRef<HTMLDivElement, DrillDownProps>(
  function DrillDown(props, ref) {
    const Component = components[useContext(AdapterContext)]
    return <Component ref={ref} {...props} />
  },
)
