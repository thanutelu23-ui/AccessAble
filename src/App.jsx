import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import LandingPage from './pages/LandingPage.jsx'
import DashboardPage from './pages/DashboardPage.jsx'
import AuthPage from './pages/AuthPage.jsx'
import PreferencesPage from './pages/PreferencesPage.jsx'
import VoiceAssistantPage from './pages/VoiceAssistantPage.jsx'
import RequireAuth from './components/RequireAuth.jsx'
import './App.css'
import './pages/remaining-phases.css'

const ExplorePage = lazy(() => import('./pages/ExplorePage.jsx'))
const PlaceDetailsPage = lazy(() => import('./pages/PlaceDetailsPage.jsx'))
const NavigationPage = lazy(() => import('./pages/NavigationPage.jsx'))
const ReportIssuePage = lazy(() => import('./pages/ReportIssuePage.jsx'))
const MyReportsPage = lazy(() => import('./pages/MyReportsPage.jsx'))
const AdminDashboardPage = lazy(() => import('./pages/AdminDashboardPage.jsx'))

function App() {
  return (
    <Suspense fallback={<main className="auth-loading" aria-live="polite">Loading AccessAble…</main>}>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={<AuthPage />} />
        <Route path="/register" element={<AuthPage isRegister />} />
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/preferences" element={<PreferencesPage />} />
        <Route path="/assistant" element={<RequireAuth><VoiceAssistantPage /></RequireAuth>} />
        <Route path="/explore" element={<ExplorePage />} />
        <Route path="/places/:placeId" element={<PlaceDetailsPage />} />
        <Route path="/navigation" element={<NavigationPage />} />
        <Route path="/reports/new" element={<RequireAuth><ReportIssuePage /></RequireAuth>} />
        <Route path="/reports" element={<RequireAuth><MyReportsPage /></RequireAuth>} />
        <Route path="/admin" element={<RequireAuth adminOnly><AdminDashboardPage /></RequireAuth>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  )
}

export default App
