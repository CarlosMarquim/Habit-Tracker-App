import { afterEach, describe, expect, it } from 'vitest'
import { addDays, dayOfWeek, diffDays, eachDay, monthDays, today, weekDays, weekStart } from './dates'

const originalTZ = process.env.TZ
afterEach(() => {
  if (originalTZ === undefined) delete process.env.TZ
  else process.env.TZ = originalTZ
})

describe('today', () => {
  it('usa a data local do aparelho e vira à meia-noite', () => {
    expect(today(new Date(2026, 11, 20, 23, 59))).toBe('2026-12-20')
    expect(today(new Date(2026, 11, 21, 0, 30))).toBe('2026-12-21')
  })
})

describe('aritmética de datas', () => {
  it('atravessa mês, ano e ano bissexto', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(addDays('2027-03-01', -1)).toBe('2027-02-28')
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29')
    expect(diffDays('2027-01-01', '2026-12-31')).toBe(1)
  })

  it('não pula nem repete datas em fusos com horário de verão', () => {
    for (const tz of ['America/New_York', 'America/Sao_Paulo', 'Europe/Lisbon']) {
      process.env.TZ = tz
      expect(eachDay('2018-11-03', '2018-11-05')).toEqual(['2018-11-03', '2018-11-04', '2018-11-05'])
      expect(eachDay('2026-03-07', '2026-03-09')).toEqual(['2026-03-07', '2026-03-08', '2026-03-09'])
    }
  })

  it('gera 2 anos de datas consecutivas', () => {
    const days = eachDay('2026-01-01', '2027-12-31')
    expect(days).toHaveLength(730)
    expect(new Set(days).size).toBe(730)
    expect(days.every((d, i) => i === 0 || diffDays(d, days[i - 1]) === 1)).toBe(true)
  })

  it('devolve lista vazia quando o início é depois do fim', () => {
    expect(eachDay('2027-01-02', '2026-12-30')).toEqual([])
  })
})

describe('semanas', () => {
  it('começam na segunda', () => {
    expect(dayOfWeek('2026-12-20')).toBe(7)
    expect(dayOfWeek('2026-12-21')).toBe(1)
    expect(weekStart('2026-12-20')).toBe('2026-12-14')
    expect(weekStart('2026-12-21')).toBe('2026-12-21')
  })

  it('tratam a virada do ano como uma semana só', () => {
    expect(weekStart('2027-01-03')).toBe('2026-12-28')
    expect(weekDays('2026-12-28')).toEqual([
      '2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03',
    ])
  })
})

describe('meses', () => {
  it('têm o número certo de dias', () => {
    expect(monthDays(2027, 2)).toHaveLength(28)
    expect(monthDays(2028, 2)).toHaveLength(29)
    const dec = monthDays(2026, 12)
    expect([dec[0], dec[30], dec.length]).toEqual(['2026-12-01', '2026-12-31', 31])
  })
})
