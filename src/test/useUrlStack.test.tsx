import { useBackClose } from '@present-day/back-stack'
import { act, cleanup, render } from '@testing-library/react'
import { memo, useInsertionEffect } from 'react'
import { renderToString } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  decodeStack,
  encodeStack,
  type UrlStack,
  type UrlStackLevel,
  useUrlStack,
} from '../index'

const group: UrlStackLevel = { type: 'group', ids: ['a', 'b'] }
const table: UrlStackLevel = { type: 'table', ids: ['a'] }
const edit: UrlStackLevel = { type: 'edit', ids: ['a'] }

const settle = () => act(() => new Promise((r) => setTimeout(r, 40)))
const back = async () => {
  window.history.back()
  await settle()
}
const forward = async () => {
  window.history.forward()
  await settle()
}
const url = () => window.location.pathname + window.location.search

let stack: UrlStack
let closeOverlay: () => void
const shown = () => encodeStack(stack.levels)

function Stack({ search }: { search?: string }) {
  stack = useUrlStack('sheets', { search })
  return <p>{shown()}</p>
}

/** Renders only when the hook itself asks to. */
const Memoed = memo(() => <Stack />)

let visit = 0
/** A page with nothing open, and one before it that Back can reach. */
function start(search = '') {
  visit += 1
  window.history.pushState(null, '', `/before-${visit}`)
  window.history.pushState(null, '', `/page-${visit}${search}`)
  return `/page-${visit}`
}

beforeEach(() => {
  closeOverlay = () => {}
})
afterEach(async () => {
  cleanup()
  await settle()
})

function Router({ url, navigation }: { url: string; navigation: EventTarget }) {
  useInsertionEffect(() => {
    window.history.replaceState(null, '', url)
    navigation.dispatchEvent(new Event('currententrychange'))
  }, [url, navigation])
  return null
}

function Overlay({
  open,
  onClose,
  children,
}: {
  open: boolean
  onClose: () => void
  children?: React.ReactNode
}) {
  useBackClose({ open, onClose })
  closeOverlay = onClose
  return <>{children}</>
}

describe('the URL format', () => {
  it('round-trips levels, including ids with separators in them', () => {
    const levels = [group, { type: 'note', ids: ['a|b:c,d', '50%'] }]
    expect(encodeStack([group, table])).toBe('group:a,b|table:a')
    expect(decodeStack(encodeStack(levels))).toEqual(levels)
  })

  it('round-trips a type with separators in it', () => {
    const levels = [{ type: 'table:detail|x', ids: ['a'] }]
    expect(decodeStack(encodeStack(levels))).toEqual(levels)
  })

  it('reads a level without ids, and drops what it cannot read', () => {
    expect(decodeStack('add')).toEqual([{ type: 'add', ids: [] }])
    expect(decodeStack('||:x|table:%E0')).toEqual([
      { type: 'table', ids: ['%E0'] },
    ])
    expect(decodeStack(null)).toEqual([])
  })
})

