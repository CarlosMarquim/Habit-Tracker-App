import { createContext, useContext } from 'react'

export const AddTaskContext = createContext<(() => void) | null>(null)

/** Abre a folha de anotar tarefa, de qualquer tela. */
export function useAddTask(): () => void {
  const open = useContext(AddTaskContext)
  if (!open) throw new Error('useAddTask precisa do AddTaskProvider')
  return open
}
