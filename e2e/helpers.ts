import AxeBuilder from '@axe-core/playwright'
import { expect, type Locator, type Page } from '@playwright/test'

export const ADAPTERS = ['radix', 'base-ui'] as const
export type Adapter = (typeof ADAPTERS)[number]

export const panel = (page: Page) => page.getByRole('dialog')
export const title = (page: Page) => page.getByRole('heading', { level: 2 })
export const press = (scope: Page | Locator, name: string) =>
  scope.getByRole('button', { name, exact: true }).click()

/** Open overlays the current history entry records. */
export const depth = (page: Page) => page.evaluate(() => window.overlayDepth())

/**
 * The test page, reached from another one, so leaving it with Back shows.
 * `query` is appended as given, such as `view=url`.
 */
export async function openPage(page: Page, adapter: Adapter, query = '') {
  await page.goto('/?view=start')
  await page.goto(`/?adapter=${adapter}${query ? `&${query}` : ''}`)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Venue')
}

export const expectLeftThePage = (page: Page) =>
  expect(page.getByRole('heading', { level: 1 })).toHaveText('Start')

/**
 * Back, without waiting for it: Chromium lets the page cancel the step when
 * there are unsaved changes, and then goBack never settles.
 */
export function pressBack(page: Page) {
  page.goBack().catch(() => {})
}

/** Waits until the panel has stopped moving. */
export async function settled(target: Locator) {
  await expect
    .poll(() =>
      target.evaluate(
        (element) =>
          element
            .getAnimations({ subtree: true })
            .filter((animation) => animation.playState === 'running').length,
      ),
    )
    .toBe(0)
}

export async function expectNoAxeViolations(page: Page) {
  const { violations } = await new AxeBuilder({ page }).analyze()
  expect(violations.map(({ id, nodes }) => `${id}: ${nodes[0]?.html}`)).toEqual(
    [],
  )
}

/** A repeatable random source: the same seed gives the same choices. */
export function random(seed: number) {
  let state = seed
  const next = () => {
    state = (state + 0x6d2b79f5) | 0
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state)
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed
    return (mixed ^ (mixed >>> 14)) >>> 0
  }
  return {
    below: (count: number) => next() % count,
    pick: <T>(list: readonly T[]) => list[next() % list.length] as T,
  }
}

/**
 * Seeds for the nightly random tests: `RANDOM_SEED` replays one; otherwise
 * `RANDOM_RUNS` of them (default 20), counting up from `RANDOM_BASE`.
 */
export function randomSeeds(): number[] {
  const { RANDOM_SEED, RANDOM_RUNS, RANDOM_BASE } = process.env
  if (RANDOM_SEED) return [Number(RANDOM_SEED)]
  const base = Number(RANDOM_BASE || 1)
  return Array.from({ length: Number(RANDOM_RUNS || 20) }, (_, i) => base + i)
}

/**
 * Runs a random session and returns what it found wrong. An error counts as a
 * finding, so the report still lists the actions that led to it.
 */
export async function finding(session: () => Promise<string | null>) {
  try {
    return await session()
  } catch (error) {
    return `an error: ${String(error).split('\n')[0]}`
  }
}

/**
 * Polls `check` until it finds nothing wrong `calm` times in a row, and
 * returns what it last found, or that the page never came to rest.
 */
export async function atRest(
  page: Page,
  check: () => Promise<string | null>,
  { calm = 5, every = 150, reads = 30 } = {},
) {
  let found: string | null = null
  let streak = 0
  for (let read = 0; streak < calm && read < reads; read++) {
    await page.waitForTimeout(every)
    found = await check()
    streak = found ? 0 : streak + 1
  }
  return found ?? (streak < calm ? 'still changing' : null)
}
