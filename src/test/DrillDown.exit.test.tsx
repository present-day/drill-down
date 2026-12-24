import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { act, cleanup, fireEvent, render } from '@testing-library/react'
import type { ComponentType } from 'react'
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest'

import { DrillDown as BaseUIDrillDown } from '../base-ui'
import type { DrillDownProps } from '../core/props'
import { DrillDown as RadixDrillDown, useUrlStack } from '../radix'

const adapters = [
  ['radix', RadixDrillDown],
  ['base-ui', BaseUIDrillDown],
] as const satisfies readonly (readonly [
  string,
  ComponentType<DrillDownProps>,
])[]

const settle = () => act(() => new Promise((r) => setTimeout(r, 30)))
const panel = () => document.querySelector('.dd-panel')

/** A back navigation, as the browser reports it after its own swipe animation or without one. */
function browserBack(hasUAVisualTransition: boolean) {
  const event = new PopStateEvent('popstate', { state: null })
  Object.defineProperty(event, 'hasUAVisualTransition', {
    value: hasUAVisualTransition,
  })
  window.dispatchEvent(event)
}

// jsdom never runs a CSS animation, so an exit that animates never ends and
// leaves the panel mounted, as long as the adapters can see the animation:
// - Radix keeps one computed style and reads animationName from it later. A
//   browser's is live; jsdom's is a snapshot, and it leaves animationName at
//   "none" when the shorthand holds a var(). Serve a live one with the name
//   taken from the shorthand.
// - Base UI exits with a transition while the panel has [data-ending-style],
//   and asks getAnimations(), which jsdom lacks: report it as running.
const originalGetAnimations = Element.prototype.getAnimations
const originalGetComputedStyle = window.getComputedStyle
const animationName = (style: CSSStyleDeclaration) => {
  const shorthand = style.animation.trim()
  return shorthand && shorthand !== 'none' ? shorthand.split(/\s+/)[0] : 'none'
}
beforeAll(() => {
  window.getComputedStyle = (element, pseudo) =>
    new Proxy(originalGetComputedStyle(element, pseudo), {
      get(_, key) {
        const live = originalGetComputedStyle(element, pseudo)
        if (key === 'animationName') return animationName(live)
        const value = Reflect.get(live, key)
        return typeof value === 'function' ? value.bind(live) : value
      },
    })
  const style = document.createElement('style')
  style.dataset.testStylesheet = ''
  style.textContent = readFileSync(
    join(__dirname, '../core/styles.css'),
    'utf8',
  )
  document.head.append(style)
  Element.prototype.getAnimations = function (this: Element) {
    const style = originalGetComputedStyle(this)
    const transition = style.transition.trim()
    const transitioning =
      this.hasAttribute('data-ending-style') &&
      transition !== '' &&
      transition !== 'none'
    if (!transitioning && animationName(style) === 'none') return []
    return [
      { finished: new Promise(() => {}), playState: 'running' },
    ] as unknown as Animation[]
  }
})
afterAll(() => {
  document.head.querySelector('style[data-test-stylesheet]')?.remove()
  Element.prototype.getAnimations = originalGetAnimations
  window.getComputedStyle = originalGetComputedStyle
})
afterEach(async () => {
  cleanup()
  await settle()
  browserBack(false)
})

function Tables({ DrillDown }: { DrillDown: ComponentType<DrillDownProps> }) {
  const stack = useUrlStack('sheets')
  return (
    <DrillDown
      open={stack.levels.length > 0}
      onOpenChange={() => {}}
      backClose={false}
      title="t"
    >
      body
    </DrillDown>
  )
}

describe.each(adapters)('%s DrillDown exit', (_name, DrillDown) => {
  const sheet = (open: boolean) => (
    <DrillDown open={open} onOpenChange={() => {}} backClose={false} title="t">
      body
    </DrillDown>
  )

  it('animates out when it closes', async () => {
    const { rerender } = render(sheet(true))
    await settle()
    rerender(sheet(false))
    await settle()
    expect(panel()).not.toBeNull()
  })

  it('closes at once when the browser has already animated the back that closed it', async () => {
    const { rerender } = render(sheet(true))
    await settle()
    browserBack(true)
    rerender(sheet(false))
    await settle()
    expect(panel()).toBeNull()
  })

  it('still animates out after a back the browser did not animate', async () => {
    const { rerender } = render(sheet(true))
    await settle()
    browserBack(false)
    rerender(sheet(false))
    await settle()
    expect(panel()).not.toBeNull()
  })

  it('animates out again once the user has pressed something since that back', async () => {
    const { rerender } = render(sheet(true))
    await settle()
    browserBack(true)
    fireEvent.pointerDown(document.body)
    rerender(sheet(false))
    await settle()
    expect(panel()).not.toBeNull()
  })

  it('closes a level in the URL at once too, though Chromium reports the entry change first', async () => {
    const navigation = new EventTarget()
    Object.assign(window, { navigation })
    window.history.replaceState(null, '', '/venue?sheets=table:a')
    render(<Tables DrillDown={DrillDown} />)
    await settle()

    window.history.replaceState(null, '', '/venue')
    // The browser lets React render between the two events.
    const change = new Event('currententrychange')
    Object.assign(change, { navigationType: 'traverse' })
    navigation.dispatchEvent(change)
    await Promise.resolve()
    browserBack(true)
    await settle()
    Reflect.deleteProperty(window, 'navigation')

    expect(panel()).toBeNull()
  })
})
