import { Navigate, Route, Routes, useNavigate } from 'react-router'
import { signOut } from '../auth/auth'
import { supabase } from '../data/supabase'
import { BaseRoutineScreen } from '../features/agenda/BaseRoutineScreen'
import { BlockTypesScreen } from '../features/agenda/BlockTypesScreen'
import { HabitsScreen } from '../features/habits/HabitsScreen'
import { AddTaskProvider } from '../features/tasks/AddTaskProvider'
import { TasksScreen } from '../features/tasks/TasksScreen'
import { TodayScreen } from '../features/today/TodayScreen'
import { EmptyState } from '../ui/EmptyState'
import type { IconName } from '../ui/Icon'
import { ScreenHeader } from '../ui/ScreenHeader'
import { Shell } from './Shell'
import { useToast } from './useToast'

export function AppRoutes() {
  return (
    <AddTaskProvider>
      <Routes>
        <Route element={<Shell />}>
          <Route index element={<TodayScreen />} />
          <Route path="tarefas" element={<TasksScreen />} />
          <Route path="habitos" element={<HabitsScreen />} />
          <Route path="agenda" element={<Placeholder title="Agenda" icon="agenda" text="Sua semana vai aparecer aqui." link={{ label: 'Rotina base', to: '/agenda/rotina' }} />} />
          <Route path="agenda/rotina" element={<BaseRoutineScreen />} />
          <Route path="agenda/tipos" element={<BlockTypesScreen />} />
          <Route path="metas" element={<Placeholder title="Metas" icon="metas" text="Suas metas vão aparecer aqui." />} />
        </Route>
        <Route element={<Shell tabBar={false} />}>
          <Route path="ajustes" element={<SettingsPlaceholder />} />
          <Route path="comecar" element={<Placeholder title="Começar" icon="fogo" text="Seus primeiros passos vão aparecer aqui." backTo="/" />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AddTaskProvider>
  )
}

/* Telas provisórias: cada área troca a sua nas próximas tarefas do plano 4. */

interface PlaceholderProps {
  title: string
  icon: IconName
  text: string
  backTo?: string
  link?: { label: string; to: string }
}

function Placeholder({ title, icon, text, backTo, link }: PlaceholderProps) {
  const navigate = useNavigate()
  return (
    <>
      <ScreenHeader title={title} onBack={backTo ? () => void navigate(backTo) : undefined} />
      <EmptyState icon={icon} text={text} actionLabel={link?.label} onAction={link && (() => void navigate(link.to))} />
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
