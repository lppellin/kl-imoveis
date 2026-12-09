import { useEffect, type RefObject } from 'react'

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

/**
 * Traps keyboard focus inside an open modal dialog, marks background
 * siblings inert while open, and restores focus to the trigger on close.
 */
export function useModalFocusTrap(
  isOpen: boolean,
  dialogRef: RefObject<HTMLElement | null>,
): void {
  useEffect(() => {
    if (!isOpen) return

    const dialog = dialogRef.current
    const previousActive = document.activeElement as HTMLElement | null

    // Mark direct children of document.body outside this dialog as inert
    const inertedElements: HTMLElement[] = []
    if (dialog) {
      for (const child of Array.from(document.body.children)) {
        if (
          child instanceof HTMLElement &&
          !child.contains(dialog) &&
          !child.inert
        ) {
          child.inert = true
          inertedElements.push(child)
        }
      }

      const firstFocusable =
        dialog.querySelector<HTMLElement>(FOCUSABLE_SELECTOR)
      if (firstFocusable) {
        firstFocusable.focus()
      } else {
        dialog.focus()
      }
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Tab' || !dialog) return
      const focusables = Array.from(
        dialog.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
      ).filter((el) => el.offsetParent !== null || el === document.activeElement)

      if (focusables.length === 0) {
        event.preventDefault()
        return
      }

      const first = focusables[0]
      const last = focusables[focusables.length - 1]
      if (event.shiftKey) {
        if (document.activeElement === first || !dialog.contains(document.activeElement)) {
          event.preventDefault()
          last.focus()
        }
      } else if (
        document.activeElement === last ||
        !dialog.contains(document.activeElement)
      ) {
        event.preventDefault()
        first.focus()
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      for (const el of inertedElements) {
        el.inert = false
      }
      if (previousActive && previousActive.isConnected) {
        previousActive.focus()
      }
    }
  }, [isOpen, dialogRef])
}
