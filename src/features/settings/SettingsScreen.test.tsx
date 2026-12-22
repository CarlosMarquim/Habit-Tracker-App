// @vitest-environment jsdom
import { hydrate, onlineManager, type QueryKey } from '@tanstack/react-query'
import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AppRoutes } from '../../app/router'
import { signOut } from '../../auth/auth'
import { ensureWeekCopy } from '../../data/agenda'
import { listHabits } from '../../data/habits'
import { getProfile, updateProfile } from '../../data/profile'
import type { Profile } from '../../data/records'
import { bloco, mockWeeks, resetBank, tipo } from '../../test/agendaBank'
import { habito, seedHabitos } from '../../test/habitData'
import { renderApp } from '../../test/render'

vi.mock('../../data/supabase', () => ({ supabase: {} }))
vi.mock('../../auth/auth', async (original) => ({
  ...(await original<typeof import('../../auth/auth')>()),
  signOut: vi.fn(),
}))
vi.mock('../../data/habits', async (original) => ({
  ...(await original<typeof import('../../data/habits')>()),
  listHabits: vi.fn(),
}))
vi.mock('../../data/agenda', async (original) => ({
  ...(await original<typeof import('../../data/agenda')>()),
  listBlockTypes: vi.fn(),
  listBaseBlocks: vi.fn(),
  listStoredWeeksFrom: vi.fn(),
  saveBlockType: vi.fn(),
  updateBlockType: vi.fn(),
  deleteBlockType: vi.fn(),
  saveBaseBlock: vi.fn(),
  updateBaseBlock: vi.fn(),
  deleteBaseBlock: vi.fn(),
  deleteUndoneWeek: vi.fn(),
  getStoredWeek: vi.fn(),
  ensureWeekCopy: vi.fn(),
  refillEmptyWeek: vi.fn(),
  replaceWeek: vi.fn(),
  saveWeekBlock: vi.fn(),
  updateWeekBlock: vi.fn(),
  deleteWeekBlock: vi.fn(),
}))
vi.mock('../../data/profile', () => ({ getProfile: vi.fn(), updateProfile: vi.fn() }))

const AVISO_FALHA = 'Não deu para salvar. Tente de novo.'
const VOLTAR = 'Para voltar, entre de novo com seu e-mail ou com o Google.'
const ana: Profile = { id: 'u1', name: 'Ana', theme: 'dark' }

/** Banco de mentira: o perfil como está guardado. */
let banco: Profile

beforeEach(() => {
  localStorage.clear()
  delete document.documentElement.dataset.theme
  vi.mocked(signOut).mockReset().mockResolvedValue()
  vi.mocked(listHabits).mockReset().mockResolvedValue([])
  vi.mocked(getProfile).mockReset().mockImplementation(async () => banco)
  vi.mocked(updateProfile).mockReset().mockImplementation(async (_db, changes) => {
    banco = { ...banco, ...changes }
  })
})

function abrir({ perfilNoCache = true } = {}) {
  banco = ana
  const seed: [QueryKey, unknown][] = [[['habits'], []]]
  if (perfilNoCache) seed.push([['profile'], ana])
  return renderApp(<AppRoutes />, { route: '/ajustes', seed })
}

const tema = () => document.documentElement.dataset.theme
const opcao = (name: string) => screen.getByRole('radio', { name })
const nome = () => screen.getByRole('textbox', { name: 'Nome' })
const botao = (name: string) => screen.getByRole('button', { name })
const pergunta = () => screen.getByRole('alertdialog', { name: 'Sair da conta?' })
const gravados = () => vi.mocked(updateProfile).mock.calls.map(([, changes]) => changes)

/** Uma resposta do banco que o teste decide quando chega. */
function espera<T = void>() {
  let ok!: (value: T) => void
  let falha!: () => void
  const promessa = new Promise<T>((resolve, reject) => {
    ok = resolve
    falha = () => reject(new Error('sem rede'))
  })
  const agir = (fazer: () => void) =>
    act(async () => {
      fazer()
      await new Promise((resolve) => setTimeout(resolve, 5))
    })
  return { promessa, ok: (value: T) => agir(() => ok(value)), falha: () => agir(falha) }
}

