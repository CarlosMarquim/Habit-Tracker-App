import { describe, expect, it } from 'vitest'
import { isValidEmail, normalizeCode } from './auth'

describe('isValidEmail', () => {
  it('aceita um e-mail normal', () => {
    expect(isValidEmail('carlos@gmail.com')).toBe(true)
  })
  it('recusa e-mail incompleto', () => {
    expect(isValidEmail('carlos@')).toBe(false)
  })
})

describe('normalizeCode', () => {
  it('tira os espaços do código', () => {
    expect(normalizeCode(' 123 456 ')).toBe('123456')
  })
  it('recusa código com menos de 6 dígitos', () => {
    expect(normalizeCode('12345')).toBeNull()
  })
  it('recusa código com letras', () => {
    expect(normalizeCode('12a456')).toBeNull()
  })
})
