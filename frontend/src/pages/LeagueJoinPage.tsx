import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import type { LeagueResponse } from '@/api/types'
import { useAuth } from '@/auth/AuthContext'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { PageHeader } from '@/components/ui/PageHeader'
import { useToast } from '@/context/ToastContext'
import { apiFetch, getErrorMessage, readJson } from '@/lib/http'

export function LeagueJoinPage() {
  const { token } = useAuth()
  const { showToast } = useToast()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const [code, setCode] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    const c = searchParams.get('code')
    if (c) setCode(c.trim().toUpperCase())
  }, [searchParams])

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!token) return
    const inviteCode = code.trim()
    if (!inviteCode) {
      showToast('Enter an invite code.', 'error')
      return
    }
    setSaving(true)
    try {
      const res = await apiFetch('/api/v1/leagues/join', {
        method: 'POST',
        token,
        json: { inviteCode },
      })
      const league = await readJson<LeagueResponse>(res)
      showToast("You're in!")
      navigate(`/app/leagues/${league.id}`)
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
      <PageHeader title="Join league" subtitle="Enter the invite code from your host." />
      <Card>
        <form className="tl-modal__stack" onSubmit={submit}>
          <label className="tl-field">
            <span className="tl-field__label">Invite code</span>
            <input
              className="tl-input"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              autoComplete="off"
              placeholder="AB12CD34"
              maxLength={32}
            />
          </label>
          <Button type="submit" disabled={saving}>
            {saving ? 'Joining…' : 'Join'}
          </Button>
        </form>
      </Card>
    </div>
  )
}
