import { useEffect, useState } from 'react'
import type { Time } from '../domain/agenda'
import { today, type CalendarDate } from '../domain/dates'

/**
 * Guarda o que `read` tira do relógio e lê de novo na próxima virada. Também relê quando o app volta
 * a aparecer ou a janela volta a ter foco: em segundo plano o iPhone congela os timers, e o computador pode dormir. `read` e `nextChange` ficam fora do componente.
 */
function useClock(read: () => string, nextChange: (now: Date) => Date): string {
  const [value, setValue] = useState(read)

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>
    function check() {
      setValue(read())
      clearTimeout(timer)
      const now = new Date()
      timer = setTimeout(check, nextChange(now).getTime() - now.getTime())
    }
    check()
    document.addEventListener('visibilitychange', check)
    window.addEventListener('pageshow', check)
    window.addEventListener('focus', check) // no computador, voltar à janela depois de o aparelho dormir
    return () => {
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', check)
      window.removeEventListener('pageshow', check)
      window.removeEventListener('focus', check)
    }
  }, [read, nextChange])

  return value
}

const readToday = () => today()
const nextMidnight = (now: Date) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1)

function readNow(): Time {
  const now = new Date()
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
}
const nextMinute = (now: Date) => new Date((Math.floor(now.getTime() / 60_000) + 1) * 60_000)

/** A data de hoje no aparelho. Muda à meia-noite e quando o app volta a ficar visível ou a ter foco. */
export function useToday(): CalendarDate {
  return useClock(readToday, nextMidnight)
}

/** A hora do aparelho, 'HH:MM', atualizada a cada minuto. */
export function useNow(): Time {
  return useClock(readNow, nextMinute)
}
