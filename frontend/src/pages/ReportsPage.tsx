import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Download, FileSearch, FileText, Info, Plus, RefreshCw } from 'lucide-react'
import type {
  GenerateReportBody,
  ReportExportFormat,
  ReportPresignedDownloadResponse,
  ReportResponse,
  ReportType,
  SpringPage,
} from '@/api/types'
import { useAuth } from '@/auth/AuthContext'
import { AiRichText } from '@/components/ui/AiRichText'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { DateRangeFields } from '@/components/ui/DateRangeFields'
import { Drawer } from '@/components/ui/Drawer'
import { EmptyState } from '@/components/ui/EmptyState'
import { Modal } from '@/components/ui/Modal'
import { PageHeader } from '@/components/ui/PageHeader'
import { Select } from '@/components/ui/Select'
import { Switch } from '@/components/ui/Switch'
import { useRightPanel } from '@/context/RightPanelContext'
import { useToast } from '@/context/ToastContext'
import { formatInstant } from '@/lib/format'
import { apiFetch, getErrorMessage, readJson } from '@/lib/http'
import { SectionSkeleton } from '@/components/ui/skeletons/SectionSkeleton'

const PAGE_SIZE = 8

export function ReportsPage() {
  const { token } = useAuth()
  const { showToast } = useToast()
  const { setSlot } = useRightPanel()
  const [searchParams, setSearchParams] = useSearchParams()
  const createRef = useRef<HTMLButtonElement>(null)
  const [reports, setReports] = useState<ReportResponse[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [generating, setGenerating] = useState(false)
  const [downloadingId, setDownloadingId] = useState<number | null>(null)
  const [page, setPage] = useState(0)
  const [totalPages, setTotalPages] = useState(0)
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [reportType, setReportType] = useState<ReportType>('WEEKLY')
  const [exportFormat, setExportFormat] = useState<ReportExportFormat>('PDF')
  const [includeAiCommentary, setIncludeAiCommentary] = useState(true)
  const [dateStart, setDateStart] = useState('')
  const [dateEnd, setDateEnd] = useState('')

  const [listFilterType, setListFilterType] = useState<ReportType | ''>('')
  const [listFilterFormat, setListFilterFormat] = useState<ReportExportFormat | ''>('')
  const [regeneratingId, setRegeneratingId] = useState<number | null>(null)
  const [exportModalReport, setExportModalReport] = useState<ReportResponse | null>(null)
  const [previewModalReport, setPreviewModalReport] = useState<ReportResponse | null>(null)
  const [detailDrawerReport, setDetailDrawerReport] = useState<ReportResponse | null>(null)
  const [previewLoading, setPreviewLoading] = useState(false)
  const [previewPdfSrc, setPreviewPdfSrc] = useState<string | null>(null)
  const [previewCsvSnippet, setPreviewCsvSnippet] = useState<string | null>(null)
  const [previewFetchError, setPreviewFetchError] = useState<string | null>(null)
  const previewBlobRevoke = useRef<(() => void) | null>(null)

  const selectedReport = useMemo(
    () => reports.find((r) => r.id === selectedId) ?? null,
    [reports, selectedId],
  )

  const loadReports = useCallback(
    async (opts?: { page?: number }) => {
      if (!token) return
      const pageNum = opts?.page ?? page
      setLoading(true)
      setError(null)
      try {
        const params = new URLSearchParams()
        params.set('page', String(pageNum))
        params.set('size', String(PAGE_SIZE))
        params.set('sort', 'createdAt,desc')
        if (listFilterType) params.set('type', listFilterType)
        if (listFilterFormat) params.set('exportFormat', listFilterFormat)
        const res = await apiFetch(`/api/v1/reports?${params.toString()}`, { token })
        const body = await readJson<SpringPage<ReportResponse>>(res)
        setReports(body.content ?? [])
        setTotalPages(body.totalPages ?? 0)
        setSelectedId((prev) => {
          if (prev && (body.content ?? []).some((r) => r.id === prev)) return prev
          return body.content?.[0]?.id ?? null
        })
      } catch (e) {
        setError(getErrorMessage(e))
        setReports([])
      } finally {
        setLoading(false)
      }
    },
    [token, page, listFilterType, listFilterFormat],
  )

  useEffect(() => {
    if (searchParams.get('action') !== 'create') {
      return
    }
    setSearchParams({}, { replace: true })
    requestAnimationFrame(() => createRef.current?.focus())
  }, [searchParams, setSearchParams])

  useEffect(() => {
    void loadReports()
  }, [loadReports])

  useEffect(() => {
    previewBlobRevoke.current?.()
    previewBlobRevoke.current = null
    setPreviewPdfSrc(null)
    setPreviewCsvSnippet(null)
    setPreviewFetchError(null)
    if (!previewModalReport || !token) {
      setPreviewLoading(false)
      return
    }
    let cancelled = false
    setPreviewLoading(true)
    ;(async () => {
      try {
        const presignedRes = await apiFetch(`/api/v1/reports/${previewModalReport.id}/download-url`, {
          token,
        })
        let remoteUrl: string | null = null
        if (presignedRes.ok) {
          const presignedBody = await readJson<ReportPresignedDownloadResponse>(presignedRes)
          remoteUrl = presignedBody.url
        }

        if (previewModalReport.exportFormat === 'PDF') {
          if (remoteUrl) {
            if (!cancelled) setPreviewPdfSrc(remoteUrl)
          } else {
            const res = await apiFetch(`/api/v1/reports/${previewModalReport.id}/download`, { token })
            if (!res.ok) throw new Error('Could not load PDF for preview')
            const blob = await res.blob()
            const objectUrl = URL.createObjectURL(blob)
            previewBlobRevoke.current = () => URL.revokeObjectURL(objectUrl)
            if (!cancelled) setPreviewPdfSrc(objectUrl)
          }
        } else {
          let text: string
          if (remoteUrl) {
            const r = await fetch(remoteUrl)
            if (!r.ok) throw new Error('Could not fetch CSV preview')
            text = await r.text()
          } else {
            const res = await apiFetch(`/api/v1/reports/${previewModalReport.id}/download`, { token })
            if (!res.ok) throw new Error('Could not load CSV for preview')
            text = await res.text()
          }
          if (!cancelled) setPreviewCsvSnippet(text.slice(0, 16_000))
        }
      } catch (e) {
        if (!cancelled) setPreviewFetchError(getErrorMessage(e))
      } finally {
        if (!cancelled) setPreviewLoading(false)
      }
    })()
    return () => {
      cancelled = true
      previewBlobRevoke.current?.()
      previewBlobRevoke.current = null
    }
  }, [previewModalReport, token])

  useEffect(() => {
    const filterHint =
      listFilterType || listFilterFormat
        ? `Library filters active: ${[listFilterType || 'any type', listFilterFormat || 'any format'].join(' · ')}.`
        : 'Use library filters to narrow the paginated list.'
    setSlot({
      title: 'Reports',
      children: (
        <div className="tl-right-panel-stack">
          <p className="tl-micro" style={{ margin: 0, lineHeight: 1.5 }}>
            {filterHint} Regenerate rebuilds a file from the same date range; chart snapshots require a future API.
          </p>
          <p className="tl-micro" style={{ margin: 0 }}>
            <Link to="/app/transactions">Ledger</Link>
            {' · '}
            <Link to="/app/ai">AI Assistant</Link>
          </p>
        </div>
      ),
    })
    return () => setSlot(null)
  }, [setSlot, listFilterType, listFilterFormat])

  function reportTitle(r: ReportResponse): string {
    if (r.type === 'DAILY') return 'Daily report'
    if (r.type === 'WEEKLY') return 'Weekly report'
    return 'Custom report'
  }

  function dateRangeLabel(r: ReportResponse): string {
    if (r.dateRangeStart && r.dateRangeEnd) {
      const s = new Date(r.dateRangeStart)
      const e = new Date(r.dateRangeEnd)
      if (!Number.isNaN(s.getTime()) && !Number.isNaN(e.getTime())) {
        return `${s.toLocaleDateString()} - ${e.toLocaleDateString()}`
      }
    }
    return 'Date range not specified'
  }

  async function handleGenerateReport() {
    if (!token) return
    if (reportType === 'CUSTOM' && (!dateStart || !dateEnd)) {
      showToast('Choose both start and end date for custom reports', 'error')
      return
    }
    setGenerating(true)
    try {
      const payload: GenerateReportBody = {
        type: reportType,
        exportFormat,
        includeAiCommentary,
      }
      if (dateStart) payload.dateRangeStart = new Date(dateStart).toISOString()
      if (dateEnd) payload.dateRangeEnd = new Date(dateEnd).toISOString()

      const res = await apiFetch('/api/v1/reports/generate', {
        method: 'POST',
        token,
        json: payload,
      })
      const created = await readJson<ReportResponse>(res)
      showToast('Report generated successfully', 'success')
      setPage(0)
      await loadReports({ page: 0 })
      setSelectedId(created.id)
    } catch (e) {
      showToast(getErrorMessage(e), 'error')
    } finally {
      setGenerating(false)
    }
  }

  async function fallbackDownload(reportId: number, format: ReportExportFormat) {
    if (!token) return
    const res = await apiFetch(`/api/v1/reports/${reportId}/download`, { token })
    if (!res.ok) throw new Error('Unable to download report')
    const blob = await res.blob()
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    const ext = format === 'PDF' ? 'pdf' : 'csv'
    a.download = `treasurylens-report-${reportId}.${ext}`
    a.click()
    URL.revokeObjectURL(url)
  }

  async function executeDownload(report: ReportResponse) {
    if (!token) return
    setDownloadingId(report.id)
    try {
      const presigned = await apiFetch(`/api/v1/reports/${report.id}/download-url`, { token })
      if (!presigned.ok) {
        await fallbackDownload(report.id, report.exportFormat)
      } else {
        const body = await readJson<ReportPresignedDownloadResponse>(presigned)
        window.open(body.url, '_blank', 'noopener,noreferrer')
      }
      showToast('Download started', 'success')
    } catch {
      try {
        await fallbackDownload(report.id, report.exportFormat)
        showToast('Download started', 'success')
      } catch (e) {
        showToast(getErrorMessage(e), 'error')
      }
    } finally {
      setDownloadingId(null)
    }
  }

  async function handleRegenerate(report: ReportResponse) {
    if (!token) return
    setRegeneratingId(report.id)
    try {
      const res = await apiFetch(`/api/v1/reports/${report.id}/regenerate`, { method: 'POST', token })
      await readJson<ReportResponse>(res)
      showToast('Report regenerated with latest ledger data', 'success')
      await loadReports()
    } catch (e) {
      showToast(getErrorMessage(e), 'error')
    } finally {
      setRegeneratingId(null)
    }
  }

  const listFiltersActive = Boolean(listFilterType || listFilterFormat)

  return (
    <div className="tl-page tl-animate-in">
      <PageHeader
        title="Reports"
        subtitle="In-app preview loads the generated PDF (iframe) or CSV (text snippet) via presigned URL or authenticated download; Details opens a drawer with metadata and storage key."
        actions={
          <>
          <Button variant="secondary" size="sm" type="button" onClick={() => void loadReports()} disabled={loading}>
            Refresh
          </Button>
          <Button ref={createRef} size="sm" type="button" onClick={() => void handleGenerateReport()} disabled={generating}>
            <Plus size={16} />
            {generating ? 'Generating...' : 'Create report'}
          </Button>
          </>
        }
      />

      <Card style={{ marginBottom: '1rem' }}>
        <div className="tl-card__head" style={{ marginBottom: 12 }}>
          <h2 className="tl-card__title" style={{ fontSize: '1rem' }}>
            Library filters
          </h2>
          <Button
            variant="ghost"
            size="sm"
            type="button"
            disabled={!listFiltersActive}
            onClick={() => {
              setListFilterType('')
              setListFilterFormat('')
              setPage(0)
            }}
          >
            Clear
          </Button>
        </div>
        <p className="tl-micro" style={{ marginTop: 0, marginBottom: 12 }}>
          Narrow the paginated list by saved report type and export format. (Status filters need a backend field.)
        </p>
        <div className="tl-filter-toolbar">
          <Select
            id="list-filter-type"
            label="List: type"
            labelClassName="tl-micro"
            value={listFilterType}
            onChange={(e) => {
              setListFilterType((e.target.value || '') as ReportType | '')
              setPage(0)
            }}
            options={[
              { value: '', label: 'All types' },
              { value: 'DAILY', label: 'Daily' },
              { value: 'WEEKLY', label: 'Weekly' },
              { value: 'CUSTOM', label: 'Custom' },
            ]}
            style={{ minWidth: 160, margin: 0 }}
          />
          <Select
            id="list-filter-format"
            label="List: format"
            labelClassName="tl-micro"
            value={listFilterFormat}
            onChange={(e) => {
              setListFilterFormat((e.target.value || '') as ReportExportFormat | '')
              setPage(0)
            }}
            options={[
              { value: '', label: 'All formats' },
              { value: 'PDF', label: 'PDF' },
              { value: 'CSV', label: 'CSV' },
            ]}
            style={{ minWidth: 120, margin: 0 }}
          />
        </div>
      </Card>

      <Card style={{ marginBottom: '1rem' }}>
        <div className="tl-card__head" style={{ marginBottom: 12 }}>
          <h2 className="tl-card__title" style={{ fontSize: '1rem' }}>
            New report
          </h2>
        </div>
        <div className="tl-filter-toolbar" style={{ alignItems: 'flex-end' }}>
          <Select
            id="report-type"
            label="Report type"
            labelClassName="tl-micro"
            value={reportType}
            onChange={(e) => setReportType(e.target.value as ReportType)}
            options={[
              { value: 'DAILY', label: 'Daily' },
              { value: 'WEEKLY', label: 'Weekly' },
              { value: 'CUSTOM', label: 'Custom' },
            ]}
            style={{ minWidth: 140, margin: 0 }}
          />
          <Select
            id="report-format"
            label="Export format"
            labelClassName="tl-micro"
            value={exportFormat}
            onChange={(e) => setExportFormat(e.target.value as ReportExportFormat)}
            options={[
              { value: 'PDF', label: 'PDF' },
              { value: 'CSV', label: 'CSV' },
            ]}
            style={{ minWidth: 120, margin: 0 }}
          />
          <DateRangeFields
            compactLabels
            fromId="report-start"
            toId="report-end"
            fromLabel="Start date"
            toLabel="End date"
            fromValue={dateStart}
            toValue={dateEnd}
            onFromChange={setDateStart}
            onToChange={setDateEnd}
            fromDisabled={reportType !== 'CUSTOM'}
            toDisabled={reportType !== 'CUSTOM'}
          />
          <div style={{ marginLeft: 'auto' }}>
            <Switch
              variant="inline"
              label="Include AI commentary"
              checked={includeAiCommentary}
              onCheckedChange={setIncludeAiCommentary}
            />
          </div>
        </div>
      </Card>

      {error ? (
        <Card style={{ marginBottom: '1rem' }}>
          <p className="tl-body">{error}</p>
        </Card>
      ) : null}

      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        {loading ? (
          <Card>
            <SectionSkeleton titleWidth={220} rows={5} />
          </Card>
        ) : reports.length === 0 ? (
          <Card>
            <EmptyState
              compact
              inCard
              icon={FileSearch}
              title={listFiltersActive ? 'No reports match filters' : 'No reports generated yet'}
              description={
                listFiltersActive
                  ? 'Try clearing library filters or changing type/format.'
                  : 'Create your first report to view downloadable artifacts and executive summaries.'
              }
            />
          </Card>
        ) : reports.map((r) => (
          <Card key={r.id} hover className={selectedId === r.id ? 'tl-card--selected' : ''}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <div style={{ display: 'flex', gap: 14, minWidth: 0, cursor: 'pointer' }} onClick={() => setSelectedId(r.id)}>
                <div
                  style={{
                    width: 48,
                    height: 48,
                    borderRadius: 12,
                    background: 'var(--tl-bg-secondary)',
                    border: '1px solid var(--tl-border)',
                    display: 'grid',
                    placeItems: 'center',
                    color: 'var(--tl-accent)',
                  }}
                >
                  <FileText size={22} strokeWidth={1.75} />
                </div>
                <div>
                  <h2 className="tl-section-title" style={{ fontSize: '1.05rem' }}>
                    {reportTitle(r)}
                  </h2>
                  <p className="tl-micro">{dateRangeLabel(r)}</p>
                  <div style={{ marginTop: 8, maxWidth: 520 }}>
                    {r.summaryText?.trim() ? (
                      <AiRichText content={r.summaryText} compact />
                    ) : (
                      <p className="tl-body" style={{ fontSize: '0.875rem', margin: 0 }}>
                        No summary available for this report.
                      </p>
                    )}
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
                    <Badge tone="neutral">{r.exportFormat}</Badge>
                    <Badge tone="neutral">{r.type}</Badge>
                    <Badge tone="neutral">Created {new Date(r.createdAt).toLocaleDateString()}</Badge>
                    {r.summaryText ? <Badge tone="ai">AI commentary</Badge> : null}
                  </div>
                </div>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                <Button
                  variant="secondary"
                  size="sm"
                  type="button"
                  onClick={() => {
                    setSelectedId(r.id)
                    setDetailDrawerReport(r)
                  }}
                  title="Metadata, summary, and actions in a side drawer"
                >
                  <Info size={16} />
                  Details
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  type="button"
                  onClick={() => {
                    setSelectedId(r.id)
                    setPreviewModalReport(r)
                  }}
                >
                  Preview
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={regeneratingId === r.id}
                  onClick={() => void handleRegenerate(r)}
                  title="Rebuild file and summary from the same date range and format"
                >
                  <RefreshCw size={16} />
                  {regeneratingId === r.id ? 'Regenerating…' : 'Regenerate'}
                </Button>
                <Button
                  size="sm"
                  disabled={downloadingId === r.id}
                  onClick={() => setExportModalReport(r)}
                >
                  <Download size={16} />
                  Download
                </Button>
              </div>
            </div>
          </Card>
        ))}
        {totalPages > 1 ? (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <Button variant="secondary" size="sm" disabled={page <= 0} onClick={() => setPage((p) => Math.max(0, p - 1))}>
              Previous
            </Button>
            <span className="tl-micro">
              Page {page + 1} of {totalPages}
            </span>
            <Button variant="secondary" size="sm" disabled={page + 1 >= totalPages} onClick={() => setPage((p) => p + 1)}>
              Next
            </Button>
          </div>
        ) : null}
      </div>

      <Card style={{ marginTop: '1.5rem' }}>
        {selectedReport ? (
          <div>
            <div className="tl-card__head">
              <h2 className="tl-card__title">Report preview</h2>
              <Badge tone="neutral">#{selectedReport.id}</Badge>
            </div>
            <div style={{ marginBottom: 10 }}>
              {selectedReport.summaryText?.trim() ? (
                <AiRichText content={selectedReport.summaryText} />
              ) : (
                <p className="tl-body" style={{ fontSize: '0.875rem', margin: 0 }}>
                  No AI summary for this report. Download the {selectedReport.exportFormat} file to view the full
                  artifact.
                </p>
              )}
            </div>
            <div className="tl-chip-row">
              <Badge tone="neutral">{selectedReport.type}</Badge>
              <Badge tone="neutral">{selectedReport.exportFormat}</Badge>
              <Badge tone="neutral">{dateRangeLabel(selectedReport)}</Badge>
              <Badge tone="neutral">{formatInstant(selectedReport.createdAt)}</Badge>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 16 }}>
              <Button
                variant="secondary"
                size="sm"
                type="button"
                disabled={regeneratingId === selectedReport.id}
                onClick={() => void handleRegenerate(selectedReport)}
              >
                <RefreshCw size={16} />
                {regeneratingId === selectedReport.id ? 'Regenerating…' : 'Regenerate from ledger'}
              </Button>
              <Button
                size="sm"
                type="button"
                disabled={downloadingId === selectedReport.id}
                onClick={() => setExportModalReport(selectedReport)}
              >
                <Download size={16} />
                Export…
              </Button>
            </div>
          </div>
        ) : (
          <EmptyState
            compact
            inCard
            icon={FileSearch}
            title="Report preview"
            description="Select a report to view its summary and metadata."
          />
        )}
      </Card>

      <Modal
        open={previewModalReport != null}
        title={previewModalReport ? reportTitle(previewModalReport) : 'Report preview'}
        size="lg"
        onClose={() => setPreviewModalReport(null)}
        footer={
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, justifyContent: 'flex-end' }}>
            <Button type="button" variant="secondary" onClick={() => setPreviewModalReport(null)}>
              Close
            </Button>
            {previewModalReport ? (
              <Button
                type="button"
                disabled={downloadingId != null}
                onClick={() => {
                  const r = previewModalReport
                  setPreviewModalReport(null)
                  void executeDownload(r)
                }}
              >
                <Download size={16} />
                Download
              </Button>
            ) : null}
          </div>
        }
      >
        {previewModalReport ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <p className="tl-micro" style={{ margin: 0 }}>
              {dateRangeLabel(previewModalReport)} · {previewModalReport.exportFormat} ·{' '}
              {formatInstant(previewModalReport.createdAt)}
            </p>
            {previewModalReport.summaryText?.trim() ? (
              <AiRichText content={previewModalReport.summaryText} compact />
            ) : (
              <p className="tl-body" style={{ fontSize: '0.875rem', margin: 0 }}>
                No narrative summary. The file preview below is the primary artifact.
              </p>
            )}
            {previewLoading ? (
              <p className="tl-micro" style={{ margin: 0 }} aria-busy="true">
                Loading file preview…
              </p>
            ) : null}
            {previewFetchError ? (
              <p className="tl-micro" style={{ margin: 0, color: 'var(--tl-danger)' }}>
                {previewFetchError} — try <strong>Download</strong> instead.
              </p>
            ) : null}
            {previewModalReport.exportFormat === 'PDF' && previewPdfSrc ? (
              <>
                <div className="tl-report-preview-frame">
                  <iframe title="PDF report preview" src={previewPdfSrc} className="tl-report-preview-iframe" />
                </div>
                <p className="tl-micro" style={{ margin: 0, color: 'var(--tl-text-muted)' }}>
                  If the frame stays blank, your storage may block embedding — use Download.
                </p>
              </>
            ) : null}
            {previewModalReport.exportFormat === 'CSV' && previewCsvSnippet != null ? (
              <pre className="tl-report-csv-snippet" tabIndex={0}>
                {previewCsvSnippet}
                {previewCsvSnippet.length >= 16_000 ? '\n\n… truncated …' : ''}
              </pre>
            ) : null}
          </div>
        ) : null}
      </Modal>

      <Drawer
        open={detailDrawerReport != null}
        title={detailDrawerReport ? reportTitle(detailDrawerReport) : 'Report'}
        onClose={() => setDetailDrawerReport(null)}
        footer={
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, justifyContent: 'flex-end', width: '100%' }}>
            <Button variant="secondary" type="button" onClick={() => setDetailDrawerReport(null)}>
              Close
            </Button>
            {detailDrawerReport ? (
              <>
                <Button
                  variant="secondary"
                  type="button"
                  onClick={() => {
                    const r = detailDrawerReport
                    setDetailDrawerReport(null)
                    setPreviewModalReport(r)
                  }}
                >
                  Open preview
                </Button>
                <Button
                  type="button"
                  disabled={downloadingId != null}
                  onClick={() => {
                    const r = detailDrawerReport
                    setDetailDrawerReport(null)
                    void executeDownload(r)
                  }}
                >
                  <Download size={16} />
                  Download
                </Button>
              </>
            ) : null}
          </div>
        }
      >
        {detailDrawerReport ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div className="tl-chip-row">
              <Badge tone="neutral">{detailDrawerReport.type}</Badge>
              <Badge tone="neutral">{detailDrawerReport.exportFormat}</Badge>
              <Badge tone="neutral">{formatInstant(detailDrawerReport.createdAt)}</Badge>
            </div>
            <p className="tl-micro" style={{ margin: 0 }}>
              {dateRangeLabel(detailDrawerReport)}
            </p>
            {detailDrawerReport.fileKey ? (
              <p className="tl-micro" style={{ margin: 0, wordBreak: 'break-all' }}>
                Storage key: <code>{detailDrawerReport.fileKey}</code>
              </p>
            ) : (
              <p className="tl-micro" style={{ margin: 0, color: 'var(--tl-text-muted)' }}>
                No file key on record (regenerate if the artifact is missing).
              </p>
            )}
            {detailDrawerReport.summaryText?.trim() ? (
              <AiRichText content={detailDrawerReport.summaryText} />
            ) : (
              <p className="tl-body" style={{ fontSize: '0.875rem', margin: 0 }}>
                No AI commentary for this run.
              </p>
            )}
          </div>
        ) : null}
      </Drawer>

      <Modal
        open={exportModalReport != null}
        title="Download report"
        size="lg"
        onClose={() => setExportModalReport(null)}
        footer={
          <>
            <Button variant="secondary" type="button" disabled={downloadingId != null} onClick={() => setExportModalReport(null)}>
              Cancel
            </Button>
            <Button
              type="button"
              disabled={downloadingId != null || exportModalReport == null}
              onClick={() => {
                const r = exportModalReport
                if (!r) return
                setExportModalReport(null)
                void executeDownload(r)
              }}
            >
              <Download size={16} />
              {downloadingId != null ? 'Starting…' : 'Download now'}
            </Button>
          </>
        }
      >
        {exportModalReport ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <p className="tl-body" style={{ fontSize: '0.875rem', margin: 0 }}>
              You are about to download <strong>{reportTitle(exportModalReport)}</strong> as{' '}
              <strong>{exportModalReport.exportFormat}</strong>.
            </p>
            <p className="tl-micro" style={{ margin: 0 }}>
              {dateRangeLabel(exportModalReport)} · Created {formatInstant(exportModalReport.createdAt)}
            </p>
            <p className="tl-micro" style={{ margin: 0, color: 'var(--tl-text-muted)' }}>
              With S3 configured, we open a short-lived presigned URL; otherwise the API streams the file directly.
            </p>
          </div>
        ) : null}
      </Modal>
    </div>
  )
}
