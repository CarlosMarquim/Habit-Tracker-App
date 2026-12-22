import { describe, expect, it } from 'vitest'
import {
  blocksForWeek, canEditWeek, canRepeatWeek, shouldCopyWeek, weeksToOfferRedo, currentBlock, isValidBlockTime, materializeWeek, needsOwnCopy, repeatWeek,
  setBlockDone, weeksAffectedByBaseChange, type BaseBlock, type StoredWeek, type WeekBlock,
} from './agenda'

const base: BaseBlock[] = [
  { id: 'uni', weekday: 1, start: '08:00', end: '11:40', typeId: 'uni', detail: null },
  { id: 'train', weekday: 2, start: '18:00', end: '19:30', typeId: 'train', detail: null },
  { id: 'study', weekday: 5, start: '14:00', end: '17:00', typeId: 'study', detail: null },
]
const stored = (weekStart: string): StoredWeek => ({ weekStart, blocks: [] })

describe('agenda', () => {
  it('a semana nasce da rotina base', () => {
    const week = materializeWeek('2026-12-21', base)
    expect(week.map((b) => b.id)).toEqual(['uni@2026-12-21', 'train@2026-12-22', 'study@2026-12-25'])
    expect(week[1]).toMatchObject({ date: '2026-12-22', start: '18:00', end: '19:30', done: false, actualMinutes: null, origin: 'base' })
  })

  it('a semana da virada do ano cai nas datas certas', () => {
    expect(materializeWeek('2026-12-28', base).map((b) => b.date)).toEqual(['2026-12-28', '2026-12-29', '2027-01-01'])
  })

  it('uma semana com cópia própria ignora mudanças na rotina base', () => {
    const own: StoredWeek = { weekStart: '2026-12-21', blocks: materializeWeek('2026-12-21', base).slice(0, 1) }
    expect(blocksForWeek('2026-12-21', base, own)).toEqual(own.blocks)
    expect(blocksForWeek('2026-12-21', base, null)).toEqual(materializeWeek('2026-12-21', base))
  })

  it('a cópia é criada quando a semana começa', () => {
    expect(needsOwnCopy('2026-12-21', '2026-12-22', null)).toBe(true)
    expect(needsOwnCopy('2026-12-21', '2026-12-22')).toBe(true)
    expect(needsOwnCopy('2026-12-28', '2026-12-22')).toBe(false)
    expect(needsOwnCopy('2026-12-21', '2026-12-22', stored('2026-12-21'))).toBe(false)
  })

  it('semanas passadas ficam só para leitura', () => {
    expect(canEditWeek('2026-12-14', '2026-12-22')).toBe(false)
    expect(canEditWeek('2026-12-21', '2026-12-22')).toBe(true)
    expect(canEditWeek('2026-12-28', '2026-12-22')).toBe(true)
  })

  it('lista as semanas futuras já planejadas quando a rotina base muda', () => {
    const weeks = [stored('2026-12-14'), stored('2026-12-21'), stored('2027-01-04'), stored('2026-12-28')]
    expect(weeksAffectedByBaseChange(weeks, '2026-12-22')).toEqual(['2026-12-28', '2027-01-04'])
  })

  it('repetir a semana passada copia os blocos sem as marcações', () => {
    const previous = materializeWeek('2026-12-21', base).map((b, i) => (i === 0 ? { ...b, done: true, actualMinutes: 60 } : b))
    const copy = repeatWeek(previous, '2026-12-28')
    expect(copy.map((b) => [b.date, b.done, b.actualMinutes])).toEqual([
      ['2026-12-28', false, null], ['2026-12-29', false, null], ['2027-01-01', false, null],
    ])
  })

  it('repetir a mesma semana em dois aparelhos gera os mesmos ids, e semanas diferentes geram ids diferentes', () => {
    const previous = materializeWeek('2026-12-21', base)
    const a = repeatWeek(previous, '2026-12-28').map((b) => b.id)
    const b = repeatWeek(previous, '2026-12-28').map((b) => b.id)
    expect(a).toEqual(b)
    expect(new Set(a).size).toBe(3)
    expect(repeatWeek(previous, '2027-01-04').map((b) => b.id)).not.toEqual(a)
  })

  it('marcar como feito assume a duração planejada', () => {
    const train = materializeWeek('2026-12-21', base)[1]
    expect(setBlockDone(train, true).actualMinutes).toBe(90)
    expect(setBlockDone({ ...train, actualMinutes: 60 }, true).actualMinutes).toBe(60)
    expect(setBlockDone({ ...train, done: true, actualMinutes: 90 }, false).actualMinutes).toBeNull()
  })

  it('valida os horários do bloco', () => {
    expect(isValidBlockTime('08:00', '11:40')).toBe(true)
    expect(isValidBlockTime('23:00', '00:30')).toBe(false)
    expect(isValidBlockTime('18:00', '18:00')).toBe(false)
    expect(isValidBlockTime('8:00', '09:00')).toBe(false)
  })

  it('encontra o bloco que está acontecendo agora', () => {
    const week = materializeWeek('2026-12-21', base)
    expect(currentBlock(week, '2026-12-22', '18:30')?.id).toBe('train@2026-12-22')
    expect(currentBlock(week, '2026-12-22', '20:00')).toBeNull()
  })

  it('sem rotina base, a semana fica vazia', () => {
    expect(materializeWeek('2026-12-21', [])).toEqual([])
  })
})

describe('cópia e refazer a semana', () => {
  const block = (done = false): WeekBlock =>
    ({ id: 'b', date: '2026-12-21', start: '08:00', end: '09:00', typeId: 'uni', detail: null, done, actualMinutes: done ? 60 : null, origin: 'base' })

  it('só copia a semana atual ou passada, e só com rotina', () => {
    expect(shouldCopyWeek('2026-12-21', '2026-12-21', [], null)).toBe(false)
    expect(shouldCopyWeek('2026-12-21', '2026-12-21', base, null)).toBe(true)
    expect(shouldCopyWeek('2026-12-28', '2026-12-21', base, null)).toBe(false)
    expect(shouldCopyWeek('2026-12-21', '2026-12-21', base, stored('2026-12-21'))).toBe(false)
  })

  it('oferece refazer as futuras e a atual sem bloco feito, nunca as passadas', () => {
    const atual = { weekStart: '2026-12-21', blocks: [block()] }
    const atualComFeito = { weekStart: '2026-12-21', blocks: [block(true)] }
    const futura = stored('2026-12-28')
    const passada = stored('2026-12-14')
    expect(weeksToOfferRedo([futura, atual, passada], '2026-12-23')).toEqual(['2026-12-21', '2026-12-28'])
    expect(weeksToOfferRedo([atualComFeito, passada], '2026-12-23')).toEqual([])
    expect(weeksToOfferRedo([], '2026-12-23')).toEqual([])
    const futuraComFeito = { ...futura, blocks: atualComFeito.blocks } // refazer seria recusado
    expect(weeksToOfferRedo([futuraComFeito, atual], '2026-12-23')).toEqual(['2026-12-21'])
  })

  it('só repete a semana passada se ela tem blocos e a atual não tem feito', () => {
    expect(canRepeatWeek([block()], [block(true)])).toBe(false)
    expect(canRepeatWeek([], [block()])).toBe(false)
    expect(canRepeatWeek([block()], [block()])).toBe(true)
    expect(canRepeatWeek([block()], [])).toBe(true)
  })
})
