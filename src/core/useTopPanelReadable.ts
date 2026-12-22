import { type RefObject, useEffect } from 'react'

const openPanels: Element[] = []

function showTopPanel() {
  const panel = openPanels[openPanels.length - 1]?.closest('[role="dialog"]')
  const hidden = panel?.closest('[aria-hidden="true"]')
  // Only what a primitive hid: the panel, or the portal around it.
  if (
    hidden &&
    (hidden === panel || hidden.hasAttribute('data-base-ui-portal'))
  )
    hidden.removeAttribute('aria-hidden')
}

/**
 * Panels that open in the same render, as from a link, each hide the other
 * from screen readers, and the primitives don't undo it when the top one
 * closes. Whichever panel is on top shows itself again.
 */
export function useTopPanelReadable(
  part: RefObject<Element | null>,
  open: boolean,
) {
  useEffect(() => {
    const element = part.current
    if (!open || !element) return
    openPanels.push(element)
    // The primitives hide the rest of the page in effects of their own.
    if (openPanels.length > 1) setTimeout(showTopPanel, 0)
    return () => {
      const index = openPanels.indexOf(element)
      openPanels.splice(index, 1)
      // Under the top one nothing changes, and a modal the app opened over the
      // panels may be what hides them.
      if (index > 0 && index === openPanels.length) setTimeout(showTopPanel, 0)
    }
  }, [part, open])
}
