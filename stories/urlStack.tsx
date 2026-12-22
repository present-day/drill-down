import { encodeStack, useUrlStack } from '../src'
import { DrillDown } from './adapter'

const TABLES = [
  { id: 'a', name: 'Table 1', felt: 'Tournament blue' },
  { id: 'b', name: 'Table 2', felt: 'Green' },
]

export function TablesInTheUrl() {
  const stack = useUrlStack('sheets')

  return (
    <div className="demo-page">
      <h1>Pinewood</h1>
      <p className="demo-row-subject">
        ?sheets={encodeStack(stack.levels) || '(nothing open)'}
      </p>
      <button
        type="button"
        className="demo-open"
        onClick={() =>
          stack.push({ type: 'group', ids: TABLES.map((table) => table.id) })
        }
      >
        Tables
      </button>
      {stack.levels.map((level, index) => {
        const tables = TABLES.filter((table) => level.ids.includes(table.id))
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
            onBack={close}
            title={level.type === 'group' ? 'Tables' : table.name}
            description="Read from the URL"
          >
            <div className="demo-panel-body">
              {level.type === 'group' ? (
                <ul className="demo-list">
                  {tables.map(({ id, name }) => (
                    <li key={id}>
                      <button
                        type="button"
                        onClick={() => stack.push({ type: 'table', ids: [id] })}
                      >
                        <span className="demo-row-text">{name}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p>{table.felt}</p>
              )}
            </div>
          </DrillDown>
        )
      })}
    </div>
  )
}
