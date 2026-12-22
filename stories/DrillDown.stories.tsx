import type { Meta, StoryObj } from '@storybook/react-vite'

import { VenueSettings } from './demo'
import { TablesInTheUrl } from './urlStack'

const meta = {
  title: 'DrillDown',
  component: VenueSettings,
} satisfies Meta<typeof VenueSettings>

export default meta
type Story = StoryObj<typeof meta>

/**
 * Settings, then Tables, then a table. Each level deeper adds a history entry,
 * so the browser's Back goes up a level, and closes the
 * panel last. Pick Radix or Base UI in the toolbar.
 */
export const BackGoesUpALevel: Story = {
  name: 'Back goes up a level',
}

export const FromTheLeft: Story = {
  name: 'From the left, over a dimmed page',
  args: { side: 'left', overlay: true },
}

/** For apps that lock page scroll themselves. Focus still stays in the panel. */
export const LeavesScrollToTheApp: Story = {
  name: 'Leaves page scroll to the app',
  args: { scrollLock: false },
}

/**
 * Each level is in the query string, so a reload or a copied link opens the
 * same panels again. Closing one steps back to the entry it was opened from.
 */
export const LevelsInTheUrl: Story = {
  name: 'Levels in the URL',
  render: () => <TablesInTheUrl />,
}
