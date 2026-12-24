import * as Dialog from '@radix-ui/react-dialog'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { type ComponentType, useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { DrillDown as BaseUIDrillDown } from '../base-ui'
import type { DrillDownProps } from '../core/props'
import { DrillDown as RadixDrillDown } from '../radix'

/** Both adapters promise the same props, DOM and history behavior. */
const adapters = [
  ['radix', RadixDrillDown],
  ['base-ui', BaseUIDrillDown],
] as const satisfies readonly (readonly [
  string,
  ComponentType<DrillDownProps>,
])[]

const settle = () => act(() => new Promise((r) => setTimeout(r, 30)))
/** Radix marks the body; Base UI hides its overflow. */
const pageScrollLocked = () =>
  document.body.hasAttribute('data-scroll-locked') ||
  document.body.style.overflowY === 'hidden'
/** What covers the page behind a modal panel: Radix's overlay, Base UI's backdrop. */
const pageCover = () =>
  document.querySelector('.dd-overlay, [role="presentation"]') as Element
// jsdom has no PointerEvent, so `button` has to be given for the press to count.
const pressOutside = (target: Element, focus?: () => void) => {
  const press = { button: 0, pointerType: 'mouse' }
  fireEvent.pointerDown(target, press)
  fireEvent.mouseDown(target, press)
  if (focus) act(focus)
  fireEvent.pointerUp(target, press)
  fireEvent.mouseUp(target, press)
  fireEvent.click(target, press)
}
const depth = () =>
  (window.history.state?.__sheetBackCloseDepth as number | undefined) ?? 0

afterEach(async () => {
  // Unmounting drops the test's history entries a tick later; let those steps
  // land before the next test opens a panel.
  cleanup()
  await settle()
  window.history.replaceState(null, '', '/')
})

function CloseDeep({
  DrillDown,
}: {
  DrillDown: ComponentType<DrillDownProps>
}) {
  const [open, setOpen] = useState(true)
  return (
    <DrillDown
      open={open}
      onOpenChange={setOpen}
      title="t"
      level={2}
      onBack={() => {}}
      headerSuffix={
        <button type="button" onClick={() => setOpen(false)}>
          done
        </button>
      }
    />
  )
}

describe.each(adapters)('%s DrillDown', (name, DrillDown) => {
  function Levels({
    initialLevel = 0,
    footer,
    onBackSpy,
  }: {
    initialLevel?: number
    footer?: string
    onBackSpy?: () => void
  }) {
    const [open, setOpen] = useState(true)
    const [level, setLevel] = useState(initialLevel)
    return (
      <>
        <span data-testid="state">{open ? `open at ${level}` : 'closed'}</span>
        <button type="button" onClick={() => setLevel((l) => l + 1)}>
          deeper
        </button>
        <DrillDown
          open={open}
          onOpenChange={setOpen}
          title={`Level ${level}`}
          level={level}
          footer={footer}
          onBack={
            level > 0
              ? () => {
                  onBackSpy?.()
                  setLevel((l) => l - 1)
                }
              : undefined
          }
        >
          <p>content {level}</p>
        </DrillDown>
      </>
    )
  }

  it('shows screen readers the top one of several panels that opened together', async () => {
    const panels = (count: number) =>
      ['Tables', 'Table 4', 'Edit'].map((title, index) => (
        <DrillDown
          key={title}
          open={index < count}
          onOpenChange={() => {}}
          title={title}
        />
      ))
    const readable = () =>
      screen.getAllByRole('dialog').map((panel) => panel.textContent)
    const view = render(panels(3))
    await settle()
    expect(readable()).toEqual(['Edit'])
    view.rerender(panels(2))
    await settle()
    expect(readable()).toEqual(['Table 4'])
    view.rerender(panels(1))
    await settle()
    expect(readable()).toEqual(['Tables'])
  })

  // Base UI's own cleanup shows whatever another library's modal has hidden.
  it.runIf(name === 'radix')(
    'leaves the top panel hidden by a modal over it when a lower one closes',
    async () => {
      const page = (lower: boolean, modal: boolean) => (
        <>
          <DrillDown open={lower} onOpenChange={() => {}} title="Tables" />
          <DrillDown open onOpenChange={() => {}} title="Table 4" />
          <Dialog.Root open={modal}>
            <Dialog.Portal>
              <Dialog.Content aria-describedby={undefined}>
                <Dialog.Title>Discard?</Dialog.Title>
              </Dialog.Content>
            </Dialog.Portal>
          </Dialog.Root>
        </>
      )
      const readable = () =>
        screen.getAllByRole('dialog').map((dialog) => dialog.textContent)
      const view = render(page(true, false))
      await settle()
      view.rerender(page(true, true))
      await settle()
      expect(readable()).toEqual(['Discard?'])

      view.rerender(page(false, true))
      await settle()
      expect(readable()).toEqual(['Discard?'])
    },
  )

  it('labels the dialog with its title and description', () => {
    render(
      <DrillDown
        open
        onOpenChange={() => {}}
        title="Tables"
        description="Pick a table"
      >
        body
      </DrillDown>,
    )
    const dialog = screen.getByRole('dialog')
    expect(dialog).toHaveProperty('className', 'dd-panel')
    expect(dialog.getAttribute('aria-labelledby')).toBeTruthy()
    expect(
      document.getElementById(dialog.getAttribute('aria-labelledby') ?? '')
        ?.textContent,
    ).toBe('Tables')
    expect(
      document.getElementById(dialog.getAttribute('aria-describedby') ?? '')
        ?.textContent,
    ).toBe('Pick a table')
  })

  it('slides from the side it is given, right by default', () => {
    const { rerender } = render(
      <DrillDown open onOpenChange={() => {}} title="t" />,
    )
    expect(screen.getByRole('dialog').dataset.side).toBe('right')
    rerender(<DrillDown open onOpenChange={() => {}} title="t" side="left" />)
    expect(screen.getByRole('dialog').dataset.side).toBe('left')
  })

  it('renders into the container it is given', () => {
    const host = document.createElement('div')
    document.body.append(host)
    render(
      <DrillDown open onOpenChange={() => {}} title="t" container={host} />,
    )
    expect(host.contains(screen.getByRole('dialog'))).toBe(true)
    host.remove()
  })

  it('offers a close button when there is no way back', () => {
    const onOpenChange = vi.fn()
    render(<DrillDown open onOpenChange={onOpenChange} title="t" />)
    expect(screen.queryByRole('button', { name: 'Back' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Close' }))
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })

  it('offers a back button instead when given onBack', () => {
    const onBack = vi.fn()
    render(<DrillDown open onOpenChange={() => {}} title="t" onBack={onBack} />)
    expect(screen.queryByRole('button', { name: 'Close' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Back' }))
    expect(onBack).toHaveBeenCalledOnce()
  })

  it('names its buttons from labels', () => {
    render(
      <DrillDown
        open
        onOpenChange={() => {}}
        title="t"
        labels={{ close: 'Fermer' }}
      />,
    )
    expect(screen.getByRole('button', { name: 'Fermer' })).toBeTruthy()
  })

  it('draws the icons it is given inside its own buttons', () => {
    const { rerender } = render(
      <DrillDown
        open
        onOpenChange={() => {}}
        title="t"
        icons={{ close: <i data-testid="close-icon" /> }}
      />,
    )
    const close = screen.getByRole('button', { name: 'Close' })
    expect(close.contains(screen.getByTestId('close-icon'))).toBe(true)
    expect(close.querySelector('svg')).toBeNull()

    rerender(
      <DrillDown
        open
        onOpenChange={() => {}}
        onBack={() => {}}
        title="t"
        icons={{ back: <i data-testid="back-icon" /> }}
      />,
    )
    const back = screen.getByRole('button', { name: 'Back' })
    expect(back.contains(screen.getByTestId('back-icon'))).toBe(true)
    expect(back.querySelector('svg')).toBeNull()
  })

  it('lets the header ends be replaced', () => {
    render(
      <DrillDown
        open
        onOpenChange={() => {}}
        title="t"
        onBack={() => {}}
        headerPrefix={<span>start</span>}
        headerSuffix={<span>end</span>}
      />,
    )
    expect(screen.queryByRole('button', { name: 'Back' })).toBeNull()
    expect(screen.getByText('start')).toBeTruthy()
    expect(screen.getByText('end')).toBeTruthy()
  })

  it('closes on Back at the top level and stays on the page', async () => {
    window.history.replaceState(null, '', '/venue')
    render(<Levels />)
    await settle()
    expect(depth()).toBe(1)

    window.history.back()
    await settle()

    expect(screen.getByTestId('state').textContent).toBe('closed')
    expect(window.location.pathname).toBe('/venue')
    expect(depth()).toBe(0)
  })

  it('goes up one level per Back before it closes', async () => {
    render(<Levels />)
    await settle()
    fireEvent.click(screen.getByText('deeper'))
    fireEvent.click(screen.getByText('deeper'))
    await settle()
    expect(depth()).toBe(3)

    window.history.back()
    await settle()
    expect(screen.getByTestId('state').textContent).toBe('open at 1')

    window.history.back()
    await settle()
    expect(screen.getByTestId('state').textContent).toBe('open at 0')

    window.history.back()
    await settle()
    expect(screen.getByTestId('state').textContent).toBe('closed')
    expect(depth()).toBe(0)
  })

  it('opened at a deep level, still stacks the panel entry below the levels', async () => {
    render(<Levels initialLevel={2} />)
    await settle()
    expect(depth()).toBe(3)

    window.history.back()
    await settle()
    expect(screen.getByTestId('state').textContent).toBe('open at 1')
  })

  it('drops its level entry when the header goes back', async () => {
    render(<Levels initialLevel={1} />)
    await settle()
    fireEvent.click(screen.getByRole('button', { name: 'Back' }))
    await settle()

    expect(screen.getByTestId('state').textContent).toBe('open at 0')
    expect(depth()).toBe(1)
  })

  it('drops every entry when it closes from a deep level', async () => {
    window.history.replaceState(null, '', '/venue')
    render(<CloseDeep DrillDown={DrillDown} />)
    await settle()
    expect(depth()).toBe(3)

    fireEvent.click(screen.getByText('done'))
    await settle()

    expect(depth()).toBe(0)
    expect(window.location.pathname).toBe('/venue')
  })

  it('leaves history alone with backClose off', async () => {
    render(
      <DrillDown open onOpenChange={() => {}} title="t" backClose={false} />,
    )
    await settle()
    expect(depth()).toBe(0)
  })

  it('asks instead of closing when Back arrives with unsaved changes', async () => {
    const onDirtyBack = vi.fn()
    const onOpenChange = vi.fn()
    render(
      <DrillDown
        open
        onOpenChange={onOpenChange}
        title="t"
        isDirty={() => true}
        onDirtyBack={onDirtyBack}
      />,
    )
    await settle()

    window.history.back()
    await settle()

    expect(onDirtyBack).toHaveBeenCalledOnce()
    expect(onOpenChange).not.toHaveBeenCalled()
    expect(depth()).toBe(1)
  })

  it('stops at the top level when Back is pressed twice', () => {
    vi.useFakeTimers()
    const onBack = vi.fn()
    const tree = (level: number) => (
      <DrillDown
        open
        onOpenChange={() => {}}
        title="t"
        footer="Save"
        backClose={false}
        level={level}
        onBack={level > 0 ? onBack : undefined}
      />
    )
    const { rerender } = render(tree(1))
    const back = screen.getByRole('button', { name: 'Back' })
    fireEvent.click(back)
    fireEvent.click(back)
    rerender(tree(0))
    act(() => vi.advanceTimersByTime(1000))
    vi.useRealTimers()
    expect(onBack).toHaveBeenCalledOnce()
  })

  it('slides the footer away before going back', async () => {
    const onBackSpy = vi.fn()
    render(<Levels initialLevel={1} footer="Save" onBackSpy={onBackSpy} />)
    await settle()
    const footer = screen.getByText('Save')
    expect(footer.hasAttribute('data-open')).toBe(true)

    fireEvent.click(screen.getByRole('button', { name: 'Back' }))
    expect(footer.hasAttribute('data-open')).toBe(false)
    expect(onBackSpy).not.toHaveBeenCalled()

    await act(() => new Promise((r) => setTimeout(r, 350)))
    expect(onBackSpy).toHaveBeenCalledOnce()
  })

  it('closes on Escape from inside the panel', () => {
    const onOpenChange = vi.fn()
    render(
      <DrillDown open onOpenChange={onOpenChange} title="t">
        <input aria-label="name" />
      </DrillDown>,
    )
    fireEvent.keyDown(screen.getByLabelText('name'), { key: 'Escape' })
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })

  it('stays open on Escape when keepOpenOnEscape says so', () => {
    const onOpenChange = vi.fn()
    render(
      <DrillDown
        open
        onOpenChange={onOpenChange}
        keepOpenOnEscape={() => true}
        title="t"
      >
        <input aria-label="name" />
      </DrillDown>,
    )
    fireEvent.keyDown(screen.getByLabelText('name'), { key: 'Escape' })
    expect(onOpenChange).not.toHaveBeenCalled()
  })

  it('ignores an Escape meant for something open outside it', () => {
    const onOpenChange = vi.fn()
    render(
      <>
        <DrillDown open modal={false} onOpenChange={onOpenChange} title="t" />
        <div role="menu">
          <button type="button">elsewhere</button>
        </div>
      </>,
    )
    fireEvent.keyDown(screen.getByText('elsewhere'), { key: 'Escape' })
    expect(onOpenChange).not.toHaveBeenCalled()
  })

  it('locks page scroll while a modal panel is open', async () => {
    render(<DrillDown open onOpenChange={() => {}} title="t" />)
    await settle()
    expect(pageScrollLocked()).toBe(true)
  })

  // jsdom can't follow Base UI's focus trap even with modal on, so whether
  // Tab stays in the panel is checked in a browser instead.
  it('leaves page scroll alone with scrollLock off, and moves focus into the panel', async () => {
    render(
      <DrillDown open scrollLock={false} onOpenChange={() => {}} title="t">
        <input aria-label="name" />
      </DrillDown>,
    )
    await settle()
    expect(pageScrollLocked()).toBe(false)
    expect(screen.getByRole('dialog').contains(document.activeElement)).toBe(
      true,
    )
  })

  it('closes on a press on the page behind it', async () => {
    const onOpenChange = vi.fn()
    render(<DrillDown open onOpenChange={onOpenChange} title="t" />)
    await settle()
    pressOutside(pageCover())
    await settle()
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })

  it('stays open when keepOpenOnInteractOutside says so, and hands it what was pressed', async () => {
    const onOpenChange = vi.fn()
    const keepOpen = vi.fn((_target: Element) => true)
    render(
      <DrillDown
        open
        onOpenChange={onOpenChange}
        keepOpenOnInteractOutside={keepOpen}
        title="t"
      />,
    )
    await settle()
    const cover = pageCover()
    pressOutside(cover)
    await settle()
    expect(keepOpen).toHaveBeenCalled()
    expect(keepOpen).toHaveBeenCalledWith(cover)
    expect(onOpenChange).not.toHaveBeenCalled()
  })

  it('stays open when focus follows a press it was told to ignore', async () => {
    const onOpenChange = vi.fn()
    const keepOpen = (target: Element) =>
      target.closest('[data-toast]') !== null
    render(
      <>
        <button type="button" data-toast="">
          toast
        </button>
        <DrillDown
          open
          modal={false}
          onOpenChange={onOpenChange}
          keepOpenOnInteractOutside={keepOpen}
          title="t"
        />
      </>,
    )
    await settle()
    const toast = screen.getByText('toast')
    pressOutside(toast, () => toast.focus())
    await settle()
    expect(onOpenChange).not.toHaveBeenCalled()
  })

  it('still closes when focus moves outside a non-modal panel', async () => {
    const onOpenChange = vi.fn()
    render(
      <>
        <button type="button">elsewhere</button>
        <DrillDown
          open
          modal={false}
          onOpenChange={onOpenChange}
          keepOpenOnInteractOutside={() => false}
          title="t"
        />
      </>,
    )
    await settle()
    const elsewhere = screen.getByText('elsewhere')
    pressOutside(elsewhere, () => elsewhere.focus())
    await settle()
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })
})
