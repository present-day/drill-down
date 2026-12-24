import { expect, type Page, test } from '@playwright/test'

import {
  ADAPTERS,
  depth,
  expectLeftThePage,
  expectNoAxeViolations,
  openPage,
  panel,
  press,
  pressBack,
  settled,
  title,
} from './helpers'

async function openSettings(page: Page) {
  await press(page, 'Settings')
  await expect(panel(page)).toBeVisible()
  await expect.poll(() => depth(page)).toBe(1)
}

async function openTable(page: Page) {
  await openSettings(page)
  await press(panel(page), 'Tables')
  await press(panel(page), 'Table 1')
  await expect(title(page)).toHaveText('Table 1')
  await expect.poll(() => depth(page)).toBe(3)
}

/** Left edges the panel had, one per frame, from `act` until it was removed. */
function leftEdgesWhile(page: Page, buttonName: string) {
  return page.evaluate((name) => {
    const dialog = document.querySelector<HTMLElement>('[role="dialog"]')
    const button = [...(dialog?.querySelectorAll('button') ?? [])].find(
      (candidate) => candidate.getAttribute('aria-label') === name,
    )
    if (!dialog || !button) throw new Error(`No ${name} button in a panel`)
    button.click()
    return new Promise<number[]>((resolve) => {
      const edges: number[] = []
      // In an animation's last frame WebKit can answer with the transform of an
      // earlier one, which isn't where the panel is.
      const ending = () =>
        dialog.getAnimations().some((animation) => {
          const end = Number(animation.effect?.getComputedTiming().endTime)
          // A shorter one would go unseen.
          return (
            end > 100 &&
            animation.playState === 'running' &&
            end - Number(animation.currentTime) < 20
          )
        })
      const sample = () => {
        if (!dialog.isConnected) return resolve(edges)
        if (!ending()) {
          edges.push(Math.round(dialog.getBoundingClientRect().left))
        }
        requestAnimationFrame(sample)
      }
      requestAnimationFrame(sample)
    })
  }, buttonName)
}

