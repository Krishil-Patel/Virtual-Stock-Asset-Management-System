import { useCallback, useEffect, useId, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import {
  Activity,
  Bell,
  Briefcase,
  DollarSign,
  Download,
  ChartPie,
  Gauge,
  Inbox,
  Landmark,
  LineChart,
  RefreshCw,
  TrendingUp,
  Wallet,
} from 'lucide-react'
import type {
  AiTextResponse,
  AlertEventResponse,
  AlertSeverity,
  DashboardAllocationResponse,
  DashboardPerformanceResponse,
  DashboardPortfolioHistoryResponse,
  DashboardSummaryResponse,
  DashboardTopMoversResponse,
  MarketRefreshResponse,
  SpringPage,
  TransactionResponse,
  TransactionType,
} from '@/api/types'
import { useAuth } from '@/auth/AuthContext'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { ChartCard } from '@/components/ui/ChartCard'
import { EmptyState } from '@/components/ui/EmptyState'
import { InsightCard } from '@/components/ui/InsightCard'
import { KpiCard } from '@/components/ui/KpiCard'
import { PageHeader } from '@/components/ui/PageHeader'
import { DashboardSkeleton } from '@/components/ui/skeletons/DashboardSkeleton'
import { useRightPanel } from '@/context/RightPanelContext'
import { useToast } from '@/context/ToastContext'
import { chartAxisTickProps, chartCartesianGridHorizontal, chartTooltipContentStyle } from '@/lib/chartTheme'
import { formatInstant, formatPct, formatQty, formatUsd, pctTrend, toFinite } from '@/lib/format'
import { apiFetch, getErrorMessage, readJson } from '@/lib/http'
import { SegmentedTabs } from '@/components/ui/SegmentedTabs'
import { TlResponsiveContainer } from '@/components/charts/TlResponsiveContainer'

const DASHBOARD_AI_ENABLED = import.meta.env.VITE_ENABLE_DASHBOARD_AI === 'true'

type MoverRow = DashboardTopMoversResponse['topGainers'][number]

const AI_ASSISTANT_FROM_DASHBOARD_PROMPT =
  'What changed today that could affect my portfolio, and what should I review first?'

const ALLOC_COLORS = ['#3b82f6', '#2dd4bf', '#8b5cf6', '#fbbf24', '#f87171', '#34d399', '#a78bfa']

const PERF_TABS = ['1D', '7D', '30D', '90D', '365D'] as const
type PerfTab = (typeof PERF_TABS)[number]

function perfTabButtonLabel(tab: PerfTab): string {
  if (tab === '30D') return '1M'
  if (tab === '90D') return '3M'
  if (tab === '365D') return '1Y'
  return tab
}

const PERF_TAB_OPTIONS = PERF_TABS.map((tab) => ({
  value: tab,
  label: perfTabButtonLabel(tab),
}))

const MOVER_TAB_OPTIONS = [
  { value: 'gainers' as const, label: 'Gainers' },
  { value: 'losers' as const, label: 'Losers' },
]

function perfTabDurationMs(tab: PerfTab): number {
  const day = 24 * 60 * 60 * 1000
  switch (tab) {
    case '1D':
      return day
    case '7D':
      return 7 * day
    case '30D':
      return 30 * day
    case '90D':
      return 90 * day
    case '365D':
      return 365 * day
    default:
      return 30 * day
  }
}

function formatPerfChartTooltip(atMs: number, tab: PerfTab): string {
  const d = new Date(atMs)
  if (Number.isNaN(d.getTime())) return '—'
  if (tab === '1D') {
    return d.toLocaleString(undefined, {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    })
  }
  return d.toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    ...(tab === '365D' ? { year: 'numeric' } : {}),
  })
}

function formatPerfChartAxisStart(atMs: number, tab: PerfTab): string {
  const d = new Date(atMs)
  if (Number.isNaN(d.getTime())) return ''
  if (tab === '1D') {
    return d.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
  }
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}

function formatPerfChartAxisEnd(atMs: number, tab: PerfTab, modeled: boolean): string {
  if (modeled) return 'Now'
  const d = new Date(atMs)
  if (Number.isNaN(d.getTime())) return ''
  if (tab === '1D') {
    return d.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
  }
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}

