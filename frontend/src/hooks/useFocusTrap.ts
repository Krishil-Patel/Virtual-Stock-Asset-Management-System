import { useEffect, useRef, type RefObject } from 'react'

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ')

function getFocusable(root: HTMLElement): HTMLElement[] {
  return Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter((el) => {
    if (el.closest('[aria-hidden="true"]')) return false
    if (el.getAttribute('tabindex') === '-1') return false
    return el.offsetWidth > 0 || el.offsetHeight > 0 || el === document.activeElement
  })
}

/**
 * When `active`, moves focus into `rootRef` and keeps Tab cycles inside.
 * Restores focus to the previously focused element on deactivate.
 */
export function useFocusTrap(active: boolean, rootRef: RefObject<HTMLElement | null>) {
  const prevFocus = useRef<HTMLElement | null>(null)

  useEffect(() => {
    if (!active || !rootRef.current) return
    const root = rootRef.current
    prevFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null

    const focusables = getFocusable(root)
    const first = focusables[0]
    const t = window.setTimeout(() => first?.focus(), 0)

    function onKeyDown(e: KeyboardEvent) {
      if (e.key !== 'Tab' || focusables.length === 0) return
      const list = getFocusable(root)
      if (list.length === 0) return
      const idx = list.indexOf(document.activeElement as HTMLElement)
      if (e.shiftKey) {
        if (idx <= 0) {
          e.preventDefault()
          list[list.length - 1]?.focus()
        }
      } else if (idx === -1 || idx >= list.length - 1) {
        e.preventDefault()
        list[0]?.focus()
      }
    }

    root.addEventListener('keydown', onKeyDown)
    return () => {
      window.clearTimeout(t)
      root.removeEventListener('keydown', onKeyDown)
      prevFocus.current?.focus?.()
    }
  }, [active, rootRef])
}
