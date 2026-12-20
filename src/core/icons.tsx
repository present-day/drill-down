const ICON = {
  width: 20,
  height: 20,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
} as const

export function ChevronIcon() {
  return (
    <svg aria-hidden="true" {...ICON}>
      <path d="m15 18-6-6 6-6" />
    </svg>
  )
}

export function CloseIcon() {
  return (
    <svg aria-hidden="true" {...ICON}>
      <path d="M18 6 6 18M6 6l12 12" />
    </svg>
  )
}