function buildPortfolioValueSeries(
  totalMv: number,
  returnPct: number | null,
  tab: PerfTab,
): { i: number; value: number; atMs: number }[] {
  if (returnPct == null || !Number.isFinite(returnPct) || totalMv <= 0) {
    return []
  }
  const end = totalMv
  const r = returnPct / 100
  const start = r <= -0.9999 ? Math.max(0, end * 0.001) : end / (1 + r)
  const n =
    tab === '1D' ? 14 : tab === '7D' ? 8 : tab === '30D' ? 11 : tab === '90D' ? 12 : 14
  const endMs = Date.now()
  const startMs = endMs - perfTabDurationMs(tab)
  return Array.from({ length: n }, (_, i) => {
    const t = i / Math.max(1, n - 1)
    const value = start + (end - start) * t
    const atMs = Math.round(startMs + (endMs - startMs) * t)
    return { i, value, atMs }
  })
}

function sparklineFromReturn(totalMv: number | null, returnPct: number | null): { v: number }[] {
  if (totalMv == null || !Number.isFinite(totalMv) || totalMv <= 0) return []
  if (returnPct == null || !Number.isFinite(returnPct)) {
    return Array.from({ length: 8 }, () => ({ v: totalMv }))
  }
  const end = totalMv
  const r = returnPct / 100
  const start = r <= -0.9999 ? Math.max(0, end * 0.001) : end / (1 + r)
  const n = 10
  return Array.from({ length: n }, (_, i) => ({
    v: start + (end - start) * (i / (n - 1)),
  }))
}

function txBadgeTone(
  t: TransactionType,
): 'accent' | 'danger' | 'success' | 'teal' | 'neutral' | 'warning' {
  switch (t) {
    case 'BUY':
      return 'accent'
    case 'SELL':
      return 'danger'
    case 'DIVIDEND':
      return 'teal'
    case 'DEPOSIT':
      return 'success'
    case 'WITHDRAW':
      return 'warning'
    case 'FEE':
      return 'neutral'
    default:
      return 'neutral'
  }
}

function perfTabSliceCount(tab: PerfTab): number {
  switch (tab) {
    case '1D':
      return 2
    case '7D':
      return 7
    case '30D':
      return 30
    case '90D':
      return 90
    case '365D':
      return 365
    default:
      return 30
  }
}

function moverMomentumBadge(pct: number | null): { label: string; tone: 'success' | 'teal' | 'danger' | 'warning' | 'neutral' } {
  const p = toFinite(pct)
  if (p >= 5) return { label: 'Strong +', tone: 'success' }
  if (p >= 2) return { label: 'Hot', tone: 'teal' }
  if (p > 0) return { label: 'Up', tone: 'teal' }
  if (p <= -5) return { label: 'Strong −', tone: 'danger' }
  if (p <= -2) return { label: 'Soft −', tone: 'warning' }
  if (p < 0) return { label: 'Down', tone: 'danger' }
  return { label: 'Flat', tone: 'neutral' }
}

