import { useCallback, useEffect, useId, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  Area,
  AreaChart,
  CartesianGrid,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import type {
  AssetOverviewResponse,
  AssetPriceHistoryResponse,
  SpringPage,
  TransactionResponse,
} from '@/api/types'
import { TlResponsiveContainer } from '@/components/charts/TlResponsiveContainer'
import { useAuth } from '@/auth/AuthContext'
import { Badge } from '@/components/ui/Badge'
import { Card } from '@/components/ui/Card'
import { ChartCard } from '@/components/ui/ChartCard'
import { EmptyState } from '@/components/ui/EmptyState'
import { InsightCard } from '@/components/ui/InsightCard'
import { KpiCard } from '@/components/ui/KpiCard'
import { PageHeader } from '@/components/ui/PageHeader'
import { chartAxisTickProps, chartCartesianGridHorizontal, chartTooltipContentStyle } from '@/lib/chartTheme'
import { formatInstant, formatPct, formatQty, formatUsd, pctTrend, toFinite } from '@/lib/format'
import { apiFetch, getErrorMessage, readJson } from '@/lib/http'
import { SegmentedTabs } from '@/components/ui/SegmentedTabs'
import { Activity, LineChart, Percent, Wallet } from 'lucide-react'

const RANGES = ['1D', '7D', '30D', '90D', '1Y', 'MAX'] as const
type Range = (typeof RANGES)[number]

const RANGE_OPTIONS = RANGES.map((r) => ({ value: r, label: r }))

function chartTick(iso: string, range: Range): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  if (range === '1D') {
    return d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })
  }
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}

