import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
  type ReactNode,
} from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Inbox,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Upload,
  Wallet,
} from 'lucide-react'
import type {
  HoldingResponse,
  MarketQuoteResponse,
  PortfolioResponse,
  SpringPage,
  TransactionResponse,
  TransactionSummaryResponse,
  TransactionType,
} from '@/api/types'
import { useAuth } from '@/auth/AuthContext'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { DateRangeFields } from '@/components/ui/DateRangeFields'
import { Modal } from '@/components/ui/Modal'
import { ResponsiveTableCell } from '@/components/ui/ResponsiveTableCell'
import { Select } from '@/components/ui/Select'
import { LedgerSummarySkeleton, TableSkeleton } from '@/components/ui/skeletons/TableSkeleton'
import '@/components/ui/Input.css'
import { useToast } from '@/context/ToastContext'
import {
  dateInputToInstantEndUtc,
  dateInputToInstantStartUtc,
  formatInstant,
  formatQty,
  formatUsd,
  fromDatetimeLocalToIso,
  toDatetimeLocalValue,
  toFinite,
} from '@/lib/format'
import { apiFetch, getErrorMessage, readJson, readVoid } from '@/lib/http'

const PAGE_SIZE = 25

const TX_TYPES: TransactionType[] = [
  'BUY',
  'SELL',
  'DEPOSIT',
  'WITHDRAW',
  'TRANSFER',
  'FEE',
  'DIVIDEND',
]

const ASSET_TYPES = ['STOCK', 'CRYPTO', 'CASH', 'OTHER'] as const

function isMarketPricedTrade(
  type: TransactionType,
  assetType: (typeof ASSET_TYPES)[number],
): boolean {
  return (type === 'BUY' || type === 'SELL') && (assetType === 'STOCK' || assetType === 'CRYPTO')
}

const LARGE_TX_USD = 50_000

const EXPORT_PAGE_SIZE = 200
const MAX_EXPORT_PAGES = 60

