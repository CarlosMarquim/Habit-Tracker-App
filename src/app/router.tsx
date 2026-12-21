import { Navigate, Route, Routes, useNavigate } from 'react-router'
import { signOut } from '../auth/auth'
import { supabase } from '../data/supabase'
import { EmptyState } from '../ui/EmptyState'
import type { IconName } from '../ui/Icon'
import { ScreenHeader } from '../ui/ScreenHeader'
import { Shell } from './Shell'
import { useToast } from './useToast'

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<Shell />}>
        <Route index element={<TodayPlaceholder />} />
        <Route path="tarefas" element={<Placeholder title="Tarefas" icon="tarefas" text="Suas tarefas vão aparecer aqui." />} />
        <Route path="habitos" element={<Placeholder title="Hábitos" icon="habitos" text="Seus hábitos vão aparecer aqui." />} />
        <Route path="agenda" element={<Placeholder title="Agenda" icon="agenda" text="Sua semana vai aparecer aqui." />} />
        <Route path="agenda/rotina" element={<Placeholder title="Rotina base" icon="repetir" text="Sua rotina vai aparecer aqui." backTo="/agenda" />} />
        <Route path="agenda/tipos" element={<Placeholder title="Tipos de bloco" icon="agenda" text="Seus tipos de bloco vão aparecer aqui." backTo="/agenda" />} />
        <Route path="metas" element={<Placeholder title="Metas" icon="metas" text="Suas metas vão aparecer aqui." />} />
      </Route>
      <Route element={<Shell tabBar={false} />}>
        <Route path="ajustes" element={<SettingsPlaceholder />} />
        <Route path="comecar" element={<Placeholder title="Começar" icon="fogo" text="Seus primeiros passos vão aparecer aqui." backTo="/" />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

/* Telas provisórias: cada área troca a sua nas próximas tarefas do plano 4. */

interface PlaceholderProps {
  title: string
  icon: IconName
  text: string
  backTo?: string
}

function Placeholder({ title, icon, text, backTo }: PlaceholderProps) {
  const navigate = useNavigate()
  return (
    <>
      <ScreenHeader title={title} onBack={backTo ? () => void navigate(backTo) : undefined} />
      <EmptyState icon={icon} text={text} />
    </>
  )
}

function TodayPlaceholder() {
  const navigate = useNavigate()
  return (
    <>
      <ScreenHeader title="Hoje" action={{ icon: 'ajustes', label: 'Ajustes', onClick: () => void navigate('/ajustes') }} />
      <EmptyState icon="fogo" text="Seu dia vai aparecer aqui." />
    </>
  )
}

function SettingsPlaceholder() {
  const navigate = useNavigate()
  const toast = useToast()

  async function handleSignOut() {
    try {
      await signOut(supabase)
    } catch {
      toast.show({ message: 'Não foi possível sair. Tente de novo.', icon: 'fechar' })
    }
  }

  return (
    <>
      <ScreenHeader title="Ajustes" onBack={() => void navigate('/')} />
      <EmptyState icon="ajustes" text="Seus ajustes vão aparecer aqui." actionLabel="Sair" onAction={() => void handleSignOut()} />
    </>
  )
}
