import { useEffect, useState } from 'react'

const MIN_KEYBOARD_PX = 50

/**
 * How many pixels of the window's bottom the on-screen keyboard covers.
 * `offsetTop` counts because Android Chrome scrolls the visual viewport up to
 * reveal the focused field, which already lifts part of the window above the
 * keyboard; ignoring it lifts footers twice.
 */
export function useKeyboardOffset(enabled: boolean): number {
  const [offset, setOffset] = useState(0)

  useEffect(() => {
    const viewport = window.visualViewport
    if (!enabled || !viewport) {
      setOffset(0)
      return
    }
    let frame = 0
    const update = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        const covered =
          window.innerHeight - (viewport.height + viewport.offsetTop)
        setOffset(covered > MIN_KEYBOARD_PX ? covered : 0)
      })
    }
    update()
    viewport.addEventListener('resize', update)
    viewport.addEventListener('scroll', update)
    return () => {
      viewport.removeEventListener('resize', update)
      viewport.removeEventListener('scroll', update)
      cancelAnimationFrame(frame)
    }
  }, [enabled])

  return offset
}
