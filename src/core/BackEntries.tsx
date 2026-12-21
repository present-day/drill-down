import { useBackClose } from '@present-day/back-stack'
import { useRef } from 'react'

type PanelEntryProps = {
  onClose: () => void
  isDirty?: () => boolean
  onDirtyBack?: () => void
}

function PanelEntry({ onClose, isDirty, onDirtyBack }: PanelEntryProps) {
  useBackClose({ open: true, onClose, isDirty, onDirtyBack })
  return null
}

function LevelEntry({ onBack }: { onBack: () => void }) {
  const onBackRef = useRef(onBack)
  onBackRef.current = onBack
  useBackClose({ open: true, onClose: () => onBackRef.current() })
  return null
}

/**
 * One history entry for the panel and one per level above 0. They mount and
 * unmount instead of toggling `open`, so closing the panel from a deep level
 * unmounts every entry in one render and back-stack drops them in one step,
 * top first. Siblings run their effects in order, so the panel's entry is
 * pushed below the levels' even when the panel opens at a deep level.
 */
export function BackEntries({
  open,
  level,
  onClose,
  onBack,
  isDirty,
  onDirtyBack,
}: PanelEntryProps & {
  open: boolean
  level: number
  onBack?: () => void
}) {
  if (!open) return null
  const levels = Math.max(0, Math.floor(level))
  return (
    <>
      <PanelEntry
        onClose={onClose}
        isDirty={isDirty}
        onDirtyBack={onDirtyBack}
      />
      {onBack &&
        Array.from({ length: levels }, (_, index) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: an entry is its level.
          <LevelEntry key={index} onBack={onBack} />
        ))}
    </>
  )
}
