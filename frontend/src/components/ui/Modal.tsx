import { useEffect, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import { useFocusTrap } from '@/hooks/useFocusTrap'
import './Modal.css'

export function Modal({
  open,
  title,
  children,
  footer,
  onClose,
  size = 'md',
  tone = 'default',
}: {
  open: boolean
  title: string
  children: ReactNode
  footer?: ReactNode
  onClose: () => void
  /** `lg` — wider body for previews or dense forms */
  size?: 'md' | 'lg'
  /** `danger` — destructive confirmations */
  tone?: 'default' | 'danger'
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
    <div
      className="tl-modal-backdrop"
      role="presentation"
      onClick={onClose}
      onKeyDown={(e) => e.key === 'Escape' && onClose()}
    >
      <div
        ref={panelRef}
        className={`tl-modal ${size === 'lg' ? 'tl-modal--lg' : ''} ${tone === 'danger' ? 'tl-modal--danger' : ''}`.trim()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="tl-modal-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="tl-modal__head">
          <h2 id="tl-modal-title" className="tl-modal__title">
            {title}
          </h2>
          <button type="button" className="tl-modal__close" onClick={onClose} aria-label="Close dialog">
            <X size={18} />
          </button>
        </div>
        <div className="tl-modal__body">{children}</div>
        {footer ? <div className="tl-modal__footer">{footer}</div> : null}
      </div>
    </div>,
    document.body,
  )
}
