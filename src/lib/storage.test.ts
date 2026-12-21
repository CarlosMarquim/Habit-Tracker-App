// @vitest-environment jsdom
import { expect, it, vi } from 'vitest'
import { clearFlag, readFlag, setFlag } from './storage'

it('guarda e lê uma marca', () => {
  expect(readFlag('x')).toBe(false)
  setFlag('x')
  expect(readFlag('x')).toBe(true)
  clearFlag('x')
  expect(readFlag('x')).toBe(false)
})

it('nunca lança erro se o armazenamento falhar', () => {
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('bloqueado') })
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('bloqueado') })
  expect(readFlag('x')).toBe(false)
  vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => { throw new Error('bloqueado') })
  expect(() => setFlag('x')).not.toThrow()
  expect(() => clearFlag('x')).not.toThrow()
  vi.restoreAllMocks()
})
