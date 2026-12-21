import { useQuery } from '@tanstack/react-query'
import { useEffect, useLayoutEffect, useState } from 'react'
import { Navigate, useNavigate } from 'react-router'
import { QueryBoundary } from '../../app/QueryBoundary'
import { habitsQuery, profileQuery } from '../../data/queries'
import { supabase } from '../../data/supabase'
import { AmbientLight } from '../../ui/AmbientLight'
import { Button } from '../../ui/Button'
import { Flame } from '../../ui/Flame'
import { Skeleton } from '../../ui/Skeleton'
import { HabitsStep } from './HabitsStep'
import { RoutineStep } from './RoutineStep'
import { markStarted } from './started'

type Step = 'inicio' | 'habitos' | 'rotina'

/** O primeiro uso (EntradaCaverna, PrimeiroHabitos, PrimeiroRotina). */
export function OnboardingScreen() {
  const navigate = useNavigate()
  const habits = useQuery(habitsQuery(supabase))
  const userId = useQuery(profileQuery(supabase)).data?.id
  const [step, setStep] = useState<Step>('inicio')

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
          {step === 'inicio' ? <Welcome onStart={() => setStep('habitos')} /> : null}
          {step === 'habitos' ? <HabitsStep onDone={() => setStep('rotina')} /> : null}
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
