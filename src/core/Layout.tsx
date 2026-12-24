import {
  type ComponentType,
  type ReactNode,
  useEffect,
  useRef,
  useState,
} from 'react'

import { ChevronIcon, CloseIcon } from './icons'
import type { DrillDownProps } from './props'
import { useKeyboardOffset } from './useKeyboardOffset'
import { useTopPanelReadable } from './useTopPanelReadable'

/** Matches the footer's slide in styles.css. */
export const FOOTER_SLIDE_MS = 300

type TextPart = ComponentType<{ className?: string; children?: ReactNode }>

export type LayoutProps = Pick<
  DrillDownProps,
  | 'open'
  | 'onOpenChange'
  | 'title'
  | 'description'
  | 'headerPrefix'
  | 'headerSuffix'
  | 'onBack'
  | 'footer'
  | 'children'
  | 'keyboardAware'
  | 'labels'
  | 'icons'
> & {
  /** The primitive's title and description, so it can label the dialog. */
  Title: TextPart
  Description: TextPart
}

/** Header, scrolling body and footer, shared by every adapter. */
export function Layout({
  open,
  onOpenChange,
  title,
  description,
  headerPrefix,
  headerSuffix,
  onBack,
  footer,
  children,
  keyboardAware = false,
  labels,
  icons,
  Title,
  Description,
}: LayoutProps) {
  const headerRef = useRef<HTMLDivElement>(null)
  const keyboardOffset = useKeyboardOffset(keyboardAware && open)
  const [footerLeaving, setFooterLeaving] = useState(false)
  const leaveTimer = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined,
  )

  useEffect(() => () => clearTimeout(leaveTimer.current), [])
  useEffect(() => {
    if (open) return
    clearTimeout(leaveTimer.current)
    setFooterLeaving(false)
  }, [open])

  useTopPanelReadable(headerRef, open)

  const footerOpen = open && footer != null && !footerLeaving

  const onBackRef = useRef(onBack)
  useEffect(() => {
    onBackRef.current = onBack
  })

  const goBack = () => {
    if (!onBack) return
    if (!footerOpen) {
      onBack()
      return
    }
    setFooterLeaving(true)
    clearTimeout(leaveTimer.current)
    leaveTimer.current = setTimeout(() => {
      setFooterLeaving(false)
      onBackRef.current?.()
    }, FOOTER_SLIDE_MS)
  }

  const prefix =
    headerPrefix ??
    (onBack ? (
      <button
        type="button"
        className="dd-icon-button"
        aria-label={labels?.back ?? 'Back'}
        onClick={goBack}
      >
        {icons?.back ?? <ChevronIcon />}
      </button>
    ) : null)

  // Without a back button or a custom end, a touch screen would have no way to
  // dismiss the panel, since there is no Escape key.
  const suffix =
    headerSuffix ??
    (onBack ? null : (
      <button
        type="button"
        className="dd-icon-button"
        aria-label={labels?.close ?? 'Close'}
        onClick={() => onOpenChange(false)}
      >
        {icons?.close ?? <CloseIcon />}
      </button>
    ))

  return (
    <>
      <div ref={headerRef} className="dd-header" data-drill-down-header="">
        <div className="dd-header-start">{prefix}</div>
        <Title className="dd-title">{title}</Title>
        <div className="dd-header-end">{suffix}</div>
        <Description className="dd-description">{description}</Description>
      </div>
      <div className="dd-body" data-drill-down-body="">
        {children}
      </div>
      <div
        className="dd-footer"
        data-drill-down-footer=""
        data-open={footerOpen ? '' : undefined}
        style={
          keyboardOffset > 0
            ? { paddingBottom: `calc(0.5rem + ${keyboardOffset}px)` }
            : undefined
        }
      >
        {footer}
      </div>
    </>
  )
}
