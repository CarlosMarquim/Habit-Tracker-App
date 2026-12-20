import { useState, type FormEvent } from 'react'
import { supabase } from '../data/supabase'
import {
  isValidEmail,
  normalizeCode,
  sendLoginCode,
  signInWithGoogle,
  verifyLoginCode,
} from './auth'

export function LoginScreen() {
  const [step, setStep] = useState<'email' | 'code'>('email')
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function handleSendCode(event: FormEvent) {
    event.preventDefault()
    if (!isValidEmail(email)) {
      setError('E-mail inválido.')
      return
    }
    setBusy(true)
    setError(null)
    try {
      await sendLoginCode(supabase, email.trim())
      setStep('code')
    } catch {
      setError('Não foi possível enviar o código. Tente de novo em instantes.')
    } finally {
      setBusy(false)
    }
  }

  async function handleVerify(event: FormEvent) {
    event.preventDefault()
    const normalized = normalizeCode(code)
    if (!normalized) {
      setError('O código tem 6 dígitos.')
      return
    }
    setBusy(true)
    setError(null)
    try {
      await verifyLoginCode(supabase, email.trim(), normalized)
    } catch {
      setError('Código errado ou vencido. Peça outro.')
    } finally {
      setBusy(false)
    }
  }

  async function handleGoogle() {
    setBusy(true)
    setError(null)
    try {
      await signInWithGoogle(supabase)
    } catch {
      setError('Não foi possível entrar com o Google. Tente de novo.')
    } finally {
      setBusy(false)
    }
  }

  function useOtherEmail() {
    setStep('email')
    setCode('')
    setError(null)
  }

  return (
    <section>
      <h1>Entrar</h1>
      {step === 'email' ? (
        <form onSubmit={handleSendCode}>
          <label>
            Seu e-mail
            <input
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>
          <button type="submit" disabled={busy}>
            Enviar código
          </button>
        </form>
      ) : (
        <form onSubmit={handleVerify}>
          <p>Digite o código de 6 dígitos que chegou no seu e-mail</p>
          <input
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            aria-label="Código"
            value={code}
            onChange={(e) => setCode(e.target.value)}
          />
          <button type="submit" disabled={busy}>
            Entrar
          </button>
          <button type="button" onClick={useOtherEmail}>
            Usar outro e-mail
          </button>
        </form>
      )}
      <button type="button" onClick={handleGoogle} disabled={busy}>
        Entrar com o Google
      </button>
      {error && <p role="alert">{error}</p>}
    </section>
  )
}
