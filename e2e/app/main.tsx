import './style.css'

import { backStackDepth, useBackClose } from '@present-day/back-stack'
import {
  type DrillDownProps,
  encodeStack,
  DrillDown as RadixDrillDown,
  useUrlStack,
} from '@present-day/drill-down'
import { DrillDown as BaseUIDrillDown } from '@present-day/drill-down/base-ui'
import { useState } from 'react'
import { createRoot } from 'react-dom/client'

const params = new URLSearchParams(window.location.search)
const DrillDown =
  params.get('adapter') === 'base-ui' ? BaseUIDrillDown : RadixDrillDown

const TABLES = ['Table 1', 'Table 2']
const TITLES = ['Settings', 'Tables']

function Settings(props: Partial<DrillDownProps>) {
  const [open, setOpen] = useState(false)
  const [level, setLevel] = useState(0)
  const [table, setTable] = useState('')
  const [dirty, setDirty] = useState(false)
  const [asked, setAsked] = useState(0)

  return (
    <>
      <h1>Venue</h1>
      <button
        type="button"
        onClick={() => {
          setLevel(0)
          setOpen(true)
        }}
      >
        Settings
      </button>
      <p>
        Asked about unsaved changes{' '}
        <output aria-label="Times asked">{asked}</output> times.
      </p>
      <DrillDown
        {...props}
        open={open}
        onOpenChange={setOpen}
        level={level}
        onBack={level > 0 ? () => setLevel((l) => l - 1) : undefined}
        title={level === 2 ? table : TITLES[level]}
        description="Venue settings, one level at a time"
        isDirty={() => dirty}
        onDirtyBack={() => setAsked((count) => count + 1)}
        footer={
          level === 2 ? (
            <button type="button" onClick={() => setLevel(1)}>
              Save
            </button>
          ) : undefined
        }
      >
        {level === 0 && (
          <>
            <button type="button" onClick={() => setLevel(1)}>
              Tables
            </button>
            <label>
              <input
                type="checkbox"
                checked={dirty}
                onChange={(event) => setDirty(event.target.checked)}
              />
              Unsaved changes
            </label>
          </>
        )}
        {level === 1 &&
          TABLES.map((name) => (
            <button
              key={name}
              type="button"
              onClick={() => {
                setTable(name)
                setLevel(2)
              }}
            >
              {name}
            </button>
          ))}
        {level === 2 && <p>Tournament blue</p>}
      </DrillDown>
    </>
  )
}

const URL_TABLES = [
  { id: 'a', name: 'Table 1' },
  { id: 'b', name: 'Table 2' },
]

/** A drawer over a level, with a button that closes both in one tap. */
function TableFilter({ onApply }: { onApply: () => void }) {
  const [open, setOpen] = useState(false)
  useBackClose({ open, onClose: () => setOpen(false) })
  return (
    <>
      <p>Tournament blue</p>
      <button type="button" onClick={() => setOpen(true)}>
        Filter
      </button>
      {open && (
        <section aria-label="Filter">
          <button
            type="button"
            onClick={() => {
              setOpen(false)
              onApply()
            }}
          >
            Apply and close the table
          </button>
        </section>
      )}
    </>
  )
}

function TablesInTheUrl() {
  const stack = useUrlStack('sheets')
  return (
    <>
      <h1>Venue</h1>
      <p>
        <output aria-label="Open levels">
          {encodeStack(stack.levels) || 'none'}
        </output>
      </p>
      <button
        type="button"
        onClick={() =>
          stack.push({ type: 'group', ids: URL_TABLES.map(({ id }) => id) })
        }
      >
        Tables
      </button>
      {stack.levels.map((level, index) => {
        const tables = URL_TABLES.filter(({ id }) => level.ids.includes(id))
        const [table] = tables
        if (!table) return null
        const close = () => stack.close(index)
        return (
          <DrillDown
            // biome-ignore lint/suspicious/noArrayIndexKey: a level is its position
            key={index}
            open
            backClose={false}
            onOpenChange={close}
            onBack={index > 0 ? close : undefined}
            title={level.type === 'group' ? 'Tables' : table.name}
            description="Read from the URL"
          >
            {level.type === 'group' ? (
              tables.map(({ id, name }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => stack.push({ type: 'table', ids: [id] })}
                >
                  {name}
                </button>
              ))
            ) : (
              <TableFilter onApply={close} />
            )}
          </DrillDown>
        )
      })}
    </>
  )
}

function App() {
  const view = params.get('view')
  if (view === 'start') return <h1>Start</h1>
  if (view === 'url') return <TablesInTheUrl />
  return (
    <Settings
      side={params.get('side') === 'left' ? 'left' : undefined}
      overlay={params.has('overlay')}
    />
  )
}

window.overlayDepth = () => backStackDepth(window.history.state)

const root = document.getElementById('root')
if (root) createRoot(root).render(<App />)
