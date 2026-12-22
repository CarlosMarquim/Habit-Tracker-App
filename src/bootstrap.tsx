import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import App from './App.tsx'
import { storedSession } from './auth/storedSession'
import { watchAccount } from './auth/watchAccount'
import { createQueryClient } from './data/queries'
import { supabase } from './data/supabase'
import { listenInstallPrompt } from './features/install/installPrompt'
import { flushOnHide, persistOptions } from './offline/persist'
import { restoreAndSend } from './offline/sync'

const queryClient = createQueryClient()
watchAccount(supabase, queryClient)
flushOnHide(queryClient)
listenInstallPrompt()

/** Quem está na conta. Sem internet e com o login vencido, o supabase-js não diz: vale a sessão guardada. */
async function currentUserId(): Promise<string | null> {
  try {
    const { data, error } = await supabase.auth.getSession()
    if (!error) return data.session?.user.id ?? null
  } catch {
    // segue para a sessão guardada
  }
  return storedSession()?.user.id ?? null
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <PersistQueryClientProvider
      client={queryClient}
      persistOptions={persistOptions}
      onSuccess={() => restoreAndSend(queryClient, currentUserId)}
    >
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </PersistQueryClientProvider>
  </StrictMode>,
)
