import { Navigate, useLocation } from 'react-router'
import { AppRoutes } from './app/router'
import { ToastProvider } from './app/ToastProvider'
import { useSession } from './auth/useSession'
import { LoginScreen } from './features/auth/LoginScreen'

function App() {
  const { session, loading } = useSession()
  const { pathname } = useLocation()
  // Enquanto lê a sessão guardada fica só o fundo, para o login não piscar para quem já entrou.
  if (loading) return null
  if (!session) {
    return (
      <>
        {/* Quem entrar agora começa por Hoje, não na tela em que a pessoa anterior estava. */}
        {pathname === '/' ? null : <Navigate to="/" replace />}
        <LoginScreen />
      </>
    )
  }
  // Uma moldura por conta: os avisos (e o "Desfazer") de quem saiu somem junto, inclusive os que chegam tarde.
  return (
    <ToastProvider key={session.user.id}>
      <AppRoutes />
    </ToastProvider>
  )
}

export default App
