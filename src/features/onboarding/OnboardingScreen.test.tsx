// @vitest-environment jsdom
import { onlineManager } from '@tanstack/react-query'
import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useNavigate } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi, onTestFinished } from 'vitest'
import { AppRoutes } from '../../app/router'
import { saveBaseBlock } from '../../data/agenda'
import { deleteHabit, listDone, listHabits, saveHabits } from '../../data/habits'
import { getProfile } from '../../data/profile'
import type { HabitRecord } from '../../data/records'
import { stableId } from '../../lib/id'
import { bank, mockWeeks, resetBank } from '../../test/agendaBank'
import { habito } from '../../test/habitData'
import { renderApp } from '../../test/render'

vi.mock('../../data/supabase', () => ({ supabase: {} }))
vi.mock('../../data/profile', () => ({ getProfile: vi.fn(), updateProfile: vi.fn() }))
vi.mock('../../data/habits', async (original) => ({
  ...(await original<typeof import('../../data/habits')>()),
  listHabits: vi.fn(),
  listDone: vi.fn(),
  saveHabits: vi.fn(),
  deleteHabit: vi.fn(),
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

const HOJE = '2026-12-21' // segunda
const AVISO_FALHA = 'Não deu para salvar. Tente de novo.'

/** Banco de mentira dos hábitos. */
let banco: HabitRecord[]
const gravar: typeof saveHabits = async (_db, habits) => {
  for (const h of habits) banco = [...banco.filter((x) => x.id !== h.id), h]
}

beforeEach(() => {
  localStorage.clear()
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 11, 21, 12) })
  banco = []
  resetBank()
  mockWeeks()
  vi.mocked(listHabits).mockReset().mockImplementation(async () => banco)
  vi.mocked(listDone).mockReset().mockResolvedValue(new Map())
  vi.mocked(saveHabits).mockReset().mockImplementation(gravar)
  vi.mocked(deleteHabit).mockReset().mockImplementation(async (_db, id) => {
    banco = banco.filter((h) => h.id !== id)
  })
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.useRealTimers()
})

/** Como abrir o app: cache vazio. Cada teste usa a sua conta, porque a marca também vale na memória. */
function abrir(userId: string, route: NonNullable<Parameters<typeof renderApp>[1]>['route'] = '/', retry: number | false = false) {
  vi.mocked(getProfile).mockReset().mockResolvedValue({ id: userId, name: null, theme: 'system' })
  return renderApp(
    <>
      <AppRoutes />
      <VoltarDoNavegador />
    </>,
    { route, retry, seed: [[['tasks'], []], [['goals', 'week', HOJE], []]] },
  )
}

/** O botão de voltar do navegador. */
function VoltarDoNavegador() {
  const navigate = useNavigate()
  return <button type="button" onClick={() => void navigate(-1)}>Voltar do navegador</button>
}

const titulo = (name: string) => screen.findByRole('heading', { level: 1, name })
const botao = (name: string | RegExp) => screen.getByRole('button', { name })
const tocar = (name: string | RegExp) => userEvent.click(botao(name))
async function passo1(userId: string) {
  const tela = abrir(userId)
  await titulo('Dia 1 na caverna.')
  await tocar('Começar')
  await titulo('Seus primeiros hábitos')
  return tela
}
async function passo2(userId: string) {
  const tela = await passo1(userId)
  await tocar('Adicionar Ler')
  await tocar('Continuar')
  await titulo('Sua rotina base')
  return tela
}
/** O banco grava, mas a resposta se perde. */
const perderResposta = () =>
  vi.mocked(saveHabits).mockImplementationOnce(async (...args) => {
    await gravar(...args)
    throw new Error('sem rede')
  })

