import { lazy, Suspense } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider } from '@/auth/AuthContext'
import { ThemeProvider } from '@/context/ThemeContext'
import { ToastProvider } from '@/context/ToastContext'
import { RequireAuth } from '@/auth/RequireAuth'
import { AppShell } from '@/layouts/AppShell'
import { PageLoadingFallback } from '@/components/routes/PageLoadingFallback'

const LandingPage = lazy(() =>
  import('@/pages/LandingPage').then((m) => ({ default: m.LandingPage })),
)
const LoginPage = lazy(() => import('@/pages/LoginPage').then((m) => ({ default: m.LoginPage })))
const SignupPage = lazy(() => import('@/pages/SignupPage').then((m) => ({ default: m.SignupPage })))
const AdminPage = lazy(() => import('@/pages/AdminPage').then((m) => ({ default: m.AdminPage })))
const AiAssistantPage = lazy(() =>
  import('@/pages/AiAssistantPage').then((m) => ({ default: m.AiAssistantPage })),
)
const AlertsPage = lazy(() => import('@/pages/AlertsPage').then((m) => ({ default: m.AlertsPage })))
const AssetDetailPage = lazy(() =>
  import('@/pages/AssetDetailPage').then((m) => ({ default: m.AssetDetailPage })),
)
const DashboardPage = lazy(() =>
  import('@/pages/DashboardPage').then((m) => ({ default: m.DashboardPage })),
)
const NotFoundPage = lazy(() =>
  import('@/pages/NotFoundPage').then((m) => ({ default: m.NotFoundPage })),
)
const PortfoliosPage = lazy(() =>
  import('@/pages/PortfoliosPage').then((m) => ({ default: m.PortfoliosPage })),
)
const ReportsPage = lazy(() => import('@/pages/ReportsPage').then((m) => ({ default: m.ReportsPage })))
const SettingsPage = lazy(() =>
  import('@/pages/SettingsPage').then((m) => ({ default: m.SettingsPage })),
)
const TransactionsPage = lazy(() =>
  import('@/pages/TransactionsPage').then((m) => ({ default: m.TransactionsPage })),
)
const LeaguesHubPage = lazy(() =>
  import('@/pages/LeaguesHubPage').then((m) => ({ default: m.LeaguesHubPage })),
)
const LeagueCreatePage = lazy(() =>
  import('@/pages/LeagueCreatePage').then((m) => ({ default: m.LeagueCreatePage })),
)
const LeagueJoinPage = lazy(() =>
  import('@/pages/LeagueJoinPage').then((m) => ({ default: m.LeagueJoinPage })),
)
const LeagueDetailPage = lazy(() =>
  import('@/pages/LeagueDetailPage').then((m) => ({ default: m.LeagueDetailPage })),
)

export default function App() {
  return (
    <BrowserRouter>
      <ThemeProvider>
        <AuthProvider>
          <ToastProvider>
            <Suspense fallback={<PageLoadingFallback />}>
              <Routes>
                <Route path="/" element={<LandingPage />} />
                <Route path="/login" element={<LoginPage />} />
                <Route path="/signup" element={<SignupPage />} />

                <Route element={<RequireAuth />}>
                  <Route path="/app" element={<AppShell />}>
                    <Route index element={<Navigate to="dashboard" replace />} />
                    <Route path="dashboard" element={<DashboardPage />} />
                    <Route path="portfolios" element={<PortfoliosPage />} />
                    <Route path="asset/:symbol" element={<AssetDetailPage />} />
                    <Route path="transactions" element={<TransactionsPage />} />
                    <Route path="leagues" element={<LeaguesHubPage />} />
                    <Route path="leagues/new" element={<LeagueCreatePage />} />
                    <Route path="leagues/join" element={<LeagueJoinPage />} />
                    <Route path="leagues/:leagueId" element={<LeagueDetailPage />} />
                    <Route path="alerts" element={<AlertsPage />} />
                    <Route path="reports" element={<ReportsPage />} />
                    <Route path="ai" element={<AiAssistantPage />} />
                    <Route path="admin" element={<AdminPage />} />
                    <Route path="settings" element={<SettingsPage />} />
                  </Route>
                </Route>

                <Route path="*" element={<NotFoundPage />} />
              </Routes>
            </Suspense>
          </ToastProvider>
        </AuthProvider>
      </ThemeProvider>
    </BrowserRouter>
  )
}
