import { Card } from '@/components/ui/Card'
import { Skel } from '@/components/ui/Skel'

export function TableSkeleton({
  columns,
  rows = 8,
  showHeader = true,
}: {
  columns: number
  rows?: number
  showHeader?: boolean
}) {
  return (
    <div className="tl-table-wrap" style={{ border: 'none', background: 'transparent' }} aria-hidden>
      <table className="tl-table">
        {showHeader ? (
          <thead>
            <tr>
              {Array.from({ length: columns }, (_, i) => (
                <th key={i}>
                  <Skel style={{ height: 10, width: `${55 + (i % 4) * 8}%`, borderRadius: 4 }} />
                </th>
              ))}
            </tr>
          </thead>
        ) : null}
        <tbody>
          {Array.from({ length: rows }, (_, r) => (
            <tr key={r}>
              {Array.from({ length: columns }, (_, c) => (
                <td key={c}>
                  <Skel style={{ height: 12, width: `${c === 0 ? 72 : 45 + ((r + c) % 5) * 10}%`, borderRadius: 4 }} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function LedgerSummarySkeleton() {
  return (
    <Card aria-hidden>
      <Skel style={{ height: 18, width: 160, marginBottom: 14, borderRadius: 6 }} />
      <Skel style={{ height: 11, width: '95%', marginBottom: 12, borderRadius: 6 }} />
      <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
        {Array.from({ length: 8 }, (_, i) => (
          <li
            key={i}
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              padding: '0.5rem 0',
              borderBottom: i < 7 ? '1px solid var(--tl-border)' : undefined,
            }}
          >
            <Skel style={{ height: 12, width: `${40 + (i % 3) * 12}%`, borderRadius: 4 }} />
            <Skel style={{ height: 12, width: 64, borderRadius: 4 }} />
          </li>
        ))}
      </ul>
    </Card>
  )
}
