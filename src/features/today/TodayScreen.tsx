import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { QueryBoundary } from '../../app/QueryBoundary'
import { queriesReady } from '../../app/queryState'
import { useMediaQuery } from '../../app/useMediaQuery'
import { useToday } from '../../app/useToday'
import { profileQuery } from '../../data/queries'
import { supabase } from '../../data/supabase'
import { addDays, weekStart, type CalendarDate } from '../../domain/dates'
import { dayTitle } from '../../domain/format'
import { caveDay, isDone, monthTally, unmarkedOn } from '../../domain/habits'
import { readFlag, setFlag } from '../../lib/storage'
import { AmbientLight } from '../../ui/AmbientLight'
import { EmptyState } from '../../ui/EmptyState'
import { FireHeader } from '../../ui/FireHeader'
import { HabitRow } from '../../ui/HabitRow'
import { Icon, type IconName } from '../../ui/Icon'
import { MilestoneMoment } from '../../ui/MilestoneMoment'
import { ScreenHeader } from '../../ui/ScreenHeader'
import { SectionTitle } from '../../ui/SectionTitle'
import { Skeleton } from '../../ui/Skeleton'
import { TodayRoutine } from '../agenda/TodayRoutine'
import { WeekGoalsSummary } from '../goals/WeekGoalsSummary'
import { DaySheet } from '../habits/DaySheet'
import { useHabits, useToggleHabit } from '../habits/useHabits'
import { UrgentTasks } from '../tasks/UrgentTasks'
import { fireView } from './fireView'

export function TodayScreen() {
  const navigate = useNavigate()
  const today = useToday()
  const { queries } = useHabits()
  const wide = useMediaQuery('(min-width: 1024px)')
  const widest = useMediaQuery('(min-width: 1440px)')
  // relative: fica acima da luz de fundo, que é absoluta. No computador, Ajustes fica no menu lateral.
  const header = (
    <ScreenHeader
      className="relative z-1"
      eyebrow={dayTitle(today)}
      title="Hoje"
      action={wide ? undefined : { icon: 'ajustes', label: 'Ajustes', onClick: () => void navigate('/ajustes') }}
    />
  )
  const goals = <WeekGoalsSummary weekStart={weekStart(today)} />
  const routineAndTasks = (
    <>
      <TodayRoutine />
      <UrgentTasks />
    </>
  )

  if (!wide) {
    return (
      <>
        {header}
        <QueryBoundary queries={queries} skeleton={<Skeleton variant="hoje" />}>
          <TodayFire />
          <TodayHabits />
          {routineAndTasks}
          {goals}
        </QueryBoundary>
      </>
    )
  }

  // Tela Desktop: o fogo e as metas à esquerda; hábitos, rotina e tarefas ao lado (em três colunas, se couber).
  // As outras colunas aparecem quando a primeira sai da espera; o erro e o esqueleto ficam só nela.
  const ready = queriesReady(queries)
  return (
    <div className="today-cols">
      <div className="today-col">
        {header}
        <QueryBoundary queries={queries} skeleton={<Skeleton variant="hoje" />}>
          <TodayFire />
          {goals}
        </QueryBoundary>
      </div>
      {ready ? (
        widest ? (
          <>
            <div className="today-col"><TodayHabits /></div>
            <div className="today-col">{routineAndTasks}</div>
          </>
        ) : (
          <div className="today-col">
            <TodayHabits />
            {routineAndTasks}
          </div>
        )
      ) : null}
    </div>
  )
}

