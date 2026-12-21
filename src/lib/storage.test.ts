// @vitest-environment jsdom
import { expect, it, vi } from 'vitest'
import { readFlag, setFlag } from './storage'

it('guarda e lê uma marca', () => {
  expect(readFlag('x')).toBe(false)
  setFlag('x')
  expect(readFlag('x')).toBe(true)
})

it('nunca lança erro se o armazenamento falhar', () => {
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('bloqueado') })
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('bloqueado') })
  expect(readFlag('x')).toBe(false)
  expect(() => setFlag('x')).not.toThrow()
  vi.restoreAllMocks()
})
