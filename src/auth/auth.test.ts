import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it, vi } from 'vitest'
import { isValidEmail, normalizeCode, signOut } from './auth'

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

describe('signOut', () => {
  it('sai só deste aparelho, o que funciona mesmo sem internet', async () => {
    const sair = vi.fn(async () => ({ error: null }))
    await signOut({ auth: { signOut: sair } } as unknown as SupabaseClient)
    expect(sair).toHaveBeenCalledWith({ scope: 'local' })
  })
})
