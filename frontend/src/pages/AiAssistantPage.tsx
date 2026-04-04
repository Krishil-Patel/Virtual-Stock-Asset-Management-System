import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Send } from 'lucide-react'
import type {
  AlertEventResponse,
  AiQueryHistoryDetailResponse,
  AiQueryHistoryItemResponse,
  AiTextResponse,
  DashboardSummaryResponse,
  PortfolioResponse,
  ReportResponse,
  SpringPage,
} from '@/api/types'
import { useAuth } from '@/auth/AuthContext'
import { AiRichText } from '@/components/ui/AiRichText'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { DateRangeFields } from '@/components/ui/DateRangeFields'
import { PageHeader } from '@/components/ui/PageHeader'
import { useToast } from '@/context/ToastContext'
import { formatInstant, formatUsd } from '@/lib/format'
import { apiFetch, getErrorMessage, readJson } from '@/lib/http'
import './AiAssistantPage.css'

const PROMPTS = [
  'What changed today?',
  'Explain my top risks',
  'Summarize weekly activity',
  'Show biggest losers',
  'Explain alert severity',
]

type AiContextSnapshot = {
  portfolioLine: string
  portfolioCount: number
  totalMarketValueLabel: string | null
  holdingCount: number | null
  openAlerts: number | null
  reportsTotal: number | null
}

type OpenAlertLine = {
  id: number
  title: string
  symbol: string
  severity: string
}

