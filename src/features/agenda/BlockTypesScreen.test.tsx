// @vitest-environment jsdom
import { onlineManager } from '@tanstack/react-query'
import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi, onTestFinished } from 'vitest'
import { AppRoutes } from '../../app/router'
import { deleteBlockType, saveBlockType, updateBlockType } from '../../data/agenda'
import { bank, bloco, resetBank, tipo } from '../../test/agendaBank'
import { jaComecou } from '../../test/habitData'
import { renderApp } from '../../test/render'
import { CATEGORY_COLORS } from '../../ui/categoryColors'

vi.mock('../../data/supabase', () => ({ supabase: {} }))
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
}))

const AVISO_FALHA = 'Não deu para salvar. Tente de novo.'

function abrir(start: Partial<typeof bank>) {
  resetBank(start)
  return renderApp(<AppRoutes />, { route: '/agenda/tipos', seed: [jaComecou, [['blockTypes'], bank.types], [['baseBlocks'], bank.base]] })
}

const botao = (name: string | RegExp) => screen.getByRole('button', { name })
const folha = (name: string) => screen.queryByRole('dialog', { name })
const nome = () => screen.getByRole('textbox', { name: 'Nome' })
const enviar = () => userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Criar tipo' }))

it('lista os tipos com o nome da cor; cor desconhecida vira aço', () => {
  abrir({ types: [tipo('fac', 'Faculdade'), tipo('x', 'Antigo', '#123456')] })
  expect(botao(/Faculdade/)).toHaveTextContent('Cor ardósia')
  expect(botao(/Antigo/)).toHaveTextContent('Cor aço')
})

it('sem nenhum tipo, convida a criar', async () => {
  abrir({})
  await userEvent.click(botao('Criar o primeiro tipo'))
  expect(folha('Novo tipo')).toBeInTheDocument()
})

it('a cor sugerida é a primeira ainda não usada', async () => {
  abrir({ types: [tipo('fac', 'Faculdade', 'ardosia'), tipo('lei', 'Leitura', 'areia')] })
  await userEvent.click(botao('Criar tipo'))
  expect(screen.getByRole('radio', { name: 'Musgo' })).toBeChecked()
})

it('com as seis cores usadas, ainda sugere uma', async () => {
  abrir({ types: CATEGORY_COLORS.map((c) => tipo(c, `Tipo ${c}`, c)) })
  await userEvent.click(botao('Criar tipo'))
  expect(screen.getAllByRole('radio', { checked: true })).toHaveLength(1)
})

it('cria com nome e cor; sem nome, avisa', async () => {
  abrir({})
  await userEvent.click(botao('Criar tipo'))
  await enviar()
  expect(screen.getByRole('alert')).toHaveTextContent('Dê um nome ao tipo.')
  expect(saveBlockType).not.toHaveBeenCalled()

  await userEvent.type(nome(), '  Leitura ')
  await userEvent.click(screen.getByRole('radio', { name: 'Argila' }))
  await enviar()
  await waitFor(() => expect(folha('Novo tipo')).toBeNull())
  expect(bank.types).toEqual([{ id: expect.any(String), name: 'Leitura', color: 'argila' }])
  expect(botao(/Leitura/)).toBeInTheDocument()
})

it('criar que falha mantém o texto, e tentar de novo não duplica', async () => {
  abrir({})
  vi.mocked(saveBlockType).mockImplementationOnce(async (_db, type) => {
    bank.types = [type] // gravou, mas a resposta se perdeu
    throw new Error('sem rede')
  })
  await userEvent.click(botao('Criar tipo'))
  await userEvent.type(nome(), 'Leitura')
  await enviar()
  expect(await screen.findByText(AVISO_FALHA)).toBeInTheDocument()
  expect(nome()).toHaveValue('Leitura')
  await enviar()
  await waitFor(() => expect(folha('Novo tipo')).toBeNull())
  expect(bank.types).toHaveLength(1)
})

