import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import type { TokenResponse, UserResponse, UserRole } from '@/api/types'
import { apiFetch, readJson } from '@/lib/http'

const TOKEN_KEY = 'tl_access_token'

type AuthContextValue = {
  token: string | null
  user: UserResponse | null
  authLoading: boolean
  loginDev: (email: string, assumeRole?: UserRole | '') => Promise<void>
  register: (email: string, fullName: string) => Promise<void>
  logout: () => void
  /** Reloads `/api/v1/auth/me` into `user` (e.g. after profile update). */
  refreshUser: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(() => localStorage.getItem(TOKEN_KEY))
  const [user, setUser] = useState<UserResponse | null>(null)
  const [authLoading, setAuthLoading] = useState(() => !!localStorage.getItem(TOKEN_KEY))

  useEffect(() => {
    if (!token) {
      setUser(null)
      setAuthLoading(false)
      return
    }

    let cancelled = false
    ;(async () => {
      setAuthLoading(true)
      try {
        const res = await apiFetch('/api/v1/auth/me', { token })
        const me = await readJson<UserResponse>(res)
        if (!cancelled) setUser(me)
      } catch {
        if (!cancelled) {
          localStorage.removeItem(TOKEN_KEY)
          setToken(null)
          setUser(null)
        }
      } finally {
        if (!cancelled) setAuthLoading(false)
      }
    })()

    return () => {
      cancelled = true
    }
  }, [token])

  const loginDev = useCallback(async (email: string, assumeRole?: UserRole | '') => {
    const body: { email: string; assumeRole?: UserRole } = { email: email.trim().toLowerCase() }
    if (assumeRole) body.assumeRole = assumeRole
    const res = await apiFetch('/api/v1/auth/dev-token', { method: 'POST', json: body })
    const tr = await readJson<TokenResponse>(res)
    localStorage.setItem(TOKEN_KEY, tr.accessToken)
    setToken(tr.accessToken)
  }, [])

  const register = useCallback(async (email: string, fullName: string) => {
    const res = await apiFetch('/api/v1/auth/register', {
      method: 'POST',
      json: { email: email.trim().toLowerCase(), fullName: fullName.trim() },
    })
    await readJson<UserResponse>(res)
  }, [])

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY)
    setToken(null)
    setUser(null)
  }, [])

  const refreshUser = useCallback(async () => {
    if (!token) return
    try {
      const res = await apiFetch('/api/v1/auth/me', { token })
      const me = await readJson<UserResponse>(res)
      setUser(me)
    } catch {
      /* keep stale user; caller may toast */
    }
  }, [token])

  const value = useMemo(
    () => ({
      token,
      user,
      authLoading,
      loginDev,
      register,
      logout,
      refreshUser,
    }),
    [token, user, authLoading, loginDev, register, logout, refreshUser],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider')
  }
  return ctx
}
