import { Pencil, Plus, SlidersHorizontal, Trash2 } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import type {
  AlertRuleResponse,
  AlertRuleType,
  AlertSeverity,
  CreateAlertRuleBody,
  UpdateAlertRuleBody,
} from '@/api/types'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import { EmptyState } from '@/components/ui/EmptyState'
import { Modal } from '@/components/ui/Modal'
import { Skel } from '@/components/ui/Skel'
import '@/components/ui/Input.css'
import { useToast } from '@/context/ToastContext'
import { formatInstant } from '@/lib/format'
import { apiFetch, getErrorMessage, readJson, readVoid } from '@/lib/http'

const RULE_TYPES: { value: AlertRuleType; label: string; hint: string }[] = [
  {
    value: 'ASSET_CONCENTRATION',
    label: 'Asset concentration',
    hint: 'Fires when any single position exceeds this % of total portfolio value.',
  },
  {
    value: 'DAILY_PRICE_CHANGE',
    label: 'Daily price move',
    hint: 'Fires when 24h absolute price change exceeds this % (any held asset).',
  },
  {
    value: 'PORTFOLIO_DROP',
    label: 'Portfolio drawdown',
    hint: 'Fires when estimated 1-day portfolio return is worse than −this %.',
  },
  {
    value: 'UNUSUAL_TRANSACTION_SIZE',
    label: 'Unusual transaction size',
    hint: 'Fires when a transaction amount exceeds this absolute value (same currency as ledger).',
  },
]

const SEVERITIES: AlertSeverity[] = ['LOW', 'MEDIUM', 'HIGH']

function ruleTypeLabel(t: AlertRuleType): string {
  return RULE_TYPES.find((r) => r.value === t)?.label ?? t
}

function thresholdHint(t: AlertRuleType): string {
  return RULE_TYPES.find((r) => r.value === t)?.hint ?? ''
}

function toNumber(v: number | string): number {
  return typeof v === 'number' ? v : parseFloat(v)
}

