import { describe, expect, it } from 'vitest'
import { shouldClearCache } from './clearCache'

describe('shouldClearCache', () => {
  it('limpa ao sair da conta', () => {
    expect(shouldClearCache('u1', null, 'SIGNED_OUT')).toBe(true)
    expect(shouldClearCache(undefined, null, 'SIGNED_OUT')).toBe(true)
  })
  it('limpa quando a pessoa logada muda', () => {
    expect(shouldClearCache('u1', 'u2', 'SIGNED_IN')).toBe(true)
    expect(shouldClearCache(null, 'u2', 'SIGNED_IN')).toBe(true)
  })
  it('não limpa quando é a mesma pessoa (renovação do token, etc.)', () => {
    expect(shouldClearCache('u1', 'u1', 'TOKEN_REFRESHED')).toBe(false)
    expect(shouldClearCache('u1', 'u1', 'SIGNED_IN')).toBe(false)
  })
  it('não limpa na primeira leitura da sessão', () => {
    expect(shouldClearCache(undefined, 'u1', 'INITIAL_SESSION')).toBe(false)
    expect(shouldClearCache(undefined, null, 'INITIAL_SESSION')).toBe(false)
  })
})
