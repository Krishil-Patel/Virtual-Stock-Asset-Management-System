import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Bell, ChevronLeft, ChevronRight, Sparkles } from 'lucide-react'
import { AlertRulesPanel } from '@/components/alerts/AlertRulesPanel'
import type {
  AlertEventResponse,
  AlertEventStatus,
  AlertExplainResponse,
  AlertRuleType,
  AlertSeverity,
  SpringPage,
} from '@/api/types'
import { useAuth } from '@/auth/AuthContext'
import { AiRichText } from '@/components/ui/AiRichText'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Drawer } from '@/components/ui/Drawer'
import { EmptyState } from '@/components/ui/EmptyState'
import { AlertsSkeleton } from '@/components/ui/skeletons/AlertsSkeleton'
import { useRightPanel } from '@/context/RightPanelContext'
import { useToast } from '@/context/ToastContext'
import { formatInstant } from '@/lib/format'
import { apiFetch, getErrorMessage, readJson, readVoid } from '@/lib/http'

const PAGE_SIZE = 20

const STATUS_CHIPS: { label: string; value: AlertEventStatus | '' }[] = [
  { label: 'All', value: '' },
  { label: 'Open', value: 'OPEN' },
  { label: 'Acknowledged', value: 'ACKNOWLEDGED' },
  { label: 'Resolved', value: 'RESOLVED' },
  { label: 'Dismissed', value: 'DISMISSED' },
]

const SEVERITY_CHIPS: { label: string; value: AlertSeverity | '' }[] = [
  { label: 'All severities', value: '' },
  { label: 'High', value: 'HIGH' },
  { label: 'Medium', value: 'MEDIUM' },
  { label: 'Low', value: 'LOW' },
]

const RULE_TYPE_CHIPS: { label: string; value: AlertRuleType | '' }[] = [
  { label: 'All types', value: '' },
  { label: 'Concentration', value: 'ASSET_CONCENTRATION' },
  { label: 'Daily price', value: 'DAILY_PRICE_CHANGE' },
  { label: 'Portfolio drop', value: 'PORTFOLIO_DROP' },
  { label: 'Unusual tx', value: 'UNUSUAL_TRANSACTION_SIZE' },
]

function ruleTypeLabel(t: AlertRuleType | null | undefined): string {
  if (!t) return '—'
  const map: Record<AlertRuleType, string> = {
    ASSET_CONCENTRATION: 'Asset concentration',
    DAILY_PRICE_CHANGE: 'Daily price change',
    PORTFOLIO_DROP: 'Portfolio drawdown',
    UNUSUAL_TRANSACTION_SIZE: 'Unusual transaction size',
  }
  return map[t] ?? t
}

function severityTone(s: AlertSeverity): 'danger' | 'warning' | 'neutral' {
  switch (s) {
    case 'HIGH':
      return 'danger'
    case 'MEDIUM':
      return 'warning'
    default:
      return 'neutral'
  }
}

function severityStripColor(s: AlertSeverity): string {
  switch (s) {
    case 'HIGH':
      return 'var(--tl-danger)'
    case 'MEDIUM':
      return 'var(--tl-warning)'
    default:
      return 'var(--tl-text-muted)'
  }
}

function formatRelativeTrigger(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  const diffMs = Date.now() - d.getTime()
  const m = Math.floor(diffMs / 60_000)
  if (m < 1) return 'Just now'
  if (m < 60) return `${m}m ago`
  const h = Math.floor(m / 60)
  if (h < 48) return `${h}h ago`
  const days = Math.floor(h / 24)
  if (days < 14) return `${days}d ago`
  return formatInstant(iso, { dateStyle: 'medium', timeStyle: 'short' })
}

