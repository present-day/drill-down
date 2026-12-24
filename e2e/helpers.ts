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