/** O fogo do dia e o atalho para ontem. Sem hábitos, o convite para criar o primeiro. */
function TodayFire() {
  const navigate = useNavigate()
  const { habits, active, done, streak, today } = useHabits()
  const [openDay, setOpenDay] = useState<CalendarDate | null>(null)
  const milestone = useMilestone(streak.milestoneToday, today)

  if (active.length === 0) {
    return (
      <EmptyState
        icon="fogo"
        text="Crie seu primeiro hábito para acender o fogo."
        actionLabel="Criar hábito"
        onAction={() => void navigate('/habitos')}
      />
    )
  }

  const day = caveDay(habits, today)
  const { state, message } = fireView(streak, today, day)
  const yesterday = addDays(today, -1)
  const unmarked = unmarkedOn(habits, done, yesterday).length

  return (
    <>
      <AmbientLight state={state} />
      <div className="relative flex flex-col gap-3">
        <FireHeader
          state={state}
          message={message}
          streak={streak.current}
          caveDay={day}
          done={streak.doneToday}
          total={streak.countedToday}
          missing={streak.missingToLight}
          freezeAvailable={streak.freezeAvailable}
        />
        {unmarked > 0 ? <MarkYesterday count={unmarked} onClick={() => setOpenDay(yesterday)} /> : null}
      </div>
      <DaySheet date={openDay} onDateChange={setOpenDay} onClose={() => setOpenDay(null)} />
      {/* Corrigir ontem pode completar um marco: ele espera a folha fechar. */}
      {milestone.days !== null && openDay === null ? <MilestoneMoment open days={milestone.days} onDone={milestone.dismiss} /> : null}
    </>
  )
}

/** Os hábitos de hoje, para marcar. */
function TodayHabits() {
  const { active, done, streak, today } = useHabits()
  const toggle = useToggleHabit()
  if (active.length === 0) return null
  return (
    <div className="relative flex flex-col gap-3">
      <SectionTitle title="Hábitos" detail={streak.countedToday > 0 ? `${streak.doneToday} de ${streak.countedToday}` : undefined} />
      {active.map((habit) => {
        const marked = isDone(done, habit.id, today)
        const month = monthTally(habit, done, today)
        return (
          <HabitRow
            key={habit.id}
            name={habit.name}
            icon={habit.icon as IconName}
            meta={habit.targetText ?? undefined}
            month={month.counted > 0 ? month : undefined}
            state={marked ? 'feito' : 'pendente'}
            onToggle={() => toggle(habit, today, !marked)}
          />
        )
      })}
    </div>
  )
}

/** Marcos já vistos nesta sessão, para o caso de o aparelho não deixar guardar nada. */
const seenMilestones = new Set<string>()

/** O marco de hoje que a pessoa ainda não viu. Cada um aparece uma vez por dia e por conta. */
function useMilestone(reached: number | null, today: CalendarDate): { days: number | null; dismiss: () => void } {
  const { data: profile } = useQuery(profileQuery(supabase))
  const [, setDismissed] = useState<string | null>(null)
  const key = reached !== null && profile ? `marco:${profile.id}:${reached}:${today}` : null

  function dismiss() {
    if (key === null) return
    seenMilestones.add(key)
    setFlag(key)
    setDismissed(key) // desenha de novo, agora sem o marco
  }

  const pending = key !== null && !seenMilestones.has(key) && !readFlag(key)
  return { days: pending ? reached : null, dismiss }
}

function MarkYesterday({ count, onClick }: { count: number; onClick: () => void }) {
  return (
    <button
      type="button"
      className="flex min-h-14 w-full cursor-pointer items-center gap-3 rounded-card border border-separator bg-surface-1 px-3.5 py-3 text-left text-subhead text-label focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
      onClick={onClick}
    >
      <span className="grid size-8 flex-none place-items-center rounded-tile bg-fill text-label-2">
        <Icon name="voltar" size={18} />
      </span>
      <span className="flex-1">
        <b className="block font-semibold">Marcar ontem</b>
        <span className="block text-footnote text-label-2">{count === 1 ? '1 hábito ficou sem marcar' : `${count} hábitos ficaram sem marcar`}</span>
      </span>
      <span className="flex text-label-3">
        <Icon name="seta" size={18} />
      </span>
    </button>
  )
}
