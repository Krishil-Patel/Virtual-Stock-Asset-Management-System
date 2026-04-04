import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import type { LeagueResponse } from '@/api/types'
import { useAuth } from '@/auth/AuthContext'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { PageHeader } from '@/components/ui/PageHeader'
import { useToast } from '@/context/ToastContext'
import { apiFetch, getErrorMessage, readJson } from '@/lib/http'

export function LeagueCreatePage() {
  const { token } = useAuth()
  const { showToast } = useToast()
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [startingBalance, setStartingBalance] = useState('100000')
  const [baseCurrency, setBaseCurrency] = useState('USD')
  const [saving, setSaving] = useState(false)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!token) return
    const bal = Number.parseFloat(startingBalance)
    if (!Number.isFinite(bal) || bal <= 0) {
      showToast('Enter a positive starting balance.', 'error')
      return
    }
    setSaving(true)
    try {
      const res = await apiFetch('/api/v1/leagues', {
        method: 'POST',
        token,
        json: {
          name: name.trim(),
          description: description.trim() || undefined,
          startingBalance: bal,
          baseCurrency: baseCurrency.trim().toUpperCase(),
        },
      })
      const created = await readJson<LeagueResponse>(res)
      showToast('League created — share your invite code!')
      navigate(`/app/leagues/${created.id}`)
    } catch (err) {
      showToast(getErrorMessage(err), 'error')
    } finally {
      setSaving(false)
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
      <PageHeader title="Create league" subtitle="Everyone starts with the same virtual balance in your base currency." />
      <Card>
        <form className="tl-modal__stack" onSubmit={submit}>
          <label className="tl-field">
            <span className="tl-field__label">Name</span>
            <input
              className="tl-input"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              maxLength={255}
              placeholder="Weekend warriors"
            />
          </label>
          <label className="tl-field">
            <span className="tl-field__label">Description (optional)</span>
            <input
              className="tl-input"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={2000}
            />
          </label>
          <label className="tl-field">
            <span className="tl-field__label">Starting balance</span>
            <input
              className="tl-input"
              type="number"
              min={1}
              step="any"
              value={startingBalance}
              onChange={(e) => setStartingBalance(e.target.value)}
              required
            />
          </label>
          <label className="tl-field">
            <span className="tl-field__label">Base currency</span>
            <input
              className="tl-input"
              value={baseCurrency}
              onChange={(e) => setBaseCurrency(e.target.value)}
              required
              maxLength={8}
            />
          </label>
          <Button type="submit" disabled={saving}>
            {saving ? 'Creating…' : 'Create league'}
          </Button>
        </form>
      </Card>
    </div>
  )
}
