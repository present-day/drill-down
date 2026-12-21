import * as Dialog from '@radix-ui/react-dialog'
import { forwardRef, useRef } from 'react'

import { BackEntries } from '../core/BackEntries'
import { useSkipsExit } from '../core/browserBack'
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
      keepOpenOnInteractOutside,
      keepOpenOnEscape,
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
    const instant = useSkipsExit(open) ? '' : undefined

    return (
      <>
        <Dialog.Root open={open} onOpenChange={onOpenChange} modal={modal}>
          <Dialog.Portal container={container}>
            {/* Radix locks page scroll from the overlay, so a modal panel
                that locks scroll has one, invisible unless `overlay` is set. */}
            {modal && (scrollLock || overlay) && (
              <Dialog.Overlay
                className="dd-overlay"
                data-visible={overlay ? '' : undefined}
                data-instant={instant}
              />
            )}
            <Dialog.Content
              ref={mergeRefs(ref, panelRef)}
              className={panelClassName(className)}
              style={style}
              data-primitive="radix"
              data-side={side}
              data-instant={instant}
              onInteractOutside={(event) => {
                const target = event.detail.originalEvent.target
                if (
                  target instanceof Element &&
                  keepOpenOnInteractOutside?.(target)
                )
                  event.preventDefault()
              }}
              onEscapeKeyDown={(event) => {
                if (
                  !isOwnEscape(event, panelRef.current) ||
                  keepOpenOnEscape?.(event)
                )
                  event.preventDefault()
              }}
            >
              <Layout
                {...layout}
                open={open}
                onOpenChange={onOpenChange}
                onBack={onBack}
                Title={Dialog.Title}
                Description={Dialog.Description}
              />
            </Dialog.Content>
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
