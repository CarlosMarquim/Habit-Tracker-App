import { useRef, useState, type Dispatch, type RefObject, type SetStateAction } from 'react'
import { newId } from '../../lib/id'
import { HABIT_SUGGESTIONS, type HabitSuggestion } from '../habits/useHabitActions'

/** O id já nasce com a opção: gravar de novo depois de uma resposta perdida não cria o hábito outra vez. */
export interface Choice extends HabitSuggestion {
  id: string
  chosen: boolean
}

export interface Choices {
  choices: Choice[]
  setChoices: Dispatch<SetStateAction<Choice[]>>
  /** Ids já enviados ao banco em alguma tentativa: podem estar lá mesmo sem resposta. Nunca saem daqui. */
  sent: RefObject<Set<string>>
}

/** As escolhas do passo 1, guardadas por quem mostra os passos. */
export function useChoices(): Choices {
  const [choices, setChoices] = useState<Choice[]>(() => HABIT_SUGGESTIONS.map((item) => ({ ...item, id: newId(), chosen: false })))
  const sent = useRef(new Set<string>())
  return { choices, setChoices, sent }
}