export function AlertsPage() {
  const { token } = useAuth()
  const { showToast } = useToast()
  const { setSlot } = useRightPanel()
  const [searchParams, setSearchParams] = useSearchParams()
  const [openRuleFormSignal, setOpenRuleFormSignal] = useState(0)

  const [statusFilter, setStatusFilter] = useState<AlertEventStatus | ''>('OPEN')
  const [severityFilter, setSeverityFilter] = useState<AlertSeverity | ''>('')
  const [ruleTypeFilter, setRuleTypeFilter] = useState<AlertRuleType | ''>('')
  const [page, setPage] = useState(0)
  const [data, setData] = useState<SpringPage<AlertEventResponse> | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [stats, setStats] = useState({ open: 0, ack: 0, resolved: 0, dismissed: 0 })
  const [statsLoading, setStatsLoading] = useState(true)
  const [tick, setTick] = useState(0)

  const [drawerId, setDrawerId] = useState<number | null>(null)
  const [drawerDetail, setDrawerDetail] = useState<AlertEventResponse | null>(null)
  const [drawerLoading, setDrawerLoading] = useState(false)
  const [explainLoading, setExplainLoading] = useState(false)
  const [explainResult, setExplainResult] = useState<AlertExplainResponse | null>(null)
  const [actionLoading, setActionLoading] = useState(false)

  useEffect(() => {
    if (searchParams.get('action') !== 'new-rule') {
      return
    }
    setSearchParams({}, { replace: true })
    setOpenRuleFormSignal((n) => n + 1)
  }, [searchParams, setSearchParams])

  const loadStats = useCallback(async () => {
    if (!token) {
      setStats({ open: 0, ack: 0, resolved: 0, dismissed: 0 })
      setStatsLoading(false)
      return
    }
    setStatsLoading(true)
    try {
      const f = (status: AlertEventStatus) =>
        apiFetch(`/api/v1/alerts?status=${status}&page=0&size=1&sort=triggeredAt,desc`, { token })
      const [oRes, aRes, rRes, dRes] = await Promise.all([
        f('OPEN'),
        f('ACKNOWLEDGED'),
        f('RESOLVED'),
        f('DISMISSED'),
      ])
      const [o, a, r, d] = await Promise.all([
        readJson<SpringPage<AlertEventResponse>>(oRes),
        readJson<SpringPage<AlertEventResponse>>(aRes),
        readJson<SpringPage<AlertEventResponse>>(rRes),
        readJson<SpringPage<AlertEventResponse>>(dRes),
      ])
      setStats({
        open: o.totalElements,
        ack: a.totalElements,
        resolved: r.totalElements,
        dismissed: d.totalElements,
      })
    } catch {
      setStats({ open: 0, ack: 0, resolved: 0, dismissed: 0 })
    } finally {
      setStatsLoading(false)
    }
  }, [token])

  const loadList = useCallback(async () => {
    if (!token) return
    setLoading(true)
    setError(null)
    try {
      const params = new URLSearchParams()
      params.set('page', String(page))
      params.set('size', String(PAGE_SIZE))
      params.set('sort', 'triggeredAt,desc')
      if (statusFilter !== '') params.set('status', statusFilter)
      if (severityFilter !== '') params.set('severity', severityFilter)
      if (ruleTypeFilter !== '') params.set('ruleType', ruleTypeFilter)
      const res = await apiFetch(`/api/v1/alerts?${params.toString()}`, { token })
      const body = await readJson<SpringPage<AlertEventResponse>>(res)
      setData(body)
    } catch (e) {
      setError(getErrorMessage(e))
      setData(null)
    } finally {
      setLoading(false)
    }
  }, [token, page, statusFilter, severityFilter, ruleTypeFilter, tick])

  useEffect(() => {
    void loadStats()
  }, [loadStats, tick])

  useEffect(() => {
    void loadList()
  }, [loadList])

  useEffect(() => {
    setPage(0)
  }, [statusFilter, severityFilter, ruleTypeFilter])

  useEffect(() => {
    setSlot({
      title: 'Alert workflow',
      children: (
        <div className="tl-right-panel-stack">
          <p className="tl-micro" style={{ margin: 0, lineHeight: 1.5 }}>
            Filter the feed, open a row for detail, and use rules below to automate future signals.
          </p>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            <div className="tl-right-panel-kpi">
              <span className="tl-right-panel-kpi__label">Open</span>
              <span className="tl-right-panel-kpi__value">{statsLoading ? '…' : stats.open}</span>
            </div>
            <div className="tl-right-panel-kpi">
              <span className="tl-right-panel-kpi__label">Ack</span>
              <span className="tl-right-panel-kpi__value">{statsLoading ? '…' : stats.ack}</span>
            </div>
            <div className="tl-right-panel-kpi">
              <span className="tl-right-panel-kpi__label">Resolved</span>
              <span className="tl-right-panel-kpi__value">{statsLoading ? '…' : stats.resolved}</span>
            </div>
            <div className="tl-right-panel-kpi">
              <span className="tl-right-panel-kpi__label">Dismissed</span>
              <span className="tl-right-panel-kpi__value">{statsLoading ? '…' : stats.dismissed}</span>
            </div>
          </div>
          <p className="tl-micro" style={{ margin: 0 }}>
            <Link to="/app/dashboard">Dashboard</Link>
            {' · '}
            <Link to="/app/transactions">Transactions</Link>
          </p>
        </div>
      ),
    })
    return () => setSlot(null)
  }, [setSlot, stats, statsLoading])

  useEffect(() => {
    if (drawerId == null || !token) {
      setDrawerDetail(null)
      return
    }
    let cancelled = false
    setDrawerLoading(true)
    setExplainResult(null)
    ;(async () => {
      try {
        const res = await apiFetch(`/api/v1/alerts/${drawerId}`, { token })
        const body = await readJson<AlertEventResponse>(res)
        if (!cancelled) setDrawerDetail(body)
      } catch {
        if (!cancelled) {
          setDrawerDetail(null)
          showToast('Could not load alert detail', 'error')
        }
      } finally {
        if (!cancelled) setDrawerLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [drawerId, token, showToast])

  const totalPages = data != null && data.totalPages > 0 ? data.totalPages : 0
  const canPrev = page > 0
  const canNext = totalPages > 0 && page < totalPages - 1

  const openDrawer = (id: number) => {
    setExplainResult(null)
    setDrawerId(id)
  }

  const closeDrawer = () => {
    setDrawerId(null)
    setDrawerDetail(null)
    setExplainResult(null)
  }

  async function runExplain() {
    if (!token || drawerId == null) return
    setExplainLoading(true)
    setExplainResult(null)
    try {
      const res = await apiFetch(`/api/v1/alerts/${drawerId}/explain`, { method: 'POST', token })
      const body = await readJson<AlertExplainResponse>(res)
      setExplainResult(body)
    } catch (e) {
      showToast(getErrorMessage(e), 'error')
    } finally {
      setExplainLoading(false)
    }
  }

  async function runAcknowledge() {
    if (!token || drawerId == null) return
    setActionLoading(true)
    try {
      const res = await apiFetch(`/api/v1/alerts/${drawerId}/acknowledge`, { method: 'POST', token })
      await readVoid(res)
      showToast('Alert acknowledged')
      setTick((t) => t + 1)
      window.dispatchEvent(new Event('tl-alerts-changed'))
      closeDrawer()
    } catch (e) {
      showToast(getErrorMessage(e), 'error')
    } finally {
      setActionLoading(false)
    }
  }

  async function quickAcknowledge(id: number) {
    if (!token) return
    try {
      const res = await apiFetch(`/api/v1/alerts/${id}/acknowledge`, { method: 'POST', token })
      await readVoid(res)
      showToast('Alert acknowledged', 'success')
      setTick((t) => t + 1)
      window.dispatchEvent(new Event('tl-alerts-changed'))
    } catch (e) {
      showToast(getErrorMessage(e), 'error')
    }
  }

  async function runResolve() {
    if (!token || drawerId == null) return
    setActionLoading(true)
    try {
      const res = await apiFetch(`/api/v1/alerts/${drawerId}/resolve`, { method: 'POST', token })
      await readVoid(res)
      showToast('Alert resolved', 'success')
      setTick((t) => t + 1)
      window.dispatchEvent(new Event('tl-alerts-changed'))
      closeDrawer()
    } catch (e) {
      showToast(getErrorMessage(e), 'error')
    } finally {
      setActionLoading(false)
    }
  }

  async function runDismiss() {
    if (!token || drawerId == null) return
    setActionLoading(true)
    try {
      const res = await apiFetch(`/api/v1/alerts/${drawerId}/dismiss`, { method: 'POST', token })
      await readVoid(res)
      showToast('Alert dismissed', 'success')
      setTick((t) => t + 1)
      window.dispatchEvent(new Event('tl-alerts-changed'))
      closeDrawer()
    } catch (e) {
      showToast(getErrorMessage(e), 'error')
    } finally {
      setActionLoading(false)
    }
  }

  const listEmpty = !loading && !error && data != null && data.content.length === 0

  const drawerTitle = useMemo(() => {
    if (drawerLoading) return 'Alert'
    return drawerDetail?.title ?? 'Alert'
  }, [drawerDetail?.title, drawerLoading])

  return (
    <div className="tl-page tl-animate-in">
      <header className="tl-page-header">
        <div>
          <h1 className="tl-page-title">Alerts</h1>
          <p className="tl-page-subtitle">
            Live events and configurable rules — acknowledge, explain with AI, and tune thresholds below.
          </p>
        </div>
        <Button
          variant="secondary"
          size="sm"
          type="button"
          onClick={() => setOpenRuleFormSignal((n) => n + 1)}
        >
          New alert rule
        </Button>
      </header>

      <div className="tl-grid-kpi" style={{ marginBottom: '1.25rem' }}>
        <Card>
          <p className="tl-kpi__label">Open</p>
          <p className="tl-kpi__value">{statsLoading ? '—' : stats.open}</p>
        </Card>
        <Card>
          <p className="tl-kpi__label">Acknowledged</p>
          <p className="tl-kpi__value">{statsLoading ? '—' : stats.ack}</p>
        </Card>
        <Card>
          <p className="tl-kpi__label">Resolved</p>
          <p className="tl-kpi__value tl-gain">{statsLoading ? '—' : stats.resolved}</p>
        </Card>
        <Card>
          <p className="tl-kpi__label">Dismissed</p>
          <p className="tl-kpi__value">{statsLoading ? '—' : stats.dismissed}</p>
        </Card>
      </div>

      <div className="tl-chip-row" style={{ marginBottom: '0.65rem' }}>
        <span className="tl-micro" style={{ alignSelf: 'center', marginRight: 4 }}>
          Status
        </span>
        {STATUS_CHIPS.map(({ label, value }) => (
          <button
            key={label}
            type="button"
            className={`tl-chip ${statusFilter === value ? 'tl-chip--active' : ''}`.trim()}
            onClick={() => setStatusFilter(value)}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="tl-chip-row" style={{ marginBottom: '0.65rem' }}>
        <span className="tl-micro" style={{ alignSelf: 'center', marginRight: 4 }}>
          Severity
        </span>
        {SEVERITY_CHIPS.map(({ label, value }) => (
          <button
            key={label}
            type="button"
            className={`tl-chip ${severityFilter === value ? 'tl-chip--active' : ''}`.trim()}
            onClick={() => setSeverityFilter(value)}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="tl-chip-row" style={{ marginBottom: '1rem' }}>
        <span className="tl-micro" style={{ alignSelf: 'center', marginRight: 4 }}>
          Rule type
        </span>
        {RULE_TYPE_CHIPS.map(({ label, value }) => (
          <button
            key={label}
            type="button"
            className={`tl-chip ${ruleTypeFilter === value ? 'tl-chip--active' : ''}`.trim()}
            onClick={() => setRuleTypeFilter(value)}
          >
            {label}
          </button>
        ))}
      </div>

      {error ? (
        <p className="tl-micro" style={{ color: 'var(--tl-danger)', marginBottom: '1rem' }}>
          {error}
        </p>
      ) : null}

      {loading ? (
        <AlertsSkeleton />
      ) : listEmpty ? (
        <Card>
          <EmptyState
            icon={Bell}
            title="No alerts in this view"
            description="Try broader status, severity, or rule-type filters, or define rules so events appear when concentration, price moves, or transaction size cross your thresholds."
            action={
              <>
                <Button
                  variant="secondary"
                  size="sm"
                  type="button"
                  onClick={() => {
                    setStatusFilter('')
                    setSeverityFilter('')
                    setRuleTypeFilter('')
                  }}
                >
                  Clear filters
                </Button>
                <Button size="sm" type="button" onClick={() => setOpenRuleFormSignal((n) => n + 1)}>
                  New alert rule
                </Button>
              </>
            }
          />
        </Card>
      ) : data != null && data.content.length > 0 ? (
        <>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {data.content.map((a) => (
              <Card key={a.id} hover>
                <div style={{ display: 'flex', gap: 12, alignItems: 'stretch' }}>
                  <button
                    type="button"
                    onClick={() => openDrawer(a.id)}
                    style={{
                      display: 'flex',
                      gap: 14,
                      alignItems: 'stretch',
                      flex: 1,
                      minWidth: 0,
                      textAlign: 'left',
                      background: 'none',
                      border: 'none',
                      padding: 0,
                      cursor: 'pointer',
                      font: 'inherit',
                      color: 'inherit',
                    }}
                  >
                    <span
                      style={{
                        width: 5,
                        borderRadius: 4,
                        flexShrink: 0,
                        background: severityStripColor(a.severity),
                      }}
                      aria-hidden
                    />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
                        <h2 className="tl-section-title" style={{ margin: 0 }}>
                          {a.title}
                        </h2>
                        <Badge tone={severityTone(a.severity)}>{a.severity}</Badge>
                        <Badge tone="neutral">{a.status}</Badge>
                        {a.ruleType ? (
                          <Badge tone="ai">{ruleTypeLabel(a.ruleType)}</Badge>
                        ) : null}
                      </div>
                      <p className="tl-micro" style={{ margin: '0.35rem 0' }}>
                        {formatRelativeTrigger(a.triggeredAt)}
                        {a.assetSymbol ? (
                          <>
                            {' '}
                            ·{' '}
                            <span style={{ fontWeight: 600 }}>{a.assetSymbol}</span>
                          </>
                        ) : null}
                        {a.portfolioId != null ? (
                          <>
                            {' '}
                            · Portfolio #{a.portfolioId}
                          </>
                        ) : null}
                      </p>
                      <p className="tl-body" style={{ fontSize: '0.875rem', margin: 0 }}>
                        {a.description}
                      </p>
                    </div>
                  </button>
                  <div
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 6,
                      flexShrink: 0,
                      alignItems: 'stretch',
                      justifyContent: 'flex-start',
                      paddingTop: 2,
                    }}
                    onClick={(e) => e.stopPropagation()}
                    onKeyDown={(e) => e.stopPropagation()}
                    role="presentation"
                  >
                    <Button size="sm" type="button" variant="secondary" onClick={() => openDrawer(a.id)}>
                      Review
                    </Button>
                    {a.assetSymbol ? (
                      <Link
                        to={`/app/asset/${encodeURIComponent(a.assetSymbol)}`}
                        className="tl-btn tl-btn--ghost tl-btn--sm"
                        style={{ textDecoration: 'none', textAlign: 'center' }}
                      >
                        View asset
                      </Link>
                    ) : null}
                    {a.status === 'OPEN' ? (
                      <Button size="sm" type="button" variant="ghost" onClick={() => void quickAcknowledge(a.id)}>
                        Acknowledge
                      </Button>
                    ) : null}
                  </div>
                </div>
              </Card>
            ))}
          </div>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
              marginTop: 16,
              flexWrap: 'wrap',
            }}
          >
            <p className="tl-micro" style={{ margin: 0 }}>
              Page {page + 1} of {totalPages || 1} · {data?.totalElements ?? 0} total
            </p>
            <div style={{ display: 'flex', gap: 8 }}>
              <Button
                variant="secondary"
                size="sm"
                type="button"
                disabled={!canPrev}
                onClick={() => setPage((p) => Math.max(0, p - 1))}
              >
                <ChevronLeft size={16} />
                Prev
              </Button>
              <Button
                variant="secondary"
                size="sm"
                type="button"
                disabled={!canNext}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
                <ChevronRight size={16} />
              </Button>
            </div>
          </div>
        </>
      ) : null}

      <Drawer
        open={drawerId != null}
        title={drawerTitle}
        onClose={closeDrawer}
        footer={
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, justifyContent: 'flex-end', width: '100%' }}>
            <Button variant="secondary" type="button" disabled={actionLoading} onClick={closeDrawer}>
              Close
            </Button>
            {drawerDetail && (drawerDetail.status === 'OPEN' || drawerDetail.status === 'ACKNOWLEDGED') ? (
              <>
                <Button variant="secondary" type="button" disabled={actionLoading} onClick={() => void runDismiss()}>
                  Dismiss
                </Button>
                <Button variant="secondary" type="button" disabled={actionLoading} onClick={() => void runResolve()}>
                  Resolve
                </Button>
              </>
            ) : null}
            {drawerDetail?.status === 'OPEN' ? (
              <Button type="button" disabled={actionLoading} onClick={() => void runAcknowledge()}>
                {actionLoading ? 'Working…' : 'Acknowledge'}
              </Button>
            ) : null}
          </div>
        }
      >
        {drawerLoading ? (
          <p className="tl-micro">Loading…</p>
        ) : drawerDetail ? (
          <>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
              <Badge tone={severityTone(drawerDetail.severity)}>{drawerDetail.severity}</Badge>
              <Badge tone="neutral">{drawerDetail.status}</Badge>
            </div>
            <p className="tl-micro" style={{ margin: 0 }}>
              Triggered {formatInstant(drawerDetail.triggeredAt)}
              {drawerDetail.ruleId != null ? ` · Rule #${drawerDetail.ruleId}` : ''}
              {drawerDetail.ruleType ? ` · ${ruleTypeLabel(drawerDetail.ruleType)}` : ''}
            </p>
            <p className="tl-body" style={{ fontSize: '0.875rem', margin: 0 }}>
              {drawerDetail.description}
            </p>
            <div className="tl-micro" style={{ marginTop: 10 }}>
              <strong>Trigger source</strong>
              <ul style={{ margin: '0.35rem 0 0', paddingLeft: '1.1rem' }}>
                <li>
                  Rule {drawerDetail.ruleId != null ? `#${drawerDetail.ruleId}` : '—'}
                  {drawerDetail.ruleType ? ` (${ruleTypeLabel(drawerDetail.ruleType)})` : ''}
                </li>
                {drawerDetail.assetSymbol ? (
                  <li>
                    Instrument{' '}
                    <Link to={`/app/asset/${encodeURIComponent(drawerDetail.assetSymbol)}`}>
                      {drawerDetail.assetSymbol}
                    </Link>
                    {drawerDetail.assetId != null ? ` · id ${drawerDetail.assetId}` : ''}
                  </li>
                ) : null}
                {drawerDetail.portfolioId != null ? (
                  <li>
                    Portfolio #{drawerDetail.portfolioId} —{' '}
                    <Link to="/app/portfolios">open books</Link>
                  </li>
                ) : null}
              </ul>
            </div>
            <div className="tl-micro" style={{ marginTop: 12 }}>
              <strong>Recommended next steps</strong>
              <ul style={{ margin: '0.35rem 0 0', paddingLeft: '1.1rem', color: 'var(--tl-text-secondary)' }}>
                <li>Confirm the signal against live positions and latest prices.</li>
                <li>Use “Explain with AI” for narrative context (not a substitute for controls).</li>
                <li>Acknowledge when triaged; resolve when mitigated; dismiss if false positive.</li>
              </ul>
            </div>
            {drawerDetail.aiExplanationText ? (
              <Card style={{ padding: '0.85rem' }}>
                <p className="tl-section-title" style={{ marginTop: 0, fontSize: '0.8rem' }}>
                  Stored AI context
                </p>
                <AiRichText content={drawerDetail.aiExplanationText} compact />
              </Card>
            ) : null}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              <Button
                size="sm"
                type="button"
                disabled={explainLoading}
                onClick={() => void runExplain()}
              >
                <Sparkles size={16} />
                {explainLoading ? 'Explaining…' : 'Explain with AI'}
              </Button>
            </div>
            {explainResult ? (
              <Card style={{ padding: '0.85rem', borderColor: 'rgba(45, 212, 191, 0.35)' }}>
                <p className="tl-section-title" style={{ marginTop: 0, fontSize: '0.8rem' }}>
                  AI explanation
                </p>
                <AiRichText content={explainResult.explanationText} compact />
                {explainResult.disclaimer ? (
                  <p className="tl-micro" style={{ marginTop: 10, marginBottom: 0 }}>
                    {explainResult.disclaimer}
                  </p>
                ) : null}
              </Card>
            ) : null}
          </>
        ) : (
          <p className="tl-micro">Could not load this alert.</p>
        )}
      </Drawer>

      <AlertRulesPanel token={token} openCreateSignal={openRuleFormSignal} />
    </div>
  )
}
