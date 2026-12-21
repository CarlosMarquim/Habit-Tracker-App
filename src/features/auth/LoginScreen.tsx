import { useEffect, useRef, useState, type FormEvent } from 'react'
import {
  isValidEmail,
  normalizeCode,
  sendLoginCode,
  signInWithGoogle,
  verifyLoginCode,
} from '../../auth/auth'
import { supabase } from '../../data/supabase'
import { AmbientLight } from '../../ui/AmbientLight'
import { Button } from '../../ui/Button'
import { CodeInput } from '../../ui/CodeInput'
import { Flame } from '../../ui/Flame'
import { TextField } from '../../ui/TextField'

export function LoginScreen() {
  const [step, setStep] = useState<'email' | 'code'>('email')
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [googleError, setGoogleError] = useState<string | null>(null)
  const [busy, setBusy] = useState<'send' | 'verify' | 'google' | null>(null)
  const codeForm = useRef<HTMLFormElement>(null)

  // O campo do código fica desligado durante a conferência e perde o foco; no erro, o foco volta para corrigir.
  useEffect(() => {
    if (step === 'code' && error && !busy) codeForm.current?.querySelector('input')?.focus()
  }, [step, error, busy])

  function clearErrors() {
    setError(null)
    setGoogleError(null)
  }

  async function handleSendCode(event: FormEvent) {
    event.preventDefault()
    if (busy) return
    clearErrors()
    if (!isValidEmail(email)) {
      setError('E-mail inválido.')
      return
    }
    setBusy('send')
    try {
      await sendLoginCode(supabase, email.trim())
      setStep('code')
    } catch {
      setError('Não foi possível enviar o código. Tente de novo em instantes.')
    } finally {
      setBusy(null)
    }
  }

  async function verify(input: string) {
    if (busy) return
    const normalized = normalizeCode(input)
    if (!normalized) {
      setError('O código tem 6 dígitos.')
      return
    }
    setBusy('verify')
    setError(null)
    try {
      await verifyLoginCode(supabase, email.trim(), normalized)
    } catch {
      setError('Código errado ou vencido. Peça outro.')
    } finally {
      setBusy(null)
    }
  }

  async function handleGoogle() {
    clearErrors()
    setBusy('google')
    try {
      await signInWithGoogle(supabase)
    } catch {
      setGoogleError('Não foi possível entrar com o Google. Tente de novo.')
    } finally {
      setBusy(null)
    }
  }

  function backToEmail() {
    setStep('email')
    setCode('')
    clearErrors()
  }

  return (
    <main className="lm-root app-login">
      <AmbientLight state="pendente" />
      <div className="app-login__column">
        <header className="flex flex-col items-center gap-3.5 pt-10 pb-4 text-center">
          <Flame size={64} />
          <h1 className="text-large-title font-bold">Lume</h1>
          <p className="text-callout text-label-2">
            {step === 'email' ? 'Entre na caverna.' : 'Digite o código de 6 dígitos que chegou no seu e-mail'}
          </p>
        </header>
        {step === 'email' ? (
          // noValidate: o aviso de e-mail inválido é o do app, não o do navegador
          <form noValidate onSubmit={(e) => void handleSendCode(e)} className="flex flex-col gap-3">
            <TextField
              label="Seu e-mail"
              type="email"
              autoComplete="email"
              placeholder="voce@exemplo.com"
              autoFocus
              value={email}
              onChange={(value) => {
                setEmail(value)
                setError(null)
              }}
              error={error ?? undefined}
            />
            <Button type="submit" size="lg" fullWidth loading={busy === 'send'} loadingLabel="Enviando..." disabled={busy !== null}>
              Enviar código
            </Button>
            <p className="text-center text-footnote text-label-3">ou</p>
            <Button variant="secondary" fullWidth onClick={() => void handleGoogle()} disabled={busy !== null}>
              Entrar com o Google
            </Button>
            {googleError ? (
              <p role="alert" className="text-center text-footnote font-medium">
                {googleError}
              </p>
            ) : null}
          </form>
        ) : (
          <form
            ref={codeForm}
            onSubmit={(e) => {
              e.preventDefault()
              void verify(code)
            }}
            className="flex flex-col gap-3"
          >
            <CodeInput
              autoFocus
              value={code}
              onChange={(value) => {
                setCode(value)
                setError(null)
              }}
              onComplete={(value) => void verify(value)}
              status={busy === 'verify' ? 'enviando' : error ? 'erro' : 'idle'}
              error={error ?? undefined}
            />
            <Button type="submit" size="lg" fullWidth disabled={busy !== null}>
              Entrar
            </Button>
            <Button variant="ghost" fullWidth onClick={backToEmail} disabled={busy !== null}>
              Usar outro e-mail
            </Button>
          </form>
        )}
      </div>
    </main>
  )
}
