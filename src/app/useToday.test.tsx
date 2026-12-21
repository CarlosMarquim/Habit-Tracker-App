// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useNow, useToday } from './useToday'

beforeEach(() => {
  vi.useFakeTimers({ now: new Date(2026, 11, 21, 23, 58, 30) })
})
afterEach(() => {
  vi.useRealTimers()
})

describe('useToday', () => {
  it('passa de 2026-12-21 para 2026-12-22 à meia-noite', () => {
    const { result } = renderHook(() => useToday())
    expect(result.current).toBe('2026-12-21')
    act(() => vi.advanceTimersByTime(89_000))
    expect(result.current).toBe('2026-12-21')
    act(() => vi.advanceTimersByTime(1_000))
    expect(result.current).toBe('2026-12-22')
  })

  it('continua mudando nas meias-noites seguintes', () => {
    const { result } = renderHook(() => useToday())
    act(() => vi.advanceTimersByTime(2 * 24 * 60 * 60_000))
    expect(result.current).toBe('2026-12-23')
  })

  // Em segundo plano o iPhone congela os timers: só o relógio anda.
  it.each([
    ['visibilitychange', () => document.dispatchEvent(new Event('visibilitychange'))],
    ['pageshow', () => window.dispatchEvent(new Event('pageshow'))],
    ['focus', () => window.dispatchEvent(new Event('focus'))],
  ])('atualiza ao voltar a ficar visível depois de horas em segundo plano (%s)', (_nome, voltar) => {
    const { result } = renderHook(() => useToday())
    vi.setSystemTime(new Date(2026, 11, 24, 9, 0))
    expect(result.current).toBe('2026-12-21')
    act(() => void voltar())
    expect(result.current).toBe('2026-12-24')
    // e o próximo timer parte da hora certa
    act(() => vi.advanceTimersByTime(15 * 60 * 60_000))
    expect(result.current).toBe('2026-12-25')
  })

  it('não deixa timer ligado ao sair da tela', () => {
    const { unmount } = renderHook(() => useToday())
    unmount()
    expect(vi.getTimerCount()).toBe(0)
  })
})

describe('useNow', () => {
  it('dá a hora com dois dígitos e muda na virada do minuto', () => {
    vi.setSystemTime(new Date(2026, 11, 21, 8, 5, 40))
    const { result } = renderHook(() => useNow())
    expect(result.current).toBe('08:05')
    act(() => vi.advanceTimersByTime(19_000))
    expect(result.current).toBe('08:05')
    act(() => vi.advanceTimersByTime(1_000))
    expect(result.current).toBe('08:06')
  })
})
