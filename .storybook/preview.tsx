import type { Decorator, Preview } from '@storybook/react-vite'

import { ADAPTER, type Adapter, AdapterContext } from '../stories/adapter'
import '../src/core/styles.css'
import './preview.css'
import '../stories/demo.css'

type Theme = 'light' | 'dark' | 'system'

const withTheme: Decorator = (Story, context) => {
  const theme = (context.globals.theme ?? 'system') as Theme
  const adapter = (context.globals.primitive ?? ADAPTER.RADIX) as Adapter
  return (
    <AdapterContext.Provider value={adapter}>
      <div
        className="sb-surface"
        style={{ colorScheme: theme === 'system' ? 'light dark' : theme }}
      >
        <Story />
      </div>
    </AdapterContext.Provider>
  )
}

const preview: Preview = {
  globalTypes: {
    primitive: {
      description: 'Primitive library',
      toolbar: {
        title: 'Primitive',
        icon: 'component',
        items: [
          { value: ADAPTER.RADIX, title: 'Radix' },
          { value: ADAPTER.BASE_UI, title: 'Base UI' },
        ],
        dynamicTitle: true,
      },
    },
    theme: {
      description: 'Color scheme',
      toolbar: {
        title: 'Theme',
        icon: 'mirror',
        items: [
          { value: 'light', title: 'Light', icon: 'sun' },
          { value: 'dark', title: 'Dark', icon: 'moon' },
          { value: 'system', title: 'System', icon: 'browser' },
        ],
        dynamicTitle: true,
      },
    },
  },
  initialGlobals: { theme: 'system', primitive: ADAPTER.RADIX },
  decorators: [withTheme],
  parameters: { layout: 'fullscreen' },
}

export default preview
