import { Dialog } from '@base-ui/react/dialog'
import { forwardRef, useRef } from 'react'

import { BackEntries } from '../core/BackEntries'
import { useSkipsExit } from '../core/browserBack'
import { isOwnEscape } from '../core/escape'
import { Layout } from '../core/Layout'
import { mergeRefs } from '../core/mergeRefs'
import { panelClassName } from '../core/panelClassName'
import type { DrillDownProps } from '../core/props'

/** A focus-out event's target is what lost focus; where focus went is its relatedTarget. */
function keepsOpen(
  details: { reason: string; event: Event },
  keepOpen: (target: Element) => boolean,
) {
  const target =
    details.reason === 'outside-press'
      ? details.event.target
      : details.reason === 'focus-out'
        ? (details.event as FocusEvent).relatedTarget
        : null
  return target instanceof Element && keepOpen(target)
}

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
        <Dialog.Root
          open={open}
          modal={modal && !scrollLock ? 'trap-focus' : modal}
          onOpenChange={(next, details) => {
            if (
              !next &&
              keepOpenOnInteractOutside &&
              keepsOpen(details, keepOpenOnInteractOutside)
            ) {
              details.cancel()
              return
            }
            if (
              !next &&
              details.reason === 'escape-key' &&
              (!isOwnEscape(details.event, panelRef.current) ||
                keepOpenOnEscape?.(details.event as KeyboardEvent))
            ) {
              details.cancel()
              return
            }
            onOpenChange(next)
          }}
        >
          <Dialog.Portal container={container}>
            {overlay && (
              <Dialog.Backdrop
                className="dd-overlay"
                data-visible=""
                data-instant={instant}
              />
            )}
            <Dialog.Popup
              ref={mergeRefs(ref, panelRef)}
              className={panelClassName(className)}
              style={style}
              data-primitive="base-ui"
              data-side={side}
              data-instant={instant}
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
