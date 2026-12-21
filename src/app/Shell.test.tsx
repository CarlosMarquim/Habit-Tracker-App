// @vitest-environment jsdom
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { habito, seedHabitos } from '../test/habitData'
import { renderApp } from '../test/render'
import { AppRoutes } from './router'

vi.mock('../data/supabase', () => ({ supabase: {} }))

afterEach(() => {
  vi.unstubAllGlobals()
})

/** Alguém que já tem hábitos: sem eles, a entrada do app é o primeiro uso. */
const seed = seedHabitos([habito('ler', 'Ler', '2026-12-01')], new Map(), '2026-12-21')

/** jsdom não tem matchMedia; sem ele o app usa a versão de celular. */
function telaLarga() {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query === '(min-width: 1024px)',
    addEventListener: () => {},
    removeEventListener: () => {},
  }))
}

describe('Shell', () => {
  it('mostra as cinco abas na ordem Hoje, Tarefas, Hábitos, Agenda, Metas e marca a atual com aria-current', async () => {
    renderApp(<AppRoutes />, { route: '/habitos', seed })
    const abas = within(screen.getByRole('navigation', { name: 'Navegação principal' })).getAllByRole('link')
    expect(abas.map((a) => a.textContent)).toEqual(['Hoje', 'Tarefas', 'Hábitos', 'Agenda', 'Metas'])
    expect(abas.filter((a) => a.getAttribute('aria-current') === 'page')).toEqual([abas[2]])

    await userEvent.click(abas[4])
    expect(screen.getByRole('heading', { level: 1, name: 'Metas' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Metas' })).toHaveAttribute('aria-current', 'page')
  })

  it('na tela larga usa o menu lateral, com Ajustes e o botão que abre a folha de anotar', async () => {
    telaLarga()
    renderApp(<AppRoutes />, { seed })
    expect(screen.getAllByRole('navigation')).toHaveLength(1)
    expect(screen.getByRole('link', { name: 'Ajustes' })).toHaveAttribute('href', '/ajustes')
    await userEvent.click(screen.getByRole('button', { name: 'Anotar tarefa' }))
    expect(screen.getByRole('dialog', { name: 'Nova tarefa' })).toBeInTheDocument()
  })

  it('no celular, Ajustes abre pelo ícone de Hoje, sem barra de abas, e Voltar volta para Hoje', async () => {
    renderApp(<AppRoutes />, { seed })
    await userEvent.click(screen.getByRole('button', { name: 'Ajustes' }))
    expect(screen.getByRole('heading', { level: 1, name: 'Ajustes' })).toBeInTheDocument()
    expect(screen.queryByRole('navigation')).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Voltar' }))
    expect(screen.getByRole('heading', { level: 1, name: 'Hoje' })).toBeInTheDocument()
  })

  it('trocar de aba começa a tela nova do topo', async () => {
    renderApp(<AppRoutes />, { seed })
    document.documentElement.scrollTop = 500
    await userEvent.click(screen.getByRole('link', { name: 'Agenda' }))
    expect(document.documentElement.scrollTop).toBe(0)
  })
})

describe('rotas', () => {
  it.each([
    ['/', 'Hoje'],
    ['/tarefas', 'Tarefas'],
    ['/habitos', 'Hábitos'],
    ['/agenda', 'Agenda'],
    ['/agenda/rotina', 'Rotina base'],
    ['/agenda/tipos', 'Tipos de bloco'],
    ['/metas', 'Metas'],
    ['/ajustes', 'Ajustes'],
    ['/comecar', 'Hoje'], // quem já tem hábitos não recomeça
    ['/nao-existe', 'Hoje'],
  ])('%s abre %s', (route, titulo) => {
    renderApp(<AppRoutes />, { route, seed })
    expect(screen.getByRole('heading', { level: 1, name: titulo })).toBeInTheDocument()
  })
})
