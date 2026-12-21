import { AppRoutes } from './app/router'
import { useSession } from './auth/useSession'
import { LoginScreen } from './features/auth/LoginScreen'

function App() {
  const { session, loading } = useSession()
  // Enquanto lê a sessão guardada fica só o fundo, para o login não piscar para quem já entrou.
  if (loading) return null
  return session ? <AppRoutes /> : <LoginScreen />
}

export default App