describe('tema', () => {
  it('trocar o tema muda a tela na hora e grava no perfil', async () => {
    vi.mocked(updateProfile).mockReturnValue(new Promise(() => {})) // o banco nunca responde
    abrir()
    expect(opcao('Escuro')).toBeChecked()
    await userEvent.click(opcao('Claro'))
    await waitFor(() => expect(tema()).toBe('light'))
    expect(opcao('Claro')).toBeChecked()
    expect(localStorage.getItem('app-theme')).toBe('light')
    expect(gravados()).toEqual([{ theme: 'light' }])

    await userEvent.click(opcao('Automático'))
    await waitFor(() => expect(tema()).toBeUndefined())
  })

  it('ao entrar em outro aparelho, vale o tema do perfil', async () => {
    localStorage.setItem('app-theme', 'light')
    document.documentElement.dataset.theme = 'light'
    abrir({ perfilNoCache: false })
    await waitFor(() => expect(tema()).toBe('dark'))
    expect(localStorage.getItem('app-theme')).toBe('dark')
    expect(updateProfile).not.toHaveBeenCalled()
  })

  it('se não der para salvar, volta ao tema guardado, também no aparelho', async () => {
    const gravacao = espera()
    vi.mocked(updateProfile).mockReturnValue(gravacao.promessa)
    abrir()
    await userEvent.click(opcao('Claro'))
    await waitFor(() => expect(tema()).toBe('light'))
    await gravacao.falha()
    expect(screen.getByRole('status')).toHaveTextContent(AVISO_FALHA)
    expect(tema()).toBe('dark')
    expect(localStorage.getItem('app-theme')).toBe('dark')
    expect(opcao('Escuro')).toBeChecked()
  })

  it('uma leitura do perfil que chega durante a gravação não desfaz a escolha', async () => {
    const gravacao = espera()
    vi.mocked(updateProfile).mockReturnValue(gravacao.promessa)
    const { queryClient } = abrir()
    await userEvent.click(opcao('Claro'))
    await waitFor(() => expect(tema()).toBe('light'))

    await act(async () => {
      await queryClient.refetchQueries({ queryKey: ['profile'] }) // o banco ainda responde "dark"
      await new Promise((resolve) => setTimeout(resolve, 5)) // e a tela já teve tempo de mudar
    })
    expect(tema()).toBe('light')
    expect(opcao('Claro')).toBeChecked()

    vi.mocked(getProfile).mockReturnValue(new Promise(() => {})) // a releitura depois de gravar não responde
    await gravacao.ok()
    expect(tema()).toBe('light')
    expect(opcao('Claro')).toBeChecked()
  })

  it('uma leitura que já estava a caminho não desfaz a escolha', async () => {
    const leitura = espera<Profile>()
    const { queryClient } = abrir()
    vi.mocked(getProfile).mockReturnValueOnce(leitura.promessa)
    act(() => void queryClient.invalidateQueries({ queryKey: ['profile'] }))
    await userEvent.click(opcao('Claro'))
    await waitFor(() => expect(tema()).toBe('light'))
    await leitura.ok(ana)
    expect(tema()).toBe('light')
  })
})

describe('nome', () => {
  it('o nome é salvo ao sair do campo; vazio grava null', async () => {
    abrir()
    await userEvent.clear(nome())
    await userEvent.type(nome(), '  Ana Lima ')
    expect(updateProfile).not.toHaveBeenCalled()
    await userEvent.tab()
    await waitFor(() => expect(banco.name).toBe('Ana Lima'))
    await waitFor(() => expect(nome()).toHaveValue('Ana Lima'))

    await userEvent.clear(nome())
    await userEvent.tab()
    await waitFor(() => expect(banco.name).toBeNull())
    expect(gravados()).toEqual([{ name: 'Ana Lima' }, { name: null }])
  })

  it('sem mudança não grava; Enter também salva', async () => {
    abrir()
    await userEvent.type(nome(), ' ')
    await userEvent.tab()
    expect(updateProfile).not.toHaveBeenCalled()
    await userEvent.type(nome(), 'bela{Enter}')
    await waitFor(() => expect(banco.name).toBe('Anabela'))
    expect(updateProfile).toHaveBeenCalledTimes(1)
  })

  it('sair da tela com o campo ainda em foco salva o nome (o iPhone não tira o foco ao tocar num botão)', async () => {
    const { unmount } = abrir()
    await userEvent.type(nome(), ' Lima')
    unmount()
    await waitFor(() => expect(banco.name).toBe('Ana Lima'))
  })

  it('o que ficou digitado ao sair da conta não vai para o perfil da próxima', async () => {
    const { unmount, queryClient } = abrir()
    await userEvent.type(nome(), ' Lima')
    queryClient.clear()
    unmount()
    await new Promise((resolve) => setTimeout(resolve, 5))
    expect(updateProfile).not.toHaveBeenCalled()
  })
})

