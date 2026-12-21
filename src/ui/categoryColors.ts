import type { CategoryColor } from './ColorSwatches'

/** As seis cores de categoria, com o nome em português. */
export const CATEGORY_OPTIONS: { value: CategoryColor; label: string }[] = [
  { value: 'ardosia', label: 'Ardósia' },
  { value: 'musgo', label: 'Musgo' },
  { value: 'areia', label: 'Areia' },
  { value: 'argila', label: 'Argila' },
  { value: 'nevoa', label: 'Névoa' },
  { value: 'aco', label: 'Aço' },
]

/** Só os nomes das cores, na ordem em que são sugeridas. */
export const CATEGORY_COLORS: CategoryColor[] = CATEGORY_OPTIONS.map((c) => c.value)

/** A cor guardada no banco; valor desconhecido vira 'aco'. */
export function categoryOf(color: string): CategoryColor {
  return CATEGORY_COLORS.find((c) => c === color) ?? 'aco'
}
