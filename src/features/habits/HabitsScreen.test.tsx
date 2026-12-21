// @vitest-environment jsdom
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { deleteHabit, listDone, saveHabits } from '../../data/habits'
import type { HabitRecord } from '../../data/records'
import type { DoneIndex } from '../../domain/habits'
import { feitos, habito, seedHabitos } from '../../test/habitData'
import { renderApp } from '../../test/render'
import { HabitsScreen } from './HabitsScreen'

vi.mock('../../data/supabase', () => ({ supabase: {} }))
vi.mock('../../data/habits', async (original) => ({
  ...(await original<typeof import('../../data/habits')>()),
  listDone: vi.fn(),
  saveHabits: vi.fn(),
  deleteHabit: vi.fn(),
  setHabitDone: vi.fn(),
}))

const HOJE = '2026-12-18'
const INICIO = '2026-12-01'

/** Banco de mentira: guarda os hábitos que a tela grava e os devolve na releitura. */
let banco: HabitRecord[]

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 11, 18, 12) })
  vi.mocked(listDone).mockReset().mockResolvedValue(new Map())
  vi.mocked(saveHabits).mockReset().mockImplementation(async (_db, habits) => {
    for (const h of habits) banco = [...banco.filter((x) => x.id !== h.id), h]
  })
  vi.mocked(deleteHabit).mockReset().mockImplementation(async (_db, id) => {
    banco = banco.filter((h) => h.id !== id)
  })
})
afterEach(() => {
  vi.useRealTimers()
})

function abrir(habits: HabitRecord[], done: DoneIndex = new Map()) {
  banco = habits
  return renderApp(<HabitsScreen />, { seed: seedHabitos(habits, done, HOJE) })
}

const ler = habito('ler', 'Ler', INICIO, { targetText: '15 minutos' })
const treinar = habito('treinar', 'Treinar', INICIO)
const agua = habito('agua', 'Beber água', HOJE, { targetText: '2 litros' })

it('criar com nome só de espaços mostra "Dê um nome ao hábito." e não grava', async () => {
  abrir([ler])
  const user = userEvent.setup()
  await user.click(screen.getByRole('button', { name: 'Criar hábito' }))
  await user.type(screen.getByLabelText('Nome'), '   ')
  await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Criar hábito' }))
  expect(screen.getByText('Dê um nome ao hábito.')).toBeInTheDocument()
  expect(saveHabits).not.toHaveBeenCalled()
})