describe('para onde a conta vai', () => {
  it('conta sem hábitos e sem a marca vai para /comecar; com hábitos, mesmo arquivados, vai para Hoje', async () => {
    const nova = abrir('conta-nova')
    expect(await titulo('Dia 1 na caverna.')).toBeInTheDocument()
    expect(screen.queryByRole('navigation')).toBeNull()
    nova.unmount()

    banco = [habito('velho', 'Velho', '2026-11-01', { periods: [{ start: '2026-11-01', end: '2026-11-20' }] })]
    abrir('conta-nova')
    expect(await titulo('Hoje')).toBeInTheDocument()
  })

  it('sem hábitos, mas com a marca, vai para Hoje', async () => {
    localStorage.setItem('comecou:marcada', '1')
    abrir('marcada')
    expect(await titulo('Hoje')).toBeInTheDocument()
  })

  it('enquanto os hábitos não chegam, não mostra Hoje, nem abas, nem o começo', async () => {
    let responder!: (habits: HabitRecord[]) => void
    vi.mocked(listHabits).mockReturnValue(new Promise((resolve) => (responder = resolve)))
    abrir('lenta')
    expect(await screen.findByRole('status', { name: 'Carregando' })).toBeInTheDocument()
    expect(screen.queryByRole('heading')).toBeNull()
    expect(screen.queryByRole('navigation')).toBeNull()
    await act(async () => responder([]))
    expect(await titulo('Dia 1 na caverna.')).toBeInTheDocument()
  })

  it('se os hábitos não carregam, mostra o erro com as abas logo depois das tentativas, sem outra rodada', async () => {
    vi.mocked(listHabits).mockRejectedValue(new Error('sem rede'))
    abrir('falhou', '/', 3)
    expect(await screen.findByRole('alert')).toHaveTextContent('Não foi possível carregar.')
    expect(screen.getByRole('navigation')).toBeInTheDocument()
    expect(botao('Ajustes')).toBeInTheDocument()
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(listHabits).toHaveBeenCalledTimes(4) // a primeira e as 3 novas tentativas, uma vez só
    vi.mocked(listHabits).mockImplementation(async () => banco)
    await tocar('Tentar de novo')
    expect(await titulo('Dia 1 na caverna.')).toBeInTheDocument()
  })

  it('sem conseguir ler o perfil, o primeiro uso ainda dá para terminar', async () => {
    vi.mocked(getProfile).mockReset().mockRejectedValue(new Error('sem rede'))
    renderApp(<AppRoutes />, { seed: [[['tasks'], []], [['goals', 'week', HOJE], []]] })
    await titulo('Dia 1 na caverna.')
    await tocar('Começar')
    await tocar('Adicionar Ler')
    await tocar('Continuar')
    await titulo('Sua rotina base')
    expect(await screen.findByRole('alert')).toHaveTextContent('Não foi possível carregar.')
    await tocar('Pular por agora')
    expect(await titulo('Hoje')).toBeInTheDocument()
  })

  it.each(['/metas', '/tarefas', '/habitos', '/agenda'])('conta nova que abre direto em %s também vai para /comecar', async (route) => {
    abrir(`direto-${route}`, route)
    expect(await titulo('Dia 1 na caverna.')).toBeInTheDocument()
  })

  it('em Ajustes, conta nova continua em Ajustes', async () => {
    abrir('ajustes', '/ajustes')
    expect(await titulo('Ajustes')).toBeInTheDocument()
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(screen.getByRole('heading', { level: 1, name: 'Ajustes' })).toBeInTheDocument()
  })

  it('recarregar no meio do primeiro uso recomeça da entrada (as escolhas não existem mais)', async () => {
    abrir('recarregou', { pathname: '/comecar', state: { step: 'habitos', visit: 'aba-anterior' } })
    expect(await titulo('Dia 1 na caverna.')).toBeInTheDocument()
  })

  it('/comecar direto, com hábitos, vai para Hoje', async () => {
    banco = [habito('ler', 'Ler', HOJE)]
    abrir('direto', '/comecar')
    expect(await titulo('Hoje')).toBeInTheDocument()
  })

  it('/comecar com falha ao carregar mostra o erro e tenta de novo', async () => {
    vi.mocked(listHabits).mockRejectedValueOnce(new Error('sem rede'))
    abrir('direto-falhou', '/comecar')
    expect(await screen.findByRole('alert')).toHaveTextContent('Não foi possível carregar.')
    await tocar('Tentar de novo')
    expect(await titulo('Dia 1 na caverna.')).toBeInTheDocument()
  })
})

