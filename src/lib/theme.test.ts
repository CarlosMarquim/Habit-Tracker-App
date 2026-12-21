// @vitest-environment jsdom
import { beforeEach, expect, it } from 'vitest'
import { applyTheme, storedTheme } from './theme'

beforeEach(() => {
  localStorage.clear()
  delete document.documentElement.dataset.theme
})

it('escuro e claro marcam o html; automático remove a marca', () => {
  applyTheme('light')
  expect(document.documentElement.dataset.theme).toBe('light')
  applyTheme('system')
  expect(document.documentElement.dataset.theme).toBeUndefined()
  expect(storedTheme()).toBe('system')
})

it('valor estranho guardado vira automático', () => {
  localStorage.setItem('app-theme', 'roxo')
  expect(storedTheme()).toBe('system')
})
