import { describe, expect, it } from 'vitest'
import { fetchAll, PAGE } from './fetchAll'

function fakeSource(total: number) {
  const calls: [number, number][] = []
  const page = async (from: number, to: number) => {
    calls.push([from, to])
    const rows: number[] = []
    for (let i = from; i <= Math.min(to, total - 1); i++) rows.push(i)
    return { data: rows, error: null }
  }
  return { calls, page }
}

describe('fetchAll', () => {
  it('junta várias páginas', async () => {
    const { calls, page } = fakeSource(PAGE * 2 + 5)
    const all = await fetchAll(page)
    expect(all).toHaveLength(PAGE * 2 + 5)
    expect(all[PAGE * 2 + 4]).toBe(PAGE * 2 + 4)
    expect(calls).toEqual([
      [0, PAGE - 1],
      [PAGE, 2 * PAGE - 1],
      [2 * PAGE, 3 * PAGE - 1],
    ])
  })

  it('para na primeira página curta', async () => {
    const { calls, page } = fakeSource(3)
    expect(await fetchAll(page)).toEqual([0, 1, 2])
    expect(calls).toHaveLength(1)
  })

  it('com exatamente uma página cheia, pede mais uma (vazia)', async () => {
    const { calls, page } = fakeSource(PAGE)
    expect(await fetchAll(page)).toHaveLength(PAGE)
    expect(calls).toHaveLength(2)
  })

  it('propaga o erro', async () => {
    const boom = new Error('boom')
    await expect(fetchAll(async () => ({ data: null, error: boom }))).rejects.toBe(boom)
  })
})
