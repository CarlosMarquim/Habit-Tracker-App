/** O Supabase devolve no máximo 1000 linhas por pedido; lemos em páginas desse tamanho. */
export const PAGE = 1000

type PageResult<T> = PromiseLike<{ data: T[] | null; error: Error | null }>

/**
 * Lê todas as linhas de uma consulta, página a página, até vir uma página menor que PAGE.
 * Quem chama deve usar uma ordem determinística (com desempate por chave) na consulta.
 */
export async function fetchAll<T>(page: (from: number, to: number) => PageResult<T>): Promise<T[]> {
  const all: T[] = []
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await page(from, from + PAGE - 1)
    if (error) throw error
    const rows = data ?? []
    all.push(...rows)
    if (rows.length < PAGE) return all
  }
}