describe('passo 1: hábitos', () => {
  it('Começar → escolher Ler e Treinar → Continuar cria os dois de uma vez → Pular por agora → Hoje', async () => {
    await passo1('completa')
    await tocar('Adicionar Ler')
    await tocar('Adicionar Treinar')
    expect(botao('Adicionar Ler')).toHaveAttribute('aria-pressed', 'true')
    expect(saveHabits).not.toHaveBeenCalled()
    await tocar('Continuar')
    await titulo('Sua rotina base')
    expect(saveHabits).toHaveBeenCalledTimes(1)
    expect(banco.map((h) => [h.name, h.icon, h.periods])).toEqual([
      ['Ler', 'livro', [{ start: HOJE, end: null }]],
      ['Treinar', 'halter', [{ start: HOJE, end: null }]],
    ])
    await tocar('Pular por agora')
    expect(await titulo('Hoje')).toBeInTheDocument()
    expect(await screen.findByRole('checkbox', { name: /^Treinar/ })).toBeInTheDocument()
    expect(localStorage.getItem('comecou:completa')).toBe('1')
  })

  it('a sugestão escolhida tem o id da conta e do nome, igual em qualquer aparelho; o hábito digitado tem id próprio', async () => {
    await passo1('estavel')
    await tocar('Adicionar Dieta limpa')
    await tocar('Criar outro')
    await userEvent.type(screen.getByLabelText('Nome'), 'Dieta limpa')
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Criar hábito' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    await tocar('Continuar')
    await titulo('Sua rotina base')
    const [sugerido, digitado] = banco
    expect(sugerido.id).toBe(stableId('habit', 'estavel', 'dieta limpa'))
    expect(digitado.id).not.toBe(sugerido.id)
  })

  it('Continuar fica desativado sem nenhum hábito escolhido', async () => {
    await passo1('nenhum')
    expect(botao('Continuar')).toBeDisabled()
    await tocar('Adicionar Rezar')
    expect(botao('Continuar')).toBeEnabled()
    await tocar('Adicionar Rezar') // de novo: tira
    expect(botao('Continuar')).toBeDisabled()
  })

  it('"Criar outro" entra nas escolhas e só é gravado junto com elas', async () => {
    await passo1('outro')
    await tocar('Adicionar Ler')
    await tocar('Criar outro')
    await userEvent.type(screen.getByLabelText('Nome'), 'Beber água')
    await userEvent.type(screen.getByLabelText('Meta (opcional)'), '2 litros')
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Criar hábito' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(saveHabits).not.toHaveBeenCalled()
    expect(botao('Adicionar Beber água')).toHaveAttribute('aria-pressed', 'true')
    await tocar('Continuar')
    await titulo('Sua rotina base')
    expect(banco.map((h) => [h.name, h.targetText])).toEqual([['Ler', null], ['Beber água', '2 litros']])
  })

  it('se falhar, fica no passo 1 com as escolhas; tentar de novo depois de uma resposta perdida não duplica', async () => {
    perderResposta()
    await passo1('perdida')
    await tocar('Adicionar Ler')
    await tocar('Adicionar Treinar')
    await tocar('Continuar')
    expect(await screen.findByRole('status')).toHaveTextContent(AVISO_FALHA)
    expect(await titulo('Seus primeiros hábitos')).toBeInTheDocument()
    expect(botao('Adicionar Ler')).toHaveAttribute('aria-pressed', 'true')
    await waitFor(() => expect(botao('Continuar')).toBeEnabled())
    await tocar('Continuar')
    await titulo('Sua rotina base')
    expect(banco.map((h) => h.name)).toEqual(['Ler', 'Treinar'])
  })

  it('tirar, depois de uma resposta perdida, um hábito que chegou ao banco também o apaga', async () => {
    perderResposta()
    await passo1('perdida-tirou')
    await tocar('Adicionar Ler')
    await tocar('Adicionar Treinar')
    await tocar('Continuar')
    await waitFor(() => expect(botao('Continuar')).toBeEnabled())
    await tocar('Adicionar Ler')
    await tocar('Continuar')
    await titulo('Sua rotina base')
    await waitFor(() => expect(banco.map((h) => h.name)).toEqual(['Treinar']))
  })

  it('o hábito tirado sai do banco mesmo se a releitura ainda não respondeu', async () => {
    perderResposta()
    await passo1('releitura-presa')
    vi.mocked(listHabits).mockReturnValue(new Promise(() => {})) // a releitura depois da falha não responde
    await tocar('Adicionar Ler')
    await tocar('Adicionar Treinar')
    await tocar('Continuar')
    await waitFor(() => expect(botao('Continuar')).toBeEnabled())
    expect(banco.map((h) => h.name)).toEqual(['Ler', 'Treinar']) // chegou ao banco, mas o cache não sabe
    await tocar('Adicionar Ler')
    await tocar('Continuar')
    await titulo('Sua rotina base')
    await waitFor(() => expect(banco.map((h) => h.name)).toEqual(['Treinar']))
  })

  it('se apagar o hábito tirado também falha, tentar de novo ainda o apaga', async () => {
    perderResposta()
    vi.mocked(saveHabits).mockImplementationOnce(async () => {
      throw new Error('sem rede')
    })
    vi.mocked(deleteHabit).mockRejectedValueOnce(new Error('sem rede'))
    await passo1('apagar-falhou')
    vi.mocked(listHabits).mockReturnValue(new Promise(() => {})) // a releitura depois da falha não responde
    await tocar('Adicionar Ler')
    await tocar('Adicionar Treinar')
    await tocar('Continuar') // chega ao banco, a resposta se perde
    await waitFor(() => expect(botao('Continuar')).toBeEnabled())
    await tocar('Adicionar Ler')
    await tocar('Continuar') // apagar e criar falham
    await waitFor(() => expect(deleteHabit).toHaveBeenCalledTimes(1))
    await waitFor(() => expect(botao('Continuar')).toBeEnabled())
    expect(banco.map((h) => h.name)).toEqual(['Ler', 'Treinar'])
    await tocar('Continuar')
    await titulo('Sua rotina base')
    await waitFor(() => expect(banco.map((h) => h.name)).toEqual(['Treinar']))
  })

  it('dois toques em Continuar gravam uma vez só', async () => {
    let responder!: () => void
    vi.mocked(saveHabits).mockReturnValue(new Promise((resolve) => (responder = resolve)))
    await passo1('dois-toques')
    await tocar('Adicionar Ler')
    const continuar = botao('Continuar')
    act(() => {
      continuar.click()
      continuar.click()
    })
    await waitFor(() => expect(saveHabits).toHaveBeenCalled())
    expect(botao('Adicionar Treinar')).toBeDisabled()
    await act(async () => responder())
    await titulo('Sua rotina base')
    expect(saveHabits).toHaveBeenCalledTimes(1)
  })
})

