import { Card } from '@/components/ui/Card'
import { Skel } from '@/components/ui/Skel'

export function AlertsSkeleton() {
  return (
    <div role="status" aria-busy="true" aria-label="Loading alerts">
      <div className="tl-grid-kpi" style={{ marginBottom: '1.25rem' }}>
        {[1, 2, 3, 4].map((i) => (
          <Card key={i}>
            <Skel style={{ height: 11, width: '36%', marginBottom: 12, borderRadius: 6 }} />
            <Skel style={{ height: 28, width: '44%', borderRadius: 8 }} />
          </Card>
        ))}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {[1, 2, 3, 4].map((j) => (
          <Card key={j}>
            <div style={{ display: 'flex', gap: 14, alignItems: 'stretch' }}>
              <Skel style={{ width: 5, flexShrink: 0, borderRadius: 4, minHeight: 88 }} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <Skel style={{ height: 18, width: '58%', marginBottom: 10, borderRadius: 6 }} />
                <Skel style={{ height: 11, width: '42%', marginBottom: 10, borderRadius: 6 }} />
                <Skel style={{ height: 12, width: '100%', marginBottom: 8, borderRadius: 6 }} />
                <Skel style={{ height: 12, width: '82%', borderRadius: 6 }} />
              </div>
            </div>
          </Card>
        ))}
      </div>
    </div>
  )
}
