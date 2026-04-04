import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { Briefcase, ChartPie, ExternalLink, Newspaper, Pencil, Plus, Search, Trash2 } from 'lucide-react'
import type {
  HoldingAssetType,
  HoldingResponse,
  MarketNewsItemResponse,
  PortfolioResponse,
} from '@/api/types'
import { useAuth } from '@/auth/AuthContext'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { Modal } from '@/components/ui/Modal'
import { ResponsiveTableCell } from '@/components/ui/ResponsiveTableCell'
import { Skel } from '@/components/ui/Skel'
import { TableSkeleton } from '@/components/ui/skeletons/TableSkeleton'
import { TlResponsiveContainer } from '@/components/charts/TlResponsiveContainer'
import { useToast } from '@/context/ToastContext'
import { chartAxisTickProps, chartCartesianGridVertical, chartTooltipContentStyle } from '@/lib/chartTheme'
import { formatInstant, formatNewsTitle, formatPct, formatUsd, formatQty, toFinite } from '@/lib/format'
import { apiFetch, getErrorMessage, readJson, readVoid } from '@/lib/http'

const PORTFOLIO_STORAGE_KEY = 'tl-portfolio-id'

const ASSET_TYPES = ['STOCK', 'CRYPTO', 'CASH', 'OTHER'] as const

const ALLOC_COLORS_BY_TYPE: Record<HoldingAssetType, string> = {
  STOCK: '#3b82f6',
  CRYPTO: '#2dd4bf',
  CASH: '#34d399',
  OTHER: '#8b5cf6',
}

const ASSET_CLASS_LABEL: Record<HoldingAssetType, string> = {
  STOCK: 'Equities',
  CRYPTO: 'Crypto',
  CASH: 'Cash',
  OTHER: 'Other',
}

function holdingMarketValue(h: HoldingResponse): number {
  if (h.marketValue != null && Number.isFinite(Number(h.marketValue))) {
    return Number(h.marketValue)
  }
  return toFinite(h.quantity) * toFinite(h.currentPrice)
}

function costBasis(h: HoldingResponse): number {
  return toFinite(h.quantity) * toFinite(h.averageCost)
}