for (const adapter of ADAPTERS) {
  test.describe(adapter, () => {
    test('opens as a labeled dialog on screen, with nothing for axe to flag', async ({
      page,
    }) => {
      await openPage(page, adapter)
      await openSettings(page)
      await settled(panel(page))

      await expect(panel(page)).toHaveAccessibleName('Settings')
      await expect(panel(page)).toHaveAccessibleDescription(
        'Venue settings, one level at a time',
      )
      await expect(panel(page)).toBeInViewport({ ratio: 1 })
      await expectNoAxeViolations(page)
    })

    test('slides in from the right by default and from the left when asked', async ({
      page,
    }) => {
      const viewport = page.viewportSize()
      if (!viewport) throw new Error('No viewport')

      await openPage(page, adapter)
      await openSettings(page)
      await settled(panel(page))
      const right = await panel(page).boundingBox()
      expect(Math.round((right?.x ?? 0) + (right?.width ?? 0))).toBe(
        viewport.width,
      )

      await openPage(page, adapter, 'side=left')
      await openSettings(page)
      await settled(panel(page))
      expect(Math.round((await panel(page).boundingBox())?.x ?? -1)).toBe(0)
    })

    test('moves focus into the panel and returns it to the button that opened it', async ({
      page,
    }) => {
      await openPage(page, adapter)
      await openSettings(page)
      await expect
        .poll(() =>
          panel(page).evaluate((element) =>
            element.contains(document.activeElement),
          ),
        )
        .toBe(true)

      await press(panel(page), 'Close')
      await expect(panel(page)).toBeHidden()
      await expect(
        page.getByRole('button', { name: 'Settings', exact: true }),
      ).toBeFocused()
    })

    test('slides away when closed by its button', async ({ page }) => {
      await openPage(page, adapter)
      await openSettings(page)
      await settled(panel(page))

      const edges = await leftEdgesWhile(page, 'Close')
      expect(new Set(edges).size).toBeGreaterThan(2)
      expect(edges).toEqual([...edges].sort((a, b) => a - b))
      await expect(panel(page)).toBeHidden()
    })

    test('leaves at once with reduced motion', async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await openPage(page, adapter)
      await openSettings(page)
      await settled(panel(page))

      const edges = await leftEdgesWhile(page, 'Close')
      // At rest and, in Firefox, one frame at the end: nothing in between.
      expect(new Set(edges).size).toBeLessThanOrEqual(2)
      await expect(panel(page)).toBeHidden()
    })

    test('Back closes it and stays on the page', async ({ page }) => {
      await openPage(page, adapter)
      await openSettings(page)
      await page.goBack()
      await expect(panel(page)).toBeHidden()
      await expect.poll(() => depth(page)).toBe(0)
      await page.goBack()
      await expectLeftThePage(page)
    })

    test('closed by its button, it leaves no entry behind', async ({
      page,
    }) => {
      await openPage(page, adapter)
      await openSettings(page)
      await press(panel(page), 'Close')
      await expect(panel(page)).toBeHidden()
      await expect.poll(() => depth(page)).toBe(0)
      await page.goBack()
      await expectLeftThePage(page)
    })

    test('Back goes up one level at a time before it closes', async ({
      page,
    }) => {
      await openPage(page, adapter)
      await openTable(page)

      await page.goBack()
      await expect(title(page)).toHaveText('Tables')
      await page.goBack()
      await expect(title(page)).toHaveText('Settings')
      await expect(panel(page)).toBeVisible()
      await page.goBack()
      await expect(panel(page)).toBeHidden()
      await page.goBack()
      await expectLeftThePage(page)
    })

    test('the header back button drops its level entry', async ({ page }) => {
      await openPage(page, adapter)
      await openSettings(page)
      await press(panel(page), 'Tables')
      await expect.poll(() => depth(page)).toBe(2)

      await press(panel(page), 'Back')
      await expect(title(page)).toHaveText('Settings')
      await expect.poll(() => depth(page)).toBe(1)
      await page.goBack()
      await expect(panel(page)).toBeHidden()
      await page.goBack()
      await expectLeftThePage(page)
    })

    test('the footer slides away before the header back button goes up', async ({
      page,
    }) => {
      await openPage(page, adapter)
      await openTable(page)
      const footer = panel(page).locator('[data-drill-down-footer]')
      await expect(footer).toHaveAttribute('data-open', '')
      await settled(panel(page))

      await press(panel(page), 'Back')
      await expect(footer).not.toHaveAttribute('data-open')
      await expect(title(page)).toHaveText('Table 1')
      await expect(title(page)).toHaveText('Tables')
      await expect.poll(() => depth(page)).toBe(2)
    })

    test('Escape from a deep level closes it and drops every entry', async ({
      page,
    }) => {
      await openPage(page, adapter)
      await openTable(page)
      await page.keyboard.press('Escape')
      await expect(panel(page)).toBeHidden()
      await expect.poll(() => depth(page)).toBe(0)
      await page.goBack()
      await expectLeftThePage(page)
    })

    test('a press on the page behind closes it', async ({ page }) => {
      await openPage(page, adapter, 'overlay')
      await openSettings(page)
      await settled(panel(page))
      await page.mouse.click(20, 300)
      await expect(panel(page)).toBeHidden()
      await expect.poll(() => depth(page)).toBe(0)
    })

    test('Back asks instead of closing with unsaved changes', async ({
      page,
    }) => {
      await openPage(page, adapter)
      await openSettings(page)
      await panel(page).getByLabel('Unsaved changes').check()

      pressBack(page)
      await expect(page.getByLabel('Times asked')).toHaveText('1')
      await expect(panel(page)).toBeVisible()
      await expect(title(page)).toHaveText('Settings')
    })

    test.describe('levels kept in the URL', () => {
      const levels = (page: Page) => page.getByLabel('Open levels')
      // Not by role: only the top panel of a stack is shown to screen readers.
      const panels = (page: Page) => page.locator('.dd-panel')
      const top = (page: Page) => panels(page).last()

      async function openTableInUrl(page: Page) {
        await openPage(page, adapter, 'view=url')
        await press(page, 'Tables')
        await expect(levels(page)).toHaveText('group:a,b')
        await press(top(page), 'Table 2')
        await expect(levels(page)).toHaveText('group:a,b|table:b')
        await expect(top(page)).toHaveAccessibleName('Table 2')
      }

      test('Back closes one level at a time, then leaves', async ({ page }) => {
        await openTableInUrl(page)
        await page.goBack()
        await expect(levels(page)).toHaveText('group:a,b')
        await expect(panels(page)).toHaveCount(1)
        await page.goBack()
        await expect(levels(page)).toHaveText('none')
        await expect(panels(page)).toHaveCount(0)
        await page.goBack()
        await expectLeftThePage(page)
      })

      test('one tap closes a drawer and the level under it, at once and with no entry left', async ({
        page,
      }) => {
        await openTableInUrl(page)
        await press(top(page), 'Filter')
        await expect.poll(() => depth(page)).toBe(1)
        await press(top(page), 'Apply and close the table')
        // Well inside the second the stack waits before it gives up on a step.
        await expect(levels(page)).toHaveText('group:a,b', { timeout: 600 })
        await expect.poll(() => depth(page)).toBe(0)

        await page.goBack()
        await expect(levels(page)).toHaveText('none')
        await page.goBack()
        await expectLeftThePage(page)
      })

      test('a reload restores every level, and Back still closes them', async ({
        page,
      }) => {
        await openTableInUrl(page)
        await page.reload()
        await expect(levels(page)).toHaveText('group:a,b|table:b')
        await expect(panels(page)).toHaveCount(2)
        await expect(top(page)).toHaveAccessibleName('Table 2')

        await page.goBack()
        await expect(levels(page)).toHaveText('group:a,b')
        await expect(panels(page)).toHaveCount(1)
      })

      test('a level closed by its button does not come back with Back', async ({
        page,
      }) => {
        await openTableInUrl(page)
        await press(top(page), 'Back')
        await expect(levels(page)).toHaveText('group:a,b')
        await press(top(page), 'Close')
        await expect(levels(page)).toHaveText('none')

        await page.goBack()
        await expectLeftThePage(page)
      })

      test('Forward reopens a level that Back closed', async ({ page }) => {
        await openTableInUrl(page)
        await page.goBack()
        await expect(levels(page)).toHaveText('group:a,b')
        await page.goForward()
        await expect(levels(page)).toHaveText('group:a,b|table:b')
        await expect(top(page)).toHaveAccessibleName('Table 2')
      })
    })
  })
}
