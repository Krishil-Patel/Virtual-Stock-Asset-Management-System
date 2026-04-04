import { useEffect, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import { useFocusTrap } from '@/hooks/useFocusTrap'
import './Drawer.css'

export function Drawer({
  open,
  title,
  children,
  footer,
  onClose,
}: {
  open: boolean
  title: string
  children: ReactNode
  footer?: ReactNode
  onClose: () => void
}) {
  const panelRef = useRef<HTMLDivElement>(null)
  useFocusTrap(open, panelRef)

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [open, onClose])

  if (!open) return null

  return createPortal(
    <>
      <div className="tl-drawer-backdrop" role="presentation" onClick={onClose} />
      <div
        ref={panelRef}
        className="tl-drawer"
        role="dialog"
        aria-modal="true"
        aria-labelledby="tl-drawer-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="tl-drawer__head">
          <h2 id="tl-drawer-title" className="tl-drawer__title">
            {title}
          </h2>
          <button type="button" className="tl-drawer__close" onClick={onClose} aria-label="Close panel">
            <X size={20} strokeWidth={1.75} />
          </button>
        </div>
        <div className="tl-drawer__body">{children}</div>
        {footer ? <div className="tl-drawer__footer">{footer}</div> : null}
      </div>
    </>,
    document.body,
  )
}