describe('useUrlStack', () => {
  it('opens levels in the URL, and Back closes them one at a time', async () => {
    const page = start('?q=1%2B1&flag#top')
    render(<Stack />)
    act(() => stack.push(group))
    act(() => stack.push(table))
    expect(url()).toBe(`${page}?q=1%2B1&flag&sheets=group:a,b%7Ctable:a`)
    expect(window.location.hash).toBe('#top')
    expect(shown()).toBe('group:a,b|table:a')
    await back()
    expect(shown()).toBe('group:a,b')
    await back()
    expect(shown()).toBe('')
    expect(url()).toBe(`${page}?q=1%2B1&flag`)
  })

  it('restores a shared link', () => {
    start('?sheets=group:a,b%7Ctable:a')
    render(<Stack />)
    expect(stack.levels).toEqual([group, table])
  })

  it('closes a level by stepping back, so the next Back does not reopen it', async () => {
    const page = start()
    render(<Stack />)
    act(() => stack.push(group))
    act(() => stack.push(table))
    act(() => stack.close())
    await settle()
    expect(shown()).toBe('group:a,b')
    act(() => stack.close())
    await settle()
    expect(url()).toBe(page)
    await back()
    expect(url()).toBe(`/before-${visit}`)
  })

  it('closes several levels in one step', async () => {
    const page = start()
    render(<Stack />)
    act(() => stack.push(group))
    act(() => stack.push(table))
    act(() => stack.push(edit))
    act(() => stack.close(0))
    await settle()
    expect(url()).toBe(page)
    await back()
    expect(url()).toBe(`/before-${visit}`)
  })

  it('closes one level when the button is tapped twice', async () => {
    start()
    render(<Stack />)
    act(() => stack.push(group))
    act(() => stack.push(table))
    act(() => {
      stack.close()
      stack.close()
    })
    await settle()
    expect(shown()).toBe('group:a,b')
  })

  it('closes the levels of a shared link without leaving the page', async () => {
    const page = start('?sheets=group:a,b%7Ctable:a')
    render(<Stack />)
    act(() => stack.close())
    await settle()
    expect(shown()).toBe('group:a,b')
    act(() => stack.close())
    await settle()
    expect(url()).toBe(page)
    await back()
    expect(url()).toBe(`/before-${visit}`)
  })

  it('closes a shared link with a level opened over it', async () => {
    const page = start('?sheets=group:a,b%7Ctable:a')
    render(<Stack />)
    act(() => stack.push(edit))
    act(() => stack.close(0))
    await settle()
    expect(url()).toBe(page)
    await back()
    expect(url()).toBe(`/before-${visit}`)
  })

  it('opens another stack in one step, and never steps back to a level that is not in it', async () => {
    const page = start()
    const other = { type: 'group', ids: ['c', 'd'] }
    render(<Stack />)
    act(() => stack.push(group))
    act(() => stack.open([other, edit]))
    act(() => stack.close())
    await settle()
    expect(shown()).toBe('group:c,d')
    act(() => stack.close())
    await settle()
    expect(url()).toBe(page)
  })

  it('rewrites a level without adding an entry', async () => {
    const page = start()
    render(<Stack />)
    act(() => stack.push(group))
    act(() => stack.replace([{ type: 'group', ids: ['a', 'b', 'c'] }]))
    expect(shown()).toBe('group:a,b,c')
    act(() => stack.close())
    await settle()
    expect(url()).toBe(page)
  })

  it('keeps a rewritten level when the one above it closes', async () => {
    start()
    render(<Stack />)
    act(() => stack.push(group))
    act(() => stack.push(table))
    act(() => stack.replace([{ type: 'group', ids: ['a', 'b', 'c'] }, table]))
    act(() => stack.close())
    await settle()
    expect(shown()).toBe('group:a,b,c')
  })

  it('opens a level asked for while another is still closing', async () => {
    start()
    render(<Stack />)
    act(() => stack.push(group))
    act(() => stack.push(table))
    act(() => {
      stack.close()
      stack.push(edit)
    })
    await settle()
    expect(shown()).toBe('group:a,b|edit:a')
  })

  it('closes after Forward has brought the levels back', async () => {
    const page = start()
    render(<Stack />)
    act(() => stack.push(group))
    act(() => stack.push(table))
    await back()
    await back()
    await forward()
    await forward()
    expect(shown()).toBe('group:a,b|table:a')
    act(() => stack.close(0))
    await settle()
    expect(url()).toBe(page)
  })

  it('still takes later actions after one that could not be written', async () => {
    start()
    render(<Stack />)
    // Half of a surrogate pair, which has no URL encoding.
    expect(() => stack.push({ type: 'table', ids: ['\uD800'] })).toThrow()
    act(() => stack.push(table))
    await settle()
    expect(shown()).toBe('table:a')
  })

  it('follows a router that writes the URL in an insertion effect', async () => {
    const navigation = new EventTarget()
    Object.assign(window, { navigation })
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {})
    const page = start()
    const view = (url: string) => (
      <>
        <Router url={url} navigation={navigation} />
        <Memoed />
      </>
    )
    const { rerender } = render(view(page))
    rerender(view(`${page}?sheets=table:a`))
    await settle()
    Reflect.deleteProperty(window, 'navigation')

    expect(shown()).toBe('table:a')
    expect(errors).not.toHaveBeenCalled()
    errors.mockRestore()
  })

  it('follows a back whose popstate another listener kept to itself', async () => {
    const navigation = new EventTarget()
    Object.assign(window, { navigation })
    start('?sheets=table:a')
    render(<Stack />)
    expect(shown()).toBe('table:a')

    window.history.replaceState(null, '', window.location.pathname)
    const change = new Event('currententrychange')
    Object.assign(change, { navigationType: 'traverse' })
    navigation.dispatchEvent(change)
    await settle()
    Reflect.deleteProperty(window, 'navigation')
    expect(shown()).toBe('')
  })

  it('follows the address bar when the router is stuck on an older query', async () => {
    start()
    const stuck = 'sheets=group:a,b'
    const view = render(<Stack search="" />)
    act(() => stack.push(group))
    await settle()
    view.rerender(<Stack search={stuck} />)
    expect(shown()).toBe('group:a,b')

    await back()
    view.rerender(<Stack search={stuck} />)
    expect(shown()).toBe('')
  })

  it('renders the levels on the server from the query it is given', () => {
    expect(renderToString(<Stack search="sheets=table:a" />)).toContain(
      'table:a',
    )
  })
})

describe('useUrlStack with overlays on back-stack', () => {
  it('closes a level in the same tap as a drawer open over it', async () => {
    const page = start()
    let drawerOpen = false
    const draw = () => (
      <>
        <Stack />
        <Overlay
          open={drawerOpen}
          onClose={() => {
            drawerOpen = false
            view.rerender(draw())
          }}
        />
      </>
    )
    const view = render(draw())
    act(() => stack.push(group))
    act(() => stack.push(table))
    drawerOpen = true
    view.rerender(draw())
    act(() => {
      closeOverlay()
      stack.close()
    })
    await settle()
    expect(shown()).toBe('group:a,b')
    act(() => stack.close())
    await settle()
    expect(url()).toBe(page)
  })

  it('leaves a drawer under the stack open while its levels close', async () => {
    const page = start()
    let closed = 0
    render(
      <Overlay
        open
        onClose={() => {
          closed += 1
        }}
      >
        <Stack />
      </Overlay>,
    )
    act(() => stack.push(group))
    act(() => stack.push(table))
    await back()
    act(() => stack.close())
    await settle()
    expect(url()).toBe(page)
    expect(closed).toBe(0)
    await back()
    expect(closed).toBe(1)
  })
})