export function AiAssistantPage() {
  const { token } = useAuth()
  const { showToast } = useToast()
  const [searchParams, setSearchParams] = useSearchParams()
  const promptInputRef = useRef<HTMLInputElement>(null)
  const [prompt, setPrompt] = useState('')
  const [lastSubmittedPrompt, setLastSubmittedPrompt] = useState('')
  const [sending, setSending] = useState(false)
  const [loadingHistory, setLoadingHistory] = useState(true)
  const [history, setHistory] = useState<AiQueryHistoryItemResponse[]>([])
  const [selectedHistoryId, setSelectedHistoryId] = useState<number | null>(null)
  const [response, setResponse] = useState<AiTextResponse | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [historyDetail, setHistoryDetail] = useState<AiQueryHistoryDetailResponse | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [contextSnap, setContextSnap] = useState<AiContextSnapshot | null>(null)
  const [contextLoading, setContextLoading] = useState(false)
  const [openAlertLines, setOpenAlertLines] = useState<OpenAlertLine[]>([])
  const [ctxRangeFrom, setCtxRangeFrom] = useState('')
  const [ctxRangeTo, setCtxRangeTo] = useState('')
  const [disclaimerPinned, setDisclaimerPinned] = useState<{ historyId: number; text: string } | null>(
    null,
  )

  const selectedHistory = useMemo(
    () => history.find((h) => h.id === selectedHistoryId) ?? null,
    [history, selectedHistoryId],
  )

  const loadHistory = useCallback(async (): Promise<AiQueryHistoryItemResponse[]> => {
    if (!token) return []
    setLoadingHistory(true)
    setError(null)
    try {
      const res = await apiFetch('/api/v1/ai/query-history?page=0&size=20', { token })
      const body = await readJson<SpringPage<AiQueryHistoryItemResponse>>(res)
      const items = body.content ?? []
      setHistory(items)
      return items
    } catch (e) {
      setError(getErrorMessage(e))
      setHistory([])
      return []
    } finally {
      setLoadingHistory(false)
    }
  }, [token])

  useEffect(() => {
    void loadHistory().then((items) => {
      setSelectedHistoryId((prev) => prev ?? items[0]?.id ?? null)
    })
  }, [loadHistory])

  const promptFromUrl = searchParams.get('prompt')
  useEffect(() => {
    const q = promptFromUrl?.trim()
    if (!q) return
    setPrompt(q)
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        next.delete('prompt')
        return next
      },
      { replace: true },
    )
    requestAnimationFrame(() => {
      promptInputRef.current?.focus()
    })
  }, [promptFromUrl, setSearchParams])

  useEffect(() => {
    if (!token || selectedHistoryId == null) {
      setHistoryDetail(null)
      setDetailLoading(false)
      return
    }
    setHistoryDetail(null)
    let cancelled = false
    setDetailLoading(true)
    ;(async () => {
      try {
        const res = await apiFetch(`/api/v1/ai/query-history/${selectedHistoryId}`, { token })
        const body = await readJson<AiQueryHistoryDetailResponse>(res)
        if (!cancelled) setHistoryDetail(body)
      } catch {
        if (!cancelled) setHistoryDetail(null)
      } finally {
        if (!cancelled) setDetailLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [token, selectedHistoryId])

  useEffect(() => {
    if (!token) {
      setContextSnap(null)
      setContextLoading(false)
      return
    }
    let cancelled = false
    setContextLoading(true)
    ;(async () => {
      try {
        const [dashRes, pfRes, alRes, repRes] = await Promise.all([
          apiFetch('/api/v1/dashboard/summary', { token }),
          apiFetch('/api/v1/portfolios', { token }),
          apiFetch('/api/v1/alerts?status=OPEN&page=0&size=5&sort=triggeredAt,desc', { token }),
          apiFetch('/api/v1/reports?page=0&size=1', { token }),
        ])
        const dash = await readJson<DashboardSummaryResponse>(dashRes)
        const pfs = await readJson<PortfolioResponse[]>(pfRes)
        const al = await readJson<SpringPage<AlertEventResponse>>(alRes)
        const rep = await readJson<SpringPage<ReportResponse>>(repRes)
        if (cancelled) return
        const head = pfs.slice(0, 3).map((p) => p.name)
        const portfolioLine =
          pfs.length === 0
            ? 'No portfolios yet'
            : head.join(', ') + (pfs.length > 3 ? ` · +${pfs.length - 3} more` : '')
        const lines: OpenAlertLine[] = (al.content ?? []).map((ev) => ({
          id: ev.id,
          title: ev.title,
          symbol: ev.assetSymbol,
          severity: ev.severity,
        }))
        setOpenAlertLines(lines)
        setContextSnap({
          portfolioLine,
          portfolioCount: pfs.length,
          totalMarketValueLabel:
            dash.totalMarketValue != null ? formatUsd(dash.totalMarketValue) : null,
          holdingCount: dash.holdingCount,
          openAlerts: typeof al.totalElements === 'number' ? al.totalElements : null,
          reportsTotal: typeof rep.totalElements === 'number' ? rep.totalElements : null,
        })
      } catch {
        if (!cancelled) {
          setContextSnap(null)
          setOpenAlertLines([])
        }
      } finally {
        if (!cancelled) setContextLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [token])

  const displayText = useMemo(() => {
    if (sending) return ''
    if (
      historyDetail &&
      historyDetail.id === selectedHistoryId &&
      historyDetail.responseText?.trim()
    ) {
      return historyDetail.responseText
    }
    if (response?.text?.trim()) return response.text
    return selectedHistory?.responsePreview?.trim() ?? ''
  }, [sending, historyDetail, selectedHistoryId, response, selectedHistory])

  const activeUserPrompt = useMemo(() => {
    if (historyDetail && historyDetail.id === selectedHistoryId && historyDetail.userPrompt?.trim()) {
      return historyDetail.userPrompt.trim()
    }
    if (selectedHistory?.userPrompt?.trim()) return selectedHistory.userPrompt.trim()
    return lastSubmittedPrompt.trim()
  }, [historyDetail, selectedHistoryId, selectedHistory, lastSubmittedPrompt])

  const aiMetaLine = useMemo(() => {
    if (historyDetail && selectedHistoryId === historyDetail.id) {
      return [historyDetail.modelName, historyDetail.queryType].filter(Boolean).join(' · ')
    }
    if (response?.model || response?.queryType) {
      return [response.model, response.queryType].filter(Boolean).join(' · ')
    }
    return selectedHistory?.modelName && selectedHistory?.queryType
      ? `${selectedHistory.modelName} · ${selectedHistory.queryType}`
      : selectedHistory?.queryType ?? ''
  }, [historyDetail, selectedHistoryId, response, selectedHistory])

  function selectHistory(id: number) {
    setResponse(null)
    setSelectedHistoryId(id)
  }

  const contextBundleJson = useMemo(() => {
    const range =
      ctxRangeFrom.trim() || ctxRangeTo.trim()
        ? { from: ctxRangeFrom.trim() || null, to: ctxRangeTo.trim() || null }
        : null
    return JSON.stringify(
      {
        note: 'Client-side snapshot for transparency; the server may merge additional ledger and price fields into the model request.',
        portfolios: contextSnap
          ? {
              count: contextSnap.portfolioCount,
              namesSample: contextSnap.portfolioLine,
            }
          : null,
        book: contextSnap
          ? {
              totalMarketValueUsdLabel: contextSnap.totalMarketValueLabel,
              holdingCount: contextSnap.holdingCount,
            }
          : null,
        openAlertsCount: contextSnap?.openAlerts ?? null,
        openAlertSamples: openAlertLines.map((a) => ({
          id: a.id,
          title: a.title,
          symbol: a.symbol,
          severity: a.severity,
        })),
        reportsCount: contextSnap?.reportsTotal ?? null,
        contextEmphasisDateRange: range,
      },
      null,
      2,
    )
  }, [contextSnap, ctxRangeFrom, ctxRangeTo, openAlertLines])

  async function handleSend(message?: string) {
    if (!token) return
    const text = (message ?? prompt).trim()
    if (!text) {
      showToast('Please enter a prompt', 'error')
      return
    }
    setSending(true)
    setError(null)
    try {
      setLastSubmittedPrompt(text)
      const res = await apiFetch('/api/v1/ai/copilot/query', {
        method: 'POST',
        token,
        json: { prompt: text },
      })
      const body = await readJson<AiTextResponse>(res)
      setResponse(body)
      if (!message) setPrompt('')
      const items = await loadHistory()
      if (items[0]) {
        setSelectedHistoryId(items[0].id)
        const d = body.disclaimer?.trim()
        setDisclaimerPinned(d ? { historyId: items[0].id, text: d } : null)
      } else {
        setDisclaimerPinned(null)
      }
      showToast('AI response ready', 'success')
    } catch (e) {
      setError(getErrorMessage(e))
      showToast(getErrorMessage(e), 'error')
    } finally {
      setSending(false)
    }
  }

  async function copySummary() {
    const t = displayText.trim()
    if (!t) {
      showToast('Nothing to copy yet', 'error')
      return
    }
    try {
      await navigator.clipboard.writeText(t)
      showToast('Summary copied to clipboard', 'success')
    } catch {
      showToast('Could not copy — check browser permissions', 'error')
    }
  }

  function exportNote() {
    const body = displayText.trim()
    if (!body) {
      showToast('Nothing to export yet', 'error')
      return
    }
    const q = activeUserPrompt || '(no prompt recorded)'
    const header = `TreasuryLens AI\nExported: ${new Date().toISOString()}\nPrompt:\n${q}\n\n---\n\n`
    const blob = new Blob([header + body], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `treasurylens-ai-${new Date().toISOString().slice(0, 10)}.txt`
    a.click()
    URL.revokeObjectURL(url)
    showToast('Download started', 'success')
  }

  function regenerate() {
    const q = activeUserPrompt
    if (!q) {
      showToast('Pick a conversation from the list or send a new prompt first', 'error')
      return
    }
    void handleSend(q)
  }

  function followUp() {
    promptInputRef.current?.focus()
    promptInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }

  const canUseOutput = displayText.trim().length > 0 && !sending

  return (
    <div className="tl-page tl-animate-in">
      <PageHeader
        title="AI Assistant"
        subtitle="Thread-style history, live book context, and a JSON bundle that approximates what the client knows (the API may attach more)."
      />

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '220px 1fr 280px',
          gap: '1rem',
        }}
        className="tl-ai-grid"
      >
        <Card className="tl-ai-history-card">
          <h2 className="tl-section-title" style={{ fontSize: '0.8rem', marginBottom: 12, flexShrink: 0 }}>
            Conversations
          </h2>
          <div className="tl-ai-history-scroll">
            <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
              {loadingHistory ? (
                <li className="tl-micro">Loading history...</li>
              ) : history.length === 0 ? (
                <li className="tl-micro">No saved conversations yet.</li>
              ) : (
                history.map((h) => (
                  <li key={h.id}>
                    <button
                      type="button"
                      onClick={() => selectHistory(h.id)}
                      style={{
                        width: '100%',
                        textAlign: 'left',
                        padding: '0.45rem 0.5rem',
                        borderRadius: 8,
                        border:
                          selectedHistoryId === h.id
                            ? '1px solid var(--tl-border-accent)'
                            : '1px solid transparent',
                        background:
                          selectedHistoryId === h.id ? 'var(--tl-accent-muted)' : 'transparent',
                        color:
                          selectedHistoryId === h.id
                            ? 'var(--tl-text-primary)'
                            : 'var(--tl-text-secondary)',
                        fontFamily: 'var(--tl-font)',
                        fontSize: '0.8125rem',
                        cursor: 'pointer',
                      }}
                    >
                      <div style={{ fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {h.userPrompt}
                      </div>
                      <div className="tl-micro" style={{ marginTop: 2 }}>
                        {formatInstant(h.createdAt)}
                      </div>
                    </button>
                  </li>
                ))
              )}
            </ul>
          </div>
          <p className="tl-micro" style={{ marginTop: 12, marginBottom: 0, flexShrink: 0, lineHeight: 1.4 }}>
            Each question you send is stored here for review and export.
          </p>
        </Card>

        <div className="tl-ai-main">
          <Card className="tl-ai-chat-card">
            <div className="tl-ai-chat-inner">
              <div className="tl-ai-output-panel">
                <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                  <Badge tone="ai">AI</Badge>
                  <span className="tl-micro">
                    {aiMetaLine ? `${aiMetaLine} · ` : ''}
                    Live book context
                  </span>
                </div>
                {historyDetail && selectedHistoryId === historyDetail.id ? (
                  <p className="tl-micro" style={{ margin: '0 0 8px', color: 'var(--tl-text-muted)' }}>
                    Intent ·{' '}
                    <strong style={{ color: 'var(--tl-text-secondary)' }}>
                      {historyDetail.normalizedIntent || '—'}
                    </strong>
                    {historyDetail.queryType ? ` (${historyDetail.queryType})` : ''}
                  </p>
                ) : response?.normalizedIntent ? (
                  <p className="tl-micro" style={{ margin: '0 0 8px', color: 'var(--tl-text-muted)' }}>
                    Intent ·{' '}
                    <strong style={{ color: 'var(--tl-text-secondary)' }}>{response.normalizedIntent}</strong>
                    {response.queryType ? ` (${response.queryType})` : ''}
                  </p>
                ) : null}
                {sending ? (
                  <p
                    className="tl-body"
                    style={{ fontSize: '0.875rem', color: 'var(--tl-text-primary)', margin: 0 }}
                  >
                    TreasuryLens AI is processing your prompt...
                  </p>
                ) : detailLoading && !displayText && selectedHistoryId != null ? (
                  <p className="tl-micro" style={{ margin: 0 }}>
                    Loading full response…
                  </p>
                ) : displayText ? (
                  <AiRichText content={displayText} />
                ) : (
                  <p
                    className="tl-body"
                    style={{ fontSize: '0.875rem', color: 'var(--tl-text-primary)', margin: 0 }}
                  >
                    Ask a question to get AI analysis based on your current treasury and portfolio data.
                  </p>
                )}
                {error ? (
                  <p className="tl-micro" style={{ color: 'var(--tl-danger)', marginTop: 8 }}>
                    {error}
                  </p>
                ) : null}
                {disclaimerPinned &&
                selectedHistoryId === disclaimerPinned.historyId &&
                disclaimerPinned.text ? (
                  <aside
                    className="tl-ai-disclaimer"
                    aria-label="Model disclaimer"
                    style={{
                      marginTop: 12,
                      padding: '0.65rem 0.75rem',
                      borderRadius: 10,
                      border: '1px solid var(--tl-border-strong)',
                      background: 'var(--tl-bg-secondary)',
                    }}
                  >
                    <p className="tl-micro" style={{ margin: 0, fontWeight: 600, color: 'var(--tl-text-secondary)' }}>
                      Disclaimer (from last response)
                    </p>
                    <p className="tl-micro" style={{ margin: '0.35rem 0 0', color: 'var(--tl-text-muted)' }}>
                      {disclaimerPinned.text}
                    </p>
                  </aside>
                ) : null}
              </div>
              <div className="tl-ai-composer">
                <input
                  ref={promptInputRef}
                  className="tl-input tl-ai-surface-input tl-ai-composer__input"
                  placeholder="Ask TreasuryLens about risk, performance, or operations…"
                  aria-label="AI prompt"
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault()
                      void handleSend()
                    }
                  }}
                />
                <Button size="md" aria-label="Send" disabled={sending} onClick={() => void handleSend()}>
                  <Send size={18} />
                </Button>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 4 }}>
                <Button size="sm" type="button" disabled={!canUseOutput} onClick={() => void copySummary()}>
                  Save summary
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  type="button"
                  disabled={!canUseOutput}
                  onClick={exportNote}
                >
                  Export note
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  type="button"
                  disabled={sending || !activeUserPrompt}
                  onClick={regenerate}
                >
                  Regenerate
                </Button>
                <Button variant="ghost" size="sm" type="button" onClick={followUp}>
                  Follow-up
                </Button>
              </div>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
              {PROMPTS.map((p) => (
                <Button
                  key={p}
                  variant="secondary"
                  size="sm"
                  onClick={() => void handleSend(p)}
                  disabled={sending}
                >
                  {p}
                </Button>
              ))}
            </div>
          </Card>
        </div>

        <Card className="tl-ai-context-card">
          <h2 className="tl-section-title">Context</h2>
          <p className="tl-micro" style={{ marginBottom: 12 }}>
            Data the copilot can reason over (live from your account)
          </p>
          <ul
            style={{
              listStyle: 'none',
              padding: 0,
              margin: 0,
              fontSize: '0.8125rem',
              color: 'var(--tl-text-secondary)',
            }}
          >
            {contextLoading ? (
              <li className="tl-micro" style={{ padding: '0.35rem 0' }}>
                Loading context…
              </li>
            ) : contextSnap ? (
              <>
                <li style={{ padding: '0.35rem 0' }}>
                  <span style={{ color: 'var(--tl-text-muted)' }}>Portfolios · </span>
                  {contextSnap.portfolioCount}{' '}
                  {contextSnap.portfolioCount === 1 ? 'book' : 'books'}
                  {contextSnap.portfolioLine ? (
                    <span className="tl-micro" style={{ display: 'block', marginTop: 4 }}>
                      {contextSnap.portfolioLine}
                    </span>
                  ) : null}
                </li>
                <li style={{ padding: '0.35rem 0' }}>
                  <span style={{ color: 'var(--tl-text-muted)' }}>Total book (USD) · </span>
                  {contextSnap.totalMarketValueLabel ?? '—'}
                </li>
                <li style={{ padding: '0.35rem 0' }}>
                  <span style={{ color: 'var(--tl-text-muted)' }}>Holdings · </span>
                  {contextSnap.holdingCount != null ? String(contextSnap.holdingCount) : '—'} across your
                  portfolios
                </li>
                <li style={{ padding: '0.35rem 0' }}>
                  <span style={{ color: 'var(--tl-text-muted)' }}>Open alerts · </span>
                  {contextSnap.openAlerts != null ? (
                    <>
                      {contextSnap.openAlerts}{' '}
                      <Link to="/app/alerts" className="tl-inline-link-btn">
                        View all
                      </Link>
                    </>
                  ) : (
                    '—'
                  )}
                  {openAlertLines.length > 0 ? (
                    <ul style={{ margin: '6px 0 0', paddingLeft: '1.1rem', listStyle: 'disc' }}>
                      {openAlertLines.map((a) => (
                        <li key={a.id} className="tl-micro" style={{ marginBottom: 4 }}>
                          <Link to="/app/alerts" className="tl-inline-link-btn">
                            {a.symbol}
                          </Link>
                          {' · '}
                          {a.title}{' '}
                          <span style={{ color: 'var(--tl-text-muted)' }}>({a.severity})</span>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </li>
                <li style={{ padding: '0.35rem 0' }}>
                  <span style={{ color: 'var(--tl-text-muted)' }}>Reports on file · </span>
                  {contextSnap.reportsTotal != null ? (
                    <>
                      {contextSnap.reportsTotal}{' '}
                      <Link to="/app/reports" className="tl-inline-link-btn">
                        Open
                      </Link>
                    </>
                  ) : (
                    '—'
                  )}
                </li>
              </>
            ) : (
              <li className="tl-micro" style={{ padding: '0.35rem 0' }}>
                Could not load context. Check your connection and try refreshing the page.
              </li>
            )}
            {selectedHistory ? (
              <li style={{ padding: '0.35rem 0', borderTop: '1px solid var(--tl-border)', marginTop: 8 }}>
                <span style={{ color: 'var(--tl-text-muted)' }}>Selected query · </span>
                {selectedHistory.normalizedIntent || selectedHistory.queryType}
              </li>
            ) : null}
          </ul>
          <div style={{ marginTop: 12 }}>
            <p className="tl-micro" style={{ margin: '0 0 6px', color: 'var(--tl-text-muted)' }}>
              Optional labels for what you are focusing on (does not filter API data by itself).
            </p>
            <DateRangeFields
              className="tl-ai-date-range"
              compactLabels
              fromId="ai-ctx-from"
              toId="ai-ctx-to"
              fromLabel="From"
              toLabel="To"
              fromValue={ctxRangeFrom}
              toValue={ctxRangeTo}
              onFromChange={setCtxRangeFrom}
              onToChange={setCtxRangeTo}
            />
          </div>
          <details style={{ marginTop: 14 }} className="tl-ai-context-json">
            <summary className="tl-micro" style={{ cursor: 'pointer', color: 'var(--tl-accent)' }}>
              Context bundle (JSON)
            </summary>
            <pre
              className="tl-micro"
              style={{
                margin: '8px 0 0',
                padding: '0.65rem',
                maxHeight: 220,
                overflow: 'auto',
                borderRadius: 8,
                border: '1px solid var(--tl-border)',
                background: 'var(--tl-bg-secondary)',
                whiteSpace: 'pre-wrap',
                wordBreak: 'break-word',
              }}
            >
              {contextBundleJson}
            </pre>
          </details>
          <Button
            variant="ghost"
            size="sm"
            style={{ marginTop: 16, width: '100%' }}
            type="button"
            onClick={() =>
              showToast(
                'The assistant already uses your portfolios, holdings, transactions, and alerts when answering.',
                'success',
              )
            }
          >
            How context works
          </Button>
        </Card>
      </div>
    </div>
  )
}