describe('passo 2: rotina base', () => {
  it('voltar no navegador leva ao passo 1 com as escolhas, e continuar de novo não duplica', async () => {
    await passo2('voltar')
    await userEvent.click(screen.getByRole('button', { name: 'Voltar do navegador' }))
    expect(await titulo('Seus primeiros hábitos')).toBeInTheDocument()
    expect(botao('Adicionar Ler')).toHaveAttribute('aria-pressed', 'true')
    await tocar('Continuar')
    await titulo('Sua rotina base')
    expect(banco.map((h) => h.name)).toEqual(['Ler'])
  })

  it('os hábitos criados no passo 1 não tiram a pessoa do passo 2', async () => {
    const { queryClient } = await passo2('fica')
    await act(() => queryClient.refetchQueries({ queryKey: ['habits'] }))
    expect(queryClient.getQueryData(['habits'])).toHaveLength(1)
    expect(await titulo('Sua rotina base')).toBeInTheDocument()
  })

  it('adicionar um bloco mostra o dia preenchido, e "Salvar rotina" leva para Hoje', async () => {
    await passo2('rotina')
    expect(await screen.findAllByText('Nenhum bloco')).toHaveLength(7)
    expect(botao('Salvar rotina')).toBeDisabled()
    await tocar('Adicionar bloco: Terça')
    const folha = within(screen.getByRole('dialog', { name: 'Novo bloco' }))
    expect(folha.getByRole('button', { name: 'Ter' })).toHaveAttribute('aria-pressed', 'true')
    await userEvent.click(folha.getByRole('button', { name: 'Trabalho' }))
    await userEvent.click(folha.getByRole('button', { name: 'Adicionar bloco' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(screen.getByText('08:00 Trabalho')).toBeInTheDocument()
    expect(bank.base.map((b) => b.weekday)).toEqual([2])
    await tocar('Salvar rotina')
    expect(await titulo('Hoje')).toBeInTheDocument()
  })
})

it('no passo 2, tentar de novo depois de uma falha manda o mesmo id; abrir a folha outra vez gera outro', async () => {
  await passo2('rotina-id')
  await screen.findAllByText('Nenhum bloco')
  const novoBloco = async (dia: string) => {
    await tocar(`Adicionar bloco: ${dia}`)
    await userEvent.click(within(screen.getByRole('dialog', { name: 'Novo bloco' })).getByRole('button', { name: 'Trabalho' }))
  }
  const enviarBloco = () => userEvent.click(within(screen.getByRole('dialog', { name: 'Novo bloco' })).getByRole('button', { name: 'Adicionar bloco' }))
  vi.mocked(saveBaseBlock).mockRejectedValueOnce(new Error('sem rede'))
  await novoBloco('Terça')
  await enviarBloco()
  expect(await screen.findByText(AVISO_FALHA)).toBeInTheDocument()
  await enviarBloco()
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  await novoBloco('Quarta')
  await enviarBloco()
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  const ids = vi.mocked(saveBaseBlock).mock.calls.map(([, block]) => block.id)
  expect(ids).toHaveLength(3)
  expect(ids[1]).toBe(ids[0])
  expect(ids[2]).not.toBe(ids[0])
})

it('sem poder guardar a marca, o primeiro uso termina e não volta nesta sessão', async () => {
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new Error('bloqueado')
  })
  const { queryClient } = await passo2('sem-marca')
  await tocar('Pular por agora')
  await titulo('Hoje')
  banco = [] // apagou o único hábito no mesmo dia
  await act(() => queryClient.refetchQueries({ queryKey: ['habits'] }))
  expect(await screen.findByText('Crie seu primeiro hábito para acender o fogo.')).toBeInTheDocument()
})

it('primeiro uso sem internet explica nos dois passos', async () => {
  await passo1('u-offline-1')
  onlineManager.setOnline(false)
  onTestFinished(() => onlineManager.setOnline(true))
  expect(await screen.findByRole('alert')).toHaveTextContent('Para editar os hábitos, conecte-se à internet.')
  onlineManager.setOnline(true)
  await tocar('Adicionar Ler')
  await tocar('Continuar')
  await titulo('Sua rotina base')
  onlineManager.setOnline(false)
  expect(await screen.findByRole('alert')).toHaveTextContent('Para editar a rotina, conecte-se à internet.')
})
