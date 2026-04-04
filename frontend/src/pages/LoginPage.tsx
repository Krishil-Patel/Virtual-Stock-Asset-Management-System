import { useEffect, useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '@/auth/AuthContext'
import { resolvePostAuthPath } from '@/auth/redirect'
import type { UserRole } from '@/api/types'
import { AuthShell } from '@/components/auth/AuthShell'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { SHOW_DEV_AUTH_OPTIONS } from '@/config/env'
import { ApiError } from '@/lib/http'

const ROLES: { value: UserRole | ''; label: string }[] = [
  { value: '', label: 'Default role from account' },
  { value: 'USER', label: 'USER' },
  { value: 'ANALYST', label: 'ANALYST' },
  { value: 'ADMIN', label: 'ADMIN' },
  { value: 'AUDITOR', label: 'AUDITOR' },
]

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function LoginPage() {
  const { token, user, authLoading, loginDev } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const redirectTo = resolvePostAuthPath(location.state)

  const [email, setEmail] = useState(() => (SHOW_DEV_AUTH_OPTIONS ? 'dev@treasurylens.local' : ''))
  const [assumeRole, setAssumeRole] = useState<UserRole | ''>('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [emailError, setEmailError] = useState<string | null>(null)
  const [forgotOpen, setForgotOpen] = useState(false)

  useEffect(() => {
    if (!authLoading && token && user) {
      navigate(redirectTo, { replace: true })
    }
  }, [authLoading, token, user, redirectTo, navigate])

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setEmailError(null)
    const trimmed = email.trim().toLowerCase()
    if (!trimmed) {
      setEmailError('Enter your work email.')
      return
    }
    if (!EMAIL_RE.test(trimmed)) {
      setEmailError('Enter a valid email address.')
      return
    }
    setSubmitting(true)
    try {
      await loginDev(trimmed, assumeRole || undefined)
      navigate(redirectTo, { replace: true })
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : 'Sign-in failed'
      setError(msg)
    } finally {
      setSubmitting(false)
    }
  }

  if (authLoading && token) {
    return (
      <div
        style={{
          minHeight: '100dvh',
          display: 'grid',
          placeItems: 'center',
          background: 'var(--tl-bg-base)',
          color: 'var(--tl-text-muted)',
        }}
      >
        Restoring session…
      </div>
    )
  }

  return (
    <AuthShell
      footer={
        <>
          <p style={{ margin: '0 0 0.5rem' }}>
            No account?{' '}
            <Link to="/signup" state={location.state}>
              Create an account
            </Link>
          </p>
          <p style={{ margin: 0 }}>
            <Link to="/">Back to home</Link>
          </p>
        </>
      }
    >
      <Card className="tl-animate-in">
        <h1 className="tl-page-title tl-auth-card__title">Sign in</h1>
        <p className="tl-auth-card__lead">
          Access your treasury workspace with your registered email. Sessions are secured with JWTs issued by your API.
        </p>
        <form style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }} onSubmit={onSubmit} noValidate>
          <Input
            label="Work email"
            name="email"
            type="email"
            autoComplete="email"
            placeholder="you@company.com"
            value={email}
            onChange={(ev) => {
              setEmail(ev.target.value)
              if (emailError) setEmailError(null)
            }}
            error={emailError ?? undefined}
            disabled={submitting}
          />
          {SHOW_DEV_AUTH_OPTIONS ? (
            <details className="tl-auth__dev">
              <summary>Developer options</summary>
              <div className="tl-field">
                <label className="tl-field__label" htmlFor="login-role">
                  Assume role (local API)
                </label>
                <select
                  id="login-role"
                  className="tl-input"
                  value={assumeRole}
                  onChange={(ev) => setAssumeRole(ev.target.value as UserRole | '')}
                  disabled={submitting}
                >
                  {ROLES.map((r) => (
                    <option key={r.label} value={r.value}>
                      {r.label}
                    </option>
                  ))}
                </select>
                <p className="tl-auth__hint" style={{ marginTop: 8 }}>
                  Uses <code className="tl-micro">POST /api/v1/auth/dev-token</code> when the API has dev auth enabled.
                </p>
              </div>
            </details>
          ) : null}
          {error ? <p className="tl-auth__form-error">{error}</p> : null}
          <Button type="submit" disabled={submitting} style={{ marginTop: '0.15rem' }}>
            {submitting ? 'Signing in…' : 'Continue'}
          </Button>
        </form>
        <p className="tl-auth__hint" style={{ marginTop: '1.25rem', marginBottom: 0 }}>
          <button
            type="button"
            className="tl-link-btn"
            onClick={() => setForgotOpen(true)}
            style={{
              background: 'none',
              border: 'none',
              padding: 0,
              color: 'var(--tl-accent)',
              cursor: 'pointer',
              font: 'inherit',
              textDecoration: 'underline',
            }}
          >
            Forgot password?
          </button>{' '}
          — reset flows depend on your deployment (email/OAuth). This build uses JWT dev sign-in when enabled.
        </p>
      </Card>

      <Modal
        open={forgotOpen}
        title="Password recovery"
        onClose={() => setForgotOpen(false)}
        footer={
          <Button type="button" onClick={() => setForgotOpen(false)}>
            Close
          </Button>
        }
      >
        <p className="tl-body" style={{ fontSize: '0.875rem', margin: '0 0 0.75rem' }}>
          Password reset and email verification are not wired in this TreasuryLens deployment. Sign-in uses your API’s
          configured auth (for local development, <code className="tl-micro">POST /api/v1/auth/dev-token</code> after
          registration).
        </p>
        <p className="tl-micro" style={{ margin: 0 }}>
          For production, connect an identity provider (e.g. Cognito, Auth0) or add password credentials on the API —
          then enable the matching flow here.
        </p>
      </Modal>
    </AuthShell>
  )
}
