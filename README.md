# @present-day/drill-down

Drill-down side panels for React. Each step deeper adds a history entry, so Back, Android's back button and Safari's edge swipe go up one level at a time, and close the panel last. Built on Radix or Base UI.

[Storybook](https://present-day.github.io/drill-down/)

```sh
bun add @present-day/drill-down @radix-ui/react-dialog
# or, with Base UI
bun add @present-day/drill-down @base-ui/react
```

## Usage

```tsx
import { DrillDown } from '@present-day/drill-down'
// With Base UI: import { DrillDown } from '@present-day/drill-down/base-ui'

function Settings({ open, onOpenChange }) {
  const [level, setLevel] = useState(0)
  return (
    <DrillDown
      open={open}
      onOpenChange={onOpenChange}
      title={level === 0 ? 'Settings' : 'Tables'}
      level={level}
      onBack={level > 0 ? () => setLevel(level - 1) : undefined}
    >
      {level === 0 ? <SettingsList onTables={() => setLevel(1)} /> : <Tables />}
    </DrillDown>
  )
}
```

Both entries take the same props and render the same markup. The stylesheet loads with either one; import `@present-day/drill-down/styles.css` yourself if your bundler drops CSS imports from packages.

The panel adds one history entry when it opens, and one more for each level above 0. Back steps off the top entry: above level 0 it calls `onBack`, at level 0 it closes the panel. Going back with the header button, or closing the panel any other way, removes the entries itself, so the next Back is not swallowed. History is handled by [@present-day/back-stack](https://github.com/present-day/back-stack). If your app uses it too, keep it on a version this package accepts, so only one copy is installed: two copies don't know about each other's entries, and one Back can close two overlays.

### Levels in the URL

`useUrlStack` keeps a stack of levels in a query param, so a reload or a shared link opens the same levels again. Give each level its own panel, with `backClose={false}`: the URL is their history.

```tsx
import { DrillDown, useUrlStack } from '@present-day/drill-down'

function Tables({ tables }) {
  const stack = useUrlStack('sheets') // ?sheets=group:a,b|table:a
  return (
    <>
      <button onClick={() => stack.push({ type: 'table', ids: ['a'] })}>
        Table A
      </button>
      {stack.levels.map((level, index) => {
        const table = tables[level.ids[0]]
        if (!table) return null
        return (
          <DrillDown
            key={index}
            open
            backClose={false}
            onOpenChange={() => stack.close(index)}
            onBack={() => stack.close(index)}
            title={table.name}
          >
            …
          </DrillDown>
        )
      })}
    </>
  )
}
```

|                   |                                                                                                                                                       |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| `levels`          | Open levels, bottom first: `{ type, ids }[]`. Look the ids up in your own data, and skip any that are gone                                            |
| `push(level)`     | Opens one more level. Back closes it                                                                                                                  |
| `open(levels)`    | Opens these levels in place of the current ones, as one step for Back                                                                                 |
| `close(index?)`   | Closes that level and everything above it, or the top level. It steps back to the entry the level was opened from, so the next Back doesn't reopen it |
| `replace(levels)` | Rewrites the current entry, as when ids changed                                                                                                       |

In Next.js, pass the router's query, `useUrlStack('sheets', { search: useSearchParams().toString() })`, so the levels are there on the server. Once the page has hydrated they follow the address bar. In browsers without the Navigation API, a change made outside this hook shows on the next render, which a router passing `search` triggers. `encodeStack` and `decodeStack` build and read the param's value, for links. A page can have several stacks under different params, as long as only one is open at a time.

### Back swipes

When the browser has already slid the page away for a back swipe (Chromium reports this as `hasUAVisualTransition`), a panel that closes in reply leaves without its own exit animation, so it isn't shown leaving twice. This holds whether the panel or your own history code closes it.

| Prop                           | Type                                |                                                                                                                                                                                                  |
| ------------------------------ | ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `open`                         | `boolean`                           |                                                                                                                                                                                                  |
| `onOpenChange`                 | `(open: boolean) => void`           |                                                                                                                                                                                                  |
| `title`                        | `ReactNode`                         | Labels the dialog                                                                                                                                                                                |
| `description`                  | `ReactNode`                         | Read by screen readers only                                                                                                                                                                      |
| `level`                        | `number`                            | Steps drilled in, from 0. Each level above 0 gets a history entry. Default `0`                                                                                                                   |
| `onBack`                       | `() => void`                        | Shows a back button in the header; Back calls it above level 0                                                                                                                                   |
| `footer`                       | `ReactNode`                         | Sticks to the bottom and slides away before `onBack` runs                                                                                                                                        |
| `side`                         | `'left' \| 'right'`                 | Default `'right'`                                                                                                                                                                                |
| `modal`                        | `boolean`                           | Traps focus and locks page scroll. Default `true`                                                                                                                                                |
| `overlay`                      | `boolean`                           | Dims the page behind the panel. Default `false`                                                                                                                                                  |
| `scrollLock`                   | `boolean`                           | `false` leaves page scroll to your app; focus still stays in the panel. Under Radix a visible `overlay` locks scroll anyway, and under Base UI the page also takes presses again. Default `true` |
| `keepOpenOnInteractOutside`    | `(target: Element) => boolean`      | Asked with the element outside the panel that was pressed or took focus. Return `true` to keep the panel open, as for a toast                                                                    |
| `backClose`                    | `boolean`                           | `false` leaves history alone, for panels whose open state is already in the URL, as with `useUrlStack`. Default `true`                                                                           |
| `isDirty`                      | `() => boolean`                     | When true, a Back that would close the panel calls `onDirtyBack` instead                                                                                                                         |
| `onDirtyBack`                  | `() => void`                        | Show your discard prompt here                                                                                                                                                                    |
| `headerPrefix`, `headerSuffix` | `ReactNode`                         | Replace the back and close buttons                                                                                                                                                               |
| `labels`                       | `{ back?, close? }`                 | Accessible names of the header buttons. Default "Back" and "Close"                                                                                                                               |
| `icons`                        | `{ back?, close? }`                 | Drawn inside the header buttons in place of the chevron and cross                                                                                                                                |
| `keepOpenOnEscape`             | `(event: KeyboardEvent) => boolean` | Return `true` to keep the panel open on an Escape inside it, as while something of your own is open over it                                                                                      |
| `keyboardAware`                | `boolean`                           | Lifts the footer above the on-screen keyboard                                                                                                                                                    |
| `container`                    | `HTMLElement \| null`               | Element the panel renders into. Default `document.body`                                                                                                                                          |

`DrillDownTitle` gives a title a second line: `<DrillDownTitle meta="Pinewood">Table 4</DrillDownTitle>`.

Without `onBack` or `headerSuffix`, the header shows a close button, so the panel can always be dismissed on a touch screen.

When the panel closes, focus returns to what had it when the panel opened. With `prefers-reduced-motion`, the panel, overlay and footer move at once.

Escape closes the panel only when it comes from inside the panel, or when nothing has focus. An Escape pressed in a drawer or menu open on top of the panel doesn't close the panel.

### Theming

The panel reads these custom properties: `--drill-down-width` (`28rem`), `--drill-down-bg` (`Canvas`), `--drill-down-fg` (`CanvasText`), `--drill-down-header-bg`, `--drill-down-shadow`, `--drill-down-backdrop`, `--drill-down-focus`, `--drill-down-duration` (`300ms`) and `--drill-down-z` (`50`). Pass `className` for anything else; the parts have `dd-*` classes and `data-drill-down-header`, `-body` and `-footer` attributes.

## Development

```bash
bun run test
bun run storybook
bun run build
bun run test:size   # gzipped size against its budget
bun run test:e2e    # both adapters in Chromium, Firefox and WebKit, against the build
```

## Publishing (maintainers)

Commits on `main` that start with `fix:` or `feat:` keep a release pull request open, with the next version and `CHANGELOG.md`. Merging it tags the release and publishes it from the same `publish-npm.yml` run, through npm trusted publishing (OIDC, no token). The release pull request is opened by GitHub Actions, so CI does not run on it; `main` has already passed. A `vX.Y.Z` tag pushed by hand still publishes.

## Made by Present Day

[Present Day](https://present.day) is a small New York studio that designs and builds apps that ship. See what else we've made, or hire us to build yours, at [present.day](https://present.day).

## License

[MIT](./LICENSE) © [Present Day](https://present.day)