function estPositionImpactUsd(mv: number | null, change24hPct: number | null): number | null {
  const m = toFinite(mv)
  const c = toFinite(change24hPct)
  if (m <= 0 || change24hPct == null || !Number.isFinite(c)) return null
  return (m * c) / 100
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

function severityBadgeTone(s: AlertSeverity): 'danger' | 'warning' | 'neutral' {
  switch (s) {
    case 'HIGH':
      return 'danger'
    case 'MEDIUM':
      return 'warning'
    default:
      return 'neutral'
  }
}

function formatAlertRelative(iso: string): string {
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

export function DashboardPage() {
  const { token } = useAuth()
  const { showToast } = useToast()
  const { setSlot } = useRightPanel()
  const [dataTick, setDataTick] = useState(0)
  const [refreshingMarket, setRefreshingMarket] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [summary, setSummary] = useState<DashboardSummaryResponse | null>(null)
  const [performance, setPerformance] = useState<DashboardPerformanceResponse | null>(null)
  const [allocation, setAllocation] = useState<DashboardAllocationResponse | null>(null)
  const [movers, setMovers] = useState<DashboardTopMoversResponse | null>(null)
  const [openAlerts, setOpenAlerts] = useState(0)
  const [openAlertPreview, setOpenAlertPreview] = useState<AlertEventResponse[]>([])
  const [ai, setAi] = useState<AiTextResponse | null>(null)
  const [recentTx, setRecentTx] = useState<TransactionResponse[]>([])
  const [portfolioHistory, setPortfolioHistory] = useState<
    DashboardPortfolioHistoryResponse['points']
  >([])
  const [perfTab, setPerfTab] = useState<PerfTab>('30D')
  const [moversTab, setMoversTab] = useState<'gainers' | 'losers'>('gainers')
  const chartGradId = useId().replace(/:/g, '')

  const loadDashboard = useCallback(async () => {
    if (!token) return

    let cancelled = false
    setLoading(true)
    setError(null)
    setAi(null)
    setPortfolioHistory([])
    try {
      const [sRes, pRes, aRes, mRes, alRes] = await Promise.all([
        apiFetch('/api/v1/dashboard/summary', { token }),
        apiFetch('/api/v1/dashboard/performance', { token }),
        apiFetch('/api/v1/dashboard/allocation', { token }),
        apiFetch('/api/v1/dashboard/top-movers', { token }),
        apiFetch('/api/v1/alerts?status=OPEN&page=0&size=5&sort=triggeredAt,desc', { token }),
      ])

      const s = await readJson<DashboardSummaryResponse>(sRes)
      const p = await readJson<DashboardPerformanceResponse>(pRes)
      const a = await readJson<DashboardAllocationResponse>(aRes)
      const m = await readJson<DashboardTopMoversResponse>(mRes)
      const al = await readJson<SpringPage<AlertEventResponse>>(alRes)

      if (!cancelled) {
        setSummary(s)
        setPerformance(p)
        setAllocation(a)
        setMovers(m)
        setOpenAlerts(typeof al.totalElements === 'number' ? al.totalElements : 0)
        setOpenAlertPreview(al.content ?? [])
      }

      if (!cancelled) {
        try {
          const hRes = await apiFetch('/api/v1/dashboard/portfolio-history?days=366', { token })
          if (hRes.ok && !cancelled) {
            const hBody = await readJson<DashboardPortfolioHistoryResponse>(hRes)
            setPortfolioHistory(hBody.points ?? [])
          } else if (!cancelled) {
            setPortfolioHistory([])
          }
        } catch {
          if (!cancelled) setPortfolioHistory([])
        }
      }

      if (!cancelled) {
        try {
          const txRes = await apiFetch(
            '/api/v1/transactions?page=0&size=8&sort=transactionDate,desc',
            { token },
          )
          if (txRes.ok && !cancelled) {
            const txPage = await readJson<SpringPage<TransactionResponse>>(txRes)
            setRecentTx(txPage.content ?? [])
          } else if (!cancelled) {
            setRecentTx([])
          }
        } catch {
          if (!cancelled) setRecentTx([])
        }
      }
    } catch (e) {
      if (!cancelled) {
        setError(e instanceof Error ? e.message : 'Failed to load dashboard')
      }
    } finally {
      if (!cancelled) setLoading(false)
    }
  }, [token, dataTick])

  useEffect(() => {
    void loadDashboard()
  }, [loadDashboard])

  useEffect(() => {
    function onAlertsChanged() {
      setDataTick((t) => t + 1)
    }
    window.addEventListener('tl-alerts-changed', onAlertsChanged)
    return () => window.removeEventListener('tl-alerts-changed', onAlertsChanged)
  }, [])

  useEffect(() => {
    setSlot({
      title: 'Workspace',
      children: (
        <div className="tl-right-panel-stack">
          <p className="tl-micro" style={{ margin: 0, lineHeight: 1.5 }}>
            Snapshot and shortcuts while you review the book. Values refresh with the dashboard.
          </p>
          <div className="tl-right-panel-kpi">
            <span className="tl-right-panel-kpi__label">Total market value</span>
            <span className="tl-right-panel-kpi__value">
              {loading ? '…' : summary?.totalMarketValue != null ? formatUsd(summary.totalMarketValue) : '—'}
            </span>
          </div>
          <div className="tl-right-panel-kpi">
            <span className="tl-right-panel-kpi__label">Open alerts</span>
            <span className="tl-right-panel-kpi__value">{loading ? '…' : String(openAlerts)}</span>
          </div>
          <p className="tl-micro" style={{ margin: 0 }}>
            <Link to="/app/transactions">Transactions</Link>
            {' · '}
            <Link to="/app/portfolios">Portfolios</Link>
            {' · '}
            <Link to="/app/ai">AI Assistant</Link>
          </p>
          <p className="tl-micro" style={{ margin: 0, color: 'var(--tl-text-muted)' }}>
            Use the top bar panel icon to hide this column on smaller screens.
          </p>
        </div>
      ),
    })
    return () => setSlot(null)
  }, [setSlot, loading, summary?.totalMarketValue, openAlerts])

  async function refreshMarket() {
    if (!token) return
    setRefreshingMarket(true)
    try {
      const res = await apiFetch('/api/v1/market/refresh', { method: 'POST', token })
      const body = await readJson<MarketRefreshResponse>(res)
      const detail =
        body.messages.length > 0 ? ` ${body.messages.slice(0, 2).join(' · ')}` : ''
      showToast(
        `Market data: ${body.pricesApplied} price(s) updated, ${body.failures} failed.${detail}`,
        body.pricesApplied === 0 && body.failures > 0 ? 'error' : 'success',
      )
      setDataTick((t) => t + 1)
    } catch (e) {
      showToast(getErrorMessage(e), 'error')
    } finally {
      setRefreshingMarket(false)
    }
  }

  useEffect(() => {
    if (!token || !DASHBOARD_AI_ENABLED) return

    let cancelled = false
    ;(async () => {
      try {
        const res = await apiFetch('/api/v1/ai/dashboard-summary', { method: 'POST', token })
        if (!res.ok || cancelled) return
        const body = await readJson<AiTextResponse>(res)
        if (!cancelled) setAi(body)
      } catch {
        if (!cancelled) setAi(null)
      }
    })()

    return () => {
      cancelled = true
    }
  }, [token])

  const returnForTab = useMemo(() => {
    const row = (performance?.periods ?? []).find((x) => x.label === perfTab)
    return row?.returnPct ?? null
  }, [performance, perfTab])

  const chartFromHistory = useMemo(() => {
    if (portfolioHistory.length < 2) return null
    const n = perfTabSliceCount(perfTab)
    const slice = portfolioHistory.slice(-n)
    if (slice.length < 2) return null
    return slice.map((p, i) => ({
      i,
      atMs: new Date(p.timestamp).getTime(),
      value: toFinite(p.value, 0),
    }))
  }, [portfolioHistory, perfTab])

  const perfSeries = useMemo(() => {
    if (chartFromHistory) {
      return chartFromHistory
    }
    const mv = toFinite(summary?.totalMarketValue, 0)
    if (mv <= 0) return []
    return buildPortfolioValueSeries(mv, returnForTab, perfTab)
  }, [chartFromHistory, summary?.totalMarketValue, returnForTab, perfTab])

  const windowReturnFromChart = useMemo(() => {
    if (!chartFromHistory || chartFromHistory.length < 2) return null
    const a = chartFromHistory[0].value
    const b = chartFromHistory[chartFromHistory.length - 1].value
    if (a <= 0 || !Number.isFinite(a)) return null
    return ((b - a) / a) * 100
  }, [chartFromHistory])

  const totalValueSparkline = useMemo(() => {
    if (portfolioHistory.length >= 4) {
      return portfolioHistory.slice(-10).map((p) => ({ v: toFinite(p.value, 0) }))
    }
    return sparklineFromReturn(summary?.totalMarketValue ?? null, summary?.change7dPct ?? null)
  }, [portfolioHistory, summary?.totalMarketValue, summary?.change7dPct])

  function exportSnapshot() {
    if (!summary) return
    const payload = {
      exportedAt: new Date().toISOString(),
      summary,
      performance,
      allocation,
      movers,
      openAlertsCount: openAlerts,
      portfolioHistory,
    }
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `treasurylens-dashboard-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(url)
    showToast('Snapshot downloaded', 'success')
  }

  const pieData = useMemo(
    () =>
      (allocation?.byAssetType ?? []).map((slice) => ({
        name: slice.label,
        value: toFinite(slice.weightPct, 0),
        raw: slice,
      })),
    [allocation],
  )

  const tableMovers = useMemo((): MoverRow[] => {
    const g = movers?.topGainers ?? []
    const l = movers?.topLosers ?? []
    const list = moversTab === 'gainers' ? g : l
    return list.slice(0, 8)
  }, [movers, moversTab])

  const dashboardAiSummaryText = useMemo(
    () =>
      ai?.text?.trim() ??
      (DASHBOARD_AI_ENABLED
        ? 'AI summary is unavailable (check server logs / GEMINI_API_KEY).'
        : 'Enable a live summary by setting VITE_ENABLE_DASHBOARD_AI=true in .env when the server AI is configured, or use the AI Assistant for ad-hoc questions.'),
    [ai?.text],
  )

  const totalBookMv = useMemo(() => toFinite(summary?.totalMarketValue, 0), [summary?.totalMarketValue])

  const copyDashboardInsight = useCallback(async () => {
    const t = dashboardAiSummaryText.trim()
    if (!t) {
      showToast('Nothing to copy', 'error')
      return
    }
    try {
      await navigator.clipboard.writeText(t)
      showToast('Summary copied to clipboard', 'success')
    } catch {
      showToast('Could not copy — check browser permissions', 'error')
    }
  }, [dashboardAiSummaryText, showToast])

  if (loading) {
    return <DashboardSkeleton />
  }

  if (error || !summary) {
    return (
      <div className="tl-page tl-animate-in">
        <Card>
          <h1 className="tl-page-title" style={{ marginBottom: 8 }}>
            Could not load dashboard
          </h1>
          <p className="tl-body" style={{ fontSize: '0.875rem' }}>
            {error ?? 'Unknown error'}. Ensure the API is running ({' '}
            <code className="tl-micro">./mvnw spring-boot:run</code> with profile <code className="tl-micro">local</code>
            ).
          </p>
          <Button style={{ marginTop: 16 }} onClick={() => window.location.reload()}>
            Retry
          </Button>
        </Card>
      </div>
    )
  }

  const t1 = pctTrend(summary.change1dPct)
  const t7 = pctTrend(summary.change7dPct)

  return (
    <div className="tl-page tl-animate-in">
      <PageHeader
        title="Dashboard"
        subtitle="Live aggregates from your portfolios — performance windows, allocation, movers, and optional AI summary."
        actions={
          <div className="tl-dashboard-actions">
          <Button
            variant="secondary"
            size="sm"
            type="button"
            disabled={refreshingMarket}
            onClick={() => void refreshMarket()}
            title="Fetches Finnhub (stocks) and CoinGecko (crypto) for your holdings. Requires ANALYST or ADMIN."
          >
            <RefreshCw size={16} strokeWidth={2} className={refreshingMarket ? 'tl-icon-spin' : undefined} />
            Refresh market data
          </Button>
          <Button variant="secondary" size="sm" type="button" onClick={exportSnapshot}>
            <Download size={16} strokeWidth={2} />
            Export snapshot
          </Button>
          </div>
        }
      />

      <div className="tl-grid-kpi">
        <KpiCard
          label="Total portfolio value"
          value={formatUsd(summary.totalMarketValue)}
          trend={t1}
          trendLabel={`1D ${formatPct(summary.change1dPct)}`}
          icon={Wallet}
          sparkline={totalValueSparkline.length > 1 ? totalValueSparkline : undefined}
        />
        <KpiCard
          label="Unrealized P&amp;L"
          value={formatUsd(summary.unrealizedPnl)}
          trend={
            toFinite(summary.unrealizedPnl) > 0
              ? 'up'
              : toFinite(summary.unrealizedPnl) < 0
                ? 'down'
                : 'flat'
          }
          trendLabel="Vs cost basis"
          icon={TrendingUp}
        />
        <KpiCard
          label="7D return"
          value={formatPct(summary.change7dPct)}
          trend={t7}
          trendLabel="Portfolio (model)"
          icon={Activity}
        />
        <KpiCard
          label="Open alerts"
          value={String(openAlerts)}
          trend="flat"
          trendLabel="Status OPEN"
          icon={Bell}
        />
        <KpiCard
          label="Holdings"
          value={String(summary.holdingCount)}
          sublabel={`${summary.portfolioCount} portfolio(s)`}
          icon={Briefcase}
        />
        <KpiCard
          label="30D transactions"
          value={String(summary.transactionsLast30Days)}
          sublabel="Posted activity"
          icon={Activity}
        />
        <KpiCard
          label="Daily P&amp;L (MTM)"
          value={summary.dailyPnlUsd != null ? formatUsd(summary.dailyPnlUsd) : '—'}
          trend={
            summary.dailyPnlUsd == null
              ? 'flat'
              : summary.dailyPnlUsd > 0
                ? 'up'
                : summary.dailyPnlUsd < 0
                  ? 'down'
                  : 'flat'
          }
          trendLabel="Vs prior day mark"
          icon={DollarSign}
        />
        <KpiCard
          label="Weekly P&amp;L (MTM)"
          value={summary.weeklyPnlUsd != null ? formatUsd(summary.weeklyPnlUsd) : '—'}
          trend={
            summary.weeklyPnlUsd == null
              ? 'flat'
              : summary.weeklyPnlUsd > 0
                ? 'up'
                : summary.weeklyPnlUsd < 0
                  ? 'down'
                  : 'flat'
          }
          trendLabel="Vs 7D mark"
          icon={DollarSign}
        />
        <KpiCard
          label="Cash reserve"
          value={
            summary.cashReservePct != null ? `${formatPct(summary.cashReservePct)} of book` : '—'
          }
          sublabel={
            summary.cashReserveUsd != null ? `${formatUsd(summary.cashReserveUsd)} notional` : undefined
          }
          icon={Landmark}
        />
        <KpiCard
          label="Concentration risk"
          value={summary.concentrationRiskScore != null ? String(summary.concentrationRiskScore) : '—'}
          sublabel="Herfindahl index · higher = more concentrated"
          trend="flat"
          trendLabel="0–100 scale"
          icon={Gauge}
        />
      </div>

      <div className="tl-grid-split">
        <ChartCard
          title="Portfolio value trend"
          actions={
            <SegmentedTabs
              aria-label="Performance window"
              value={perfTab}
              options={PERF_TAB_OPTIONS}
              onChange={setPerfTab}
            />
          }
          subtitle={
            chartFromHistory
              ? 'Daily portfolio marks from stored price snapshots (Finnhub / CoinGecko when demo seed used live data).'
              : 'Modeled straight-line path from window start to now using your portfolio return for that period (same methodology as period KPIs).'
          }
        >
          {perfSeries.length === 0 ? (
            <EmptyState
              compact
              inCard
              icon={LineChart}
              title="No trend for this window"
              description="Add holdings, run market refresh (with API keys), or choose another range to see portfolio value over time."
            />
          ) : (
            <>
              <div className="tl-chart-box" style={{ height: 300 }}>
                <TlResponsiveContainer width="100%" height="100%">
                  <AreaChart data={perfSeries} margin={{ top: 8, right: 12, left: 4, bottom: 4 }}>
                    <defs>
                      <linearGradient id={chartGradId} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#3b82f6" stopOpacity={0.35} />
                        <stop offset="100%" stopColor="#3b82f6" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid {...chartCartesianGridHorizontal} />
                    <XAxis
                      dataKey="i"
                      type="number"
                      domain={[0, perfSeries.length - 1]}
                      ticks={
                        perfSeries.length > 1 ? [0, perfSeries.length - 1] : [0]
                      }
                      tick={chartAxisTickProps}
                      axisLine={false}
                      tickLine={false}
                      tickFormatter={(tickI) => {
                        const p = perfSeries.find((x) => x.i === tickI)
                        if (!p) return ''
                        if (perfSeries.length === 1) {
                          return formatPerfChartAxisEnd(p.atMs, perfTab, chartFromHistory == null)
                        }
                        if (tickI === 0) return formatPerfChartAxisStart(p.atMs, perfTab)
                        if (tickI === perfSeries.length - 1) {
                          return formatPerfChartAxisEnd(p.atMs, perfTab, chartFromHistory == null)
                        }
                        return ''
                      }}
                    />
                    <YAxis
                      tick={chartAxisTickProps}
                      axisLine={false}
                      tickLine={false}
                      domain={['auto', 'auto']}
                      tickFormatter={(v) =>
                        new Intl.NumberFormat('en-US', {
                          notation: 'compact',
                          style: 'currency',
                          currency: 'USD',
                          maximumFractionDigits: 1,
                        }).format(Number(v))
                      }
                      width={56}
                    />
                    <Tooltip
                      contentStyle={chartTooltipContentStyle}
                      labelFormatter={(_, payload) => {
                        const row = payload?.[0]?.payload as { atMs?: number } | undefined
                        if (row?.atMs != null) return formatPerfChartTooltip(row.atMs, perfTab)
                        return '—'
                      }}
                      formatter={(v) => [formatUsd(Number(v)), 'Portfolio value']}
                    />
                    <Area
                      type="monotone"
                      dataKey="value"
                      stroke="#3b82f6"
                      strokeWidth={2}
                      fill={`url(#${chartGradId})`}
                      isAnimationActive={false}
                    />
                  </AreaChart>
                </TlResponsiveContainer>
              </div>
              <div className="tl-dashboard-chart-footer">
                <span className="tl-micro">
                  Window return{' '}
                  <strong className="tl-num">{formatPct(windowReturnFromChart ?? returnForTab)}</strong>
                </span>
                {performance?.methodologyNote ? (
                  <span className="tl-micro" style={{ flex: 1, minWidth: 200 }}>
                    {performance.methodologyNote}
                  </span>
                ) : null}
              </div>
            </>
          )}
        </ChartCard>

        <InsightCard
          title="AI market summary"
          summary={dashboardAiSummaryText}
          footer={
            <>
              <Link
                to={`/app/ai?prompt=${encodeURIComponent(AI_ASSISTANT_FROM_DASHBOARD_PROMPT)}`}
                className="tl-btn tl-btn--primary tl-btn--sm"
                style={{ textDecoration: 'none' }}
              >
                Ask in AI
              </Link>
              <Button variant="secondary" size="sm" type="button" onClick={() => void copyDashboardInsight()}>
                Copy text
              </Button>
            </>
          }
        />
      </div>

      <div className="tl-grid-lower">
        <Card>
          <div className="tl-card__head">
            <h2 className="tl-card__title">Asset allocation</h2>
            <Badge tone="teal">By type</Badge>
          </div>
          {pieData.length === 0 ? (
            <EmptyState
              compact
              inCard
              icon={ChartPie}
              title="No allocation yet"
              description="Holdings with market values will appear here grouped by asset type."
            />
          ) : (
            <div className="tl-dashboard-alloc">
              <div className="tl-dashboard-alloc__chart">
                <TlResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={pieData} dataKey="value" nameKey="name" innerRadius={58} outerRadius={88} paddingAngle={2}>
                      {pieData.map((_, i) => (
                        <Cell key={i} fill={ALLOC_COLORS[i % ALLOC_COLORS.length]} stroke="transparent" />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={chartTooltipContentStyle} formatter={(v) => `${Number(v).toFixed(1)}%`} />
                  </PieChart>
                </TlResponsiveContainer>
              </div>
              <ul className="tl-dashboard-alloc__legend">
                {pieData.map((row, i) => (
                  <li key={row.name} className="tl-dashboard-alloc__legend-row">
                    <span className="tl-dashboard-alloc__legend-key">
                      <span
                        className="tl-dashboard-alloc__dot"
                        style={{
                          background: ALLOC_COLORS[i % ALLOC_COLORS.length],
                        }}
                      />
                      {row.name}
                    </span>
                    <span className="tl-num tl-dashboard-alloc__val">
                      {row.value.toFixed(1)}%
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </Card>

        <Card>
          <div className="tl-card__head">
            <h2 className="tl-card__title">Top movers (24h)</h2>
            <Link to="/app/transactions" className="tl-btn tl-btn--ghost tl-btn--sm">
              View ledger →
            </Link>
          </div>
          <SegmentedTabs
            aria-label="Movers view"
            value={moversTab}
            options={MOVER_TAB_OPTIONS}
            onChange={setMoversTab}
            style={{ marginBottom: '0.85rem' }}
          />
          <p className="tl-micro" style={{ margin: '0 0 0.75rem' }}>
            24h move × position size ≈ est. portfolio impact. Allocation is % of total book value.
          </p>
          {tableMovers.length === 0 ? (
            <EmptyState
              compact
              inCard
              icon={TrendingUp}
              title={moversTab === 'gainers' ? 'No gainers to show' : 'No losers to show'}
              description="After market refresh populates price snapshots, ranked 24h movers will appear here."
            />
          ) : (
            <div
              className="tl-table-wrap tl-table-wrap--wide"
              style={{ border: 'none', background: 'transparent' }}
            >
              <table className="tl-table">
                <thead>
                  <tr>
                    <th scope="col">Asset</th>
                    <th scope="col">24h</th>
                    <th scope="col">Est. impact</th>
                    <th scope="col">Market value</th>
                    <th scope="col">Alloc</th>
                    <th scope="col">Type</th>
                    <th scope="col">Move</th>
                  </tr>
                </thead>
                <tbody>
                  {tableMovers.map((m) => {
                    const impact = estPositionImpactUsd(m.marketValue, m.change24hPct)
                    const allocPct =
                      totalBookMv > 0 ? (toFinite(m.marketValue) / totalBookMv) * 100 : null
                    const badge = moverMomentumBadge(m.change24hPct)
                    return (
                      <tr key={`${moversTab}-${m.symbol}`}>
                        <td>
                          <Link
                            to={`/app/asset/${encodeURIComponent(m.symbol)}`}
                            style={{ fontWeight: 600, color: 'var(--tl-text-primary)' }}
                          >
                            {m.symbol}
                          </Link>
                        </td>
                        <td
                          className={`tl-num ${toFinite(m.change24hPct) >= 0 ? 'tl-gain' : 'tl-loss'}`}
                        >
                          {formatPct(m.change24hPct)}
                        </td>
                        <td
                          className={`tl-num ${impact != null && impact >= 0 ? 'tl-gain' : impact != null && impact < 0 ? 'tl-loss' : ''}`}
                        >
                          {impact != null ? formatUsd(impact) : '—'}
                        </td>
                        <td className="tl-num">{formatUsd(m.marketValue)}</td>
                        <td className="tl-num">{allocPct != null ? `${allocPct.toFixed(2)}%` : '—'}</td>
                        <td>
                          <Badge tone="neutral">{m.assetType}</Badge>
                        </td>
                        <td>
                          <Badge tone={badge.tone}>{badge.label}</Badge>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>

      <Card className="tl-dashboard-alert-panel">
        <div className="tl-card__head">
          <h2 className="tl-card__title">Open alerts</h2>
          <Link to="/app/alerts" className="tl-btn tl-btn--ghost tl-btn--sm">
            Command center →
          </Link>
        </div>
        {openAlertPreview.length === 0 ? (
          <EmptyState
            compact
            inCard
            icon={Bell}
            title={openAlerts === 0 ? 'No open alerts' : 'Preview unavailable'}
            description={
              openAlerts === 0
                ? 'Severity-based rules will surface here when triggered. Create rules from Alerts.'
                : 'Open the alerts workspace to review all open items.'
            }
            action={
              openAlerts > 0 ? (
                <Link to="/app/alerts" className="tl-btn tl-btn--primary tl-btn--sm" style={{ textDecoration: 'none' }}>
                  View {openAlerts} open
                </Link>
              ) : (
                <Link to="/app/alerts" className="tl-btn tl-btn--secondary tl-btn--sm" style={{ textDecoration: 'none' }}>
                  Manage alert rules
                </Link>
              )
            }
          />
        ) : (
          <>
            <ul className="tl-alert-preview-list">
              {openAlertPreview.map((ev) => (
                <li key={ev.id} className="tl-alert-preview-item">
                  <span
                    className="tl-alert-preview-strip"
                    style={{ background: severityStripColor(ev.severity) }}
                    aria-hidden
                  />
                  <div className="tl-alert-preview-body">
                    <div className="tl-alert-preview-title-row">
                      <Badge tone={severityBadgeTone(ev.severity)}>{ev.severity}</Badge>
                      <span className="tl-alert-preview-title">{ev.title}</span>
                    </div>
                    <p className="tl-micro" style={{ margin: '0.2rem 0 0' }}>
                      {ev.assetSymbol} · {formatAlertRelative(ev.triggeredAt)}
                    </p>
                    {ev.description ? (
                      <p className="tl-body tl-alert-preview-desc">{ev.description}</p>
                    ) : null}
                  </div>
                  <Link
                    to="/app/alerts"
                    className="tl-btn tl-btn--ghost tl-btn--sm tl-alert-preview-action"
                    style={{ textDecoration: 'none', flexShrink: 0 }}
                  >
                    Review
                  </Link>
                </li>
              ))}
            </ul>
            {openAlerts > openAlertPreview.length ? (
              <p className="tl-micro" style={{ margin: '0.75rem 0 0', paddingTop: '0.5rem', borderTop: '1px solid var(--tl-border)' }}>
                +{openAlerts - openAlertPreview.length} more open —{' '}
                <Link to="/app/alerts">view all in Alerts</Link>
              </p>
            ) : null}
          </>
        )}
      </Card>

      <div className="tl-grid-lower tl-dashboard-row-gap">
        <Card>
          <div className="tl-card__head">
            <h2 className="tl-card__title">Cost basis snapshot</h2>
          </div>
          <p className="tl-body" style={{ fontSize: '0.875rem', margin: 0 }}>
            Total cost basis <strong className="tl-num">{formatUsd(summary.totalCostBasis)}</strong> · 30D return{' '}
            <strong className={toFinite(summary.change30dPct) >= 0 ? 'tl-gain' : 'tl-loss'}>
              {formatPct(summary.change30dPct)}
            </strong>
          </p>
        </Card>
        <Card>
          <div className="tl-card__head">
            <h2 className="tl-card__title">Recent activity</h2>
            <Link to="/app/transactions" className="tl-btn tl-btn--ghost tl-btn--sm">
              All transactions
            </Link>
          </div>
          {recentTx.length === 0 ? (
            <EmptyState
              compact
              inCard
              icon={Inbox}
              title="No recent activity"
              description="Post trades and transfers from the ledger to see them summarized here."
              action={
                <Link
                  to="/app/transactions"
                  className="tl-btn tl-btn--primary tl-btn--sm tl-inline-link-btn"
                >
                  Open transactions
                </Link>
              }
            />
          ) : (
            <ul className="tl-activity-list">
              {recentTx.map((tx) => (
                <li key={tx.id} className="tl-activity-row">
                  <div className="tl-activity-row__main">
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
                      <Badge tone={txBadgeTone(tx.type)}>{tx.type}</Badge>
                      <span style={{ fontWeight: 600, color: 'var(--tl-text-primary)' }}>
                        {tx.assetSymbol}
                      </span>
                      {tx.assetName ? (
                        <span className="tl-micro" style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {tx.assetName}
                        </span>
                      ) : null}
                    </div>
                    <span className="tl-micro">
                      Qty {formatQty(tx.quantity)} · {tx.source ?? '—'}
                    </span>
                  </div>
                  <div className="tl-activity-row__meta">
                    <span className="tl-num" style={{ fontWeight: 600, color: 'var(--tl-text-primary)' }}>
                      {formatUsd(tx.totalAmount)}
                    </span>
                    <div className="tl-micro">{formatInstant(tx.transactionDate)}</div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  )
}
