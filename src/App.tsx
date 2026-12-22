import { Navigate, useLocation } from 'react-router'
import { AppRoutes } from './app/router'
import { ToastProvider } from './app/ToastProvider'
import { useSession } from './auth/useSession'
import { LoginScreen } from './features/auth/LoginScreen'
import { InstallGate } from './features/install/InstallGate'
import { EmptyState } from './ui/EmptyState'

function App() {
  const { session, loading, failed, retry } = useSession()
  const { pathname } = useLocation()
  // Enquanto lê a sessão guardada fica só o fundo, para o login não piscar para quem já entrou.
  if (loading) return null
  if (failed) {
    return (
      <EmptyState
        icon="semrede"
        text="Não foi possível abrir sua conta."
        actionLabel="Tentar de novo"
        onAction={retry}
      />
    )
  }
  if (!session) {
    return (
      <>
        {/* Quem entrar agora começa por Hoje, não na tela em que a pessoa anterior estava. */}
        {pathname === '/' ? null : <Navigate to="/" replace />}
        <InstallGate>
          <LoginScreen />
        </InstallGate>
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
