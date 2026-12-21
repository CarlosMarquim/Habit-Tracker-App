import type { IconName } from './Icon'

/** As cinco abas e as rotas delas. "/" só vale quando o endereço é exatamente esse. */
export const NAV_ITEMS: { to: string; label: string; icon: IconName; end?: boolean }[] = [
  { to: '/', label: 'Hoje', icon: 'hoje', end: true },
  { to: '/tarefas', label: 'Tarefas', icon: 'tarefas' },
  { to: '/habitos', label: 'Hábitos', icon: 'habitos' },
  { to: '/agenda', label: 'Agenda', icon: 'agenda' },
  { to: '/metas', label: 'Metas', icon: 'metas' },
]
