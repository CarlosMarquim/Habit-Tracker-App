import { useMemo, useRef, useState, type Dispatch, type RefObject, type SetStateAction } from 'react'
import { newId, stableId } from '../../lib/id'
import { HABIT_SUGGESTIONS, type HabitSuggestion } from '../habits/useHabitActions'

/** O que a tela guarda: `key` nasce com a opção e identifica a linha; `suggested` marca as sugestões da lista. */
export interface RawChoice extends HabitSuggestion {
  key: string
  chosen: boolean
  suggested: boolean
}

/**
 * O id do hábito que vai ao banco. Com a conta conhecida, a sugestão tem um id que sai da conta e do nome: dois
 * aparelhos que escolhem "Ler" ao mesmo tempo criam o mesmo hábito. Sem a conta, ou para um hábito digitado,
 * o id é o da própria linha, que nasce com ela: gravar de novo depois de uma resposta perdida não duplica.
 */
export interface Choice extends RawChoice {
  id: string
}

export interface Choices {
  choices: Choice[]
  setChoices: Dispatch<SetStateAction<RawChoice[]>>
  /** Ids já enviados ao banco em alguma tentativa: podem estar lá mesmo sem resposta. Nunca saem daqui. */
  sent: RefObject<Set<string>>
}

/** As escolhas do passo 1, guardadas por quem mostra os passos. */
export function useChoices(userId: string | undefined): Choices {
  const [raw, setChoices] = useState<RawChoice[]>(() =>
    HABIT_SUGGESTIONS.map((item) => ({ ...item, key: newId(), chosen: false, suggested: true })),
  )
  const sent = useRef(new Set<string>())
  const choices = useMemo(
    () =>
      raw.map((choice) => ({
        ...choice,
        id: choice.suggested && userId !== undefined ? stableId('habit', userId, choice.name.trim().toLowerCase()) : choice.key,
      })),
    [raw, userId],
  )
  return { choices, setChoices, sent }
}