describe('sair da conta', () => {
  it('sair pede confirmação com "Para voltar, entre de novo com seu e-mail ou com o Google."', async () => {
    abrir()
    await userEvent.click(botao('Sair da conta'))
    expect(pergunta()).toHaveAccessibleDescription(VOLTAR)
    expect(botao('Cancelar')).toHaveFocus()
    await userEvent.click(botao('Cancelar'))
    expect(signOut).not.toHaveBeenCalled()

    await userEvent.click(botao('Sair da conta'))
    await userEvent.click(within(pergunta()).getByRole('button', { name: 'Sair da conta' }))
    expect(signOut).toHaveBeenCalledTimes(1)
  })

  it('com gravações pendentes, diz quantas faltam e ainda deixa sair', async () => {
    vi.mocked(updateProfile).mockReturnValue(new Promise(() => {}))
    abrir()
    await userEvent.click(opcao('Claro'))
    await userEvent.click(botao('Sair da conta'))
    expect(pergunta()).toHaveTextContent('1 mudança ainda não foi salva')
    await userEvent.click(botao('Cancelar'))
    await userEvent.type(nome(), ' Lima')
    await userEvent.click(botao('Sair da conta'))
    await waitFor(() => expect(pergunta()).toHaveTextContent('2 mudanças ainda não foram salvas'))
    expect(pergunta()).toHaveTextContent(VOLTAR)
    await userEvent.click(within(pergunta()).getByRole('button', { name: 'Sair da conta' }))
    expect(signOut).toHaveBeenCalledTimes(1)
  })

  it('conta também as ações sem internet trazidas do aparelho ao abrir', async () => {
    onlineManager.setOnline(false)
    const { queryClient } = abrir()
    const restored = { context: undefined, data: undefined, error: null, failureCount: 0, failureReason: null, isPaused: true, status: 'pending' as const, submittedAt: 0 }
    act(() =>
      hydrate(queryClient, {
        queries: [],
        mutations: [
          { mutationKey: ['done', 'habit.mark'], meta: { background: false, offline: 'habit.mark' }, scope: { id: 'done' }, state: { ...restored, variables: { habitId: 'ler', date: '2026-12-21', done: true } } },
          { mutationKey: ['tasks', 'task.complete'], meta: { background: false, offline: 'task.complete' }, scope: { id: 'tasks' }, state: { ...restored, variables: { id: 't1', completedOn: '2026-12-21' } } },
        ],
      }),
    )
    await userEvent.click(botao('Sair da conta'))
    expect(pergunta()).toHaveTextContent('2 mudanças ainda não foram salvas')
    onlineManager.setOnline(true)
    queryClient.getMutationCache().clear()
  })

  it('a cópia automática da semana, que a pessoa não pediu, não entra na conta', async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 11, 21, 12) })
    resetBank({ types: [tipo('fac', 'Faculdade')], base: [bloco('a', 'fac')] })
    mockWeeks()
    vi.mocked(ensureWeekCopy).mockReturnValue(new Promise(() => {})) // a cópia nunca termina
    banco = ana
    renderApp(<AppRoutes />, {
      seed: [...seedHabitos([habito('ler', 'Ler', '2026-12-01')], new Map(), '2026-12-21'), [['profile'], ana], [['tasks'], []], [['goals', 'week', '2026-12-21'], []]],
    })
    await waitFor(() => expect(ensureWeekCopy).toHaveBeenCalled())
    await userEvent.click(botao('Ajustes'))
    await userEvent.click(botao('Sair da conta'))
    expect(pergunta()).toHaveAccessibleDescription(VOLTAR)
    vi.useRealTimers()
  })

  it('se falhar, avisa e deixa tentar de novo', async () => {
    vi.mocked(signOut).mockRejectedValue(new Error('sem rede'))
    abrir()
    await userEvent.click(botao('Sair da conta'))
    await userEvent.click(within(pergunta()).getByRole('button', { name: 'Sair da conta' }))
    expect(await screen.findByRole('status')).toHaveTextContent('Não foi possível sair. Tente de novo.')
    expect(botao('Sair da conta')).toBeEnabled()
  })

  it('sem conseguir ler o perfil, mostra o erro com "Tentar de novo" e ainda dá para sair', async () => {
    vi.mocked(getProfile).mockRejectedValueOnce(new Error('sem rede'))
    abrir({ perfilNoCache: false })
    expect(await screen.findByRole('alert')).toHaveTextContent('Não foi possível carregar.')
    expect(botao('Sair da conta')).toBeEnabled()
    await userEvent.click(botao('Tentar de novo'))
    await waitFor(() => expect(nome()).toHaveValue('Ana'))
  })
})
