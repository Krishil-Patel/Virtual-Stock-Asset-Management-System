import { useEffect, useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '@/auth/AuthContext'
import { resolvePostAuthPath } from '@/auth/redirect'
import { AuthShell } from '@/components/auth/AuthShell'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import { ApiError } from '@/lib/http'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function SignupPage() {
  const { token, user, authLoading, register, loginDev } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const redirectTo = resolvePostAuthPath(location.state)

  const [email, setEmail] = useState('')
  const [fullName, setFullName] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [emailError, setEmailError] = useState<string | null>(null)
  const [nameError, setNameError] = useState<string | null>(null)

  useEffect(() => {
    if (!authLoading && token && user) {
      navigate(redirectTo, { replace: true })
    }
  }, [authLoading, token, user, navigate, redirectTo])

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setEmailError(null)
    setNameError(null)

    const em = email.trim().toLowerCase()
    const name = fullName.trim()
    if (!em) {
      setEmailError('Enter your work email.')
      return
    }
    if (!EMAIL_RE.test(em)) {
      setEmailError('Enter a valid email address.')
      return
    }
    if (!name) {
      setNameError('Enter your full name.')
      return
    }
    if (name.length < 2) {
      setNameError('Enter at least 2 characters.')
      return
    }

    setSubmitting(true)
    try {
      await register(em, name)
      await loginDev(em)
      navigate(redirectTo, { replace: true })
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : 'Registration failed'
      setError(msg)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AuthShell
      footer={
        <>
          <p style={{ margin: '0 0 0.5rem' }}>
            Already have access?{' '}
            <Link to="/login" state={location.state}>
              Sign in
            </Link>
          </p>
          <p style={{ margin: 0 }}>
            <Link to="/">Back to home</Link>
          </p>
        </>
      }
    >
      <Card className="tl-animate-in">
        <h1 className="tl-page-title tl-auth-card__title">Create account</h1>
        <p className="tl-auth-card__lead">
          Register your email and name with the TreasuryLens API. You will be signed in automatically when registration
          succeeds.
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
          <Input
            label="Full name"
            name="name"
            type="text"
            autoComplete="name"
            placeholder="Jane Doe"
            value={fullName}
            onChange={(ev) => {
              setFullName(ev.target.value)
              if (nameError) setNameError(null)
            }}
            error={nameError ?? undefined}
            disabled={submitting}
          />
          {error ? <p className="tl-auth__form-error">{error}</p> : null}
          <Button type="submit" disabled={submitting} style={{ marginTop: '0.15rem' }}>
            {submitting ? 'Creating account…' : 'Create account'}
          </Button>
        </form>
        <p className="tl-auth__hint" style={{ marginTop: '1.25rem', marginBottom: 0 }}>
          By continuing you agree that your organization controls this deployment and its data retention policies.
        </p>
      </Card>
    </AuthShell>
  )
}
