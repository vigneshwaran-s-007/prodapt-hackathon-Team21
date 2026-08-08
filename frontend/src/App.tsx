import { Routes, Route, Navigate } from 'react-router-dom'
import { AppLayout } from '@/components/AppLayout'
import { LoginPage } from '@/pages/LoginPage'
import { OnboardingPage } from '@/pages/OnboardingPage'
import { ShowcasePage } from '@/pages/ShowcasePage'
import { MovieDetailPage } from '@/pages/MovieDetailPage'
import { SeatMapPage } from '@/pages/SeatMapPage'
import { HistoryPage } from '@/pages/HistoryPage'

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/onboarding" element={<OnboardingPage />} />

      <Route element={<AppLayout />}>
        <Route path="/showcase" element={<ShowcasePage />} />
        <Route path="/movie/:id" element={<MovieDetailPage />} />
        <Route path="/seat-map/:showId" element={<SeatMapPage />} />
        <Route path="/history" element={<HistoryPage />} />
      </Route>

      <Route path="/" element={<Navigate to="/login" replace />} />
      <Route path="*" element={<Navigate to="/showcase" replace />} />
    </Routes>
  )
}
