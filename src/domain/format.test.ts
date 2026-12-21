import { describe, expect, it } from 'vitest'
import {
  completedLabel, dayAndMonth, dayTitle, dueLabel, formatMinutes, formatNumber, parseNumber, periodTitle, shortDay, shortWeekday, weekdayTitle, weekRange,
} from './format'

describe('textos de data', () => {
  it('título do dia e dia curto', () => {
    expect(dayTitle('2026-12-18')).toBe('Sexta, 18 de dezembro')
    expect(shortDay('2026-12-14')).toBe('Segunda, 14')
  })

  it('intervalo da semana, inclusive atravessando mês e ano', () => {
    expect(weekRange('2026-12-14')).toBe('14 a 20 de dezembro')
    expect(weekRange('2026-12-28')).toBe('28 de dezembro a 3 de janeiro')
  })

  it('quando a tarefa foi concluída', () => {
    expect(completedLabel('2026-12-18', '2026-12-18')).toBe('Concluída hoje')
    expect(completedLabel('2026-12-17', '2026-12-18')).toBe('Concluída ontem')
    expect(completedLabel('2026-12-12', '2026-12-18')).toBe('Concluída em 12 de dezembro')
    expect(completedLabel('2025-12-12', '2026-12-18')).toBe('Concluída em 12 de dezembro de 2025')
  })

  it('título do período', () => {
    expect(periodTitle('week', '2026-12-14', '2026-12-18')).toBe('14 a 20 de dezembro')
    expect(periodTitle('month', '2026-12', '2026-12-18')).toBe('Dezembro')
    expect(periodTitle('month', '2027-01', '2026-12-18')).toBe('Janeiro de 2027')
    expect(periodTitle('year', '2026', '2026-12-18')).toBe('2026')
  })

  it('prazo da tarefa', () => {
    const today = '2026-12-18' // sexta
    expect(dueLabel('2026-12-18', today)).toBe('Hoje')
    expect(dueLabel('2026-12-19', today)).toBe('Amanhã')
    expect(dueLabel('2026-12-17', today)).toBe('Desde quinta')
    expect(dueLabel('2026-12-12', today)).toBe('Desde sábado')
    expect(dueLabel('2026-12-11', today)).toBe('Desde 11 de dezembro')
    expect(dueLabel('2026-12-03', today)).toBe('Desde 3 de dezembro')
    expect(dueLabel('2026-12-20', today)).toBe('Domingo')
    expect(dueLabel('2026-12-22', today)).toBe('22 de dezembro')
    expect(dueLabel('2027-01-05', today)).toBe('5 de janeiro de 2027')
  })
})

describe('números e minutos', () => {
  it('formata com vírgula e até 2 casas', () => {
    expect(formatNumber(7.5)).toBe('7,5')
    expect(formatNumber(10)).toBe('10')
    expect(formatNumber(3.14159)).toBe('3,14')
    expect(formatNumber(0.1 + 0.2)).toBe('0,3')
  })

  it('lê o que a pessoa digita', () => {
    expect(parseNumber('7,5')).toBe(7.5)
    expect(parseNumber('7.5')).toBe(7.5)
    expect(parseNumber(' 10 ')).toBe(10)
    expect(parseNumber('1.500')).toBe(1500)
    expect(parseNumber('1.500,50')).toBe(1500.5)
    expect(parseNumber('0.500')).toBe(0.5)
    expect(parseNumber('0,500')).toBe(0.5)
    expect(parseNumber('abc')).toBeNull()
    expect(parseNumber('')).toBeNull()
    expect(parseNumber('   ')).toBeNull()
    expect(parseNumber('-3')).toBeNull()
    expect(parseNumber('1,2,3')).toBeNull()
  })

  it('formata minutos', () => {
    expect(formatMinutes(45)).toBe('45 min')
    expect(formatMinutes(120)).toBe('2 h')
    expect(formatMinutes(90)).toBe('1 h 30')
    expect(formatMinutes(0)).toBe('0 min')
  })
})

describe('nome do dia da semana', () => {
  it('com maiúscula, inteiro ou curto', () => {
    expect(weekdayTitle(1)).toBe('Segunda')
    expect(weekdayTitle(7)).toBe('Domingo')
    expect(([1, 2, 3, 4, 5, 6, 7] as const).map(shortWeekday)).toEqual(['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'])
  })
})

describe('dayAndMonth', () => {
  it('dá só o dia e o mês, sem o dia da semana', () => {
    expect(dayAndMonth('2026-12-21')).toBe('21 de dezembro')
    expect(dayAndMonth('2027-01-03')).toBe('3 de janeiro')
  })
})
