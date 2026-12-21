import { backStackDepth } from '@present-day/back-stack'
import {
  type ReactNode,
  useEffect,
  useState,
  useSyncExternalStore,
} from 'react'

import { DrillDownTitle } from '../src'
import { DrillDown } from './adapter'

function subscribeToHistory(onChange: () => void) {
  let frame = 0
  const tick = () => {
    onChange()
    frame = requestAnimationFrame(tick)
  }
  frame = requestAnimationFrame(tick)
  return () => cancelAnimationFrame(frame)
}

function useBackStackDepth(): number {
  return useSyncExternalStore(
    subscribeToHistory,
    () => backStackDepth(window.history.state),
    () => 0,
  )
}

function Phone({
  children,
  history,
  screenRef,
}: {
  children: ReactNode
  history: readonly string[]
  screenRef: (element: HTMLDivElement | null) => void
}) {
  const depth = useBackStackDepth()
  const [pressed, setPressed] = useState(false)

  // The panel is modal, so this stands in for the browser's own Back and only
  // lights up when one happens.
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined
    const onPop = () => {
      setPressed(true)
      clearTimeout(timer)
      timer = setTimeout(() => setPressed(false), 260)
    }
    window.addEventListener('popstate', onPop)
    return () => {
      window.removeEventListener('popstate', onPop)
      clearTimeout(timer)
    }
  }, [])

  return (
    <div className="demo-capture" data-capture="hero">
      <div className="demo-phone">
        <div className="demo-browser">
          <span
            className="demo-back"
            data-pressed={pressed || undefined}
            aria-hidden="true"
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M15 5l-7 7 7 7" />
            </svg>
          </span>
          <span className="demo-url">pinewood.example/venue</span>
        </div>
        <div className="demo-screen" ref={screenRef}>
          {children}
        </div>
      </div>
      <ol className="demo-history" aria-label="History entries">
        {history.slice(0, depth + 1).map((label, index) => (
          <li
            // biome-ignore lint/suspicious/noArrayIndexKey: entries are positional
            key={index}
            aria-current={index === depth ? 'step' : undefined}
          >
            {label}
          </li>
        ))}
      </ol>
    </div>
  )
}

function Row({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <li>
      <button type="button" onClick={onClick}>
        <span className="demo-row-text">{label}</span>
        <span className="demo-chevron" aria-hidden="true">
          ›
        </span>
      </button>
    </li>
  )
}

const TABLES = ['Table 1', 'Table 2', 'Table 3', 'Table 4']
const TITLES = ['Settings', 'Tables'] as const

export function VenueSettings({
  side,
  overlay,
  scrollLock,
}: {
  side?: 'left' | 'right'
  overlay?: boolean
  scrollLock?: boolean
}) {
  const [screen, setScreen] = useState<HTMLDivElement | null>(null)
  const [open, setOpen] = useState(false)
  const [level, setLevel] = useState(0)
  const [table, setTable] = useState(TABLES[0] ?? '')
  const [name, setName] = useState('')

  const openSettings = () => {
    setLevel(0)
    setOpen(true)
  }
  const pickTable = (label: string) => {
    setTable(label)
    setName(label)
    setLevel(2)
  }

  return (
    <Phone
      screenRef={setScreen}
      history={['Venue', 'Settings', 'Tables', table]}
    >
      <div className="demo-page">
        <h1>Pinewood</h1>
        <p className="demo-row-subject">Eight tables, open until 2 a.m.</p>
        <button type="button" className="demo-open" onClick={openSettings}>
          Settings
        </button>
      </div>
      <DrillDown
        open={open}
        onOpenChange={setOpen}
        container={screen}
        side={side}
        overlay={overlay}
        scrollLock={scrollLock}
        level={level}
        onBack={level > 0 ? () => setLevel((l) => l - 1) : undefined}
        title={
          level === 2 ? (
            <DrillDownTitle meta="Pinewood">{table}</DrillDownTitle>
          ) : (
            TITLES[level]
          )
        }
        description={
          level === 2
            ? 'Rename the table'
            : 'Venue settings, one level at a time'
        }
        footer={
          level === 2 ? (
            <button
              type="button"
              className="demo-save"
              onClick={() => setLevel(1)}
            >
              Save
            </button>
          ) : undefined
        }
      >
        <div className="demo-panel-body">
          {level === 0 && (
            <ul className="demo-list">
              <Row label="Tables" onClick={() => setLevel(1)} />
              <Row label="Hours" onClick={() => setLevel(1)} />
            </ul>
          )}
          {level === 1 && (
            <ul className="demo-list">
              {TABLES.map((label) => (
                <Row
                  key={label}
                  label={label}
                  onClick={() => pickTable(label)}
                />
              ))}
            </ul>
          )}
          {level === 2 && (
            <label className="demo-field">
              <span>Name</span>
              <input
                value={name}
                onChange={(event) => setName(event.target.value)}
              />
            </label>
          )}
        </div>
      </DrillDown>
    </Phone>
  )
}
