import { useCallback, useEffect, useMemo, useState } from 'react'
import type {
  AdminHealthResponse,
  AdminSettingResponse,
  AuditEventAdminResponse,
  CreatePromptTemplateBody,
  PromptTemplateAdminResponse,
  SpringPage,
} from '@/api/types'
import { useAuth } from '@/auth/AuthContext'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { Input } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { PageHeader } from '@/components/ui/PageHeader'
import { PillTabs } from '@/components/ui/PillTabs'
import { useToast } from '@/context/ToastContext'
import { formatInstant } from '@/lib/format'
import { ApiError, apiFetch, getErrorMessage, readJson } from '@/lib/http'
import { ChevronLeft, ChevronRight, Plus, ShieldAlert } from 'lucide-react'

const TABS = [
  { id: 'settings' as const, label: 'Settings' },
  { id: 'prompts' as const, label: 'AI prompts' },
  { id: 'audit' as const, label: 'Audit' },
  { id: 'health' as const, label: 'System health' },
] as const

const ADMIN_TAB_OPTIONS = TABS.map((t) => ({ value: t.id, label: t.label }))

const AUDIT_PAGE_SIZE = 25

export function AdminPage() {
  const { token, user } = useAuth()
  const { showToast } = useToast()
  const canWriteAdmin = user?.role === 'ADMIN'

  const [tab, setTab] = useState<(typeof TABS)[number]['id']>('settings')

  const [settingsLoading, setSettingsLoading] = useState(false)
  const [settingsDraft, setSettingsDraft] = useState<Record<string, string>>({})
  const [settingsKeys, setSettingsKeys] = useState<string[]>([])

  const [promptsLoading, setPromptsLoading] = useState(false)
  const [templates, setTemplates] = useState<PromptTemplateAdminResponse[]>([])
  const [selectedPromptId, setSelectedPromptId] = useState<number | null>(null)
  const [promptDraft, setPromptDraft] = useState({
    displayName: '',
    body: '',
    active: true,
  })

  const [auditLoading, setAuditLoading] = useState(false)
  const [auditPage, setAuditPage] = useState(0)
  const [auditTotalPages, setAuditTotalPages] = useState(0)
  const [auditEvents, setAuditEvents] = useState<AuditEventAdminResponse[]>([])

  const [savingSettings, setSavingSettings] = useState(false)
  const [savingPrompt, setSavingPrompt] = useState(false)
  const [createOpen, setCreateOpen] = useState(false)
  const [createForm, setCreateForm] = useState<CreatePromptTemplateBody>({
    templateKey: '',
    displayName: '',
    body: '',
    active: true,
  })
  const [creating, setCreating] = useState(false)

  const [pageError, setPageError] = useState<string | null>(null)
  const [forbidden, setForbidden] = useState(false)

  const [health, setHealth] = useState<AdminHealthResponse | null>(null)
  const [healthLoading, setHealthLoading] = useState(false)

  const selectedTemplate = useMemo(
    () => templates.find((t) => t.id === selectedPromptId) ?? null,
    [templates, selectedPromptId],
  )

  const loadHealth = useCallback(async () => {
    if (!token) return
    setHealthLoading(true)
    setPageError(null)
    setForbidden(false)
    try {
      const res = await apiFetch('/api/v1/admin/health', { token })
      const body = await readJson<AdminHealthResponse>(res)
      setHealth(body)
    } catch (e) {
      if (e instanceof ApiError && e.status === 403) {
        setForbidden(true)
        setPageError('You need the Admin, Auditor, or Analyst role to view this page.')
      } else {
        setPageError(getErrorMessage(e))
      }
      setHealth(null)
    } finally {
      setHealthLoading(false)
    }
  }, [token])

  const loadSettings = useCallback(async () => {
    if (!token) return
    setSettingsLoading(true)
    setPageError(null)
    setForbidden(false)
    try {
      const res = await apiFetch('/api/v1/admin/settings', { token })
      const list = await readJson<AdminSettingResponse[]>(res)
      const draft: Record<string, string> = {}
      const keys: string[] = []
      for (const row of list) {
        keys.push(row.key)
        draft[row.key] = row.value
      }
      setSettingsKeys(keys)
      setSettingsDraft(draft)
    } catch (e) {
      if (e instanceof ApiError && e.status === 403) {
        setForbidden(true)
        setPageError('You need the Admin, Auditor, or Analyst role to view this page.')
      } else {
        setPageError(getErrorMessage(e))
      }
    } finally {
      setSettingsLoading(false)
    }
  }, [token])

  const loadPrompts = useCallback(async () => {
    if (!token) return
    setPromptsLoading(true)
    setPageError(null)
    setForbidden(false)
    try {
      const res = await apiFetch('/api/v1/admin/prompt-templates', { token })
      const list = await readJson<PromptTemplateAdminResponse[]>(res)
      setTemplates(list)
      setSelectedPromptId((prev) => {
        if (prev && list.some((t) => t.id === prev)) return prev
        return list[0]?.id ?? null
      })
    } catch (e) {
      if (e instanceof ApiError && e.status === 403) {
        setForbidden(true)
        setPageError('You need the Admin, Auditor, or Analyst role to view this page.')
      } else {
        setPageError(getErrorMessage(e))
      }
    } finally {
      setPromptsLoading(false)
    }
  }, [token])

  const loadAudit = useCallback(async () => {
    if (!token) return
    setAuditLoading(true)
    setPageError(null)
    setForbidden(false)
    try {
      const res = await apiFetch(
        `/api/v1/admin/audit?page=${auditPage}&size=${AUDIT_PAGE_SIZE}`,
        { token },
      )
      const body = await readJson<SpringPage<AuditEventAdminResponse>>(res)
      setAuditEvents(body.content ?? [])
      setAuditTotalPages(body.totalPages ?? 0)
    } catch (e) {
      if (e instanceof ApiError && e.status === 403) {
        setForbidden(true)
        setPageError('You need the Admin, Auditor, or Analyst role to view this page.')
      } else {
        setPageError(getErrorMessage(e))
      }
    } finally {
      setAuditLoading(false)
    }
  }, [token, auditPage])

  useEffect(() => {
    if (tab === 'settings') void loadSettings()
  }, [tab, loadSettings])

  useEffect(() => {
    if (tab === 'prompts') void loadPrompts()
  }, [tab, loadPrompts])

  useEffect(() => {
    if (tab === 'audit') void loadAudit()
  }, [tab, loadAudit])

  useEffect(() => {
    if (tab === 'health') void loadHealth()
  }, [tab, loadHealth])

  useEffect(() => {
    const t = selectedTemplate
    if (!t) {
      setPromptDraft({ displayName: '', body: '', active: true })
      return
    }
    setPromptDraft({
      displayName: t.displayName,
      body: t.body,
      active: t.active,
    })
  }, [selectedTemplate])

  async function saveSettings() {
    if (!token || !canWriteAdmin) return
    setSavingSettings(true)
    try {
      const res = await apiFetch('/api/v1/admin/settings', {
        method: 'PUT',
        token,
        json: { settings: settingsDraft },
      })
      const list = await readJson<AdminSettingResponse[]>(res)
      const draft: Record<string, string> = {}
      for (const row of list) draft[row.key] = row.value
      setSettingsDraft(draft)
      setSettingsKeys(list.map((r) => r.key))
      showToast('Settings saved', 'success')
    } catch (e) {
      showToast(getErrorMessage(e), 'error')
    } finally {
      setSavingSettings(false)
    }
  }

  async function savePrompt() {
    if (!token || !canWriteAdmin || !selectedPromptId) return
    setSavingPrompt(true)
    try {
      const res = await apiFetch(`/api/v1/admin/prompt-templates/${selectedPromptId}`, {
        method: 'PUT',
        token,
        json: {
          displayName: promptDraft.displayName,
          body: promptDraft.body,
          active: promptDraft.active,
        },
      })
      const updated = await readJson<PromptTemplateAdminResponse>(res)
      setTemplates((prev) => prev.map((t) => (t.id === updated.id ? updated : t)))
      showToast('Prompt template updated', 'success')
    } catch (e) {
      showToast(getErrorMessage(e), 'error')
    } finally {
      setSavingPrompt(false)
    }
  }

  async function createPrompt() {
    if (!token || !canWriteAdmin) return
    setCreating(true)
    try {
      const res = await apiFetch('/api/v1/admin/prompt-templates', {
        method: 'POST',
        token,
        json: {
          templateKey: createForm.templateKey.trim(),
          displayName: createForm.displayName.trim(),
          body: createForm.body,
          active: createForm.active ?? true,
        },
      })
      const created = await readJson<PromptTemplateAdminResponse>(res)
      setTemplates((prev) => [created, ...prev])
      setSelectedPromptId(created.id)
      setCreateOpen(false)
      setCreateForm({ templateKey: '', displayName: '', body: '', active: true })
      showToast('Template created', 'success')
    } catch (e) {
      showToast(getErrorMessage(e), 'error')
    } finally {
      setCreating(false)
    }
  }

  return (
    <div className="tl-page tl-animate-in">
      <PageHeader
        title="Admin"
        subtitle="Configuration, AI prompt templates, and audit trail (read for Analyst/Auditor; writes require Admin)."
        actions={<Badge tone="warning">Elevated access</Badge>}
      />

      {forbidden ? (
        <Card>
          <EmptyState
            icon={ShieldAlert}
            title="Access restricted"
            description={pageError ?? 'You do not have permission to use admin APIs.'}
          />
        </Card>
      ) : (
        <>
          <PillTabs
            aria-label="Admin sections"
            options={ADMIN_TAB_OPTIONS}
            value={tab}
            onChange={setTab}
          />

          {pageError && !forbidden ? (
            <p className="tl-body" style={{ marginBottom: 12, color: 'var(--tl-danger)' }}>
              {pageError}
            </p>
          ) : null}

          {tab === 'settings' ? (
            <Card>
              <div className="tl-card__head">
                <h2 className="tl-card__title">System settings</h2>
                {canWriteAdmin ? (
                  <Button size="sm" disabled={savingSettings || settingsLoading} onClick={() => void saveSettings()}>
                    {savingSettings ? 'Saving…' : 'Save changes'}
                  </Button>
                ) : (
                  <Badge tone="neutral">View only</Badge>
                )}
              </div>
              <p className="tl-micro" style={{ marginBottom: 16 }}>
                Key–value pairs from the admin settings store. Only Admins can update values.
              </p>
              {settingsLoading ? (
                <p className="tl-body">Loading settings…</p>
              ) : settingsKeys.length === 0 ? (
                <EmptyState compact title="No settings" description="The API returned an empty settings list." />
              ) : (
                <div
                  className="tl-table-wrap tl-table-wrap--wide"
                  style={{ border: 'none', background: 'transparent' }}
                >
                  <table className="tl-table">
                    <thead>
                      <tr>
                        <th>Key</th>
                        <th>Value</th>
                      </tr>
                    </thead>
                    <tbody>
                      {settingsKeys.map((key) => (
                        <tr key={key}>
                          <td style={{ fontWeight: 600, color: 'var(--tl-text-primary)', verticalAlign: 'top' }}>
                            <code className="tl-micro" style={{ fontSize: '0.8125rem' }}>
                              {key}
                            </code>
                          </td>
                          <td>
                            <input
                              className="tl-input"
                              value={settingsDraft[key] ?? ''}
                              disabled={!canWriteAdmin}
                              onChange={(e) =>
                                setSettingsDraft((d) => ({ ...d, [key]: e.target.value }))
                              }
                              aria-label={`Value for ${key}`}
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>
          ) : null}

          {tab === 'prompts' ? (
            <Card>
              <div className="tl-card__head">
                <h2 className="tl-card__title">Prompt templates</h2>
                {canWriteAdmin ? (
                  <Button size="sm" onClick={() => setCreateOpen(true)}>
                    <Plus size={16} />
                    New template
                  </Button>
                ) : (
                  <Badge tone="neutral">View only</Badge>
                )}
              </div>
              {promptsLoading ? (
                <p className="tl-body">Loading templates…</p>
              ) : templates.length === 0 ? (
                <EmptyState compact title="No templates" description="Create a prompt template to customize AI behavior." />
              ) : (
                <>
                  <div
                    className="tl-table-wrap tl-table-wrap--wide"
                    style={{ border: 'none', background: 'transparent', marginBottom: 16 }}
                  >
                    <table className="tl-table">
                      <thead>
                        <tr>
                          <th>Key</th>
                          <th>Name</th>
                          <th>Active</th>
                          <th>Updated</th>
                        </tr>
                      </thead>
                      <tbody>
                        {templates.map((t) => (
                          <tr
                            key={t.id}
                            onClick={() => setSelectedPromptId(t.id)}
                            style={{
                              cursor: 'pointer',
                              background:
                                selectedPromptId === t.id ? 'rgba(59, 130, 246, 0.06)' : undefined,
                            }}
                          >
                            <td>
                              <code className="tl-micro">{t.templateKey}</code>
                            </td>
                            <td style={{ fontWeight: 600 }}>{t.displayName}</td>
                            <td>
                              <Badge tone={t.active ? 'success' : 'neutral'}>
                                {t.active ? 'Yes' : 'No'}
                              </Badge>
                            </td>
                            <td className="tl-micro">{formatInstant(t.updatedAt)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {selectedTemplate ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                      <Input
                        label="Display name"
                        value={promptDraft.displayName}
                        disabled={!canWriteAdmin}
                        onChange={(e) => setPromptDraft((d) => ({ ...d, displayName: e.target.value }))}
                      />
                      <label className="tl-field" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                        <span className="tl-field__label">Body</span>
                        <textarea
                          className="tl-input"
                          rows={12}
                          value={promptDraft.body}
                          disabled={!canWriteAdmin}
                          onChange={(e) => setPromptDraft((d) => ({ ...d, body: e.target.value }))}
                          style={{ resize: 'vertical', minHeight: 160, fontFamily: 'ui-monospace, monospace', fontSize: '0.8125rem' }}
                        />
                      </label>
                      <label style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <input
                          type="checkbox"
                          checked={promptDraft.active}
                          disabled={!canWriteAdmin}
                          onChange={(e) => setPromptDraft((d) => ({ ...d, active: e.target.checked }))}
                        />
                        <span className="tl-body" style={{ fontSize: '0.875rem' }}>
                          Active
                        </span>
                      </label>
                      {canWriteAdmin ? (
                        <Button size="sm" disabled={savingPrompt} onClick={() => void savePrompt()}>
                          {savingPrompt ? 'Saving…' : 'Save template'}
                        </Button>
                      ) : null}
                    </div>
                  ) : null}
                </>
              )}
            </Card>
          ) : null}

          {tab === 'audit' ? (
            <Card>
              <div className="tl-card__head">
                <h2 className="tl-card__title">Audit log</h2>
                <Badge tone="neutral">Read-only</Badge>
              </div>
              {auditLoading ? (
                <p className="tl-body">Loading audit events…</p>
              ) : auditEvents.length === 0 ? (
                <EmptyState compact title="No events" description="No audit events on this page." />
              ) : (
                <>
                  <div
                  className="tl-table-wrap tl-table-wrap--wide"
                  style={{ border: 'none', background: 'transparent' }}
                >
                    <table className="tl-table">
                      <thead>
                        <tr>
                          <th>When</th>
                          <th>User</th>
                          <th>Action</th>
                          <th>Entity</th>
                          <th>Meta</th>
                        </tr>
                      </thead>
                      <tbody>
                        {auditEvents.map((ev) => (
                          <tr key={ev.id}>
                            <td className="tl-micro">{formatInstant(ev.createdAt)}</td>
                            <td>{ev.userEmail ?? '—'}</td>
                            <td style={{ fontWeight: 600 }}>{ev.action}</td>
                            <td className="tl-micro">
                              {ev.entityType ?? '—'}
                              {ev.entityId ? ` #${ev.entityId}` : ''}
                            </td>
                            <td
                              className="tl-micro"
                              style={{ maxWidth: 220, overflow: 'hidden', textOverflow: 'ellipsis' }}
                              title={ev.metadata ?? undefined}
                            >
                              {ev.metadata ?? '—'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {auditTotalPages > 1 ? (
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        marginTop: 16,
                      }}
                    >
                      <Button
                        variant="secondary"
                        size="sm"
                        disabled={auditPage <= 0}
                        onClick={() => setAuditPage((p) => Math.max(0, p - 1))}
                      >
                        <ChevronLeft size={16} />
                        Previous
                      </Button>
                      <span className="tl-micro">
                        Page {auditPage + 1} of {auditTotalPages}
                      </span>
                      <Button
                        variant="secondary"
                        size="sm"
                        disabled={auditPage + 1 >= auditTotalPages}
                        onClick={() => setAuditPage((p) => p + 1)}
                      >
                        Next
                        <ChevronRight size={16} />
                      </Button>
                    </div>
                  ) : null}
                </>
              )}
            </Card>
          ) : null}

          {tab === 'health' ? (
            <Card>
              <div className="tl-card__head">
                <h2 className="tl-card__title">API &amp; database</h2>
                <Button
                  size="sm"
                  variant="secondary"
                  type="button"
                  disabled={healthLoading}
                  onClick={() => void loadHealth()}
                >
                  Refresh
                </Button>
              </div>
              {healthLoading ? (
                <p className="tl-body">Checking connectivity…</p>
              ) : health ? (
                <ul
                  style={{
                    listStyle: 'none',
                    padding: 0,
                    margin: 0,
                    fontSize: '0.875rem',
                    color: 'var(--tl-text-secondary)',
                  }}
                >
                  <li style={{ display: 'flex', justifyContent: 'space-between', padding: '0.5rem 0', borderBottom: '1px solid var(--tl-border)' }}>
                    <span>API</span>
                    <Badge tone={health.api === 'UP' ? 'success' : 'danger'}>{health.api}</Badge>
                  </li>
                  <li style={{ display: 'flex', justifyContent: 'space-between', padding: '0.5rem 0' }}>
                    <span>Database</span>
                    <Badge tone={health.database === 'UP' ? 'success' : 'danger'}>{health.database}</Badge>
                  </li>
                </ul>
              ) : (
                <p className="tl-micro">Could not load health status.</p>
              )}
              <p className="tl-micro" style={{ marginTop: 12, marginBottom: 0 }}>
                Deeper service probes and asset-registry sync require additional backend endpoints.
              </p>
            </Card>
          ) : null}

          {tab === 'health' ? (
            <Card style={{ marginTop: '1rem' }}>
              <div className="tl-card__head">
                <h2 className="tl-card__title">Roles &amp; access</h2>
                <Badge tone="neutral">Reference</Badge>
              </div>
              <p className="tl-micro" style={{ marginBottom: 12 }}>
                Assignment is server-side; this table describes how the app gates routes and APIs today.
              </p>
              <div
                className="tl-table-wrap tl-table-wrap--wide"
                style={{ border: 'none', background: 'transparent' }}
              >
                <table className="tl-table">
                  <thead>
                    <tr>
                      <th scope="col">Role</th>
                      <th scope="col">Typical access</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td>
                        <Badge tone="neutral">USER</Badge>
                      </td>
                      <td className="tl-micro">Portfolios, ledger, alerts, reports, AI copilot for own data.</td>
                    </tr>
                    <tr>
                      <td>
                        <Badge tone="teal">ANALYST</Badge>
                      </td>
                      <td className="tl-micro">User capabilities plus market refresh and admin read APIs.</td>
                    </tr>
                    <tr>
                      <td>
                        <Badge tone="warning">AUDITOR</Badge>
                      </td>
                      <td className="tl-micro">Read-only admin views (audit, health, prompts) without mutating settings.</td>
                    </tr>
                    <tr>
                      <td>
                        <Badge tone="accent">ADMIN</Badge>
                      </td>
                      <td className="tl-micro">Full admin settings and prompt template writes.</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </Card>
          ) : null}

          {tab === 'health' ? (
            <Card style={{ marginTop: '1rem' }}>
              <div className="tl-card__head">
                <h2 className="tl-card__title">Supported assets &amp; thresholds</h2>
                <Badge tone="neutral">Product</Badge>
              </div>
              <p className="tl-body" style={{ fontSize: '0.875rem', marginTop: 0 }}>
                Ledger and holdings accept{' '}
                <strong>STOCK</strong>, <strong>CRYPTO</strong>, <strong>CASH</strong>, and <strong>OTHER</strong>{' '}
                sleeves. Alert rule thresholds are numeric values on each rule (see Alerts workspace); tunable
                system-wide keys, if present, live in the <strong>Settings</strong> tab above as raw key–value
                pairs from the API.
              </p>
            </Card>
          ) : null}
        </>
      )}

      <Modal
        open={createOpen}
        title="New prompt template"
        onClose={() => setCreateOpen(false)}
        footer={
          <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
            <Button variant="secondary" type="button" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="button" disabled={creating} onClick={() => void createPrompt()}>
              {creating ? 'Creating…' : 'Create'}
            </Button>
          </div>
        }
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <Input
            label="Template key (lowercase, hyphens)"
            value={createForm.templateKey}
            onChange={(e) => setCreateForm((f) => ({ ...f, templateKey: e.target.value }))}
            placeholder="e.g. copilot-system"
          />
          <Input
            label="Display name"
            value={createForm.displayName}
            onChange={(e) => setCreateForm((f) => ({ ...f, displayName: e.target.value }))}
          />
          <label className="tl-field" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <span className="tl-field__label">Body</span>
            <textarea
              className="tl-input"
              rows={10}
              value={createForm.body}
              onChange={(e) => setCreateForm((f) => ({ ...f, body: e.target.value }))}
              style={{ resize: 'vertical', minHeight: 140 }}
            />
          </label>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <input
              type="checkbox"
              checked={createForm.active ?? true}
              onChange={(e) => setCreateForm((f) => ({ ...f, active: e.target.checked }))}
            />
            <span className="tl-body" style={{ fontSize: '0.875rem' }}>Active</span>
          </label>
        </div>
      </Modal>
    </div>
  )
}
