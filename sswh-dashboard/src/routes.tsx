import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { ProtectedRoute } from './auth/ProtectedRoute'
import { PublicOnlyRoute } from './auth/PublicOnlyRoute'
import { AppLayout } from './components/layout/AppLayout'
import { Dashboard } from './pages/Dashboard'
import { Device } from './pages/Device'
import { Landing } from './pages/Landing'
import { Login } from './pages/Login'
import { NotFound } from './pages/NotFound'
import { SignUp } from './pages/SignUp'

const Control = lazy(() =>
  import('./pages/Control').then(({ Control: ControlPage }) => ({
    default: ControlPage,
  })),
)
const History = lazy(() =>
  import('./pages/History').then(({ History: HistoryPage }) => ({
    default: HistoryPage,
  })),
)

export function AppRoutes() {
  return (
    <Routes>
      <Route index element={<Landing />} />
      <Route
        path="login"
        element={
          <PublicOnlyRoute>
            <Login />
          </PublicOnlyRoute>
        }
      />
      <Route
        path="signup"
        element={
          <PublicOnlyRoute>
            <SignUp />
          </PublicOnlyRoute>
        }
      />
      <Route
        element={
          <ProtectedRoute>
            <AppLayout />
          </ProtectedRoute>
        }
      >
        <Route path="dashboard" element={<Dashboard />} />
        <Route
          path="history"
          element={
            <Suspense fallback={<p role="status">Loading history…</p>}>
              <History />
            </Suspense>
          }
        />
        <Route path="device" element={<Device />} />
        <Route
          path="control"
          element={
            <ProtectedRoute requiredRole="admin">
              <Suspense fallback={<p role="status">Loading controls…</p>}>
                <Control />
              </Suspense>
            </ProtectedRoute>
          }
        />
      </Route>
      <Route path="not-found" element={<NotFound />} />
      <Route path="*" element={<Navigate to="/not-found" replace />} />
    </Routes>
  )
}
