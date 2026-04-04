import { Skel } from '@/components/ui/Skel'

/** Full-viewport fallback while a code-split route chunk loads. */
export function PageLoadingFallback() {
  return (
    <div
      style={{
        minHeight: '100dvh',
        display: 'grid',
        placeItems: 'center',
        background: 'var(--tl-bg-base)',
        color: 'var(--tl-text-muted)',
        fontSize: '0.875rem',
      }}
    >
      <div style={{ textAlign: 'center' }}>
        <Skel style={{ width: 48, height: 48, borderRadius: 12, margin: '0 auto 1rem' }} />
        <span className="tl-micro">Loading…</span>
      </div>
    </div>
  )
}
