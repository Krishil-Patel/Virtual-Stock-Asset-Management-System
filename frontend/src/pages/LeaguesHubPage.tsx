import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Plus, Swords, UserPlus } from 'lucide-react'
import type { LeagueResponse } from '@/api/types'
import { useAuth } from '@/auth/AuthContext'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { PageHeader } from '@/components/ui/PageHeader'
import { SectionSkeleton } from '@/components/ui/skeletons/SectionSkeleton'
import { useToast } from '@/context/ToastContext'
import { formatInstant } from '@/lib/format'
import { apiFetch, getErrorMessage, readJson } from '@/lib/http'

export function LeaguesHubPage() {
  const { token } = useAuth()
  const { showToast } = useToast()
  const [rows, setRows] = useState<LeagueResponse[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    if (!token) return
    setError(null)
    try {
      const res = await apiFetch('/api/v1/leagues', { token })
      const list = await readJson<LeagueResponse[]>(res)
      setRows(list)
    } catch (e) {
      setError(getErrorMessage(e))
      setRows([])
      showToast(getErrorMessage(e), 'error')
    }
  }, [token, showToast])

  useEffect(() => {
    void load()
  }, [load])

  return (
    <div className="tl-page">
      <PageHeader
        title="Fantasy leagues"
        subtitle="Compete with friends on virtual portfolios using live market prices."
        actions={
          <>
            <Link to="/app/leagues/join">
              <Button type="button" variant="secondary">
                <UserPlus size={16} strokeWidth={1.75} aria-hidden />
                Join with code
              </Button>
            </Link>
            <Link to="/app/leagues/new">
              <Button type="button">
                <Plus size={16} strokeWidth={1.75} aria-hidden />
                Create league
              </Button>
            </Link>
          </>
        }
      />

      {error && <p className="tl-text-danger">{error}</p>}

      {rows === null ? (
        <SectionSkeleton />
      ) : rows.length === 0 ? (
        <EmptyState
          icon={Swords}
          title="No leagues yet"
          description="Create a league and share the invite code, or join one a friend created."
        />
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {rows.map((l) => (
            <Link key={l.id} to={`/app/leagues/${l.id}`} style={{ textDecoration: 'none', color: 'inherit' }}>
              <Card hover>
                <div style={{ fontWeight: 600 }}>{l.name}</div>
                <div className="tl-muted tl-text-sm">
                  {l.status} · {l.baseCurrency} {l.startingBalance.toLocaleString()} starting · updated{' '}
                  {formatInstant(l.updatedAt)}
                </div>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
