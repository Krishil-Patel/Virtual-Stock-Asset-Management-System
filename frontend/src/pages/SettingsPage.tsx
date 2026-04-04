import { useCallback, useEffect, useMemo, useState } from 'react'
import type { AccountSettingsResponse, UserPreferencesResponse, UserResponse } from '@/api/types'
import { useAuth } from '@/auth/AuthContext'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { Switch } from '@/components/ui/Switch'
import { SectionSkeleton } from '@/components/ui/skeletons/SectionSkeleton'
import { useTheme } from '@/context/ThemeContext'
import { useToast } from '@/context/ToastContext'
import { apiFetch, getErrorMessage, readJson } from '@/lib/http'

const TIMEZONES = [
  'UTC',
  'America/New_York',
  'America/Chicago',
  'America/Denver',
  'America/Los_Angeles',
  'America/Toronto',
  'Europe/London',
  'Europe/Paris',
  'Europe/Berlin',
  'Asia/Dubai',
  'Asia/Singapore',
  'Asia/Tokyo',
  'Australia/Sydney',
] as const

const CURRENCIES = ['USD', 'EUR', 'GBP', 'CHF', 'JPY', 'CAD', 'AUD'] as const

export function SettingsPage() {
  const { token, refreshUser } = useAuth()
  const { showToast } = useToast()
  const { theme, setTheme } = useTheme()

  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)

  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [role, setRole] = useState<string>('')

  const [timezone, setTimezone] = useState('UTC')
  const [displayCurrency, setDisplayCurrency] = useState('USD')
  const [emailNotif, setEmailNotif] = useState(true)
  const [pushNotif, setPushNotif] = useState(false)
  const [alertDigest, setAlertDigest] = useState(true)

  const [savingProfile, setSavingProfile] = useState(false)
  const [savingPrefs, setSavingPrefs] = useState(false)

  const applySettings = useCallback((data: AccountSettingsResponse) => {
    const { profile, preferences } = data
    setFullName(profile.fullName ?? '')
    setEmail(profile.email ?? '')
    setRole(profile.role ?? '')
    setTimezone(preferences.timezone || 'UTC')
    setDisplayCurrency(preferences.displayCurrency || 'USD')
    setEmailNotif(preferences.emailNotificationsEnabled)
    setPushNotif(preferences.pushNotificationsEnabled)
    setAlertDigest(preferences.alertDigestEnabled)
  }, [])

  const loadSettings = useCallback(async () => {
    if (!token) return
    setLoading(true)
    setLoadError(null)
    try {
      const res = await apiFetch('/api/v1/account/settings', { token })
      const data = await readJson<AccountSettingsResponse>(res)
      applySettings(data)
    } catch (e) {
      setLoadError(getErrorMessage(e))
    } finally {
      setLoading(false)
    }
  }, [token, applySettings])

  useEffect(() => {
    void loadSettings()
  }, [loadSettings])

  async function saveProfile() {
    if (!token) return
    const name = fullName.trim()
    if (!name) {
      showToast('Display name is required', 'error')
      return
    }
    setSavingProfile(true)
    try {
      const res = await apiFetch('/api/v1/account/profile', {
        method: 'PATCH',
        token,
        json: { fullName: name },
      })
      await readJson<UserResponse>(res)
      await refreshUser()
      showToast('Profile updated', 'success')
      void loadSettings()
    } catch (e) {
      showToast(getErrorMessage(e), 'error')
    } finally {
      setSavingProfile(false)
    }
  }

  async function savePreferences() {
    if (!token) return
    setSavingPrefs(true)
    try {
      const res = await apiFetch('/api/v1/account/preferences', {
        method: 'PATCH',
        token,
        json: {
          timezone: timezone.trim() || undefined,
          displayCurrency: displayCurrency.trim().toUpperCase() || undefined,
          emailNotificationsEnabled: emailNotif,
          pushNotificationsEnabled: pushNotif,
          alertDigestEnabled: alertDigest,
        },
      })
      const updated = await readJson<UserPreferencesResponse>(res)
      setTimezone(updated.timezone)
      setDisplayCurrency(updated.displayCurrency)
      setEmailNotif(updated.emailNotificationsEnabled)
      setPushNotif(updated.pushNotificationsEnabled)
      setAlertDigest(updated.alertDigestEnabled)
      showToast('Workspace & notification preferences saved', 'success')
    } catch (e) {
      showToast(getErrorMessage(e), 'error')
    } finally {
      setSavingPrefs(false)
    }
  }

  function roleTone(r: string): 'accent' | 'teal' | 'neutral' | 'warning' {
    if (r === 'ADMIN') return 'accent'
    if (r === 'ANALYST') return 'teal'
    if (r === 'AUDITOR') return 'warning'
    return 'neutral'
  }

  const timezoneOptions = useMemo(() => {
    const base: string[] = [...TIMEZONES]
    if (timezone && !base.includes(timezone)) {
      base.unshift(timezone)
    }
    return base
  }, [timezone])

  const currencyOptions = useMemo(() => {
    const base: string[] = [...CURRENCIES]
    const c = displayCurrency?.toUpperCase()
    if (c && !base.includes(c)) {
      base.unshift(c)
    }
    return base
  }, [displayCurrency])

  return (
    <div className="tl-page tl-animate-in">
      <header className="tl-page-header">
        <div>
          <h1 className="tl-page-title">Settings</h1>
          <p className="tl-page-subtitle">Profile, workspace defaults, and notification preferences from your account.</p>
        </div>
      </header>

      {loading ? (
        <div style={{ maxWidth: 560 }}>
          <SectionSkeleton />
        </div>
      ) : loadError ? (
        <Card style={{ maxWidth: 560 }}>
          <p className="tl-body" style={{ fontSize: '0.875rem', margin: 0 }}>
            {loadError}
          </p>
          <Button style={{ marginTop: 16 }} size="sm" type="button" onClick={() => void loadSettings()}>
            Retry
          </Button>
        </Card>
      ) : (
        <div style={{ display: 'grid', gap: '1.25rem', maxWidth: 560 }}>
          <Card>
            <h2 className="tl-section-title">Appearance</h2>
            <p className="tl-micro" style={{ margin: '0 0 1rem' }}>
              Matches the top bar theme toggle — stored in this browser as <code className="tl-micro">tl-theme</code>.
            </p>
            <Switch
              variant="inline"
              label="Dark workspace"
              checked={theme === 'dark'}
              onCheckedChange={(on) => setTheme(on ? 'dark' : 'light')}
            />
          </Card>
          <Card>
            <h2 className="tl-section-title">Profile</h2>
            <p className="tl-micro" style={{ margin: '0 0 1rem' }}>
              Email is tied to your sign-in identity and cannot be changed here.
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <Input
                label="Display name"
                name="fullName"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                autoComplete="name"
              />
              <Input label="Email" name="email" type="email" value={email} readOnly disabled />
              <div className="tl-field" style={{ margin: 0 }}>
                <span className="tl-field__label">Role</span>
                <div>
                  <Badge tone={roleTone(role)}>{role || '—'}</Badge>
                  <span className="tl-micro" style={{ marginLeft: 8 }}>
                    Assigned by your administrator
                  </span>
                </div>
              </div>
              <Button
                type="button"
                size="sm"
                style={{ alignSelf: 'flex-start' }}
                disabled={savingProfile}
                onClick={() => void saveProfile()}
              >
                {savingProfile ? 'Saving…' : 'Save profile'}
              </Button>
            </div>
          </Card>

          <Card>
            <h2 className="tl-section-title">Workspace</h2>
            <p className="tl-micro" style={{ margin: '0 0 1rem' }}>
              Defaults for how amounts and timestamps are interpreted in the UI (reports may use separate options).
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <Select
                id="tl-tz"
                label="Timezone"
                value={timezone}
                onChange={(e) => setTimezone(e.target.value)}
                options={timezoneOptions.map((tz) => ({
                  value: tz,
                  label: tz.replace(/_/g, ' '),
                }))}
                style={{ margin: 0 }}
              />
              <Select
                id="tl-ccy"
                label="Display currency"
                value={displayCurrency}
                onChange={(e) => setDisplayCurrency(e.target.value)}
                options={currencyOptions.map((c) => ({ value: c, label: c }))}
                style={{ margin: 0 }}
              />
            </div>
          </Card>

          <Card>
            <h2 className="tl-section-title">Notifications</h2>
            <p className="tl-micro" style={{ margin: '0 0 0.5rem' }}>
              Delivery channels will respect these toggles as email and push integrations roll out.
            </p>
            <div>
              <Switch
                label="Email notifications"
                description="Portfolio and system messages via email"
                checked={emailNotif}
                onCheckedChange={setEmailNotif}
              />
              <Switch
                label="Push notifications"
                description="Browser or device alerts when supported"
                checked={pushNotif}
                onCheckedChange={setPushNotif}
              />
              <Switch
                label="Alert digest"
                description="Periodic summary of open and recent alerts"
                checked={alertDigest}
                onCheckedChange={setAlertDigest}
              />
            </div>
            <Button
              type="button"
              size="sm"
              style={{ marginTop: '1rem' }}
              disabled={savingPrefs}
              onClick={() => void savePreferences()}
            >
              {savingPrefs ? 'Saving…' : 'Save workspace & notifications'}
            </Button>
          </Card>
        </div>
      )}
    </div>
  )
}
