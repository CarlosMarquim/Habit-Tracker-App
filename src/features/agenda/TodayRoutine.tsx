import { useState } from 'react'
import { QueryBoundary } from '../../app/QueryBoundary'
import { useNow, useToday } from '../../app/useToday'
import { weekStart } from '../../domain/dates'
import { SectionTitle } from '../../ui/SectionTitle'
import { DurationSheet } from './DurationSheet'
import { EmptyWeekNotice } from './EmptyWeekNotice'
import { useWeek } from './useWeek'
import { WeekBlocks } from './WeekBlocks'

/** A rotina do dia, na tela Hoje. */
export function TodayRoutine() {
  const today = useToday()
  const now = useNow()
  const week = useWeek(weekStart(today))
  const [adjusting, setAdjusting] = useState<string | null>(null)
  const blocks = week.blocks.filter((block) => block.date === today)
  // Se o dia virou ou o bloco foi desmarcado em outro aparelho, a folha fecha.
  const adjusted = blocks.find((block) => block.id === adjusting && block.done) ?? null

  return (
    <QueryBoundary queries={week.queries} skeleton={null}>
      {/* relative: fica acima da luz de fundo, que é absoluta */}
      <div className="relative flex flex-col gap-3">
        <SectionTitle title="Rotina" detail={blocks.length > 0 ? `${blocks.filter((b) => b.done).length} de ${blocks.length}` : undefined} />
        {week.empty ? (
          <EmptyWeekNotice onRefill={week.refill} />
        ) : blocks.length === 0 ? (
          <p className="m-0 px-0.5 text-subhead text-label-3">{week.noRoutine ? 'Sem blocos hoje. Monte sua rotina na Agenda.' : 'Sem blocos hoje.'}</p>
        ) : null}
        <WeekBlocks blocks={blocks} types={week.types} today={today} now={now} onToggle={week.toggle} onAdjust={(block) => setAdjusting(block.id)} />
      </div>
      <DurationSheet
        block={adjusted}
        type={week.types.find((type) => type.id === adjusted?.typeId)?.name ?? 'Bloco'}
        onSave={(minutes) => adjusted && week.setMinutes(adjusted, minutes)}
        onUnmark={() => adjusted && week.toggle(adjusted)}
        onClose={() => setAdjusting(null)}
      />
    </QueryBoundary>
  )
}
