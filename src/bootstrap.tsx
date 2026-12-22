import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import App from './App.tsx'
import { currentUserId } from './auth/currentUserId'
import { watchAccount } from './auth/watchAccount'
import { createQueryClient } from './data/queries'
import { supabase } from './data/supabase'
import { listenInstallPrompt } from './features/install/installPrompt'
import { syncOnlineState } from './offline/network'
import { flushOnHide, persistOptions } from './offline/persist'
import { restoreAndSend } from './offline/sync'

const queryClient = createQueryClient()
syncOnlineState()
watchAccount(supabase, queryClient)
flushOnHide(queryClient)
listenInstallPrompt()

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
