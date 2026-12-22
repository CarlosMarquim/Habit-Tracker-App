import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { MissingConfig } from './config/MissingConfig'
import { missingEnv } from './config/missingEnv'

// Nada que importe o cliente do servidor entra aqui: sem as variáveis ele quebraria antes de mostrar o aviso.
const missing = missingEnv(import.meta.env)
if (missing.length > 0) {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <MissingConfig missing={missing} />
    </StrictMode>,
  )
} else {
  void import('./bootstrap')
}
