import { expect, it } from 'vitest'
import { missingEnv } from './missingEnv'

it('aponta as variáveis que faltam', () => {
  expect(missingEnv({ VITE_SUPABASE_URL: 'x' })).toEqual(['VITE_SUPABASE_PUBLISHABLE_KEY'])
  expect(missingEnv({})).toEqual(['VITE_SUPABASE_URL', 'VITE_SUPABASE_PUBLISHABLE_KEY'])
  expect(missingEnv({ VITE_SUPABASE_URL: 'x', VITE_SUPABASE_PUBLISHABLE_KEY: 'y' })).toEqual([])
})

it('variável vazia conta como faltando', () => {
  expect(missingEnv({ VITE_SUPABASE_URL: '', VITE_SUPABASE_PUBLISHABLE_KEY: 'y' })).toEqual(['VITE_SUPABASE_URL'])
})