it('o hábito novo entra no fim da ordem, começa hoje e tem color "accent"', async () => {
  const arquivado = habito('velho', 'Velho', '2026-11-01', { periods: [{ start: '2026-11-01', end: '2026-11-20' }] })
  abrir([{ ...ler, position: 1 }, { ...treinar, position: 2 }, { ...arquivado, position: 5 }])
  const user = userEvent.setup()
  await user.click(screen.getByRole('button', { name: 'Criar hábito' }))
  await user.type(screen.getByLabelText('Nome'), '  Rezar ')
  await user.type(screen.getByLabelText('Meta (opcional)'), '10 minutos')
  await user.click(screen.getByRole('radio', { name: 'Ícone vela' }))
  await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Criar hábito' }))

  await waitFor(() => expect(saveHabits).toHaveBeenCalledTimes(1))
  const [, gravados] = vi.mocked(saveHabits).mock.calls[0]
  expect(gravados).toHaveLength(1)
  expect(gravados[0]).toMatchObject({
    name: 'Rezar',
    icon: 'vela',
    color: 'accent',
    targetText: '10 minutos',
    position: 6, // depois do maior, arquivados incluídos
    periods: [{ start: HOJE, end: null }],
  })
  expect(gravados[0].id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
  // aparece na lista, depois dos outros
  const nomes = screen.getAllByRole('checkbox').map((c) => c.getAttribute('aria-label'))
  expect(nomes.map((n) => n?.split(':')[0])).toEqual(['Ler', 'Treinar', 'Rezar'])
})

it('criado hoje: mostra Apagar e Arquivar; criado antes: só Arquivar', async () => {
  abrir([ler, agua])
  const user = userEvent.setup()
  await user.click(screen.getByRole('button', { name: 'Editar Beber água' }))
  let folha = screen.getByRole('dialog', { name: 'Editar hábito' })
  expect(within(folha).getByRole('button', { name: 'Arquivar hábito' })).toBeInTheDocument()
  expect(within(folha).getByRole('button', { name: 'Apagar hábito' })).toBeInTheDocument()
  expect(within(folha).getByText('Criado hoje. A partir de amanhã, só dá para arquivar.')).toBeInTheDocument()
  await user.click(within(folha).getByRole('button', { name: 'Fechar' }))

  await user.click(screen.getByRole('button', { name: 'Editar Ler' }))
  folha = await screen.findByRole('dialog', { name: 'Editar hábito' })
  expect(within(folha).getByRole('button', { name: 'Arquivar hábito' })).toBeInTheDocument()
  expect(within(folha).queryByRole('button', { name: 'Apagar hábito' })).not.toBeInTheDocument()
})

it('editar troca nome, ícone e meta e grava só esse hábito', async () => {
  abrir([ler, treinar])
  const user = userEvent.setup()
  await user.click(screen.getByRole('button', { name: 'Editar Ler' }))
  const folha = screen.getByRole('dialog', { name: 'Editar hábito' })
  const nome = within(folha).getByLabelText('Nome')
  expect(nome).toHaveValue('Ler')
  await user.clear(nome)
  await user.type(nome, 'Ler um livro')
  await user.clear(within(folha).getByLabelText('Meta (opcional)'))
  await user.click(within(folha).getByRole('button', { name: 'Salvar' }))

  await waitFor(() => expect(saveHabits).toHaveBeenCalledTimes(1))
  const [, gravados] = vi.mocked(saveHabits).mock.calls[0]
  expect(gravados).toEqual([{ ...ler, name: 'Ler um livro', targetText: null }])
  expect(screen.getByText('Ler um livro')).toBeInTheDocument()
})

it('apagar pede confirmação com o nome do hábito', async () => {
  abrir([ler, agua])
  const user = userEvent.setup()
  await user.click(screen.getByRole('button', { name: 'Editar Beber água' }))
  await user.click(within(screen.getByRole('dialog', { name: 'Editar hábito' })).getByRole('button', { name: 'Apagar hábito' }))

  const pergunta = screen.getByRole('alertdialog', { name: 'Apagar este hábito?' })
  expect(within(pergunta).getByText(/“Beber água” some da lista, com a marcação de hoje/)).toBeInTheDocument()
  expect(deleteHabit).not.toHaveBeenCalled()

  await user.click(within(pergunta).getByRole('button', { name: 'Apagar hábito' }))
  await waitFor(() => expect(deleteHabit).toHaveBeenCalledWith(expect.anything(), 'agua'))
  expect(screen.queryByText('Beber água')).not.toBeInTheDocument()
  expect(screen.getByText('Ler')).toBeInTheDocument()
})

it('cancelar a pergunta não apaga nada', async () => {
  abrir([agua])
  const user = userEvent.setup()
  await user.click(screen.getByRole('button', { name: 'Editar Beber água' }))
  await user.click(within(screen.getByRole('dialog', { name: 'Editar hábito' })).getByRole('button', { name: 'Apagar hábito' }))
  await user.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Cancelar' }))
  expect(deleteHabit).not.toHaveBeenCalled()
  expect(screen.getByText('Beber água')).toBeInTheDocument()
})

it('arquivar tira da lista ativa e põe em Arquivados; desarquivar volta a partir de hoje', async () => {
  abrir([ler, treinar])
  const user = userEvent.setup()
  expect(screen.getByText('2 ativos')).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Editar Ler' }))
  await user.click(within(screen.getByRole('dialog', { name: 'Editar hábito' })).getByRole('button', { name: 'Arquivar hábito' }))

  await waitFor(() => expect(saveHabits).toHaveBeenCalledTimes(1))
  expect(vi.mocked(saveHabits).mock.calls[0][1][0].periods).toEqual([{ start: INICIO, end: HOJE }])
  expect(screen.getByText('1 ativo')).toBeInTheDocument()
  expect(screen.queryByRole('checkbox', { name: /^Ler:/ })).not.toBeInTheDocument()

  await user.click(screen.getByRole('button', { name: 'Arquivados · 1' }))
  expect(screen.getByText('Pausado em 18 de dezembro')).toBeInTheDocument()
  expect(screen.getByText('Quem você desarquiva volta a marcar a partir de hoje.')).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Desarquivar Ler' }))

  await waitFor(() => expect(saveHabits).toHaveBeenCalledTimes(2))
  // arquivado hoje e desarquivado hoje: o período antigo simplesmente volta a ficar aberto
  expect(vi.mocked(saveHabits).mock.calls[1][1][0].periods).toEqual([{ start: INICIO, end: null }])
  expect(screen.getByText('2 ativos')).toBeInTheDocument()
  expect(screen.getByRole('checkbox', { name: /^Ler:/ })).toBeInTheDocument()
})

it('desarquivar um hábito pausado antes abre um período novo que começa hoje', async () => {
  const pausado = habito('rezar', 'Rezar', '', { periods: [{ start: '2026-11-01', end: '2026-12-02' }] })
  abrir([ler, pausado])
  const user = userEvent.setup()
  await user.click(screen.getByRole('button', { name: 'Arquivados · 1' }))
  expect(screen.getByText('Pausado em 2 de dezembro')).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Desarquivar Rezar' }))
  await waitFor(() => expect(saveHabits).toHaveBeenCalledTimes(1))
  expect(vi.mocked(saveHabits).mock.calls[0][1][0].periods).toEqual([
    { start: '2026-11-01', end: '2026-12-02' },
    { start: HOJE, end: null },
  ])
})

it('arquivar no próprio dia da criação ainda deixa desarquivar', async () => {
  abrir([ler, agua])
  const user = userEvent.setup()
  await user.click(screen.getByRole('button', { name: 'Editar Beber água' }))
  await user.click(within(screen.getByRole('dialog', { name: 'Editar hábito' })).getByRole('button', { name: 'Arquivar hábito' }))
  await waitFor(() => expect(saveHabits).toHaveBeenCalledTimes(1))

  await user.click(screen.getByRole('button', { name: 'Arquivados · 1' }))
  expect(screen.getByText('Beber água')).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Desarquivar Beber água' }))
  await waitFor(() => expect(saveHabits).toHaveBeenCalledTimes(2))
  expect(vi.mocked(saveHabits).mock.calls[1][1][0].periods).toEqual([{ start: HOJE, end: null }])
  expect(screen.getByRole('checkbox', { name: /^Beber água:/ })).toBeInTheDocument()
})

it('a linha mostra 14/17 no mês', () => {
  // 17 dias contam (1 a 17 de dezembro); o de hoje ainda não entra. 3 deles ficaram sem marca.
  const done = feitos(INICIO, '2026-12-17', ['ler'], { '2026-12-03': [], '2026-12-09': [], '2026-12-12': [] })
  abrir([ler], done)
  expect(screen.getByText('14 de 17 dias no mês')).toBeInTheDocument()
  expect(screen.getByText('14/17')).toBeInTheDocument()
})

it('sem hábitos, as sugestões criam com um toque', async () => {
  abrir([])
  expect(screen.getByText('Escolha o primeiro hábito. Toque para adicionar.')).toBeInTheDocument()
  for (const nome of ['Ler', 'Rezar', 'Treinar', 'Dieta limpa', 'Estudar um pouco']) {
    expect(screen.getByRole('button', { name: `Adicionar ${nome}` })).toBeInTheDocument()
  }
  const user = userEvent.setup()
  await user.click(screen.getByRole('button', { name: 'Adicionar Treinar' }))

  await waitFor(() => expect(saveHabits).toHaveBeenCalledTimes(1))
  const [, gravados] = vi.mocked(saveHabits).mock.calls[0]
  expect(gravados).toHaveLength(1)
  expect(gravados[0]).toMatchObject({ name: 'Treinar', icon: 'halter', targetText: null, color: 'accent', position: 1, periods: [{ start: HOJE, end: null }] })
  // a sugestão some e o hábito aparece na lista
  expect(screen.queryByText('Escolha o primeiro hábito. Toque para adicionar.')).not.toBeInTheDocument()
  expect(screen.getByRole('checkbox', { name: /^Treinar:/ })).toBeInTheDocument()
})

it('quem só tem hábitos arquivados vê o que fazer, sem contagem zerada', async () => {
  const pausado = habito('rezar', 'Rezar', '', { periods: [{ start: '2026-11-01', end: '2026-12-02' }] })
  abrir([pausado])
  expect(screen.getByText('Nenhum hábito ativo.')).toBeInTheDocument()
  expect(screen.queryByText(/0 ativos/)).not.toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Arquivados · 1' })).toBeInTheDocument()
})

it('falha ao gravar desfaz a mudança e avisa', async () => {
  abrir([ler, treinar])
  vi.mocked(saveHabits).mockRejectedValue(new Error('sem rede'))
  const user = userEvent.setup()
  await user.click(screen.getByRole('button', { name: 'Editar Ler' }))
  await user.click(within(screen.getByRole('dialog', { name: 'Editar hábito' })).getByRole('button', { name: 'Arquivar hábito' }))
  expect(await screen.findByText('Não deu para salvar. Tente de novo.')).toBeInTheDocument()
  expect(screen.getByRole('checkbox', { name: /^Ler:/ })).toBeInTheDocument()
  expect(screen.getByText('2 ativos')).toBeInTheDocument()
})
