import { useQuery } from '@tanstack/react-query'
import { useEffect, useLayoutEffect, useState } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router'
import { QueryBoundary } from '../../app/QueryBoundary'
import { habitsQuery, profileQuery } from '../../data/queries'
import { supabase } from '../../data/supabase'
import { newId } from '../../lib/id'
import { AmbientLight } from '../../ui/AmbientLight'
import { Button } from '../../ui/Button'
import { Flame } from '../../ui/Flame'
import { Skeleton } from '../../ui/Skeleton'
import { HabitsStep } from './HabitsStep'
import { RoutineStep } from './RoutineStep'
import { markStarted } from './started'
import { useChoices } from './useChoices'

type Step = 'inicio' | 'habitos' | 'rotina'

/** O passo fica no histórico, para o voltar do navegador ir ao passo anterior. */
interface StepState {
  step: Step
  /** Qual abertura da tela gravou o passo: depois de recarregar, as escolhas já não existem e se recomeça. */
  visit: string
}

/** O primeiro uso (EntradaCaverna, PrimeiroHabitos, PrimeiroRotina). */
export function OnboardingScreen() {
  const navigate = useNavigate()
  const location = useLocation()
  const habits = useQuery(habitsQuery(supabase))
  const userId = useQuery(profileQuery(supabase)).data?.id
  const [visit] = useState(newId)
  // As escolhas ficam aqui: voltar do passo 2 ao 1 as mantém, com os mesmos ids.
  const choices = useChoices(userId)
  const saved = location.state as StepState | null
  const step: Step = saved?.visit === visit ? saved.step : 'inicio'
  const goTo = (next: Step) => void navigate('/comecar', { state: { step: next, visit } satisfies StepState })

  // Os hábitos já existem: a rotina é opcional e não precisa ser oferecida de novo.
  const started = step === 'rotina'
  useEffect(() => {
    if (started && userId !== undefined) markStarted(userId)
  }, [started, userId])

  useLayoutEffect(() => {
    document.documentElement.scrollTop = 0
  }, [step])

  // Quem já tem hábitos não recomeça. Nos passos, os hábitos são os que a pessoa acabou de criar.
  if (step === 'inicio' && habits.data && habits.data.length > 0) return <Navigate to="/" replace />

  return (
    <main className="lm-root app-solo">
      {step === 'inicio' ? <AmbientLight state="pendente" /> : null}
      <div className="app-solo__column flex min-h-dvh flex-col gap-3">
        <QueryBoundary queries={[habits]} skeleton={<Skeleton variant="lista" />}>
          {step === 'inicio' ? <Welcome onStart={() => goTo('habitos')} /> : null}
          {step === 'habitos' ? <HabitsStep choices={choices} onDone={() => goTo('rotina')} /> : null}
          {step === 'rotina' ? <RoutineStep onDone={() => void navigate('/', { replace: true })} /> : null}
        </QueryBoundary>
      </div>
    </main>
  )
}

function Welcome({ onStart }: { onStart: () => void }) {
  return (
    <>
      <div className="flex flex-1 flex-col items-center justify-center gap-5 text-center">
        <Flame state="pendente" size={112} />
        <h1 className="m-0 text-large-title font-bold">Dia 1 na caverna.</h1>
        <p className="m-0 max-w-[270px] text-body text-label-2">Aqui só entra o que importa hoje. Faça, marque e saia.</p>
      </div>
      <Button size="lg" fullWidth onClick={onStart}>Começar</Button>
    </>
  )
}