function csvEscape(cell: string): string {
  if (/[",\n\r]/.test(cell)) return `"${cell.replace(/"/g, '""')}"`
  return cell
}

function rowMatchesSearch(r: TransactionResponse, q: string): boolean {
  if (!q) return true
  const hay = [
    r.assetSymbol,
    r.assetName,
    r.notes,
    r.source,
    r.type,
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase()
  return hay.includes(q)
}

function typeTone(t: TransactionType): 'accent' | 'danger' | 'success' | 'teal' | 'neutral' | 'warning' {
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

export function TransactionsPage() {
  const { token } = useAuth()
  const { showToast } = useToast()
  const [searchParams, setSearchParams] = useSearchParams()
  const openAddFromNav = useRef(false)
  const [portfoliosResolved, setPortfoliosResolved] = useState(false)
  const [portfolios, setPortfolios] = useState<PortfolioResponse[]>([])
  const [portfolioId, setPortfolioId] = useState<number | ''>('')
  const [typeFilter, setTypeFilter] = useState<TransactionType | ''>('')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [assetId, setAssetId] = useState<number | ''>('')
  const [assetOptions, setAssetOptions] = useState<{ id: number; symbol: string }[]>([])
  const [txSearchInput, setTxSearchInput] = useState('')
  const [txSearch, setTxSearch] = useState('')
  const [, startTxSearchTransition] = useTransition()
  const [page, setPage] = useState(0)
  const [data, setData] = useState<SpringPage<TransactionResponse> | null>(null)
  const [ledgerSummary, setLedgerSummary] = useState<TransactionSummaryResponse | null>(null)
  const [summaryLoading, setSummaryLoading] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [exporting, setExporting] = useState(false)

  const [openAdd, setOpenAdd] = useState(false)
  const [editTx, setEditTx] = useState<TransactionResponse | null>(null)
  const [deleteTx, setDeleteTx] = useState<TransactionResponse | null>(null)

  const [fPortfolioId, setFPortfolioId] = useState<number | ''>('')
  const [fType, setFType] = useState<TransactionType>('BUY')
  const [fSymbol, setFSymbol] = useState('')
  const [fAssetName, setFAssetName] = useState('')
  const [fAssetType, setFAssetType] = useState<(typeof ASSET_TYPES)[number]>('STOCK')
  const [fQty, setFQty] = useState('')
  const [fUnitPrice, setFUnitPrice] = useState('')
  const [fTotalAmount, setFTotalAmount] = useState('')
  const [fFee, setFFee] = useState('')
  const [fDateLocal, setFDateLocal] = useState(() => toDatetimeLocalValue())
  const [fNotes, setFNotes] = useState('')
  const [fSource, setFSource] = useState('Manual')

  const [quotePriceUsd, setQuotePriceUsd] = useState<number | null>(null)
  const [quoteLoading, setQuoteLoading] = useState(false)
  const [quoteError, setQuoteError] = useState<string | null>(null)

  const fetchLiveQuote = useCallback(
    async (sym: string, assetType: (typeof ASSET_TYPES)[number]) => {
      if (!token) return
      setQuoteLoading(true)
      setQuoteError(null)
      try {
        const params = new URLSearchParams()
        params.set('symbol', sym.trim().toUpperCase())
        params.set('assetType', assetType)
        const res = await apiFetch(`/api/v1/market/quote?${params.toString()}`, { token })
        const body = await readJson<MarketQuoteResponse>(res)
        setQuotePriceUsd(body.priceUsd)
      } catch (e) {
        setQuotePriceUsd(null)
        setQuoteError(getErrorMessage(e))
      } finally {
        setQuoteLoading(false)
      }
    },
    [token],
  )

  useEffect(() => {
    if (!openAdd || !token) {
      return
    }
    if (!isMarketPricedTrade(fType, fAssetType)) {
      setQuotePriceUsd(null)
      setQuoteError(null)
      setQuoteLoading(false)
      return
    }
    const sym = fSymbol.trim().toUpperCase()
    if (sym.length < 1) {
      setQuotePriceUsd(null)
      setQuoteError(null)
      setQuoteLoading(false)
      return
    }
    const t = window.setTimeout(() => {
      void fetchLiveQuote(sym, fAssetType)
    }, 400)
    return () => window.clearTimeout(t)
  }, [openAdd, token, fType, fAssetType, fSymbol, fetchLiveQuote])

  useEffect(() => {
    if (!token) {
      setPortfolios([])
      setPortfoliosResolved(false)
      return
    }
    let cancelled = false
    setPortfoliosResolved(false)
    ;(async () => {
      try {
        const res = await apiFetch('/api/v1/portfolios', { token })
        const list = await readJson<PortfolioResponse[]>(res)
        if (!cancelled) setPortfolios(list)
      } catch {
        if (!cancelled) setPortfolios([])
      } finally {
        if (!cancelled) setPortfoliosResolved(true)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [token])

  useEffect(() => {
    const pid = searchParams.get('portfolioId')
    if (!pid || !portfoliosResolved || portfolios.length === 0) {
      return
    }
    const n = Number.parseInt(pid, 10)
    if (Number.isFinite(n) && portfolios.some((p) => p.id === n)) {
      setPortfolioId(n)
    }
  }, [searchParams, portfoliosResolved, portfolios])

  useEffect(() => {
    if (searchParams.get('action') !== 'new') {
      return
    }
    openAddFromNav.current = true
    setSearchParams({}, { replace: true })
  }, [searchParams, setSearchParams])

  useEffect(() => {
    if (!token || portfolios.length === 0) {
      setAssetOptions([])
      return
    }
    let cancelled = false
    ;(async () => {
      const byId = new Map<number, { id: number; symbol: string }>()
      try {
        await Promise.all(
          portfolios.map(async (p) => {
            try {
              const res = await apiFetch(`/api/v1/portfolios/${p.id}/holdings`, { token })
              if (!res.ok) return
              const list = await readJson<HoldingResponse[]>(res)
              for (const h of list) {
                const aid = h.assetId
                const sym = h.symbol?.trim()
                if (aid != null && Number.isFinite(Number(aid)) && sym) {
                  byId.set(Number(aid), { id: Number(aid), symbol: sym.toUpperCase() })
                }
              }
            } catch {
              /* ignore per-portfolio errors */
            }
          }),
        )
      } finally {
        if (!cancelled) {
          setAssetOptions([...byId.values()].sort((a, b) => a.symbol.localeCompare(b.symbol)))
        }
      }
    })()
    return () => {
      cancelled = true
    }
  }, [token, portfolios])

  const buildListParams = useCallback(
    (pageNum: number, size: number) => {
      const params = new URLSearchParams()
      params.set('page', String(pageNum))
      params.set('size', String(size))
      params.set('sort', 'transactionDate,desc')
      if (portfolioId !== '') params.set('portfolioId', String(portfolioId))
      if (typeFilter !== '') params.set('type', typeFilter)
      if (assetId !== '') params.set('assetId', String(assetId))
      const fromIso = dateInputToInstantStartUtc(dateFrom)
      if (fromIso) params.set('from', fromIso)
      const toIso = dateInputToInstantEndUtc(dateTo)
      if (toIso) params.set('to', toIso)
      return params
    },
    [portfolioId, typeFilter, assetId, dateFrom, dateTo],
  )

  const buildSummaryParams = useCallback(() => {
    const params = new URLSearchParams()
    if (portfolioId !== '') params.set('portfolioId', String(portfolioId))
    if (typeFilter !== '') params.set('type', typeFilter)
    if (assetId !== '') params.set('assetId', String(assetId))
    const fromIso = dateInputToInstantStartUtc(dateFrom)
    if (fromIso) params.set('from', fromIso)
    const toIso = dateInputToInstantEndUtc(dateTo)
    if (toIso) params.set('to', toIso)
    return params
  }, [portfolioId, typeFilter, assetId, dateFrom, dateTo])

  const loadTx = useCallback(async () => {
    if (!token) return
    setLoading(true)
    setError(null)
    try {
      const res = await apiFetch(`/api/v1/transactions?${buildListParams(page, PAGE_SIZE).toString()}`, { token })
      const body = await readJson<SpringPage<TransactionResponse>>(res)
      setData(body)
    } catch (e) {
      setError(getErrorMessage(e))
      setData(null)
    } finally {
      setLoading(false)
    }
  }, [token, page, buildListParams])

  useEffect(() => {
    void loadTx()
  }, [loadTx])

  useEffect(() => {
    if (!token) {
      setLedgerSummary(null)
      return
    }
    let cancelled = false
    setSummaryLoading(true)
    ;(async () => {
      try {
        const res = await apiFetch(`/api/v1/transactions/summary?${buildSummaryParams().toString()}`, { token })
        const body = await readJson<TransactionSummaryResponse>(res)
        if (!cancelled) setLedgerSummary(body)
      } catch {
        if (!cancelled) setLedgerSummary(null)
      } finally {
        if (!cancelled) setSummaryLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [token, buildSummaryParams])

  useEffect(() => {
    setPage(0)
  }, [portfolioId, typeFilter, assetId, dateFrom, dateTo])

  const exportCsv = useCallback(async () => {
    if (!token) return
    setExporting(true)
    try {
      const rows: TransactionResponse[] = []
      let p = 0
      let total = Infinity
      while (rows.length < total && p < MAX_EXPORT_PAGES) {
        const res = await apiFetch(`/api/v1/transactions?${buildListParams(p, EXPORT_PAGE_SIZE).toString()}`, {
          token,
        })
        const body = await readJson<SpringPage<TransactionResponse>>(res)
        const chunk = body.content ?? []
        rows.push(...chunk)
        total = body.totalElements ?? 0
        if (chunk.length === 0) break
        p += 1
      }
      if (rows.length === 0) {
        showToast('Nothing to export for current filters', 'error')
        return
      }
      const cols = [
        'id',
        'portfolioId',
        'assetId',
        'assetSymbol',
        'type',
        'quantity',
        'unitPrice',
        'fee',
        'totalAmount',
        'transactionDate',
        'source',
        'notes',
      ] as const
      const header = cols.join(',')
      const lines = [
        header,
        ...rows.map((r) =>
          cols
            .map((c) => {
              const v = r[c as keyof TransactionResponse]
              if (v == null) return ''
              const s = typeof v === 'string' ? v : String(v)
              return csvEscape(s)
            })
            .join(','),
        ),
      ]
      const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `treasurylens-transactions-${new Date().toISOString().slice(0, 10)}.csv`
      a.click()
      URL.revokeObjectURL(url)
      const incomplete = rows.length < total
      showToast(
        incomplete
          ? `Exported ${rows.length} of ${total} row(s). Narrow date or portfolio filters, or raise the in-app export page cap to fetch the rest.`
          : `Exported ${rows.length} row(s)`,
        'success',
      )
    } catch (e) {
      showToast(getErrorMessage(e), 'error')
    } finally {
      setExporting(false)
    }
  }, [token, buildListParams, showToast])

  const pageStats = useMemo(() => {
    const content = data?.content ?? []
    let fees = 0
    let inflows = 0
    let outflows = 0
    let net = 0
    let feeRows = 0
    let largeMoves = 0
    for (const r of content) {
      const amt = toFinite(r.totalAmount)
      const fee = toFinite(r.fee)
      net += amt
      if (amt > 0) inflows += amt
      if (amt < 0) outflows += -amt
      fees += Math.abs(fee)
      if (fee !== 0) feeRows += 1
      if (Math.abs(amt) >= LARGE_TX_USD) largeMoves += 1
    }
    return { fees, pageCount: content.length, inflows, outflows, net, feeRows, largeMoves }
  }, [data])

  const filteredRows = useMemo(() => {
    const content = data?.content ?? []
    const q = txSearch.trim().toLowerCase()
    if (!q) return content
    return content.filter((r) => rowMatchesSearch(r, q))
  }, [data, txSearch])

  const totalPg = data != null && data.totalPages > 0 ? data.totalPages : 0
  const canPrev = page > 0
  const canNext = totalPg > 0 && page < totalPg - 1

  function resetForm() {
    setFPortfolioId('')
    setFType('BUY')
    setFSymbol('')
    setFAssetName('')
    setFAssetType('STOCK')
    setFQty('')
    setFUnitPrice('')
    setFTotalAmount('')
    setFFee('')
    setFDateLocal(toDatetimeLocalValue())
    setFNotes('')
    setFSource('Manual')
    setQuotePriceUsd(null)
    setQuoteError(null)
    setQuoteLoading(false)
  }

  function openAddModal() {
    resetForm()
    const pid: number | '' =
      typeof portfolioId === 'number' ? portfolioId : (portfolios[0]?.id ?? '')
    setFPortfolioId(pid)
    setOpenAdd(true)
  }

  useEffect(() => {
    if (!openAddFromNav.current || !portfoliosResolved) {
      return
    }
    openAddFromNav.current = false
    if (portfolios.length === 0) {
      showToast('Create a portfolio in Portfolios before adding transactions.', 'error')
      return
    }
    openAddModal()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one-shot deep link after portfolio list loads
  }, [portfoliosResolved, portfolios])

  function openEditModal(tx: TransactionResponse) {
    setEditTx(tx)
    setFPortfolioId(tx.portfolioId)
    setFType(tx.type)
    setFSymbol(tx.assetSymbol)
    setFAssetName(tx.assetName ?? '')
    {
      const at = tx.assetType
      if (at === 'STOCK' || at === 'CRYPTO' || at === 'CASH' || at === 'OTHER') {
        setFAssetType(at)
      } else {
        setFAssetType('STOCK')
      }
    }
    setFQty(tx.quantity != null ? String(tx.quantity) : '')
    setFUnitPrice(tx.unitPrice != null ? String(tx.unitPrice) : '')
    setFTotalAmount(tx.totalAmount != null ? String(tx.totalAmount) : '')
    setFFee(tx.fee != null ? String(tx.fee) : '')
    setFDateLocal(toDatetimeLocalValue(new Date(tx.transactionDate)))
    setFNotes(tx.notes ?? '')
    setFSource(tx.source ?? 'Manual')
  }

  function buildPayload(): Record<string, unknown> | null {
    const pid = fPortfolioId === '' ? NaN : Number(fPortfolioId)
    if (!Number.isFinite(pid)) {
      showToast('Choose a portfolio.', 'error')
      return null
    }
    const qty = Number.parseFloat(fQty)
    if (!Number.isFinite(qty)) {
      showToast('Quantity is required.', 'error')
      return null
    }
    const fee = fFee.trim() ? Number.parseFloat(fFee) : null
    const sym = fSymbol.trim().toUpperCase()
    if (!sym) {
      showToast('Asset symbol is required.', 'error')
      return null
    }

    const marketPriced = isMarketPricedTrade(fType, fAssetType)
    const isCreate = editTx == null

    if (marketPriced && isCreate) {
      const json: Record<string, unknown> = {
        portfolioId: pid,
        type: fType,
        quantity: qty,
        transactionDate: fromDatetimeLocalToIso(fDateLocal),
        symbol: sym,
        assetType: fAssetType,
      }
      if (fAssetName.trim()) json.assetName = fAssetName.trim()
      if (fee != null && Number.isFinite(fee)) json.fee = fee
      if (fNotes.trim()) json.notes = fNotes.trim()
      if (fSource.trim()) json.source = fSource.trim()
      return json
    }

    if (marketPriced && !isCreate) {
      const unit = fUnitPrice.trim() ? Number.parseFloat(fUnitPrice) : null
      if (unit == null || !Number.isFinite(unit)) {
        showToast('Missing unit price on this row.', 'error')
        return null
      }
      const json: Record<string, unknown> = {
        portfolioId: pid,
        type: fType,
        quantity: qty,
        transactionDate: fromDatetimeLocalToIso(fDateLocal),
        symbol: sym,
        assetType: fAssetType,
        unitPrice: unit,
      }
      if (fAssetName.trim()) json.assetName = fAssetName.trim()
      if (fee != null && Number.isFinite(fee)) json.fee = fee
      if (fNotes.trim()) json.notes = fNotes.trim()
      if (fSource.trim()) json.source = fSource.trim()
      return json
    }

    const unit = fUnitPrice.trim() ? Number.parseFloat(fUnitPrice) : null
    const total = fTotalAmount.trim() ? Number.parseFloat(fTotalAmount) : null
    if ((unit == null || !Number.isFinite(unit)) && (total == null || !Number.isFinite(total))) {
      showToast('Provide unit price or total amount (API derives the other).', 'error')
      return null
    }

    const json: Record<string, unknown> = {
      portfolioId: pid,
      type: fType,
      quantity: qty,
      transactionDate: fromDatetimeLocalToIso(fDateLocal),
      symbol: sym,
      assetType: fAssetType,
    }
    if (fAssetName.trim()) json.assetName = fAssetName.trim()
    if (unit != null && Number.isFinite(unit)) json.unitPrice = unit
    if (total != null && Number.isFinite(total)) json.totalAmount = total
    if (fee != null && Number.isFinite(fee)) json.fee = fee
    if (fNotes.trim()) json.notes = fNotes.trim()
    if (fSource.trim()) json.source = fSource.trim()
    return json
  }

  async function submitCreateTx() {
    if (!token) return
    const json = buildPayload()
    if (!json) return
    setSaving(true)
    try {
      const res = await apiFetch('/api/v1/transactions', { method: 'POST', token, json })
      await readJson<TransactionResponse>(res)
      showToast('Transaction created')
      setOpenAdd(false)
      await loadTx()
    } catch (e) {
      showToast(getErrorMessage(e), 'error')
    } finally {
      setSaving(false)
    }
  }

  async function submitEditTx() {
    if (!token || !editTx) return
    const json = buildPayload()
    if (!json) return
    setSaving(true)
    try {
      const res = await apiFetch(`/api/v1/transactions/${editTx.id}`, { method: 'PUT', token, json })
      await readJson<TransactionResponse>(res)
      showToast('Transaction updated')
      setEditTx(null)
      await loadTx()
    } catch (e) {
      showToast(getErrorMessage(e), 'error')
    } finally {
      setSaving(false)
    }
  }

  async function confirmDeleteTx() {
    if (!token || !deleteTx) return
    setSaving(true)
    try {
      const res = await apiFetch(`/api/v1/transactions/${deleteTx.id}`, { method: 'DELETE', token })
      await readVoid(res)
      showToast('Transaction deleted')
      setDeleteTx(null)
      await loadTx()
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

  const isMarketPriced = isMarketPricedTrade(fType, fAssetType)
  const showMarketQuoteCreate = openAdd && isMarketPriced
  const showMarketQuoteEdit = editTx != null && isMarketPriced
  const qtyPreview = Number.parseFloat(fQty)
  const feePreview = fFee.trim() ? Number.parseFloat(fFee) : 0
  const estimatedLineTotal =
    showMarketQuoteCreate && quotePriceUsd != null && Number.isFinite(qtyPreview)
      ? qtyPreview * quotePriceUsd + (Number.isFinite(feePreview) ? feePreview : 0)
      : null

  const formModalBody = (
    <div className="tl-modal__stack">
      {field(
        'Portfolio',
        <select
          className="tl-input"
          value={fPortfolioId === '' ? '' : String(fPortfolioId)}
          onChange={(e) => {
            const v = e.target.value
            setFPortfolioId(v === '' ? '' : Number.parseInt(v, 10))
          }}
        >
          {portfolios.length === 0 ? (
            <option value="">No portfolios — create one first</option>
          ) : (
            portfolios.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))
          )}
        </select>,
      )}
      {field(
        'Type',
        <select className="tl-input" value={fType} onChange={(e) => setFType(e.target.value as TransactionType)}>
          {TX_TYPES.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>,
      )}
      {field(
        'Symbol',
        <input className="tl-input" value={fSymbol} onChange={(e) => setFSymbol(e.target.value)} placeholder="AAPL" />,
      )}
      {field(
        'Asset name (optional)',
        <input className="tl-input" value={fAssetName} onChange={(e) => setFAssetName(e.target.value)} />,
      )}
      {field(
        'Asset type',
        <select className="tl-input" value={fAssetType} onChange={(e) => setFAssetType(e.target.value as (typeof ASSET_TYPES)[number])}>
          {ASSET_TYPES.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>,
      )}
      {field(
        'Quantity',
        <input className="tl-input" type="number" step="any" value={fQty} onChange={(e) => setFQty(e.target.value)} />,
      )}
      {showMarketQuoteCreate
        ? field(
            'Market price (USD)',
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <span className="tl-num" style={{ fontWeight: 600, fontSize: '1.05rem' }}>
                  {quoteLoading ? 'Loading…' : quotePriceUsd != null ? formatUsd(quotePriceUsd) : '—'}
                </span>
                <Button
                  variant="ghost"
                  size="sm"
                  type="button"
                  disabled={quoteLoading || !fSymbol.trim()}
                  title="Refresh quote"
                  onClick={() => {
                    const s = fSymbol.trim().toUpperCase()
                    if (s) void fetchLiveQuote(s, fAssetType)
                  }}
                >
                  <RefreshCw size={16} />
                  Refresh
                </Button>
              </div>
              {quoteError ? (
                <p className="tl-micro" style={{ margin: 0, color: 'var(--tl-danger)' }}>
                  {quoteError}
                </p>
              ) : (
                <p className="tl-micro" style={{ margin: 0, color: 'var(--tl-text-muted)' }}>
                  Buys and sells fill at the latest market price. The server sets the price when you save.
                </p>
              )}
              {estimatedLineTotal != null && Number.isFinite(estimatedLineTotal) ? (
                <p className="tl-micro" style={{ margin: 0 }}>
                  Estimated line total (qty × price + fee):{' '}
                  <span className="tl-num" style={{ fontWeight: 600 }}>
                    {formatUsd(estimatedLineTotal)}
                  </span>
                </p>
              ) : null}
            </div>,
          )
        : null}
      {showMarketQuoteEdit
        ? field(
            'Unit price (recorded)',
            <div>
              <span className="tl-num" style={{ fontWeight: 600 }}>
                {formatUsd(fUnitPrice ? Number.parseFloat(fUnitPrice) : null)}
              </span>
              <p className="tl-micro" style={{ margin: '6px 0 0', color: 'var(--tl-text-muted)' }}>
                Historical fill price. New trades use live market price when you add them.
              </p>
            </div>,
          )
        : null}
      {!showMarketQuoteCreate && !showMarketQuoteEdit
        ? field(
            'Unit price (or leave blank if using total)',
            <input
              className="tl-input"
              type="number"
              step="any"
              value={fUnitPrice}
              onChange={(e) => setFUnitPrice(e.target.value)}
            />,
          )
        : null}
      {!showMarketQuoteCreate && !showMarketQuoteEdit
        ? field(
            'Total amount (optional if unit price set)',
            <input
              className="tl-input"
              type="number"
              step="any"
              value={fTotalAmount}
              onChange={(e) => setFTotalAmount(e.target.value)}
            />,
          )
        : null}
      {field(
        'Fee (optional)',
        <input className="tl-input" type="number" step="any" value={fFee} onChange={(e) => setFFee(e.target.value)} />,
      )}
      {field(
        'Date & time',
        <input className="tl-input" type="datetime-local" value={fDateLocal} onChange={(e) => setFDateLocal(e.target.value)} />,
      )}
      {field(
        'Notes',
        <textarea className="tl-input" style={{ minHeight: 64, resize: 'vertical' }} value={fNotes} onChange={(e) => setFNotes(e.target.value)} maxLength={4000} />,
      )}
      {field(
        'Source',
        <input className="tl-input" value={fSource} onChange={(e) => setFSource(e.target.value)} maxLength={64} />,
      )}
    </div>
  )

  return (
    <div className="tl-page tl-animate-in">
      <header className="tl-page-header">
        <div>
          <h1 className="tl-page-title">Transactions</h1>
          <p className="tl-page-subtitle">
            Ledger with create, edit, and delete wired to the TreasuryLens API.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <Button variant="secondary" size="sm" type="button" disabled title="Coming soon">
            <Upload size={16} />
            Import
          </Button>
          <Button
            variant="secondary"
            size="sm"
            type="button"
            disabled={exporting || !token}
            title="Download all rows matching current API filters (paginated server-side)."
            onClick={() => void exportCsv()}
          >
            <Download size={16} />
            {exporting ? 'Exporting…' : 'Export CSV'}
          </Button>
          <Button size="sm" type="button" onClick={openAddModal} disabled={portfolios.length === 0}>
            <Plus size={16} />
            Add transaction
          </Button>
        </div>
      </header>

      {!loading && portfolios.length === 0 ? (
        <Card style={{ marginBottom: '1.25rem' }}>
          <EmptyState
            icon={Wallet}
            title="Create a portfolio first"
            description="Transactions are posted to a book. Add a portfolio, then record buys, sells, and transfers here."
            action={
              <Link
                to="/app/portfolios?action=new-portfolio"
                className="tl-btn tl-btn--primary tl-btn--sm"
                style={{ textDecoration: 'none' }}
              >
                New portfolio
              </Link>
            }
          />
        </Card>
      ) : null}

      <div className="tl-filter-toolbar">
        <Select
          label="Portfolio"
          aria-label="Portfolio filter"
          value={portfolioId === '' ? '' : String(portfolioId)}
          onChange={(e) => {
            const v = e.target.value
            setPortfolioId(v === '' ? '' : Number.parseInt(v, 10))
          }}
          options={[
            { value: '', label: 'All portfolios' },
            ...portfolios.map((p) => ({ value: String(p.id), label: p.name })),
          ]}
          style={{ minWidth: 200, margin: 0 }}
        />
        <div className="tl-filter-toolbar__grow tl-field" style={{ margin: 0 }}>
          <span className="tl-field__label">Search this page</span>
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
              placeholder="Symbol, name, notes, source…"
              value={txSearchInput}
              onChange={(e) => {
                const v = e.target.value
                setTxSearchInput(v)
                startTxSearchTransition(() => setTxSearch(v))
              }}
              aria-label="Filter transactions on this page"
            />
          </div>
        </div>
        <span style={{ alignSelf: 'center' }}>
          <Badge tone="neutral">{data != null ? `${data.totalElements} matching API` : '—'}</Badge>
        </span>
      </div>

      <div className="tl-filter-toolbar" style={{ marginBottom: '0.75rem' }}>
        <DateRangeFields
          fromLabel="From (UTC date)"
          toLabel="To (UTC date)"
          fromValue={dateFrom}
          toValue={dateTo}
          onFromChange={setDateFrom}
          onToChange={setDateTo}
        />
        <Select
          label="Asset"
          aria-label="Filter by asset"
          value={assetId === '' ? '' : String(assetId)}
          onChange={(e) => {
            const v = e.target.value
            setAssetId(v === '' ? '' : Number.parseInt(v, 10))
          }}
          options={[
            { value: '', label: 'All assets' },
            ...assetOptions.map((a) => ({ value: String(a.id), label: a.symbol })),
          ]}
          style={{ minWidth: 200, margin: 0 }}
        />
        <div style={{ alignSelf: 'flex-end' }}>
          <Button
            variant="ghost"
            size="sm"
            type="button"
            disabled={!dateFrom && !dateTo && assetId === ''}
            onClick={() => {
              setDateFrom('')
              setDateTo('')
              setAssetId('')
            }}
          >
            Clear date &amp; asset
          </Button>
        </div>
      </div>

      <div className="tl-chip-row" style={{ marginBottom: '1rem' }}>
        <span className="tl-micro" style={{ marginRight: 4, alignSelf: 'center' }}>
          Type
        </span>
        <button
          type="button"
          className={`tl-chip ${typeFilter === '' ? 'tl-chip--active' : ''}`.trim()}
          onClick={() => setTypeFilter('')}
        >
          All
        </button>
        {TX_TYPES.map((t) => (
          <button
            key={t}
            type="button"
            className={`tl-chip ${typeFilter === t ? 'tl-chip--active' : ''}`.trim()}
            onClick={() => setTypeFilter(t)}
          >
            {t}
          </button>
        ))}
      </div>

      {error ? (
        <p className="tl-micro" style={{ color: 'var(--tl-danger)', marginBottom: '1rem' }}>
          {error}
        </p>
      ) : null}

      <div className="tl-grid-split">
        <div style={{ minWidth: 0 }}>
          {loading ? (
            <div role="status" aria-busy="true" aria-label="Loading transactions">
              <Card>
                <TableSkeleton columns={10} rows={10} />
              </Card>
            </div>
          ) : !data ? (
            <Card>
              <EmptyState
                compact
                inCard
                icon={Inbox}
                title="Couldn’t load transactions"
                description={error ?? 'Check that the API is running, then refresh the page.'}
              />
            </Card>
          ) : !data.content.length ? (
            <Card>
              {data.totalElements === 0 ? (
                <EmptyState
                  icon={Inbox}
                  title="No transactions yet"
                  description="Record buys, sells, deposits, and fees to build your ledger. Filter by portfolio or type once data exists."
                  action={
                    <Button size="sm" type="button" onClick={openAddModal} disabled={portfolios.length === 0}>
                      <Plus size={16} />
                      Add transaction
                    </Button>
                  }
                />
              ) : (
                <EmptyState
                  compact
                  inCard
                  icon={Inbox}
                  title="No rows on this page"
                  description="Try another page, portfolio filter, or transaction type. Totals in the summary still reflect API filters only."
                />
              )}
            </Card>
          ) : (
            <Card>
              {txSearchInput.trim() && filteredRows.length === 0 ? (
                <p className="tl-body" style={{ fontSize: '0.875rem', margin: 0 }}>
                  No rows on this page match <strong>“{txSearchInput.trim()}”</strong>. Clear search or change page.
                </p>
              ) : (
                <>
                  {txSearchInput.trim() && filteredRows.length !== data.content.length ? (
                    <p className="tl-micro" style={{ marginTop: 0, marginBottom: 12 }}>
                      Showing <strong>{filteredRows.length}</strong> of {data.content.length} on this page (search
                      only).
                    </p>
                  ) : null}
                  <div
                    className="tl-table-wrap tl-table-wrap--wide tl-table-wrap--stack-cards"
                    style={{ border: 'none', background: 'transparent' }}
                  >
                    <table className="tl-table">
                      <thead>
                        <tr>
                          <th scope="col">Date</th>
                          <th scope="col">Type</th>
                          <th scope="col">Asset</th>
                          <th scope="col">Qty</th>
                          <th scope="col">Unit price</th>
                          <th scope="col">Fee</th>
                          <th scope="col">Amount</th>
                          <th scope="col">Source</th>
                          <th scope="col">Notes</th>
                          <th scope="col">Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredRows.map((r) => (
                          <tr key={r.id}>
                            <ResponsiveTableCell className="tl-num" label="Date">
                              {formatInstant(r.transactionDate)}
                            </ResponsiveTableCell>
                            <ResponsiveTableCell label="Type">
                              <Badge tone={typeTone(r.type)}>{r.type}</Badge>
                            </ResponsiveTableCell>
                            <ResponsiveTableCell label="Asset">
                              <Link
                                to={`/app/asset/${encodeURIComponent(r.assetSymbol ?? '')}`}
                                style={{ fontWeight: 600, color: 'var(--tl-text-primary)' }}
                              >
                                {r.assetSymbol ?? '—'}
                              </Link>
                              <div className="tl-micro">{r.assetName}</div>
                            </ResponsiveTableCell>
                            <ResponsiveTableCell className="tl-num" label="Qty">
                              {formatQty(r.quantity)}
                            </ResponsiveTableCell>
                            <ResponsiveTableCell className="tl-num" label="Unit price">
                              {formatUsd(r.unitPrice)}
                            </ResponsiveTableCell>
                            <ResponsiveTableCell className="tl-num" label="Fee">
                              {formatUsd(r.fee)}
                            </ResponsiveTableCell>
                            <ResponsiveTableCell className="tl-num" label="Amount">
                              {formatUsd(r.totalAmount)}
                            </ResponsiveTableCell>
                            <ResponsiveTableCell label="Source">{r.source ?? '—'}</ResponsiveTableCell>
                            <ResponsiveTableCell className="tl-micro" label="Notes">
                              {r.notes ?? '—'}
                            </ResponsiveTableCell>
                            <ResponsiveTableCell label="Actions">
                              <div style={{ display: 'flex', gap: 4 }}>
                                <Button variant="ghost" size="sm" type="button" onClick={() => openEditModal(r)}>
                                  <Pencil size={14} />
                                </Button>
                                <Button variant="ghost" size="sm" type="button" onClick={() => setDeleteTx(r)}>
                                  <Trash2 size={14} />
                                </Button>
                              </div>
                            </ResponsiveTableCell>
                          </tr>
                        ))}
                      </tbody>
                    </table>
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
                      {data.totalElements === 0
                        ? 'No results'
                        : `Page ${page + 1} of ${totalPg || 1} · ${pageStats.pageCount} row(s) on this page`}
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
              )}
            </Card>
          )}
        </div>

        {loading ? (
          <LedgerSummarySkeleton />
        ) : (
        <Card>
          <h2 className="tl-section-title">Ledger summary</h2>
          <p className="tl-micro" style={{ marginTop: 0, marginBottom: 12 }}>
            <strong>Filter totals</strong> aggregate every row matching portfolio, type, asset, and UTC date range (
            {summaryLoading ? 'loading…' : ledgerSummary ? `${ledgerSummary.rowCount} row(s)` : 'unavailable'}).{' '}
            <strong>This page</strong> shows up to {PAGE_SIZE} rows; in-page search only hides rows client-side.
          </p>
          <ul
            style={{
              listStyle: 'none',
              padding: 0,
              margin: 0,
              fontSize: '0.875rem',
              color: 'var(--tl-text-secondary)',
            }}
          >
            <li style={{ display: 'flex', justifyContent: 'space-between', padding: '0.45rem 0', borderBottom: '1px solid var(--tl-border)' }}>
              <span>Rows (filters)</span>
              <span className="tl-num" style={{ color: 'var(--tl-text-primary)', fontWeight: 600 }}>
                {ledgerSummary?.rowCount ?? '—'}
              </span>
            </li>
            <li style={{ display: 'flex', justifyContent: 'space-between', padding: '0.45rem 0', borderBottom: '1px solid var(--tl-border)' }}>
              <span>Positive amounts</span>
              <span className="tl-num tl-gain">
                {ledgerSummary != null ? formatUsd(ledgerSummary.inflows) : '—'}
              </span>
            </li>
            <li style={{ display: 'flex', justifyContent: 'space-between', padding: '0.45rem 0', borderBottom: '1px solid var(--tl-border)' }}>
              <span>Negative amounts</span>
              <span className="tl-num tl-loss">
                {ledgerSummary != null ? formatUsd(-ledgerSummary.outflows) : '—'}
              </span>
            </li>
            <li style={{ display: 'flex', justifyContent: 'space-between', padding: '0.45rem 0', borderBottom: '1px solid var(--tl-border)' }}>
              <span>Net (filters)</span>
              <span
                className={`tl-num ${
                  ledgerSummary == null
                    ? ''
                    : ledgerSummary.inflows - ledgerSummary.outflows >= 0
                      ? 'tl-gain'
                      : 'tl-loss'
                }`}
                style={{ fontWeight: 600 }}
              >
                {ledgerSummary != null
                  ? formatUsd(ledgerSummary.inflows - ledgerSummary.outflows)
                  : '—'}
              </span>
            </li>
            <li style={{ display: 'flex', justifyContent: 'space-between', padding: '0.45rem 0', borderBottom: '1px solid var(--tl-border)' }}>
              <span>|Fees| (filters)</span>
              <span className="tl-num">
                {ledgerSummary != null ? formatUsd(ledgerSummary.feesTotal) : '—'}
              </span>
            </li>
            <li style={{ display: 'flex', justifyContent: 'space-between', padding: '0.45rem 0', borderBottom: '1px solid var(--tl-border)' }}>
              <span>Rows with fee</span>
              <span className="tl-num">{ledgerSummary?.rowsWithFee ?? '—'}</span>
            </li>
            <li style={{ display: 'flex', justifyContent: 'space-between', padding: '0.45rem 0', borderBottom: '1px solid var(--tl-border)' }}>
              <span>Large moves (≥{LARGE_TX_USD.toLocaleString()} USD)</span>
              <span className="tl-num">{ledgerSummary?.largeNotionalCount ?? '—'}</span>
            </li>
            <li style={{ display: 'flex', justifyContent: 'space-between', padding: '0.45rem 0', borderBottom: '1px solid var(--tl-border)' }}>
              <span>Rows on this page</span>
              <span className="tl-num">{pageStats.pageCount}</span>
            </li>
            <li style={{ display: 'flex', justifyContent: 'space-between', padding: '0.45rem 0' }}>
              <span>Total matching (paginated)</span>
              <span className="tl-num" style={{ fontWeight: 600, color: 'var(--tl-text-primary)' }}>
                {data?.totalElements ?? '—'}
              </span>
            </li>
          </ul>
        </Card>
        )}
      </div>

      <Modal
        open={openAdd}
        title="Add transaction"
        onClose={() => !saving && setOpenAdd(false)}
        footer={
          <>
            <Button variant="secondary" type="button" disabled={saving} onClick={() => setOpenAdd(false)}>
              Cancel
            </Button>
            <Button type="button" disabled={saving} onClick={() => void submitCreateTx()}>
              {saving ? 'Saving…' : 'Create'}
            </Button>
          </>
        }
      >
        {formModalBody}
      </Modal>

      <Modal
        open={editTx != null}
        title="Edit transaction"
        onClose={() => !saving && setEditTx(null)}
        footer={
          <>
            <Button variant="secondary" type="button" disabled={saving} onClick={() => setEditTx(null)}>
              Cancel
            </Button>
            <Button type="button" disabled={saving} onClick={() => void submitEditTx()}>
              {saving ? 'Saving…' : 'Save'}
            </Button>
          </>
        }
      >
        {formModalBody}
      </Modal>

      <Modal
        open={deleteTx != null}
        title="Delete transaction?"
        tone="danger"
        onClose={() => !saving && setDeleteTx(null)}
        footer={
          <>
            <Button variant="secondary" type="button" disabled={saving} onClick={() => setDeleteTx(null)}>
              Cancel
            </Button>
            <Button variant="destructive" type="button" disabled={saving} onClick={() => void confirmDeleteTx()}>
              {saving ? 'Deleting…' : 'Delete'}
            </Button>
          </>
        }
      >
        <p className="tl-body" style={{ fontSize: '0.875rem', margin: 0 }}>
          Permanently remove this ledger row
          {deleteTx ? ` (${deleteTx.type} · ${deleteTx.assetSymbol})` : ''}? This cannot be undone.
        </p>
      </Modal>
    </div>
  )
}
