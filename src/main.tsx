import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import './index.css'
import App from './App.tsx'
import { watchAccount } from './auth/watchAccount'
import { createQueryClient } from './data/queries'
import { supabase } from './data/supabase'
import { flushOnHide, persistOptions } from './offline/persist'

const queryClient = createQueryClient()
watchAccount(supabase, queryClient)
flushOnHide(queryClient)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <PersistQueryClientProvider client={queryClient} persistOptions={persistOptions}>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </PersistQueryClientProvider>
  </StrictMode>,
)