function formatThresholdDisplay(rule: AlertRuleResponse): string {
  const n = toNumber(rule.thresholdValue)
  if (Number.isNaN(n)) return '—'
  if (rule.ruleType === 'UNUSUAL_TRANSACTION_SIZE') {
    return n.toLocaleString(undefined, { maximumFractionDigits: 2 })
  }
  return `${n}%`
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

type Props = {
  token: string | null
  /** Increment (e.g. after stripping ?action=new-rule) to open the create modal */
  openCreateSignal?: number
}

export function AlertRulesPanel({ token, openCreateSignal = 0 }: Props) {
  const { showToast } = useToast()
  const [rules, setRules] = useState<AlertRuleResponse[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<AlertRuleResponse | null>(null)
  const [formRuleType, setFormRuleType] = useState<AlertRuleType>('DAILY_PRICE_CHANGE')
  const [formThreshold, setFormThreshold] = useState('5')
  const [formSeverity, setFormSeverity] = useState<AlertSeverity>('MEDIUM')
  const [formEnabled, setFormEnabled] = useState(true)
  const [saving, setSaving] = useState(false)

  const [deleteTarget, setDeleteTarget] = useState<AlertRuleResponse | null>(null)
  const [deleting, setDeleting] = useState(false)

  const [toggleId, setToggleId] = useState<number | null>(null)

  const loadRules = useCallback(async () => {
    if (!token) {
      setRules([])
      setLoading(false)
      return
    }
    setLoading(true)
    setError(null)
    try {
      const res = await apiFetch('/api/v1/alerts/rules', { token })
      const body = await readJson<AlertRuleResponse[]>(res)
      setRules(body)
    } catch (e) {
      setError(getErrorMessage(e))
      setRules([])
    } finally {
      setLoading(false)
    }
  }, [token])

  useEffect(() => {
    void loadRules()
  }, [loadRules])

  const lastOpenSignal = useRef(0)
  useEffect(() => {
    if (openCreateSignal <= 0 || openCreateSignal === lastOpenSignal.current) return
    lastOpenSignal.current = openCreateSignal
    setEditing(null)
    setFormRuleType('DAILY_PRICE_CHANGE')
    setFormThreshold('5')
    setFormSeverity('MEDIUM')
    setFormEnabled(true)
    setFormOpen(true)
  }, [openCreateSignal])

  function openCreate() {
    setEditing(null)
    setFormRuleType('DAILY_PRICE_CHANGE')
    setFormThreshold('5')
    setFormSeverity('MEDIUM')
    setFormEnabled(true)
    setFormOpen(true)
  }

  function openEdit(r: AlertRuleResponse) {
    setEditing(r)
    setFormRuleType(r.ruleType)
    setFormThreshold(String(toNumber(r.thresholdValue)))
    setFormSeverity(r.severity)
    setFormEnabled(r.enabled)
    setFormOpen(true)
  }

  async function submitForm() {
    if (!token) return
    const th = parseFloat(formThreshold.replace(/,/g, ''))
    if (!Number.isFinite(th) || th <= 0) {
      showToast('Enter a positive threshold', 'error')
      return
    }
    setSaving(true)
    try {
      if (editing) {
        const body: UpdateAlertRuleBody = {
          ruleType: formRuleType,
          thresholdValue: th,
          severity: formSeverity,
          enabled: formEnabled,
        }
        const res = await apiFetch(`/api/v1/alerts/rules/${editing.id}`, {
          method: 'PUT',
          token,
          json: body,
        })
        await readJson<AlertRuleResponse>(res)
        showToast('Rule updated')
      } else {
        const body: CreateAlertRuleBody = {
          ruleType: formRuleType,
          thresholdValue: th,
          severity: formSeverity,
          enabled: formEnabled,
        }
        const res = await apiFetch('/api/v1/alerts/rules', {
          method: 'POST',
          token,
          json: body,
        })
        await readJson<AlertRuleResponse>(res)
        showToast('Rule created')
      }
      setFormOpen(false)
      await loadRules()
    } catch (e) {
      showToast(getErrorMessage(e), 'error')
    } finally {
      setSaving(false)
    }
  }

  async function confirmDelete() {
    if (!token || !deleteTarget) return
    setDeleting(true)
    try {
      const res = await apiFetch(`/api/v1/alerts/rules/${deleteTarget.id}`, {
        method: 'DELETE',
        token,
      })
      await readVoid(res)
      showToast('Rule deleted')
      setDeleteTarget(null)
      await loadRules()
    } catch (e) {
      showToast(getErrorMessage(e), 'error')
    } finally {
      setDeleting(false)
    }
  }

  async function toggleEnabled(r: AlertRuleResponse) {
    if (!token) return
    setToggleId(r.id)
    try {
      const res = await apiFetch(`/api/v1/alerts/rules/${r.id}`, {
        method: 'PUT',
        token,
        json: { enabled: !r.enabled } satisfies UpdateAlertRuleBody,
      })
      await readJson<AlertRuleResponse>(res)
      showToast(r.enabled ? 'Rule paused' : 'Rule active')
      await loadRules()
    } catch (e) {
      showToast(getErrorMessage(e), 'error')
    } finally {
      setToggleId(null)
    }
  }

  const formHint = thresholdHint(formRuleType)

  return (
    <section style={{ marginTop: '2.5rem' }}>
      <div
        style={{
          display: 'flex',
          alignItems: 'flex-end',
          justifyContent: 'space-between',
          gap: 12,
          flexWrap: 'wrap',
          marginBottom: '1rem',
        }}
      >
        <div>
          <h2 className="tl-section-title" style={{ margin: 0 }}>
            Alert rules
          </h2>
          <p className="tl-micro" style={{ margin: '0.25rem 0 0' }}>
            Conditions evaluated on market refresh and large transactions. Thresholds are percentages unless noted.
          </p>
        </div>
        <Button size="sm" type="button" onClick={openCreate}>
          <Plus size={16} />
          New rule
        </Button>
      </div>

      {error ? (
        <p className="tl-micro" style={{ color: 'var(--tl-danger)', marginBottom: '1rem' }}>
          {error}
        </p>
      ) : null}

      {loading ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }} role="status" aria-busy="true" aria-label="Loading alert rules">
          {[1, 2, 3].map((i) => (
            <Card key={i}>
              <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 12 }}>
                <div style={{ flex: 1, minWidth: 200 }}>
                  <Skel style={{ height: 16, width: '55%', marginBottom: 12, borderRadius: 6 }} />
                  <Skel style={{ height: 11, width: '40%', marginBottom: 8, borderRadius: 6 }} />
                  <Skel style={{ height: 11, width: '92%', borderRadius: 6 }} />
                </div>
                <Skel style={{ height: 32, width: 180, borderRadius: 8 }} />
              </div>
            </Card>
          ))}
        </div>
      ) : rules.length === 0 ? (
        <Card>
          <EmptyState
            icon={SlidersHorizontal}
            title="No rules yet"
            description="Create a rule to generate alert events when concentration, price moves, drawdowns, or transaction sizes cross your thresholds."
            action={
              <Button size="sm" type="button" onClick={openCreate}>
                Create your first rule
              </Button>
            }
          />
        </Card>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {rules.map((r) => (
            <Card key={r.id}>
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'flex-start',
                  justifyContent: 'space-between',
                  gap: 12,
                }}
              >
                <div style={{ flex: 1, minWidth: 200 }}>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
                    <span className="tl-body" style={{ fontWeight: 600 }}>
                      {ruleTypeLabel(r.ruleType)}
                    </span>
                    <Badge tone={severityTone(r.severity)}>{r.severity}</Badge>
                    <Badge tone={r.enabled ? 'neutral' : 'warning'}>{r.enabled ? 'Active' : 'Paused'}</Badge>
                  </div>
                  <p className="tl-micro" style={{ margin: '0.35rem 0' }}>
                    Threshold <strong>{formatThresholdDisplay(r)}</strong> · Updated{' '}
                    {formatInstant(r.updatedAt, { dateStyle: 'medium', timeStyle: 'short' })}
                  </p>
                  <p className="tl-micro" style={{ margin: 0, maxWidth: 560 }}>
                    {thresholdHint(r.ruleType)}
                  </p>
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  <Button
                    variant="ghost"
                    size="sm"
                    type="button"
                    disabled={toggleId === r.id}
                    onClick={() => void toggleEnabled(r)}
                  >
                    {toggleId === r.id ? '…' : r.enabled ? 'Pause' : 'Resume'}
                  </Button>
                  <Button variant="secondary" size="sm" type="button" onClick={() => openEdit(r)}>
                    <Pencil size={14} />
                    Edit
                  </Button>
                  <Button variant="ghost" size="sm" type="button" onClick={() => setDeleteTarget(r)}>
                    <Trash2 size={14} />
                    Delete
                  </Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal
        open={formOpen}
        title={editing ? 'Edit alert rule' : 'New alert rule'}
        onClose={() => !saving && setFormOpen(false)}
        footer={
          <>
            <Button variant="secondary" type="button" disabled={saving} onClick={() => setFormOpen(false)}>
              Cancel
            </Button>
            <Button type="button" disabled={saving} onClick={() => void submitForm()}>
              {saving ? 'Saving…' : editing ? 'Save changes' : 'Create rule'}
            </Button>
          </>
        }
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div className="tl-field">
            <label className="tl-field__label" htmlFor="tl-rule-type">
              Rule type
            </label>
            <select
              id="tl-rule-type"
              className="tl-input"
              value={formRuleType}
              onChange={(e) => setFormRuleType(e.target.value as AlertRuleType)}
            >
              {RULE_TYPES.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>
          <Input
            label={formRuleType === 'UNUSUAL_TRANSACTION_SIZE' ? 'Threshold amount' : 'Threshold (%)'}
            name="threshold"
            type="text"
            inputMode="decimal"
            value={formThreshold}
            onChange={(e) => setFormThreshold(e.target.value)}
            placeholder={formRuleType === 'UNUSUAL_TRANSACTION_SIZE' ? 'e.g. 10000' : 'e.g. 5'}
          />
          <p className="tl-micro" style={{ margin: '-0.5rem 0 0' }}>
            {formHint}
          </p>
          <div className="tl-field">
            <label className="tl-field__label" htmlFor="tl-rule-severity">
              Severity
            </label>
            <select
              id="tl-rule-severity"
              className="tl-input"
              value={formSeverity}
              onChange={(e) => setFormSeverity(e.target.value as AlertSeverity)}
            >
              {SEVERITIES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
          <label
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              fontSize: '0.875rem',
              color: 'var(--tl-text-secondary)',
              cursor: 'pointer',
            }}
          >
            <input type="checkbox" checked={formEnabled} onChange={(e) => setFormEnabled(e.target.checked)} />
            Enabled (evaluate this rule)
          </label>
        </div>
      </Modal>

      <Modal
        open={deleteTarget != null}
        title="Delete alert rule?"
        onClose={() => !deleting && setDeleteTarget(null)}
        footer={
          <>
            <Button variant="secondary" type="button" disabled={deleting} onClick={() => setDeleteTarget(null)}>
              Cancel
            </Button>
            <Button variant="destructive" type="button" disabled={deleting} onClick={() => void confirmDelete()}>
              {deleting ? 'Deleting…' : 'Delete rule'}
            </Button>
          </>
        }
      >
        <p className="tl-body" style={{ fontSize: '0.875rem', margin: 0 }}>
          This removes the rule and deletes alert events tied to it. This cannot be undone.
        </p>
        {deleteTarget ? (
          <p className="tl-micro" style={{ marginTop: 12, marginBottom: 0 }}>
            <strong>{ruleTypeLabel(deleteTarget.ruleType)}</strong> · threshold {formatThresholdDisplay(deleteTarget)}
          </p>
        ) : null}
      </Modal>
    </section>
  )
}
