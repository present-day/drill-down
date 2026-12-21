import { Dialog } from '@base-ui/react/dialog'
import { forwardRef, useRef } from 'react'

import { BackEntries } from '../core/BackEntries'
import { isOwnEscape } from '../core/escape'
import { Layout } from '../core/Layout'
import { mergeRefs } from '../core/mergeRefs'
import { panelClassName } from '../core/panelClassName'
import type { DrillDownProps } from '../core/props'

export const DrillDown = forwardRef<HTMLDivElement, DrillDownProps>(
  function DrillDown(
    {
      open,
      onOpenChange,
      side = 'right',
      modal = true,
      overlay = false,
      scrollLock = true,
      keepOpenOnOutsidePress,
      level = 0,
      backClose = true,
      isDirty,
      onDirtyBack,
      onBack,
      className,
      style,
      container,
      ...layout
    },
    ref,
  ) {
    const panelRef = useRef<HTMLDivElement>(null)

    return (
      <>
        <Dialog.Root
          open={open}
          modal={modal && !scrollLock ? 'trap-focus' : modal}
          onOpenChange={(next, details) => {
            if (
              !next &&
              details.reason === 'outside-press' &&
              keepOpenOnOutsidePress?.(details.event)
            ) {
              details.cancel()
              return
            }
            if (
              !next &&
              details.reason === 'escape-key' &&
              !isOwnEscape(details.event, panelRef.current)
            ) {
              details.cancel()
              return
            }
            onOpenChange(next)
          }}
        >
          <Dialog.Portal container={container}>
            {overlay && (
              <Dialog.Backdrop className="dd-overlay" data-visible="" />
            )}
            <Dialog.Popup
              ref={mergeRefs(ref, panelRef)}
              className={panelClassName(className)}
              style={style}
              data-primitive="base-ui"
              data-side={side}
            >
              <Layout
                {...layout}
                open={open}
                onOpenChange={onOpenChange}
                onBack={onBack}
                Title={Dialog.Title}
                Description={Dialog.Description}
              />
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
        {backClose && (
          <BackEntries
            open={open}
            level={level}
            onBack={onBack}
            onClose={() => onOpenChange(false)}
            isDirty={isDirty}
            onDirtyBack={onDirtyBack}
          />
        )}
      </>
    )
  },
)
