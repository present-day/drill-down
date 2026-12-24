import { expect, type Page, test } from '@playwright/test'
import { atRest, finding, random, randomSeeds } from './helpers'

const QUERIES = ['', 'adapter=base-ui', 'side=left', 'adapter=base-ui&overlay']

/** Clicks one of the buttons on screen and returns its name. */
const pressAny = (page: Page, choice: number) =>
  page.evaluate((choice) => {
    const buttons = [...document.querySelectorAll('button')].filter(
      (button) =>
        button.offsetParent !== null ||
        getComputedStyle(button).position === 'fixed',
    )
    const button = buttons[choice % buttons.length]
    if (!button) return 'nothing'
    button.click()
    return (
      button.getAttribute('aria-label') ||
      button.textContent ||
      ''
    ).trim()
  }, choice)

const read = (page: Page) =>
  page.evaluate(() => {
    const dialogs = [...document.querySelectorAll('[role=dialog]')]
    const { style } = document.documentElement
    return {
      heading: document.querySelector('h1')?.textContent,
      panels: dialogs.length,
      open: dialogs.filter(
        (dialog) =>
          dialog.getAttribute('data-state') !== 'closed' &&
          !dialog.hasAttribute('data-closed') &&
          !dialog.hasAttribute('data-ending-style'),
      ).length,
      // Not there yet on a page that Back has only just loaded.
      depth: window.overlayDepth?.() ?? 0,
      inert:
        !!document.querySelector('#root[inert],#root[aria-hidden=true]') ||
        getComputedStyle(document.body).pointerEvents === 'none',
      locked: [
        style.overflow,
        document.body.style.overflow,
        getComputedStyle(document.body).overflow,
      ].includes('hidden'),
    }
  })

/** What is wrong with the page at rest, if anything. */
function wrong(state: Awaited<ReturnType<typeof read>>) {
  if (state.heading !== 'Venue') return `on the page "${state.heading}"`
  if (state.open > 1) return `${state.open} panels open`
  if (state.panels !== state.open) return 'a closed panel is left'
  if (state.open) return state.depth ? null : 'open, with no history entry'
  if (state.depth) return 'closed, but its history entry is left'
  if (state.inert) return 'closed, but the page is still inert'
  if (state.locked) return 'closed, but the page is still locked'
  return null
}

for (const seed of randomSeeds()) {
  test(`random use, seed ${seed}`, async ({ page }, { project }) => {
    const { below, pick } = random(seed)
    const query = pick(QUERIES)
    const log: string[] = []
    const rest = { calm: 5, every: 80, reads: 25 }
    const sound = () => atRest(page, async () => wrong(await read(page)), rest)

    const found = await finding(async () => {
      await page.goto('/?view=start')
      await page.goto(`/?${query}`)

      for (let step = 0; step < 9; step++) {
        const kind = below(10)
        if (kind < 2 && (await read(page)).open) {
          log.push('Back')
          await page.evaluate(() => history.back())
        } else if (kind < 4) {
          log.push('Escape')
          await page.keyboard.press('Escape')
        } else log.push(await pressAny(page, below(1000)))
        const gap = pick([0, 10, 40, 100, 250, 500])
        log.push(`${gap}ms`)
        await page.waitForTimeout(gap)
        const found = below(3) === 0 ? await sound() : null
        if (found) return found
      }

      // An overlay opened by the last step may not be on the page yet.
      const settled = await sound()
      if (settled) return settled
      log.push('Escape until closed')
      for (let press = 0; press < 6 && (await read(page)).open; press++) {
        await page.keyboard.press('Escape')
        await page.waitForTimeout(500)
      }
      if ((await read(page)).open) return 'open after six Escapes'
      const closed = await sound()
      if (closed) return closed

      log.push('Back')
      await page.waitForTimeout(300)
      // Deferred: this Back leaves the page, and a call still running when
      // the page goes is reported as an error.
      await page.evaluate(() => {
        setTimeout(() => history.back(), 0)
      })
      return atRest(
        page,
        async () => {
          // Not `read`: the page may be between documents, where it throws.
          const heading = await page
            .locator('h1')
            .textContent({ timeout: 1000 })
            .catch(() => null)
          return heading === 'Start' ? null : `Back stayed on "${heading}"`
        },
        rest,
      )
    })
    expect(
      found,
      `random use failed: seed ${seed} in ${project.name} (?${query}) ended ${found}: ${log.join(', ')}`,
    ).toBeNull()
  })
}
