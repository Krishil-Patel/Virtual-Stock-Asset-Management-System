import { Card } from '@/components/ui/Card'
import { Skel } from '@/components/ui/Skel'
import { SectionSkeleton } from '@/components/ui/skeletons/SectionSkeleton'

export function DashboardSkeleton() {
  return (
    <div className="tl-page" role="status" aria-busy="true" aria-label="Loading dashboard">
      <div className="tl-grid-kpi">
        {[1, 2, 3, 4, 5, 6].map((i) => (
          <Card key={i}>
            <Skel style={{ height: 11, width: '42%', marginBottom: 12, borderRadius: 6 }} />
            <Skel style={{ height: 26, width: '58%', borderRadius: 8 }} />
            <Skel style={{ height: 8, width: '35%', marginTop: 14, borderRadius: 6 }} />
          </Card>
        ))}
      </div>

      <div className="tl-grid-split">
        <Card>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, flexWrap: 'wrap', gap: 10 }}>
            <Skel style={{ height: 18, width: 200, borderRadius: 8 }} />
            <Skel style={{ height: 32, width: 220, borderRadius: 10 }} />
          </div>
          <Skel style={{ height: 12, width: '90%', maxWidth: 480, marginBottom: 16, borderRadius: 6 }} />
          <Skel className="tl-chart-box" style={{ height: 300, borderRadius: 'var(--tl-radius-xl)' }} />
          <div style={{ display: 'flex', gap: 16, marginTop: 14 }}>
            <Skel style={{ height: 12, width: 120, borderRadius: 6 }} />
            <Skel style={{ height: 12, width: '40%', borderRadius: 6 }} />
          </div>
        </Card>
        <Card>
          <Skel style={{ height: 14, width: 140, marginBottom: 14, borderRadius: 6 }} />
          <Skel style={{ height: 11, width: '100%', marginBottom: 10, borderRadius: 6 }} />
          <Skel style={{ height: 11, width: '95%', marginBottom: 10, borderRadius: 6 }} />
          <Skel style={{ height: 11, width: '88%', marginBottom: 10, borderRadius: 6 }} />
          <Skel style={{ height: 11, width: '72%', marginBottom: 20, borderRadius: 6 }} />
          <Skel style={{ height: 36, width: '100%', borderRadius: 12 }} />
        </Card>
      </div>

      <div className="tl-grid-lower">
        <Card>
          <Skel style={{ height: 16, width: 160, marginBottom: 16, borderRadius: 6 }} />
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 24, alignItems: 'center' }}>
            <Skel style={{ width: 200, height: 200, borderRadius: '50%' }} />
            <div style={{ flex: 1, minWidth: 140, display: 'flex', flexDirection: 'column', gap: 10 }}>
              {[1, 2, 3, 4, 5].map((j) => (
                <Skel key={j} style={{ height: 14, width: j % 2 ? '85%' : '92%', borderRadius: 6 }} />
              ))}
            </div>
          </div>
        </Card>
        <Card>
          <SectionSkeleton titleWidth={180} rows={4} />
        </Card>
      </div>

      <div className="tl-grid-lower" style={{ marginTop: '1.25rem' }}>
        <Card>
          <Skel style={{ height: 16, width: 200, marginBottom: 12, borderRadius: 6 }} />
          <Skel style={{ height: 14, width: '100%', borderRadius: 6 }} />
        </Card>
        <Card>
          <Skel style={{ height: 16, width: 160, marginBottom: 12, borderRadius: 6 }} />
          {[1, 2, 3, 4].map((k) => (
            <Skel key={k} style={{ height: 48, width: '100%', borderRadius: 10, marginBottom: 8 }} />
          ))}
        </Card>
      </div>
    </div>
  )
}
