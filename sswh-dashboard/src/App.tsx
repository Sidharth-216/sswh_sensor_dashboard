import { AppRoutes } from './routes'
import { AuthProvider } from './auth/AuthProvider'
import { DemoModeProvider } from './data/DemoModeContext'

export default function App() {
  return (
    <AuthProvider>
      <DemoModeProvider>
        <AppRoutes />
      </DemoModeProvider>
    </AuthProvider>
  )
}
