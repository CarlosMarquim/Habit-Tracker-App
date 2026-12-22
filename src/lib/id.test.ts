import { describe, expect, it, vi } from 'vitest'
import { newId, stableId } from './id'

it('gera UUID v4 mesmo sem crypto.randomUUID', () => {
  vi.stubGlobal('crypto', { getRandomValues: crypto.getRandomValues.bind(crypto) })
  const ids = new Set(Array.from({ length: 200 }, newId))
  expect(ids.size).toBe(200)
  for (const id of ids) {
    expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
  }
  vi.unstubAllGlobals()
})

describe('stableId', () => {
  it('mesma entrada, mesmo id; formato de UUID', () => {
    expect(stableId('carry', 'g1', '2026-W52')).toBe(stableId('carry', 'g1', '2026-W52'))
    expect(stableId('carry', 'g1', '2026-W52')).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-8[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
  })

  it('entradas diferentes não colidem em 20 mil tentativas', () => {
    const ids = new Set(Array.from({ length: 20000 }, (_, i) => stableId('x', String(i))))
    expect(ids.size).toBe(20000)
  })

  it('as partes não se misturam', () => {
    expect(stableId('ab', 'c')).not.toBe(stableId('a', 'bc'))
  })

  it('funciona sem crypto.subtle', () => {
    vi.stubGlobal('crypto', {})
    expect(stableId('a')).toMatch(/^[0-9a-f]{8}-/)
    vi.unstubAllGlobals()
  })
})
