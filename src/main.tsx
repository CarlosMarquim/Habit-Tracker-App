import { QueryClientProvider } from '@tanstack/react-query'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import './index.css'
import App from './App.tsx'
import { ToastProvider } from './app/ToastProvider'
import { shouldClearCache } from './auth/clearCache'
import { createQueryClient } from './data/queries'
import { supabase } from './data/supabase'

const queryClient = createQueryClient()

// Esvazia o cache ao sair da conta ou trocar de pessoa, para ninguém ver dados da anterior.
let previousUserId: string | null | undefined
supabase.auth.onAuthStateChange((event, session) => {
  const nextUserId = session?.user.id ?? null
  if (shouldClearCache(previousUserId, nextUserId, event)) queryClient.clear()
  previousUserId = nextUserId
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <ToastProvider>
          <App />
        </ToastProvider>
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
)
