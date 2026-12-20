import { LoginScreen } from './auth/LoginScreen'
import { signOut } from './auth/auth'
import { useSession } from './auth/useSession'
import { supabase } from './data/supabase'

function App() {
  const { session, loading } = useSession()

  return (
    <main>
      {loading ? (
        <p>Carregando…</p>
      ) : !session ? (
        <LoginScreen />
      ) : (
        <>
          <p>Entrou como {session.user.email}</p>
          <button type="button" onClick={() => void signOut(supabase)}>
            Sair
          </button>
        </>
      )}
    </main>
  )
}

export default App