export function PortfoliosPage() {
  const { token } = useAuth()
  const { showToast } = useToast()
  const [searchParams, setSearchParams] = useSearchParams()
  const [portfolios, setPortfolios] = useState<PortfolioResponse[]>([])
  const [holdings, setHoldings] = useState<HoldingResponse[]>([])
  const [selectedId, setSelectedId] = useState<number | null>(() => {
    try {
      const raw = localStorage.getItem(PORTFOLIO_STORAGE_KEY)
      if (!raw) return null
      const n = Number.parseInt(raw, 10)
      return Number.isFinite(n) ? n : null
    } catch {
      return null
    }
  })
  const [holdingsTick, setHoldingsTick] = useState(0)
  const [loadingList, setLoadingList] = useState(true)
  const [loadingHoldings, setLoadingHoldings] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const [openCreatePf, setOpenCreatePf] = useState(false)
  const [openEditPf, setOpenEditPf] = useState(false)
  const [deletePfId, setDeletePfId] = useState<number | null>(null)
  const [openAddHolding, setOpenAddHolding] = useState(false)
  const [editHolding, setEditHolding] = useState<HoldingResponse | null>(null)
  const [deleteHolding, setDeleteHolding] = useState<HoldingResponse | null>(null)

  const [pfName, setPfName] = useState('')
  const [pfCurrency, setPfCurrency] = useState('USD')
  const [pfDesc, setPfDesc] = useState('')

  const [hSymbol, setHSymbol] = useState('')
  const [hAssetName, setHAssetName] = useState('')
  const [hAssetType, setHAssetType] = useState<(typeof ASSET_TYPES)[number]>('STOCK')
  const [hQty, setHQty] = useState('')
  const [hAvgCost, setHAvgCost] = useState('')

  const [ehQty, setEhQty] = useState('')
  const [ehAvgCost, setEhAvgCost] = useState('')

  const [holdingSearch, setHoldingSearch] = useState('')
  const [holdingTypeFilter, setHoldingTypeFilter] = useState<HoldingAssetType | ''>('')

  const [marketNews, setMarketNews] = useState<MarketNewsItemResponse[]>([])
  const [marketNewsLoading, setMarketNewsLoading] = useState(false)
  const [marketNewsError, setMarketNewsError] = useState<string | null>(null)

  const loadPortfolios = useCallback(async () => {
    if (!token) return
    setLoadingList(true)
    setError(null)
    try {
      const res = await apiFetch('/api/v1/portfolios', { token })
      const list = await readJson<PortfolioResponse[]>(res)
      setPortfolios(list)
      setSelectedId((prev) => {
        if (list.length === 0) return null
        if (prev != null && list.some((p) => p.id === prev)) return prev
        return list[0].id
      })
    } catch (e) {
      setError(getErrorMessage(e))
      setPortfolios([])
    } finally {
      setLoadingList(false)
    }
  }, [token])

  useEffect(() => {
    void loadPortfolios()
  }, [loadPortfolios])

  useEffect(() => {
    const action = searchParams.get('action')
    if (!action || loadingList) {
      return
    }
    if (action === 'new-portfolio') {
      setPfName('')
      setPfCurrency('USD')
      setPfDesc('')
      setOpenCreatePf(true)
      setSearchParams({}, { replace: true })
      return
    }
    if (action === 'add-holding') {
      setSearchParams({}, { replace: true })
      if (portfolios.length === 0) {
        showToast('Create a portfolio first, then add holdings.', 'error')
        return
      }
      const pid = selectedId ?? portfolios[0].id
      setSelectedId(pid)
      setHSymbol('')
      setHAssetName('')
      setHAssetType('STOCK')
      setHQty('')
      setHAvgCost('')
      setOpenAddHolding(true)
    }
  }, [
    searchParams,
    loadingList,
    portfolios,
    selectedId,
    setSearchParams,
    showToast,
  ])

  useEffect(() => {
    if (selectedId != null) {
      localStorage.setItem(PORTFOLIO_STORAGE_KEY, String(selectedId))
    }
  }, [selectedId])

  useEffect(() => {
    if (!token || selectedId == null) {
      setHoldings([])
      return
    }
    let cancelled = false
    ;(async () => {
      setLoadingHoldings(true)
      try {
        const res = await apiFetch(`/api/v1/portfolios/${selectedId}/holdings`, { token })
        const list = await readJson<HoldingResponse[]>(res)
        if (!cancelled) setHoldings(list)
      } catch (e) {
        if (!cancelled) {
          setError(getErrorMessage(e))
          setHoldings([])
        }
      } finally {
        if (!cancelled) setLoadingHoldings(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [token, selectedId, holdingsTick])

  const selected = useMemo(
    () => portfolios.find((p) => p.id === selectedId) ?? null,
    [portfolios, selectedId],
  )

  const totals = useMemo(() => {
    let mv = 0
    let cost = 0
    for (const h of holdings) {
      const v = holdingMarketValue(h)
      mv += v
      cost += costBasis(h)
    }
    return { mv, cost, unrealized: mv - cost }
  }, [holdings])

  const rows = useMemo(() => {
    const totalMv = totals.mv
    return holdings.map((h) => {
      const mv = holdingMarketValue(h)
      const cb = costBasis(h)
      const unreal = mv - cb
      const allocPct = totalMv > 0 ? (mv / totalMv) * 100 : 0
      return { h, mv, unreal, allocPct }
    })
  }, [holdings, totals.mv])

  const allocationByClass = useMemo(() => {
    const byType = new Map<HoldingAssetType, number>()
    for (const h of holdings) {
      const mv = holdingMarketValue(h)
      if (mv <= 0 || !Number.isFinite(mv)) continue
      const t: HoldingAssetType = h.assetType ?? 'OTHER'
      byType.set(t, (byType.get(t) ?? 0) + mv)
    }
    const total = [...byType.values()].reduce((a, b) => a + b, 0)
    if (total <= 0) return []
    return [...byType.entries()]
      .map(([key, raw]) => ({
        name: ASSET_CLASS_LABEL[key],
        typeKey: key,
        value: (raw / total) * 100,
      }))
      .sort((a, b) => b.value - a.value)
  }, [holdings])

  const topPositions = useMemo(() => {
    return [...rows]
      .filter((r) => r.mv > 0)
      .sort((a, b) => b.mv - a.mv)
      .slice(0, 5)
  }, [rows])

  const positionBarData = useMemo(
    () => topPositions.map(({ h, mv }) => ({ symbol: h.symbol, mv })),
    [topPositions],
  )

  const marketNewsParams = useMemo(() => {
    const parts: { sym: string; type: HoldingAssetType }[] = []
    const seen = new Set<string>()
    for (const h of holdings) {
      if (h.assetType === 'CASH') continue
      const k = h.symbol.trim().toUpperCase()
      if (seen.has(k)) continue
      seen.add(k)
      parts.push({ sym: h.symbol.trim(), type: h.assetType ?? 'OTHER' })
    }
    return parts.slice(0, 8)
  }, [holdings])

  useEffect(() => {
    if (!token) {
      setMarketNews([])
      return
    }
    let cancelled = false
    ;(async () => {
      setMarketNewsLoading(true)
      setMarketNewsError(null)
      try {
        const params = new URLSearchParams()
        params.set('limit', '3')
        if (marketNewsParams.length > 0) {
          params.set('symbols', marketNewsParams.map((p) => p.sym).join(','))
          params.set('types', marketNewsParams.map((p) => p.type).join(','))
        }
        const res = await apiFetch(`/api/v1/market/news?${params.toString()}`, { token })
        const list = await readJson<MarketNewsItemResponse[]>(res)
        if (!cancelled) setMarketNews(list ?? [])
      } catch (e) {
        if (!cancelled) {
          setMarketNewsError(getErrorMessage(e))
          setMarketNews([])
        }
      } finally {
        if (!cancelled) setMarketNewsLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [token, marketNewsParams, holdingsTick])

  const displayRows = useMemo(() => {
    const q = holdingSearch.trim().toLowerCase()
    return rows.filter(({ h }) => {
      const t: HoldingAssetType = h.assetType ?? 'OTHER'
      if (holdingTypeFilter && t !== holdingTypeFilter) return false
      if (!q) return true
      const sym = (h.symbol ?? '').toLowerCase()
      const name = (h.assetName ?? '').toLowerCase()
      return sym.includes(q) || name.includes(q)
    })
  }, [rows, holdingSearch, holdingTypeFilter])

  function openCreatePortfolioModal() {
    setPfName('')
    setPfCurrency('USD')
    setPfDesc('')
    setOpenCreatePf(true)
  }

  function openEditPortfolioModal() {
    if (!selected) return
    setPfName(selected.name)
    setPfCurrency(selected.baseCurrency)
    setPfDesc(selected.description ?? '')
    setOpenEditPf(true)
  }

  function openAddHoldingModal() {
    if (selectedId == null) return
    setHSymbol('')
    setHAssetName('')
    setHAssetType('STOCK')
    setHQty('')
    setHAvgCost('')
    setOpenAddHolding(true)
  }

  function openEditHoldingModal(h: HoldingResponse) {
    setEditHolding(h)
    setEhQty(String(h.quantity ?? ''))
    setEhAvgCost(h.averageCost != null ? String(h.averageCost) : '')
  }

  async function submitCreatePortfolio() {
    if (!token) return
    const name = pfName.trim()
    const baseCurrency = pfCurrency.trim().toUpperCase()
    if (!name || baseCurrency.length < 3) {
      showToast('Name and base currency (3–8 chars) are required.', 'error')
      return
    }
    setSaving(true)
    try {
      const res = await apiFetch('/api/v1/portfolios', {
        method: 'POST',
        token,
        json: {
          name,
          baseCurrency,
          description: pfDesc.trim() || null,
        },
      })
      const created = await readJson<PortfolioResponse>(res)
      showToast(`Portfolio “${created.name}” created`)
      setOpenCreatePf(false)
      await loadPortfolios()
      setSelectedId(created.id)
    } catch (e) {
      showToast(getErrorMessage(e), 'error')
    } finally {
      setSaving(false)
    }
  }

  async function submitEditPortfolio() {
    if (!token || selectedId == null) return
    const name = pfName.trim()
    const baseCurrency = pfCurrency.trim().toUpperCase()
    if (!name || baseCurrency.length < 3) {
      showToast('Name and base currency (3–8 chars) are required.', 'error')
      return
    }
    setSaving(true)
    try {
      const res = await apiFetch(`/api/v1/portfolios/${selectedId}`, {
        method: 'PUT',
        token,
        json: {
          name,
          baseCurrency,
          description: pfDesc.trim() || null,
        },
      })
      await readJson<PortfolioResponse>(res)
      showToast('Portfolio updated')
      setOpenEditPf(false)
      await loadPortfolios()
    } catch (e) {
      showToast(getErrorMessage(e), 'error')
    } finally {
      setSaving(false)
    }
  }

  async function confirmDeletePortfolio() {
    if (!token || deletePfId == null) return
    setSaving(true)
    try {
      const res = await apiFetch(`/api/v1/portfolios/${deletePfId}`, { method: 'DELETE', token })
      await readVoid(res)
      showToast('Portfolio deleted')
      setDeletePfId(null)
      await loadPortfolios()
    } catch (e) {
      showToast(getErrorMessage(e), 'error')
    } finally {
      setSaving(false)
    }
  }

  async function submitCreateHolding() {
    if (!token || selectedId == null) return
    const symbol = hSymbol.trim().toUpperCase()
    const qty = Number.parseFloat(hQty)
    if (!symbol || !Number.isFinite(qty) || qty <= 0) {
      showToast('Symbol and a positive quantity are required.', 'error')
      return
    }
    const body: Record<string, unknown> = {
      symbol,
      assetType: hAssetType,
      quantity: qty,
    }
    const name = hAssetName.trim()
    if (name) body.assetName = name
    const ac = hAvgCost.trim() ? Number.parseFloat(hAvgCost) : null
    if (ac != null && Number.isFinite(ac) && ac >= 0) body.averageCost = ac

    setSaving(true)
    try {
      const res = await apiFetch(`/api/v1/portfolios/${selectedId}/holdings`, {
        method: 'POST',
        token,
        json: body,
      })
      await readJson<HoldingResponse>(res)
      showToast(`Holding ${symbol} added`)
      setOpenAddHolding(false)
      setHoldingsTick((t) => t + 1)
    } catch (e) {
      showToast(getErrorMessage(e), 'error')
    } finally {
      setSaving(false)
    }
  }

  async function submitEditHolding() {
    if (!token || !editHolding) return
    const qty = Number.parseFloat(ehQty)
    if (!Number.isFinite(qty) || qty <= 0) {
      showToast('Quantity must be a positive number.', 'error')
      return
    }
    const body: Record<string, unknown> = { quantity: qty }
    const ac = ehAvgCost.trim() ? Number.parseFloat(ehAvgCost) : null
    if (ac != null && Number.isFinite(ac) && ac >= 0) body.averageCost = ac

    setSaving(true)
    try {
      const res = await apiFetch(`/api/v1/holdings/${editHolding.id}`, {
        method: 'PUT',
        token,
        json: body,
      })
      await readJson<HoldingResponse>(res)
      showToast('Holding updated')
      setEditHolding(null)
      setHoldingsTick((t) => t + 1)
    } catch (e) {
      showToast(getErrorMessage(e), 'error')
    } finally {
      setSaving(false)
    }
  }

  async function confirmDeleteHolding() {
    if (!token || !deleteHolding) return
    setSaving(true)
    try {
      const res = await apiFetch(`/api/v1/holdings/${deleteHolding.id}`, { method: 'DELETE', token })
      await readVoid(res)
      showToast(`Removed ${deleteHolding.symbol}`)
      setDeleteHolding(null)
      setHoldingsTick((t) => t + 1)
    } catch (e) {
      showToast(getErrorMessage(e), 'error')
    } finally {
      setSaving(false)
    }
  }

  const field = (label: string, child: ReactNode) => (
    <div className="tl-field">
      <span className="tl-field__label">{label}</span>
      {child}
    </div>
  )

  return (
    <div className="tl-page tl-animate-in">
      <header className="tl-page-header">
        <div>
          <h1 className="tl-page-title">Portfolios</h1>
          <p className="tl-page-subtitle">
            Create books, add positions, and keep cost basis in sync with the API.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <select
            className="tl-input"
            style={{ minWidth: 200 }}
            aria-label="Portfolio"
            value={selectedId ?? ''}
            disabled={loadingList || portfolios.length === 0}
            onChange={(e) => {
              const v = e.target.value
              setSelectedId(v ? Number.parseInt(v, 10) : null)
            }}
          >
            {portfolios.length === 0 ? (
              <option value="">No portfolios</option>
            ) : (
              portfolios.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.baseCurrency})
                </option>
              ))
            )}
          </select>
          <Button variant="secondary" size="sm" type="button" onClick={() => void loadPortfolios()}>
            Refresh
          </Button>
          <Button size="sm" type="button" onClick={openCreatePortfolioModal}>
            <Plus size={16} />
            Create portfolio
          </Button>
          <Button
            variant="secondary"
            size="sm"
            type="button"
            disabled={!selected}
            onClick={openEditPortfolioModal}
          >
            <Pencil size={16} />
            Edit book
          </Button>
          <Button
            variant="destructive"
            size="sm"
            type="button"
            disabled={!selected}
            onClick={() => selected && setDeletePfId(selected.id)}
          >
            <Trash2 size={16} />
            Delete book
          </Button>
        </div>
      </header>

      {error ? (
        <p className="tl-micro" style={{ color: 'var(--tl-danger)', marginBottom: '1rem' }}>
          {error}
        </p>
      ) : null}

      {loadingList && portfolios.length === 0 ? (
        <>
          <div className="tl-grid-kpi" style={{ marginBottom: '1.25rem' }} role="status" aria-busy="true" aria-label="Loading portfolios">
            {[1, 2, 3].map((i) => (
              <Card key={i}>
                <Skel style={{ height: 11, width: '48%', marginBottom: 12, borderRadius: 6 }} />
                <Skel style={{ height: 24, width: '62%', borderRadius: 8 }} />
                <Skel style={{ height: 8, width: '32%', marginTop: 12, borderRadius: 6 }} />
              </Card>
            ))}
          </div>
          <Card>
            <div className="tl-card__head">
              <Skel style={{ height: 18, width: 140, borderRadius: 6 }} />
              <Skel style={{ height: 32, width: 120, borderRadius: 8 }} />
            </div>
            <TableSkeleton columns={10} rows={5} />
          </Card>
        </>
      ) : !loadingList && portfolios.length === 0 ? (
        <Card>
          <EmptyState
            icon={Briefcase}
            title="No portfolios yet"
            description="Create a book to hold positions. Each portfolio has its own base currency, holdings, and ledger."
            action={
              <Button size="sm" type="button" onClick={openCreatePortfolioModal}>
                <Plus size={16} />
                Create portfolio
              </Button>
            }
          />
        </Card>
      ) : (
        <>
      <div className="tl-grid-kpi" style={{ marginBottom: '1.25rem' }}>
        <Card>
          <p className="tl-kpi__label">Selected book</p>
          <p className="tl-kpi__value" style={{ fontSize: '1.05rem' }}>
            {loadingList ? '…' : selected?.name ?? '—'}
          </p>
          {selected?.baseCurrency ? (
            <div style={{ marginTop: 8 }}>
              <Badge tone="accent">{selected.baseCurrency}</Badge>
            </div>
          ) : null}
          {selected?.description ? (
            <p className="tl-micro" style={{ marginTop: 8, marginBottom: 0 }}>
              {selected.description}
            </p>
          ) : null}
        </Card>
        <Card>
          <p className="tl-kpi__label">Market value</p>
          <p className="tl-kpi__value">{loadingHoldings ? '…' : formatUsd(totals.mv)}</p>
          <p className="tl-micro" style={{ marginTop: 6 }}>
            {holdings.length} position{holdings.length === 1 ? '' : 's'}
          </p>
        </Card>
        <Card>
          <p className="tl-kpi__label">Unrealized P&amp;L</p>
          <p
            className={`tl-kpi__value ${totals.unrealized > 0 ? 'tl-gain' : totals.unrealized < 0 ? 'tl-loss' : ''}`}
          >
            {loadingHoldings ? '…' : formatUsd(totals.unrealized)}
          </p>
        </Card>
      </div>

      <div className="tl-grid-split tl-portfolio-split" style={{ marginBottom: '1.25rem' }}>
        <div className="tl-portfolio-stack">
        <Card>
          <div className="tl-card__head">
            <h2 className="tl-card__title">Allocation</h2>
            <Badge tone="teal">By asset class</Badge>
          </div>
          {loadingHoldings ? (
            <div className="tl-dashboard-alloc" style={{ minHeight: 220 }}>
              <Skel style={{ width: '100%', height: 200, borderRadius: 16 }} />
            </div>
          ) : allocationByClass.length === 0 ? (
            <EmptyState
              compact
              inCard
              icon={ChartPie}
              title="No allocation to chart"
              description="Add priced holdings to see how this book is split across equities, crypto, cash, and other sleeves."
            />
          ) : (
            <div className="tl-dashboard-alloc">
              <div className="tl-dashboard-alloc__chart">
                <TlResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={allocationByClass}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={58}
                      outerRadius={88}
                      paddingAngle={2}
                    >
                      {allocationByClass.map((row) => (
                        <Cell
                          key={row.typeKey}
                          fill={ALLOC_COLORS_BY_TYPE[row.typeKey] ?? '#64748b'}
                          stroke="transparent"
                        />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={chartTooltipContentStyle} formatter={(v) => `${Number(v).toFixed(1)}%`} />
                  </PieChart>
                </TlResponsiveContainer>
              </div>
              <ul className="tl-dashboard-alloc__legend">
                {allocationByClass.map((row) => (
                  <li key={row.typeKey} className="tl-dashboard-alloc__legend-row">
                    <span className="tl-dashboard-alloc__legend-key">
                      <span
                        className="tl-dashboard-alloc__dot"
                        style={{ background: ALLOC_COLORS_BY_TYPE[row.typeKey] }}
                      />
                      {row.name}
                    </span>
                    <span className="tl-num tl-dashboard-alloc__val">{row.value.toFixed(1)}%</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </Card>

        <Card className="tl-market-headlines-card">
          <div className="tl-card__head">
            <h2 className="tl-card__title">Market headlines</h2>
            <Badge tone="neutral">
              <Newspaper size={14} style={{ verticalAlign: 'middle', marginRight: 4 }} aria-hidden />
              Yahoo Finance
            </Badge>
          </div>
          <p className="tl-micro" style={{ marginTop: 0, marginBottom: 12 }}>
            {marketNewsParams.length > 0
              ? `Stories from Yahoo RSS for symbols in this book: ${marketNewsParams.map((p) => p.sym).join(', ')}.`
              : 'No equity or crypto symbols yet — showing broad U.S. market headlines.'}
          </p>
          {marketNewsLoading ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }} role="status" aria-busy="true" aria-label="Loading headlines">
              <Skel style={{ height: 44, borderRadius: 8 }} />
              <Skel style={{ height: 44, borderRadius: 8 }} />
              <Skel style={{ height: 44, borderRadius: 8 }} />
            </div>
          ) : marketNewsError ? (
            <p className="tl-body" style={{ fontSize: '0.875rem', color: 'var(--tl-danger)', margin: 0 }}>
              {marketNewsError}
            </p>
          ) : marketNews.length === 0 ? (
            <p className="tl-body" style={{ fontSize: '0.875rem', margin: 0 }}>
              No headlines available right now.
            </p>
          ) : (
            <div className="tl-market-headlines-scroll">
              <ul
                style={{
                  listStyle: 'none',
                  margin: 0,
                  padding: 0,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 0,
                }}
              >
                {marketNews.map((n, i) => (
                  <li
                    key={`${n.url}-${i}`}
                    style={{
                      padding: '0.65rem 0',
                      borderBottom: i < marketNews.length - 1 ? '1px solid var(--tl-border)' : 'none',
                    }}
                  >
                    <a
                      href={n.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{
                        fontWeight: 600,
                        fontSize: '0.875rem',
                        color: 'var(--tl-text-primary)',
                        textDecoration: 'none',
                        lineHeight: 1.35,
                      }}
                    >
                      {formatNewsTitle(n.title)}
                      <ExternalLink
                        size={13}
                        strokeWidth={1.75}
                        style={{ marginLeft: 6, opacity: 0.75, verticalAlign: 'middle' }}
                        aria-hidden
                      />
                    </a>
                    <div className="tl-micro" style={{ marginTop: 6 }}>
                      {n.relatedSymbol ? `${n.relatedSymbol} · ` : ''}
                      {n.publishedAt ? formatInstant(n.publishedAt) : '—'}
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <p className="tl-micro" style={{ marginBottom: 0, marginTop: 12, color: 'var(--tl-text-muted)' }}>
            Headlines from Yahoo Finance RSS feeds; informational only, not investment advice.
          </p>
        </Card>

      <Card>
        <div className="tl-card__head">
          <h2 className="tl-card__title">Holdings</h2>
          <Button variant="secondary" size="sm" type="button" disabled={selectedId == null} onClick={openAddHoldingModal}>
            <Plus size={16} />
            Add holding
          </Button>
        </div>
        {rows.length > 0 ? (
          <>
            <div className="tl-filter-toolbar" style={{ marginBottom: 12 }}>
              <div className="tl-field" style={{ margin: 0, flex: 1, minWidth: 200 }}>
                <span className="tl-field__label">Search holdings</span>
                <div style={{ position: 'relative' }}>
                  <Search
                    size={16}
                    strokeWidth={1.75}
                    style={{
                      position: 'absolute',
                      left: 10,
                      top: '50%',
                      transform: 'translateY(-50%)',
                      color: 'var(--tl-text-muted)',
                      pointerEvents: 'none',
                    }}
                    aria-hidden
                  />
                  <input
                    className="tl-input"
                    style={{ paddingLeft: 34 }}
                    type="search"
                    placeholder="Symbol or name…"
                    value={holdingSearch}
                    onChange={(e) => setHoldingSearch(e.target.value)}
                    aria-label="Search holdings"
                  />
                </div>
              </div>
            </div>
            <div className="tl-chip-row" style={{ marginBottom: 12 }}>
              <span className="tl-micro" style={{ marginRight: 4, alignSelf: 'center' }}>
                Type
              </span>
              <button
                type="button"
                className={`tl-chip ${holdingTypeFilter === '' ? 'tl-chip--active' : ''}`.trim()}
                onClick={() => setHoldingTypeFilter('')}
              >
                All
              </button>
              {ASSET_TYPES.map((t) => (
                <button
                  key={t}
                  type="button"
                  className={`tl-chip ${holdingTypeFilter === t ? 'tl-chip--active' : ''}`.trim()}
                  onClick={() => setHoldingTypeFilter(t)}
                >
                  {ASSET_CLASS_LABEL[t]}
                </button>
              ))}
            </div>
          </>
        ) : null}
        {loadingHoldings ? (
          <div role="status" aria-busy="true" aria-label="Loading holdings">
            <TableSkeleton columns={10} rows={5} />
          </div>
        ) : rows.length === 0 ? (
          <EmptyState
            compact
            inCard
            icon={Briefcase}
            title="No holdings in this book"
            description="Add a symbol to create or link an asset. Quantities and average cost stay in sync with the API."
            action={
              <Button variant="secondary" size="sm" type="button" disabled={selectedId == null} onClick={openAddHoldingModal}>
                <Plus size={16} />
                Add holding
              </Button>
            }
          />
        ) : displayRows.length === 0 ? (
          <p className="tl-body" style={{ fontSize: '0.875rem', margin: 0, display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10 }}>
            <span>No holdings match your search or type filter.</span>
            <Button
              variant="ghost"
              size="sm"
              type="button"
              onClick={() => {
                setHoldingSearch('')
                setHoldingTypeFilter('')
              }}
            >
              Clear filters
            </Button>
          </p>
        ) : (
          <div
            className="tl-table-wrap tl-table-wrap--wide tl-table-wrap--stack-cards"
            style={{ border: 'none', background: 'transparent' }}
          >
            <table className="tl-table">
              <thead>
                <tr>
                  <th>Asset</th>
                  <th>Name</th>
                  <th>Type</th>
                  <th>Quantity</th>
                  <th>Avg cost</th>
                  <th>Price</th>
                  <th>Market value</th>
                  <th>Unrealized</th>
                  <th>Alloc %</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {displayRows.map(({ h, mv, unreal, allocPct }) => (
                  <tr key={h.id}>
                    <ResponsiveTableCell label="Asset">
                      <Link
                        to={`/app/asset/${encodeURIComponent(h.symbol)}`}
                        style={{ fontWeight: 600, color: 'var(--tl-text-primary)' }}
                      >
                        {h.symbol}
                      </Link>
                    </ResponsiveTableCell>
                    <ResponsiveTableCell className="tl-micro" label="Name">
                      {h.assetName}
                    </ResponsiveTableCell>
                    <ResponsiveTableCell label="Type">
                      <Badge tone="neutral">{h.assetType ?? '—'}</Badge>
                    </ResponsiveTableCell>
                    <ResponsiveTableCell className="tl-num" label="Quantity">
                      {formatQty(h.quantity)}
                    </ResponsiveTableCell>
                    <ResponsiveTableCell className="tl-num" label="Avg cost">
                      {formatUsd(h.averageCost)}
                    </ResponsiveTableCell>
                    <ResponsiveTableCell className="tl-num" label="Price">
                      {formatUsd(h.currentPrice)}
                    </ResponsiveTableCell>
                    <ResponsiveTableCell className="tl-num" label="Market value">
                      {formatUsd(mv)}
                    </ResponsiveTableCell>
                    <ResponsiveTableCell
                      className={`tl-num ${unreal > 0 ? 'tl-gain' : unreal < 0 ? 'tl-loss' : ''}`}
                      label="Unrealized"
                    >
                      {formatUsd(unreal)}
                    </ResponsiveTableCell>
                    <ResponsiveTableCell className="tl-num" label="Alloc %">
                      {formatPct(allocPct, 1)}
                    </ResponsiveTableCell>
                    <ResponsiveTableCell label="Actions">
                      <div style={{ display: 'flex', gap: 4 }}>
                        <Button variant="ghost" size="sm" type="button" onClick={() => openEditHoldingModal(h)}>
                          Edit
                        </Button>
                        <Button variant="ghost" size="sm" type="button" onClick={() => setDeleteHolding(h)}>
                          Delete
                        </Button>
                      </div>
                    </ResponsiveTableCell>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
        </div>
        <Card className="tl-largest-positions-card">
          <div className="tl-card__head">
            <h2 className="tl-card__title">Largest positions</h2>
            <span className="tl-micro">By market value</span>
          </div>
          {loadingHoldings ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {[1, 2, 3, 4, 5].map((i) => (
                <Skel key={i} style={{ height: 36, borderRadius: 8 }} />
              ))}
            </div>
          ) : topPositions.length === 0 ? (
            <p className="tl-body" style={{ fontSize: '0.875rem', margin: 0 }}>
              No positions with market value yet. Refresh market data from the dashboard after you add holdings.
            </p>
          ) : (
            <>
              <div
                className="tl-chart-box"
                style={{ height: Math.min(280, 56 + topPositions.length * 40), marginBottom: 14 }}
              >
                <TlResponsiveContainer width="100%" height="100%">
                  <BarChart
                    layout="vertical"
                    data={positionBarData}
                    margin={{ top: 6, right: 12, left: 4, bottom: 6 }}
                  >
                    <CartesianGrid {...chartCartesianGridVertical} />
                    <XAxis
                      type="number"
                      tick={chartAxisTickProps}
                      tickFormatter={(v) => formatUsd(Number(v))}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      type="category"
                      dataKey="symbol"
                      width={52}
                      tick={chartAxisTickProps}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      contentStyle={chartTooltipContentStyle}
                      formatter={(v) => formatUsd(Number(v))}
                      labelFormatter={(l) => String(l)}
                    />
                    <Bar dataKey="mv" fill="#2dd4bf" radius={[0, 6, 6, 0]} isAnimationActive={false} />
                  </BarChart>
                </TlResponsiveContainer>
              </div>
              <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
                {topPositions.map(({ h, mv, allocPct }) => (
                  <li
                    key={h.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 12,
                      padding: '0.5rem 0',
                      borderBottom: '1px solid var(--tl-border)',
                    }}
                  >
                    <div style={{ minWidth: 0 }}>
                      <Link
                        to={`/app/asset/${encodeURIComponent(h.symbol)}`}
                        style={{ fontWeight: 600, color: 'var(--tl-text-primary)', fontSize: '0.875rem' }}
                      >
                        {h.symbol}
                      </Link>
                      <div className="tl-micro">{h.assetType ? ASSET_CLASS_LABEL[h.assetType] : '—'}</div>
                    </div>
                    <div style={{ textAlign: 'right', flexShrink: 0 }}>
                      <div className="tl-num" style={{ fontWeight: 600, fontSize: '0.875rem' }}>
                        {formatUsd(mv)}
                      </div>
                      <div className="tl-micro">{formatPct(allocPct, 1)} of book</div>
                    </div>
                  </li>
                ))}
              </ul>
            </>
          )}
        </Card>
      </div>
        </>
      )}

      <Modal
        open={openCreatePf}
        title="Create portfolio"
        onClose={() => !saving && setOpenCreatePf(false)}
        footer={
          <>
            <Button variant="secondary" type="button" disabled={saving} onClick={() => setOpenCreatePf(false)}>
              Cancel
            </Button>
            <Button type="button" disabled={saving} onClick={() => void submitCreatePortfolio()}>
              {saving ? 'Saving…' : 'Create'}
            </Button>
          </>
        }
      >
        <div className="tl-modal__stack">
          {field(
            'Name',
            <input className="tl-input" value={pfName} onChange={(e) => setPfName(e.target.value)} maxLength={255} />,
          )}
          {field(
            'Base currency',
            <input
              className="tl-input"
              value={pfCurrency}
              onChange={(e) => setPfCurrency(e.target.value)}
              placeholder="USD"
              minLength={3}
              maxLength={8}
            />,
          )}
          {field(
            'Description (optional)',
            <textarea
              className="tl-input"
              style={{ minHeight: 80, resize: 'vertical' }}
              value={pfDesc}
              onChange={(e) => setPfDesc(e.target.value)}
              maxLength={2000}
            />,
          )}
        </div>
      </Modal>

      <Modal
        open={openEditPf}
        title="Edit portfolio"
        onClose={() => !saving && setOpenEditPf(false)}
        footer={
          <>
            <Button variant="secondary" type="button" disabled={saving} onClick={() => setOpenEditPf(false)}>
              Cancel
            </Button>
            <Button type="button" disabled={saving} onClick={() => void submitEditPortfolio()}>
              {saving ? 'Saving…' : 'Save'}
            </Button>
          </>
        }
      >
        <div className="tl-modal__stack">
          {field(
            'Name',
            <input className="tl-input" value={pfName} onChange={(e) => setPfName(e.target.value)} maxLength={255} />,
          )}
          {field(
            'Base currency',
            <input className="tl-input" value={pfCurrency} onChange={(e) => setPfCurrency(e.target.value)} maxLength={8} />,
          )}
          {field(
            'Description',
            <textarea
              className="tl-input"
              style={{ minHeight: 80, resize: 'vertical' }}
              value={pfDesc}
              onChange={(e) => setPfDesc(e.target.value)}
              maxLength={2000}
            />,
          )}
        </div>
      </Modal>

      <Modal
        open={deletePfId != null}
        title="Delete portfolio?"
        tone="danger"
        onClose={() => !saving && setDeletePfId(null)}
        footer={
          <>
            <Button variant="secondary" type="button" disabled={saving} onClick={() => setDeletePfId(null)}>
              Cancel
            </Button>
            <Button variant="destructive" type="button" disabled={saving} onClick={() => void confirmDeletePortfolio()}>
              {saving ? 'Deleting…' : 'Delete'}
            </Button>
          </>
        }
      >
        <p className="tl-body" style={{ fontSize: '0.875rem', margin: 0 }}>
          This permanently deletes the portfolio and <strong>all holdings</strong> in it. Transactions that reference this
          book may need cleanup separately.
        </p>
      </Modal>

      <Modal
        open={openAddHolding}
        title="Add holding"
        onClose={() => !saving && setOpenAddHolding(false)}
        footer={
          <>
            <Button variant="secondary" type="button" disabled={saving} onClick={() => setOpenAddHolding(false)}>
              Cancel
            </Button>
            <Button type="button" disabled={saving} onClick={() => void submitCreateHolding()}>
              {saving ? 'Saving…' : 'Add'}
            </Button>
          </>
        }
      >
        <div className="tl-modal__stack">
          {field(
            'Symbol',
            <input className="tl-input" value={hSymbol} onChange={(e) => setHSymbol(e.target.value)} placeholder="AAPL" />,
          )}
          {field(
            'Asset name (optional)',
            <input className="tl-input" value={hAssetName} onChange={(e) => setHAssetName(e.target.value)} />,
          )}
          {field(
            'Asset type',
            <select className="tl-input" value={hAssetType} onChange={(e) => setHAssetType(e.target.value as (typeof ASSET_TYPES)[number])}>
              {ASSET_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>,
          )}
          {field(
            'Quantity',
            <input className="tl-input" type="number" step="any" min={0} value={hQty} onChange={(e) => setHQty(e.target.value)} />,
          )}
          {field(
            'Average cost (optional)',
            <input className="tl-input" type="number" step="any" min={0} value={hAvgCost} onChange={(e) => setHAvgCost(e.target.value)} />,
          )}
        </div>
      </Modal>

      <Modal
        open={editHolding != null}
        title={editHolding ? `Edit ${editHolding.symbol}` : 'Edit holding'}
        onClose={() => !saving && setEditHolding(null)}
        footer={
          <>
            <Button variant="secondary" type="button" disabled={saving} onClick={() => setEditHolding(null)}>
              Cancel
            </Button>
            <Button type="button" disabled={saving} onClick={() => void submitEditHolding()}>
              {saving ? 'Saving…' : 'Save'}
            </Button>
          </>
        }
      >
        <div className="tl-modal__stack">
          {field(
            'Quantity',
            <input className="tl-input" type="number" step="any" min={0} value={ehQty} onChange={(e) => setEhQty(e.target.value)} />,
          )}
          {field(
            'Average cost (optional)',
            <input className="tl-input" type="number" step="any" min={0} value={ehAvgCost} onChange={(e) => setEhAvgCost(e.target.value)} />,
          )}
        </div>
      </Modal>

      <Modal
        open={deleteHolding != null}
        title="Remove holding?"
        tone="danger"
        onClose={() => !saving && setDeleteHolding(null)}
        footer={
          <>
            <Button variant="secondary" type="button" disabled={saving} onClick={() => setDeleteHolding(null)}>
              Cancel
            </Button>
            <Button variant="destructive" type="button" disabled={saving} onClick={() => void confirmDeleteHolding()}>
              {saving ? 'Removing…' : 'Remove'}
            </Button>
          </>
        }
      >
        <p className="tl-body" style={{ fontSize: '0.875rem', margin: 0 }}>
          Remove <strong>{deleteHolding?.symbol}</strong> from this portfolio? The asset itself stays in the catalog for
          other books.
        </p>
      </Modal>
    </div>
  )
}
