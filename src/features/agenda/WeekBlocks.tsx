import type { ReactNode } from 'react'
import type { BlockType } from '../../data/records'
import { blockMinutes, currentBlock, type Time, type WeekBlock } from '../../domain/agenda'
import type { CalendarDate } from '../../domain/dates'
import { AgendaBlock } from '../../ui/AgendaBlock'
import { categoryOf } from '../../ui/categoryColors'

export interface WeekBlocksProps {
  /** Os blocos de um dia. */
  blocks: WeekBlock[]
  types: BlockType[]
  today: CalendarDate
  now: Time
  /** Sem ele, os blocos não têm o botão de marcar; os feitos continuam aparecendo como feitos. */
  onToggle?: (block: WeekBlock) => void
  onAdjust?: (block: WeekBlock) => void
  onOpen?: (block: WeekBlock) => void
}

/** Os blocos de um dia da semana, com o de agora destacado. */
export function WeekBlocks({ blocks, types, today, now, onToggle, onAdjust, onOpen }: WeekBlocksProps): ReactNode {
  const current = currentBlock(blocks, today, now)
  return blocks.map((block) => {
    const type = types.find((t) => t.id === block.typeId)
    return (
      <AgendaBlock
        key={block.id}
        start={block.start}
        end={block.end}
        type={type?.name ?? 'Bloco'}
        detail={block.detail}
        category={categoryOf(type?.color ?? '')}
        now={block.id === current?.id}
        past={block.date < today || (block.date === today && block.end <= now)}
        done={onToggle ? block.done : block.done || undefined}
        planned={blockMinutes(block)}
        actual={block.actualMinutes}
        onToggle={onToggle && (() => onToggle(block))}
        onAdjust={onAdjust && (() => onAdjust(block))}
        onOpen={onOpen && (() => onOpen(block))}
      />
    )
  })
}