export function AssetDetailPage() {
  const { symbol: rawSymbol } = useParams()
  const symbol = decodeURIComponent(rawSymbol ?? '').trim()
  const { token } = useAuth()
  const chartGradId = useId().replace(/:/g, '')

  const [overview, setOverview] = useState<AssetOverviewResponse | null>(null)
  const [history, setHistory] = useState<AssetPriceHistoryResponse | null>(null)
  const [range, setRange] = useState<Range>('30D')
  const [txPage, setTxPage] = useState<TransactionResponse[]>([])
  const [loading, setLoading] = useState(true)
  const [historyLoading, setHistoryLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const loadOverview = useCallback(async () => {
    if (!token || !symbol) return
    setLoading(true)
    setError(null)
    try {
      const res = await apiFetch(`/api/v1/assets/${encodeURIComponent(symbol)}/overview`, { token })
      const body = await readJson<AssetOverviewResponse>(res)
      setOverview(body)
    } catch (e) {
      setError(getErrorMessage(e))
      setOverview(null)
    } finally {
      setLoading(false)
    }
  }, [token, symbol])

  const loadHistory = useCallback(async () => {
    if (!token || !symbol) return
    setHistoryLoading(true)
    try {
      const res = await apiFetch(
        `/api/v1/assets/${encodeURIComponent(symbol)}/price-history?range=${range}`,
        { token },
      )
      const body = await readJson<AssetPriceHistoryResponse>(res)
      setHistory(body)
    } catch {
      setHistory(null)
    } finally {
      setHistoryLoading(false)
    }
  }, [token, symbol, range])

  const loadTx = useCallback(async () => {
    if (!token || !overview?.assetId) return
    try {
      const res = await apiFetch(
        `/api/v1/transactions?assetId=${overview.assetId}&page=0&size=25&sort=transactionDate,desc`,
        { token },
      )
      const body = await readJson<SpringPage<TransactionResponse>>(res)
      setTxPage(body.content ?? [])
    } catch {
      setTxPage([])
    }
  }, [token, overview?.assetId])

  useEffect(() => {
    void loadOverview()
  }, [loadOverview])

  useEffect(() => {
    if (!overview) return
    void loadHistory()
  }, [overview, loadHistory])

  useEffect(() => {
    void loadTx()
  }, [loadTx])

  const chartData = useMemo(
    () =>
      (history?.points ?? []).map((p) => ({
        t: p.timestamp,
        p: toFinite(p.priceUsd, 0),
      })),
    [history],
  )

  const ch24 = overview?.change24hPct ?? null
  const trend = pctTrend(ch24)

  const insightSummary = useMemo(() => {
    if (!overview) return ''
    const parts = [
      `${overview.name} (${overview.type}) — ${formatUsd(overview.lastPrice)} as of ${
        overview.lastPriceAt ? formatInstant(overview.lastPriceAt) : 'last refresh'
      }.`,
      overview.pctOfUserBook != null
        ? `This symbol represents about ${toFinite(overview.pctOfUserBook).toFixed(2)}% of your total book.`
        : '',
    ]
    return parts.filter(Boolean).join(' ')
  }, [overview])

  if (!symbol) {
    return (
      <div className="tl-page tl-animate-in">
        <p className="tl-body">Missing symbol in URL.</p>
      </div>
    )
  }

  if (loading) {
    return (
      <div className="tl-page tl-animate-in">
        <p className="tl-body">Loading asset…</p>
      </div>
    )
  }

  if (error || !overview) {
    return (
      <div className="tl-page tl-animate-in">
        <Card>
          <h1 className="tl-page-title" style={{ marginBottom: 8 }}>
            {symbol}
          </h1>
          <p className="tl-body" style={{ fontSize: '0.875rem' }}>
            {error ?? 'Could not load asset.'} If you do not hold this symbol, open it from a holding or the
            dashboard movers list.
          </p>
          <Link
            to="/app/dashboard"
            className="tl-btn tl-btn--primary tl-btn--md"
            style={{ marginTop: 16, textDecoration: 'none', display: 'inline-flex' }}
          >
            Back to dashboard
          </Link>
        </Card>
      </div>
    )
  }

  return (
    <div className="tl-page tl-animate-in">
      <PageHeader
        title={
          <h1
            className="tl-page-title"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              flexWrap: 'wrap',
              margin: 0,
            }}
          >
            <span>{overview.symbol}</span>
            <Badge tone="neutral">{overview.type}</Badge>
            <span className="tl-num" style={{ fontSize: '1.25rem', fontWeight: 600 }}>
              {formatUsd(overview.lastPrice)}
            </span>
            {ch24 != null ? (
              <span className={`tl-num ${trend === 'up' ? 'tl-gain' : trend === 'down' ? 'tl-loss' : ''}`}>
                {formatPct(ch24)} <span className="tl-micro">24h</span>
              </span>
            ) : null}
          </h1>
        }
        subtitle={`${overview.name} — analytical view from your positions, price snapshots, and ledger.`}
        actions={
          <SegmentedTabs
            aria-label="Price range"
            value={range}
            options={RANGE_OPTIONS}
            onChange={setRange}
          />
        }
      />

      <ChartCard
        title="Price (USD)"
        subtitle={
          historyLoading
            ? 'Loading chart…'
            : overview?.type === 'STOCK' || overview?.type === 'CRYPTO'
              ? `Range: ${history?.range ?? range} · Chart: Yahoo Finance (free). ${
                  overview.type === 'STOCK'
                    ? 'Live marks: Finnhub /quote when you refresh market data.'
                    : 'Live marks: CoinGecko when you refresh market data.'
                }`
              : `Range: ${history?.range ?? range} · from stored market snapshots after refresh.`
        }
      >
        {chartData.length === 0 ? (
          <EmptyState
            compact
            inCard
            icon={LineChart}
            title="No price history in this window"
            description="Run “Refresh market data” from the dashboard to populate snapshots, or pick a longer range."
          />
        ) : (
          <div className="tl-chart-box" style={{ height: 320 }}>
            <TlResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 8, right: 12, left: 4, bottom: 4 }}>
                <defs>
                  <linearGradient id={chartGradId} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#2dd4bf" stopOpacity={0.35} />
                    <stop offset="100%" stopColor="#2dd4bf" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid {...chartCartesianGridHorizontal} />
                <XAxis
                  dataKey="t"
                  type="category"
                  tick={chartAxisTickProps}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => chartTick(String(v), range)}
                  interval="preserveStartEnd"
                />
                <YAxis
                  tick={chartAxisTickProps}
                  axisLine={false}
                  tickLine={false}
                  domain={['auto', 'auto']}
                  tickFormatter={(v) => formatUsd(Number(v))}
                  width={72}
                />
                <Tooltip
                  contentStyle={chartTooltipContentStyle}
                  labelFormatter={(label) => chartTick(String(label), range)}
                  formatter={(v) => [formatUsd(Number(v)), 'Price']}
                />
                <Area
                  type="monotone"
                  dataKey="p"
                  stroke="#2dd4bf"
                  strokeWidth={2}
                  fill={`url(#${chartGradId})`}
                  isAnimationActive={false}
                />
              </AreaChart>
            </TlResponsiveContainer>
          </div>
        )}
      </ChartCard>

      <div className="tl-grid-kpi" style={{ marginTop: '1.25rem', marginBottom: '1.25rem' }}>
        <KpiCard
          label="Quantity"
          value={formatQty(overview.totalQuantity)}
          icon={Wallet}
        />
        <KpiCard
          label="Avg cost"
          value={formatUsd(overview.weightedAverageCost)}
          icon={Activity}
        />
        <KpiCard
          label="Unrealized P&amp;L"
          value={formatUsd(overview.unrealizedPnl)}
          trend={
            overview.unrealizedPnl == null
              ? 'flat'
              : toFinite(overview.unrealizedPnl) > 0
                ? 'up'
                : toFinite(overview.unrealizedPnl) < 0
                  ? 'down'
                  : 'flat'
          }
          trendLabel="Vs cost basis"
        />
        <KpiCard
          label="Market value"
          value={formatUsd(overview.totalMarketValue)}
          icon={Wallet}
        />
        <KpiCard
          label="% of book"
          value={overview.pctOfUserBook != null ? `${toFinite(overview.pctOfUserBook).toFixed(2)}%` : '—'}
          icon={Percent}
        />
        <KpiCard
          label="Last price update"
          value={overview.lastPriceAt ? formatInstant(overview.lastPriceAt) : '—'}
          trend="flat"
          trendLabel="Snapshot time"
        />
      </div>

      <div className="tl-grid-split" style={{ marginTop: '1.25rem' }}>
        <Card>
          <div className="tl-card__head">
            <h2 className="tl-card__title">Transaction history</h2>
            <Link to="/app/transactions" className="tl-btn tl-btn--ghost tl-btn--sm">
              All transactions →
            </Link>
          </div>
          {txPage.length === 0 ? (
            <EmptyState
              compact
              inCard
              title="No transactions"
              description="No ledger rows for this asset yet."
            />
          ) : (
            <div
              className="tl-table-wrap tl-table-wrap--wide"
              style={{ border: 'none', background: 'transparent' }}
            >
              <table className="tl-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Type</th>
                    <th>Qty</th>
                    <th>Price</th>
                    <th>Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {txPage.map((tx) => (
                    <tr key={tx.id}>
                      <td className="tl-micro">{formatInstant(tx.transactionDate)}</td>
                      <td>
                        <Badge tone="neutral">{tx.type}</Badge>
                      </td>
                      <td className="tl-num">{formatQty(tx.quantity)}</td>
                      <td className="tl-num">{formatUsd(tx.unitPrice)}</td>
                      <td className="tl-num">{formatUsd(tx.totalAmount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <InsightCard
          title="AI &amp; next steps"
          summary={insightSummary}
          bullets={[
            `Why did ${overview.symbol} move recently?`,
            'Summarize risk for this sleeve',
            'Explain my exposure to this name',
          ]}
          footer={
            <>
              <Link to="/app/ai" className="tl-btn tl-btn--primary tl-btn--sm" style={{ textDecoration: 'none' }}>
                Open AI Assistant
              </Link>
              <Link to="/app/alerts" className="tl-btn tl-btn--ghost tl-btn--sm" style={{ textDecoration: 'none' }}>
                View alerts
              </Link>
            </>
          }
        />
      </div>
    </div>
  )
}
