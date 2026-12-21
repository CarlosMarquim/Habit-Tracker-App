import { useIsMutating } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { QueryBoundary } from '../../app/QueryBoundary'
import { madeByPerson } from '../../app/useOptimistic'
import { useToast } from '../../app/useToast'
import { signOut } from '../../auth/auth'
import type { Theme } from '../../data/records'
import { supabase } from '../../data/supabase'
import { Button } from '../../ui/Button'
import { ConfirmDialog } from '../../ui/ConfirmDialog'
import { ScreenHeader } from '../../ui/ScreenHeader'
import { SegmentedControl } from '../../ui/SegmentedControl'
import { Skeleton } from '../../ui/Skeleton'
import { TextField } from '../../ui/TextField'
import { useProfile } from './useProfile'

const NAME_MAX = 60
const THEMES: { value: Theme; label: string }[] = [
  { value: 'dark', label: 'Escuro' },
  { value: 'light', label: 'Claro' },
  { value: 'system', label: 'Automático' },
]

/** Nome, tema e sair da conta (Ajustes, AjustesSair). */
export function SettingsScreen() {
  const navigate = useNavigate()
  const { query, profile, setName, setTheme } = useProfile()
  return (
    <>
      <ScreenHeader title="Ajustes" onBack={() => void navigate('/')} />
      <QueryBoundary queries={[query]} skeleton={<Skeleton variant="lista" />}>
        <NameField name={profile?.name ?? ''} onSave={setName} />
        <div className="grid gap-1.5">
          <p className="m-0 text-footnote text-label-2">Tema</p>
          <SegmentedControl label="Tema" options={THEMES} value={profile?.theme ?? 'system'} onChange={(value) => setTheme(value as Theme)} />
        </div>
      </QueryBoundary>
      {/* Fora da espera: dá para sair mesmo se o perfil não carregar. */}
      <SignOut />
    </>
  )
}

/** Salva ao sair do campo. Enquanto a pessoa não digita, acompanha o que está guardado. */
function NameField({ name, onSave }: { name: string; onSave: (name: string) => void }) {
  const [draft, setDraft] = useState<string | null>(null)

  function commit() {
    if (draft === null) return
    onSave(draft)
    setDraft(null)
  }

  // No iPhone, tocar num botão não tira o foco do campo: sair da tela também salva.
  const latest = useRef(commit)
  useEffect(() => {
    latest.current = commit
  })
  useEffect(() => () => latest.current(), [])

  return (
    <form
      noValidate
      onBlur={commit}
      onSubmit={(e) => {
        e.preventDefault()
        if (document.activeElement instanceof HTMLElement) document.activeElement.blur() // salva e fecha o teclado
      }}
    >
      <TextField label="Nome" value={draft ?? name} maxLength={NAME_MAX} autoComplete="given-name" onChange={setDraft} />
    </form>
  )
}

const BACK = 'Para voltar, entre de novo com seu e-mail ou com o Google.'

function signOutText(unsaved: number): string {
  if (unsaved === 0) return BACK
  const count = unsaved === 1 ? '1 mudança ainda não foi salva e pode se perder' : `${unsaved} mudanças ainda não foram salvas e podem se perder`
  return `${count} se você sair agora. O melhor é esperar a conexão. ${BACK}`
}

function SignOut() {
  const toast = useToast()
  const unsaved = useIsMutating({ predicate: madeByPerson })
  const [asking, setAsking] = useState(false)
  const [leaving, setLeaving] = useState(false)

  async function leave() {
    setLeaving(true)
    try {
      await signOut(supabase) // quem troca a tela pelo login é a sessão, em App
    } catch {
      toast.show({ message: 'Não foi possível sair. Tente de novo.', icon: 'fechar' })
    }
    setLeaving(false)
    setAsking(false)
  }

  return (
    <>
      <Button variant="secondary" fullWidth className="mt-4" onClick={() => setAsking(true)}>Sair da conta</Button>
      <ConfirmDialog
        open={asking}
        tone="neutral"
        title="Sair da conta?"
        text={signOutText(unsaved)}
        confirmLabel="Sair da conta"
        loading={leaving}
        loadingLabel="Saindo..."
        onCancel={() => setAsking(false)}
        onConfirm={() => void leave()}
      />
    </>
  )
}