it('renomear grava só o nome', async () => {
  abrir({ types: [tipo('fac', 'Faculdade')] })
  await userEvent.click(botao(/Faculdade/))
  await userEvent.clear(nome())
  await userEvent.type(nome(), 'UFMG')
  await userEvent.click(botao('Salvar'))
  await waitFor(() => expect(folha('Editar tipo')).toBeNull())
  expect(vi.mocked(updateBlockType).mock.calls.map(([, ...args]) => args)).toEqual([['fac', { name: 'UFMG' }]])
  expect(saveBlockType).not.toHaveBeenCalled()
})

it('campo não tocado acompanha outro aparelho e não é regravado', async () => {
  const { queryClient } = abrir({ types: [tipo('fac', 'Faculdade', 'ardosia')] })
  await userEvent.click(botao(/Faculdade/))
  act(() => void queryClient.setQueryData(['blockTypes'], [tipo('fac', 'UFMG', 'ardosia')]))
  await waitFor(() => expect(nome()).toHaveValue('UFMG'))
  await userEvent.click(screen.getByRole('radio', { name: 'Argila' }))
  await userEvent.click(botao('Salvar'))
  await waitFor(() => expect(folha('Editar tipo')).toBeNull())
  expect(vi.mocked(updateBlockType).mock.calls.map(([, ...args]) => args)).toEqual([['fac', { color: 'argila' }]])
})

it('editar um tipo apagado em outro aparelho explica, sem o aviso geral', async () => {
  abrir({ types: [tipo('fac', 'Faculdade')] })
  await userEvent.click(botao(/Faculdade/))
  bank.types = []
  await userEvent.type(nome(), '!')
  await userEvent.click(botao('Salvar'))
  expect(await screen.findByText('Este tipo de bloco não existe mais.')).toBeInTheDocument()
  expect(screen.queryByText(AVISO_FALHA)).toBeNull()
})

it('apagar tipo livre o tira da lista', async () => {
  abrir({ types: [tipo('fac', 'Faculdade')] })
  await userEvent.click(botao(/Faculdade/))
  await userEvent.click(botao('Apagar tipo'))
  await waitFor(() => expect(folha('Editar tipo')).toBeNull())
  expect(bank.types).toEqual([])
  expect(screen.queryByText('Faculdade')).toBeNull()
})

it('apagar tipo em uso mostra a frase da tela TipoEmUso e mantém o tipo', async () => {
  abrir({ types: [tipo('fac', 'Faculdade')], base: [bloco('a', 'fac')] })
  await userEvent.click(botao(/Faculdade/))
  await userEvent.click(botao('Apagar tipo'))
  expect(await screen.findByText('Este tipo está em uso e não pode ser apagado. Você pode renomear ou mudar a cor.')).toBeInTheDocument()
  expect(screen.queryByText(AVISO_FALHA)).toBeNull() // a frase já explica
  expect(screen.queryByRole('button', { name: 'Apagar tipo' })).toBeNull()

  await userEvent.click(botao('Cancelar'))
  expect(botao(/Faculdade/)).toBeInTheDocument()
  expect(bank.types).toHaveLength(1)
})

it('apagar sem conexão avisa e deixa tentar de novo', async () => {
  abrir({ types: [tipo('fac', 'Faculdade')] })
  vi.mocked(deleteBlockType).mockRejectedValueOnce(new Error('sem rede'))
  await userEvent.click(botao(/Faculdade/))
  await userEvent.click(botao('Apagar tipo'))
  expect(await screen.findByText(AVISO_FALHA)).toBeInTheDocument()
  expect(botao('Apagar tipo')).toBeEnabled()
})

it('tipos de bloco sem internet explicam', async () => {
  abrir({ types: [tipo('fac', 'Faculdade')] })
  onlineManager.setOnline(false)
  onTestFinished(() => onlineManager.setOnline(true))
  expect(await screen.findByRole('alert')).toHaveTextContent('Para editar a rotina, conecte-se à internet.')
})
