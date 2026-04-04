import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '@/auth/AuthContext'
import { Skel } from '@/components/ui/Skel'

export function RequireAuth() {
  const { token, authLoading } = useAuth()
  const location = useLocation()

  if (authLoading) {
    return (
      <div
        style={{
          minHeight: '100dvh',
          display: 'grid',
          placeItems: 'center',
          background: 'var(--tl-bg-base)',
          color: 'var(--tl-text-muted)',
          fontSize: '0.875rem',
        }}
      >
        <div style={{ textAlign: 'center' }}>
          <Skel style={{ width: 48, height: 48, borderRadius: 12, margin: '0 auto 1rem' }} />
          <span className="tl-micro">Loading workspace…</span>
        </div>
      </div>
    )
  }

  if (!token) {
    const from = `${location.pathname}${location.search}`
    return <Navigate to="/login" replace state={{ from }} />
  }

  return <Outlet />
}
