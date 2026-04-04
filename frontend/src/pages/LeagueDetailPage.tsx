import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  ArrowUpRight,
  Copy,
  Trash2,
  Trophy,
  UserCircle,
} from 'lucide-react'
import type {
  LeagueActivityResponse,
  LeagueDetailResponse,
  LeagueMemberResponse,
  LeaderboardRowResponse,
  SpringPage,
  WeeklyLeaderRowResponse,
} from '@/api/types'
import { useAuth } from '@/auth/AuthContext'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { Modal } from '@/components/ui/Modal'
import { PageHeader } from '@/components/ui/PageHeader'
import { SegmentedTabs } from '@/components/ui/SegmentedTabs'
import { TableSkeleton } from '@/components/ui/skeletons/TableSkeleton'
import { useToast } from '@/context/ToastContext'
import { formatInstant, formatPct, formatUsd } from '@/lib/format'
import { apiFetch, getErrorMessage, readJson, readVoid } from '@/lib/http'

const TAB_OPTIONS = [
  { value: 'overview' as const, label: 'Overview' },
  { value: 'activity' as const, label: 'Activity' },
]

const BADGE_LABEL: Record<string, string> = {
  TRADER: 'Trader',
  EARLY_BIRD: 'Early bird',
  PODIUM: 'Podium',
}

function badgeTone(b: string): 'neutral' | 'accent' | 'teal' | 'warning' {
  if (b === 'PODIUM') return 'warning'
  if (b === 'TRADER') return 'teal'
  if (b === 'EARLY_BIRD') return 'accent'
  return 'neutral'
}

function activitySummary(event: LeagueActivityResponse): string {
  const { actorDisplayName, eventType, symbol, quantity } = event
  switch (eventType) {
    case 'MEMBER_JOINED':
      return `${actorDisplayName} joined the league`
    case 'BOUGHT':
      return `${actorDisplayName} bought ${symbol ?? '—'}${quantity != null ? ` (${quantity})` : ''}`
    case 'SOLD':
      return `${actorDisplayName} sold ${symbol ?? '—'}${quantity != null ? ` (${quantity})` : ''}`
    default:
      return `${actorDisplayName} activity`
  }
}

