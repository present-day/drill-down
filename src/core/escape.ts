/**
 * Whether an Escape belongs to this panel. The primitives listen for Escape
 * before anything inside the page does, so a drawer or menu open above the
 * panel (and not built on the same primitive) would close the panel too. The
 * key comes from whatever has focus: inside the panel, or on nothing at all,
 * it's the panel's.
 */
export function isOwnEscape(event: Event, panel: HTMLElement | null): boolean {
  const target = event.target
  if (!(target instanceof Node)) return true
  if (target === document.body || target === document.documentElement)
    return true
  return panel?.contains(target) ?? false
}