export function LeagueDetailPage() {
  const { leagueId } = useParams()
  const navigate = useNavigate()
  const id = leagueId != null ? Number.parseInt(leagueId, 10) : NaN
  const { token, user } = useAuth()
  const { showToast } = useToast()
  const [detail, setDetail] = useState<LeagueDetailResponse | null>(null)
  const [board, setBoard] = useState<SpringPage<LeaderboardRowResponse> | null>(null)
  const [weekly, setWeekly] = useState<WeeklyLeaderRowResponse[] | null>(null)
  const [activity, setActivity] = useState<SpringPage<LeagueActivityResponse> | null>(null)
  const [tab, setTab] = useState<'overview' | 'activity'>('overview')
  const [error, setError] = useState<string | null>(null)
  const [openDelete, setOpenDelete] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [openProfile, setOpenProfile] = useState(false)
  const [profileName, setProfileName] = useState('')
  const [savingProfile, setSavingProfile] = useState(false)

  const load = useCallback(async () => {
    if (!token || !Number.isFinite(id)) return
    setError(null)
    try {
      const [dRes, bRes, wRes, aRes] = await Promise.all([
        apiFetch(`/api/v1/leagues/${id}`, { token }),
        apiFetch(`/api/v1/leagues/${id}/leaderboard?page=0&size=50`, { token }),
        apiFetch(`/api/v1/leagues/${id}/weekly`, { token }),
        apiFetch(`/api/v1/leagues/${id}/activity?page=0&size=40`, { token }),
      ])
      const d = await readJson<LeagueDetailResponse>(dRes)
      const b = await readJson<SpringPage<LeaderboardRowResponse>>(bRes)
      const w = await readJson<WeeklyLeaderRowResponse[]>(wRes)
      const act = await readJson<SpringPage<LeagueActivityResponse>>(aRes)
      setDetail(d)
      setBoard(b)
      setWeekly(w)
      setActivity(act)
      const me = d.members.find((m) => m.userId === user?.id)
      setProfileName(me?.displayName ?? '')
    } catch (e) {
      setError(getErrorMessage(e))
      setDetail(null)
      setBoard(null)
      setWeekly(null)
      setActivity(null)
    }
  }, [token, id, user?.id])

  useEffect(() => {
    void load()
  }, [load])

  function copyCode() {
    if (!detail?.inviteCode) return
    void navigator.clipboard.writeText(detail.inviteCode)
    showToast('Invite code copied')
  }

  async function saveProfile() {
    if (!token || !Number.isFinite(id)) return
    setSavingProfile(true)
    try {
      const res = await apiFetch(`/api/v1/leagues/${id}/me`, {
        method: 'PUT',
        token,
        json: { displayName: profileName.trim() },
      })
      await readJson<LeagueMemberResponse>(res)
      showToast('Display name saved')
      setOpenProfile(false)
      await load()
    } catch (e) {
      showToast(getErrorMessage(e), 'error')
    } finally {
      setSavingProfile(false)
    }
  }

  if (!Number.isFinite(id)) {
    return <p className="tl-text-danger">Invalid league.</p>
  }

  if (error && !detail) {
    return (
      <div className="tl-page">
        <p className="tl-text-danger">{error}</p>
        <Link to="/app/leagues">Back to leagues</Link>
      </div>
    )
  }

  if (!detail) {
    return (
      <div className="tl-page">
        <TableSkeleton columns={4} rows={6} />
      </div>
    )
  }

  const topOverall = board?.content?.slice(0, 3) ?? []
  const topWeek = weekly?.slice(0, 3) ?? []
  const isOwner =
    user != null && detail.members.some((m) => m.userId === user.id && m.role === 'OWNER')

  async function confirmDeleteLeague() {
    if (!token || !Number.isFinite(id)) return
    setDeleting(true)
    try {
      const res = await apiFetch(`/api/v1/leagues/${id}`, { method: 'DELETE', token })
      await readVoid(res)
      showToast('League deleted')
      setOpenDelete(false)
      navigate('/app/leagues')
    } catch (e) {
      showToast(getErrorMessage(e), 'error')
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div className="tl-page">
      <div style={{ marginBottom: 16 }}>
        <Link to="/app/leagues" className="tl-link-inline">
          <ArrowLeft size={16} strokeWidth={1.75} aria-hidden />
          Leagues
        </Link>
      </div>
      <PageHeader
        title={detail.name}
        subtitle={detail.description ?? 'Fantasy league · live market prices'}
        actions={
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <Badge tone={detail.tradingOpen ? 'success' : 'neutral'}>
              {detail.tradingOpen ? 'Trading open' : 'Trading closed'}
            </Badge>
            <Badge tone="neutral">{detail.status}</Badge>
            <Button type="button" variant="secondary" onClick={() => setOpenProfile(true)}>
              <UserCircle size={14} aria-hidden />
              League display name
            </Button>
          </div>
        }
      />

      <SegmentedTabs
        aria-label="League sections"
        options={TAB_OPTIONS}
        value={tab}
        onChange={setTab}
        style={{ marginBottom: 20 }}
      />

      {tab === 'overview' ? (
        <>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, marginBottom: 20 }}>
            <Card style={{ flex: '1 1 220px' }}>
              <div className="tl-muted tl-text-sm">Invite code</div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 6 }}>
                <strong style={{ letterSpacing: '0.08em' }}>{detail.inviteCode}</strong>
                <Button type="button" variant="secondary" onClick={copyCode}>
                  <Copy size={14} aria-hidden />
                  Copy
                </Button>
              </div>
            </Card>
            <Card style={{ flex: '1 1 220px' }}>
              <div className="tl-muted tl-text-sm">Starting balance</div>
              <div style={{ marginTop: 6 }}>
                <strong>
                  {detail.baseCurrency} {detail.startingBalance.toLocaleString()}
                </strong>
              </div>
            </Card>
            <Card style={{ flex: '1 1 220px' }}>
              <div className="tl-muted tl-text-sm">Your league portfolio</div>
              <div style={{ marginTop: 6 }}>
                <Link to={`/app/transactions?portfolioId=${detail.myPortfolioId}`} className="tl-link-inline">
                  Trade
                  <ArrowUpRight size={14} aria-hidden />
                </Link>
              </div>
            </Card>
          </div>

          <p className="tl-muted tl-text-sm" style={{ marginBottom: 12 }}>
            Weekly standings use Monday 00:00 UTC through now (approximate if you traded this week).
          </p>

          {topWeek.length > 0 && (
            <>
              <h2 className="tl-page-title" style={{ fontSize: '1.1rem', marginBottom: 12 }}>
                This week (calendar week)
              </h2>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, marginBottom: 24 }}>
                {topWeek.map((row, i) => (
                  <Card
                    key={`w-${row.userId}`}
                    style={{
                      flex: '1 1 160px',
                      borderColor: i === 0 ? 'var(--tl-teal)' : undefined,
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <Trophy size={18} style={{ opacity: 0.85 }} aria-hidden />
                      <span className="tl-muted">#{row.rank}</span>
                    </div>
                    <div style={{ marginTop: 8, fontWeight: 600 }}>{row.displayName}</div>
                    <div className="tl-muted tl-text-sm" style={{ marginTop: 4 }}>
                      {row.weekReturnPct != null ? formatPct(row.weekReturnPct) : '—'} this week
                    </div>
                    <div className="tl-text-sm" style={{ marginTop: 4 }}>
                      {formatUsd(row.portfolioValueNow)}
                    </div>
                  </Card>
                ))}
              </div>
            </>
          )}

          {topOverall.length > 0 && (
            <>
              <h2 className="tl-page-title" style={{ fontSize: '1.1rem', marginBottom: 12 }}>
                Overall leaders
              </h2>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, marginBottom: 24 }}>
                {topOverall.map((row, i) => (
                  <Card
                    key={row.userId}
                    style={{
                      flex: '1 1 160px',
                      borderColor: i === 0 ? 'var(--tl-warning)' : undefined,
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <Trophy size={18} style={{ opacity: 0.85 }} aria-hidden />
                      <span className="tl-muted">#{row.rank}</span>
                    </div>
                    <div style={{ marginTop: 8, fontWeight: 600 }}>{row.displayName}</div>
                    <div className="tl-muted tl-text-sm" style={{ marginTop: 4 }}>
                      {row.returnPct != null ? formatPct(row.returnPct) : '—'} all-time
                    </div>
                    <div className="tl-text-sm" style={{ marginTop: 4 }}>
                      {formatUsd(row.totalValue)}
                    </div>
                  </Card>
                ))}
              </div>
            </>
          )}

          <h2 className="tl-page-title" style={{ fontSize: '1.1rem', marginBottom: 12 }}>
            Full leaderboard
          </h2>
          {board == null ? (
            <TableSkeleton columns={5} rows={8} />
          ) : board.content.length === 0 ? (
            <EmptyState title="No members yet" description="Share the invite code to add players." />
          ) : (
            <Card style={{ padding: 0, overflow: 'hidden' }}>
              <div className="tl-table-wrap tl-table-wrap--wide" style={{ overflowX: 'auto' }}>
                <table className="tl-table">
                  <thead>
                    <tr>
                      <th>Rank</th>
                      <th>Player</th>
                      <th>Return</th>
                      <th>Portfolio value</th>
                      <th>Badges</th>
                    </tr>
                  </thead>
                  <tbody>
                    {board.content.map((r) => (
                      <tr key={r.userId}>
                        <td>{r.rank}</td>
                        <td>{r.displayName}</td>
                        <td>{r.returnPct != null ? formatPct(r.returnPct) : '—'}</td>
                        <td>{formatUsd(r.totalValue)}</td>
                        <td>
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                            {(r.badges ?? []).map((b) => (
                              <Badge key={b} tone={badgeTone(b)}>
                                {BADGE_LABEL[b] ?? b}
                              </Badge>
                            ))}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          )}

          <h2 className="tl-page-title" style={{ fontSize: '1.1rem', margin: '24px 0 12px' }}>
            Members ({detail.members.length})
          </h2>
          <Card>
            <ul style={{ margin: 0, paddingLeft: 20 }}>
              {detail.members.map((m) => (
                <li key={m.userId} style={{ marginBottom: 6 }}>
                  {m.displayName?.trim() ? m.displayName : m.fullName}{' '}
                  <span className="tl-muted">({m.role})</span>
                </li>
              ))}
            </ul>
          </Card>

          {isOwner ? (
            <Card style={{ marginTop: 24, borderColor: 'var(--tl-danger)' }}>
              <div className="tl-muted tl-text-sm" style={{ marginBottom: 8 }}>
                Owner only
              </div>
              <p style={{ margin: '0 0 12px', maxWidth: 520 }}>
                Delete this league permanently. All member fantasy portfolios, trades, and leaderboard data for this
                league will be removed.
              </p>
              <Button type="button" variant="destructive" onClick={() => setOpenDelete(true)}>
                <Trash2 size={14} aria-hidden />
                Delete league
              </Button>
            </Card>
          ) : null}
        </>
      ) : (
        <Card>
          {activity == null ? (
            <TableSkeleton columns={1} rows={6} />
          ) : activity.content.length === 0 ? (
            <EmptyState title="No activity yet" description="Trades and joins will show up here." />
          ) : (
            <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
              {activity.content.map((ev) => (
                <li
                  key={ev.id}
                  style={{
                    padding: '10px 0',
                    borderBottom: '1px solid var(--tl-border)',
                  }}
                >
                  <div>{activitySummary(ev)}</div>
                  <div className="tl-muted tl-text-sm" style={{ marginTop: 4 }}>
                    {formatInstant(ev.createdAt)}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}

      <Modal
        open={openProfile}
        title="League display name"
        onClose={() => !savingProfile && setOpenProfile(false)}
        footer={
          <>
            <Button type="button" variant="secondary" disabled={savingProfile} onClick={() => setOpenProfile(false)}>
              Cancel
            </Button>
            <Button type="button" disabled={savingProfile} onClick={() => void saveProfile()}>
              {savingProfile ? 'Saving…' : 'Save'}
            </Button>
          </>
        }
      >
        <p className="tl-muted tl-text-sm" style={{ marginTop: 0 }}>
          Shown on the leaderboard and activity feed for this league only. Leave blank to use your account name.
        </p>
        <label className="tl-field" style={{ display: 'block', marginTop: 12 }}>
          <span className="tl-field__label">Display name</span>
          <input
            className="tl-input"
            value={profileName}
            onChange={(e) => setProfileName(e.target.value)}
            maxLength={64}
            placeholder={user?.fullName ?? ''}
          />
        </label>
      </Modal>

      <Modal
        open={openDelete}
        title="Delete league?"
        tone="danger"
        onClose={() => !deleting && setOpenDelete(false)}
        footer={
          <>
            <Button type="button" variant="secondary" disabled={deleting} onClick={() => setOpenDelete(false)}>
              Cancel
            </Button>
            <Button type="button" variant="destructive" disabled={deleting} onClick={() => void confirmDeleteLeague()}>
              {deleting ? 'Deleting…' : 'Delete league'}
            </Button>
          </>
        }
      >
        <p style={{ margin: 0 }}>
          This cannot be undone. Every player&apos;s virtual portfolio in this league will be deleted.
        </p>
      </Modal>
    </div>
  )
}
