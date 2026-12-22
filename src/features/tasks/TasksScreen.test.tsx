// @vitest-environment jsdom
import { onlineManager } from '@tanstack/react-query'
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi, onTestFinished } from 'vitest'
import { AppRoutes } from '../../app/router'
import { deleteTask, listTasks, saveTask, TaskGoneError, updateTask } from '../../data/tasks'
import type { Task } from '../../domain/tasks'
import { habito, seedHabitos } from '../../test/habitData'
import { renderApp } from '../../test/render'

vi.mock('../../data/supabase', () => ({ supabase: {} }))
vi.mock('../../data/tasks', async (original) => ({
  ...(await original<typeof import('../../data/tasks')>()),
  listTasks: vi.fn(),
  saveTask: vi.fn(),
  updateTask: vi.fn(),
  deleteTask: vi.fn(),
}))

const HOJE = '2026-12-18' // sexta
const tarefa = (id: string, title: string, due: string | null, extra: Partial<Task> = {}): Task => ({
  id, title, due, createdAt: '2026-12-01T10:00:00.000Z', completedOn: null, ...extra,
})
const uma = [tarefa('t1', 'Lista 4', HOJE)]
const todas = [
  tarefa('s', 'Organizar a mesa', null),
  tarefa('f', 'Responder o grupo', HOJE, { completedOn: HOJE }),
  tarefa('d', 'Imprimir o artigo', '2026-12-20'),
  tarefa('m', 'Renovar a CNH', '2026-12-30'),
  tarefa('h', 'Lista 4', HOJE),
  tarefa('a', 'Comprar whey', '2026-12-19'),
  tarefa('q', 'Pagar a academia', '2026-12-17'),
]

/** Banco de mentira: grava e relê, com as mesmas regras do de verdade. */
let banco: Task[]
const gravar = async (_db: unknown, task: Task) => {
  if (!banco.some((t) => t.id === task.id)) banco = [...banco, task]
}
const mudar: typeof updateTask = async (_db, id, patch) => {
  banco = banco.map((t) => (t.id === id ? { ...t, ...patch } : t))
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 11, 18, 12) })
  vi.mocked(listTasks).mockReset().mockImplementation(async () => banco)
  vi.mocked(saveTask).mockReset().mockImplementation(gravar)
  vi.mocked(updateTask).mockReset().mockImplementation(mudar)
  vi.mocked(deleteTask).mockReset().mockImplementation(async (_db, id) => {
    banco = banco.filter((t) => t.id !== id)
  })
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

function abrir(tasks: Task[], route = '/tarefas', habits = [habito('ler', 'Ler', HOJE)]) {
  banco = tasks
  return renderApp(<AppRoutes />, { route, seed: [...seedHabitos(habits, new Map(), HOJE), [['tasks'], tasks]] })
}

/** Uma resposta do banco que o teste decide quando chega. */
function espera() {
  let ok = () => {}
  let falha = () => {}
  const promise = new Promise<void>((resolve, reject) => {
    ok = resolve
    falha = () => reject(new Error('sem rede'))
  })
  return { promise, ok: () => act(async () => ok()), falha: () => act(async () => falha()) }
}

const botao = (name: string | RegExp) => screen.getByRole('button', { name })
const grupo = (name: string) => screen.getByRole('region', { name })
const concluir = (title: string) => userEvent.click(screen.getByRole('checkbox', { name: `${title}: concluir` }))
const folha = (name: string) => screen.queryByRole('dialog', { name })
const titulo = () => screen.getByRole('textbox', { name: 'Título' })
const AVISO_FALHA = 'Não deu para salvar. Tente de novo.'

describe('lista', () => {
  it('grupos na ordem Ficaram para trás, Hoje, Amanhã, Esta semana, Mais tarde, Sem prazo, Concluídas; os vazios não aparecem', () => {
    const { unmount } = abrir(todas)
    const nomes = [...screen.getAllByRole('heading', { level: 2 }), botao(/^Concluídas/)]
    expect(nomes.map((n) => n.textContent)).toEqual([
      'Ficaram para trás', 'Hoje', 'Amanhã', 'Esta semana', 'Mais tarde', 'Sem prazo', 'Concluídas · 1',
    ])
    for (let i = 1; i < nomes.length; i++) {
      expect(nomes[i - 1].compareDocumentPosition(nomes[i]) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    }
    expect(within(grupo('Esta semana')).getByText('Imprimir o artigo')).toBeInTheDocument()
    expect(within(grupo('Esta semana')).getByText('Domingo')).toBeInTheDocument()
    unmount()

    abrir([tarefa('a', 'Comprar whey', '2026-12-19')])
    expect(screen.getAllByRole('heading', { level: 2 }).map((n) => n.textContent)).toEqual(['Amanhã'])
    expect(screen.queryByRole('button', { name: /^Concluídas/ })).toBeNull()
  })

  it('tarefa atrasada mostra "Desde quinta" e nenhum elemento usa a classe de perigo', () => {
    const { container } = abrir(todas)
    expect(within(grupo('Ficaram para trás')).getByText('Desde quinta')).toBeInTheDocument()
    expect(container.querySelector('[class*="danger"], [class*="destructive"]')).toBeNull()
  })

  it('Concluídas começa recolhido, com a quantidade', async () => {
    abrir(todas)
    const cabecalho = botao('Concluídas · 1')
    expect(cabecalho).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByText('Responder o grupo')).toBeNull()
    await userEvent.click(cabecalho)
    expect(screen.getByText('Concluída hoje')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('checkbox', { name: 'Responder o grupo: concluída' }))
    expect(within(grupo('Hoje')).getByText('Responder o grupo')).toBeInTheDocument()
    await waitFor(() => expect(banco.find((t) => t.id === 'f')?.completedOn).toBeNull())
  })

  it('sem tarefas, explica o que fazer', () => {
    abrir([])
    expect(screen.getByText('Nada anotado. Toque no + para tirar uma tarefa da cabeça.')).toBeInTheDocument()
  })

  it('sem tarefas no computador, o texto aponta o botão da lateral, não um +', () => {
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: query === '(min-width: 1024px)', addEventListener: () => {}, removeEventListener: () => {} }))
    abrir([])
    expect(screen.getByText('Nada anotado. Use o botão “Anotar tarefa” para tirar uma tarefa da cabeça.')).toBeInTheDocument()
    expect(screen.queryByText(/Toque no \+/)).toBeNull()
  })

  it('se a lista não carrega, oferece tentar de novo', async () => {
    banco = uma
    vi.mocked(listTasks).mockRejectedValueOnce(new Error('sem rede'))
    renderApp(<AppRoutes />, { route: '/tarefas' })
    await userEvent.click(await screen.findByRole('button', { name: 'Tentar de novo' }))
    expect(await screen.findByText('Lista 4')).toBeInTheDocument()
  })
})

describe('concluir', () => {
  it('concluir tira da lista e mostra o aviso; Desfazer traz de volta ao mesmo grupo', async () => {
    abrir(todas)
    await concluir('Lista 4')
    expect(screen.queryByRole('region', { name: 'Hoje' })).toBeNull()
    expect(screen.getByRole('status')).toHaveTextContent('Tarefa concluída.')
    expect(updateTask).toHaveBeenCalledWith(expect.anything(), 'h', { completedOn: HOJE })

    await userEvent.click(botao('Desfazer'))
    expect(within(grupo('Hoje')).getByText('Lista 4')).toBeInTheDocument()
    await waitFor(() => expect(banco.find((t) => t.id === 'h')?.completedOn).toBeNull())
  })

  it('Desfazer vale com a conclusão ainda pendente, e para a última concluída', async () => {
    const resposta = espera()
    vi.mocked(updateTask).mockImplementationOnce(async (...args) => {
      await resposta.promise
      return mudar(...args)
    })
    abrir(todas)
    await concluir('Pagar a academia')
    await concluir('Comprar whey')
    await userEvent.click(botao('Desfazer'))
    expect(within(grupo('Amanhã')).getByText('Comprar whey')).toBeInTheDocument()
    expect(screen.queryByText('Pagar a academia')).toBeNull()

    await resposta.ok()
    await waitFor(() => expect(updateTask).toHaveBeenCalledTimes(3))
    await waitFor(() => expect(banco.filter((t) => t.completedOn).map((t) => t.id).sort()).toEqual(['f', 'q']))
    expect(screen.getByText('Comprar whey')).toBeInTheDocument()
  })

  it('concluir, desfazer e concluir de novo termina concluída', async () => {
    const resposta = espera()
    vi.mocked(updateTask).mockImplementationOnce(async (...args) => {
      await resposta.promise
      return mudar(...args)
    })
    abrir(uma)
    await concluir('Lista 4')
    await userEvent.click(botao('Desfazer'))
    await concluir('Lista 4')
    await resposta.ok()
    await waitFor(() => expect(updateTask).toHaveBeenCalledTimes(3))
    expect(vi.mocked(updateTask).mock.calls.map(([, , patch]) => patch.completedOn)).toEqual([HOJE, null, HOJE])
    await waitFor(() => expect(banco[0].completedOn).toBe(HOJE))
    expect(botao('Concluídas · 1')).toBeInTheDocument()
  })

  it('na virada do dia os grupos mudam e concluir usa o dia novo', async () => {
    abrir(todas)
    vi.setSystemTime(new Date(2026, 11, 19, 0, 1))
    fireEvent(document, new Event('visibilitychange'))
    expect(within(grupo('Ficaram para trás')).getByText('Lista 4')).toBeInTheDocument()
    expect(within(grupo('Hoje')).getByText('Comprar whey')).toBeInTheDocument()
    await concluir('Comprar whey')
    expect(updateTask).toHaveBeenCalledWith(expect.anything(), 'a', { completedOn: '2026-12-19' })
  })

  it('Desfazer vale mesmo depois de trocar de aba', async () => {
    abrir(uma)
    await concluir('Lista 4')
    await userEvent.click(screen.getByRole('link', { name: 'Metas' }))
    await userEvent.click(botao('Desfazer'))
    await waitFor(() => expect(banco[0].completedOn).toBeNull())
  })
})

describe('anotar', () => {
  it('a folha anota com Enter, limpa espaços e recusa título vazio', async () => {
    abrir([])
    await userEvent.click(botao('Anotar tarefa'))
    expect(titulo()).toHaveFocus()
    await userEvent.keyboard('   {Enter}')
    expect(screen.getByRole('alert')).toHaveTextContent('Dê um título à tarefa.')
    expect(saveTask).not.toHaveBeenCalled()

    await userEvent.click(botao('Amanhã'))
    await userEvent.type(titulo(), '  Enviar currículo {Enter}')
    expect(folha('Nova tarefa')).toBeNull()
    expect(within(grupo('Amanhã')).getByText('Enviar currículo')).toBeInTheDocument()
    await waitFor(() => expect(banco).toEqual([expect.objectContaining({ title: 'Enviar currículo', due: '2026-12-19', completedOn: null })]))
    expect(botao('Anotar tarefa')).toHaveFocus()
  })

  it('se falhar, a folha reabre com o rascunho, e tentar de novo não cria duas tarefas', async () => {
    const resposta = espera()
    // o banco gravou, mas a resposta se perdeu
    vi.mocked(saveTask).mockImplementationOnce(async (db, task) => {
      await gravar(db, task)
      return resposta.promise
    })
    abrir([])
    await userEvent.click(botao('Anotar tarefa'))
    await userEvent.type(titulo(), 'Enviar currículo')
    await userEvent.click(botao('Semana que vem'))
    await userEvent.type(titulo(), '{Enter}')
    expect(folha('Nova tarefa')).toBeNull()

    await resposta.falha()
    expect(folha('Nova tarefa')).toBeInTheDocument()
    expect(screen.getByText(AVISO_FALHA)).toBeInTheDocument()
    expect(titulo()).toHaveValue('Enviar currículo')
    expect(botao('Semana que vem')).toHaveAttribute('aria-pressed', 'true')
    await userEvent.type(titulo(), ' hoje{Enter}')
    await waitFor(() => expect(banco.map((t) => t.title)).toEqual(['Enviar currículo hoje']))
  })

  it('com outra folha aberta, o rascunho que falhou espera a próxima vez', async () => {
    const respostas = [espera(), espera()]
    vi.mocked(saveTask).mockReturnValueOnce(respostas[0].promise).mockReturnValueOnce(respostas[1].promise)
    abrir(uma)
    for (const texto of ['Primeira', 'Segunda']) {
      await userEvent.click(botao('Anotar tarefa'))
      await userEvent.type(titulo(), `${texto}{Enter}`)
    }
    await userEvent.click(botao('Editar Lista 4'))
    await respostas[0].falha()
    await respostas[1].falha()
    expect(folha('Editar tarefa')).toBeInTheDocument()
    expect(folha('Nova tarefa')).toBeNull()
    await userEvent.click(botao('Cancelar'))

    for (const texto of ['Primeira', 'Segunda', '']) {
      await userEvent.click(botao('Anotar tarefa'))
      expect(titulo()).toHaveValue(texto)
      await userEvent.click(botao('Fechar'))
    }
  })

  it('rascunho em espera que o banco já tem é descartado, sem recriar a tarefa', async () => {
    const respostas = [espera(), espera()]
    vi.mocked(saveTask)
      .mockImplementationOnce(async (db, task) => {
        await gravar(db, task) // gravou, mas a resposta se perdeu
        return respostas[0].promise
      })
      .mockReturnValueOnce(respostas[1].promise)
    abrir(uma)
    for (const texto of ['Gravada', 'Perdida']) {
      await userEvent.click(botao('Anotar tarefa'))
      await userEvent.type(titulo(), `${texto}{Enter}`)
    }
    await userEvent.click(botao('Editar Lista 4'))
    await respostas[0].falha()
    await respostas[1].falha()
    await userEvent.click(botao('Cancelar'))
    expect(await screen.findByText('Gravada')).toBeInTheDocument()
    await userEvent.click(botao('Anotar tarefa'))
    expect(titulo()).toHaveValue('Perdida')
  })

  it('falhas seguidas com a folha fechada guardam os dois textos', async () => {
    const respostas = [espera(), espera()]
    vi.mocked(saveTask).mockReturnValueOnce(respostas[0].promise).mockReturnValueOnce(respostas[1].promise)
    abrir([])
    for (const texto of ['Primeira', 'Segunda']) {
      await userEvent.click(botao('Anotar tarefa'))
      await userEvent.type(titulo(), `${texto}{Enter}`)
    }
    await act(async () => {
      void respostas[0].falha()
      void respostas[1].falha()
    })
    expect(await screen.findByDisplayValue('Primeira')).toBeInTheDocument()
    await userEvent.click(botao('Fechar'))
    await userEvent.click(botao('Anotar tarefa'))
    expect(titulo()).toHaveValue('Segunda')
  })
})

describe('tarefa apagada em outro aparelho', () => {
  it('concluir explica que a tarefa não existe mais, sem o aviso geral', async () => {
    vi.mocked(updateTask).mockRejectedValueOnce(new TaskGoneError())
    abrir(uma)
    await concluir('Lista 4')
    expect(await screen.findByText('Esta tarefa não existe mais.')).toBeInTheDocument()
    expect(screen.queryByText(AVISO_FALHA)).toBeNull()
  })

  it('editar explica a mesma coisa e a folha continua aberta', async () => {
    vi.mocked(updateTask).mockRejectedValueOnce(new TaskGoneError())
    abrir(uma)
    await userEvent.click(botao('Editar Lista 4'))
    await userEvent.type(titulo(), '!{Enter}')
    expect(await screen.findByText('Esta tarefa não existe mais.')).toBeInTheDocument()
    expect(screen.queryByText(AVISO_FALHA)).toBeNull()
  })
})

describe('editar e apagar', () => {
  it('editar grava só o que mudou e fecha quando o banco responde', async () => {
    const resposta = espera()
    vi.mocked(updateTask).mockReturnValueOnce(resposta.promise)
    abrir(uma)
    await userEvent.click(botao('Editar Lista 4'))
    expect(titulo()).toHaveValue('Lista 4')
    await userEvent.click(botao('Amanhã'))
    await userEvent.click(botao('Salvar'))
    expect(updateTask).toHaveBeenCalledWith(expect.anything(), 't1', { due: '2026-12-19' })
    expect(botao('Salvando...')).toBeDisabled()
    expect(titulo()).toBeDisabled()
    expect(botao('Amanhã')).toBeDisabled()
    expect(folha('Editar tarefa')).toHaveFocus()
    await resposta.ok()
    expect(folha('Editar tarefa')).toBeNull()
  })

  it('se a edição falha, a folha fica aberta com o texto; concluir depois não leva a edição junto', async () => {
    vi.mocked(updateTask).mockRejectedValueOnce(new Error('sem rede'))
    abrir(uma)
    await userEvent.click(botao('Editar Lista 4'))
    await userEvent.type(titulo(), ' de Cálculo{Enter}')
    expect(await screen.findByText(AVISO_FALHA)).toBeInTheDocument()
    expect(titulo()).toHaveValue('Lista 4 de Cálculo')
    expect(botao('Salvar')).toBeEnabled()
    await userEvent.click(botao('Cancelar'))
    await concluir('Lista 4')
    await waitFor(() => expect(banco).toEqual([{ ...uma[0], completedOn: HOJE }]))
  })

  it('dá para fechar enquanto salva; se falhar, o texto volta ao abrir a tarefa de novo', async () => {
    const resposta = espera()
    vi.mocked(updateTask).mockReturnValueOnce(resposta.promise)
    abrir(uma)
    await userEvent.click(botao('Editar Lista 4'))
    await userEvent.type(titulo(), ' de Cálculo{Enter}')
    await userEvent.click(botao('Cancelar'))
    expect(folha('Editar tarefa')).toBeNull()
    await resposta.falha()
    await userEvent.click(await screen.findByRole('button', { name: 'Editar Lista 4' }))
    expect(titulo()).toHaveValue('Lista 4 de Cálculo')
    await userEvent.click(botao('Salvar'))
    await waitFor(() => expect(banco[0].title).toBe('Lista 4 de Cálculo'))
  })

  it('reabrir com a gravação pendente e salvar depois da falha grava de novo', async () => {
    const resposta = espera()
    vi.mocked(updateTask).mockReturnValueOnce(resposta.promise)
    abrir(uma)
    await userEvent.click(botao('Editar Lista 4'))
    await userEvent.type(titulo(), ' de Cálculo{Enter}')
    await userEvent.click(botao('Cancelar'))
    await userEvent.click(botao('Editar Lista 4 de Cálculo'))
    await resposta.falha()
    expect(titulo()).toHaveValue('Lista 4 de Cálculo')
    await userEvent.type(titulo(), ' II{Enter}')
    await waitFor(() => expect(banco[0].title).toBe('Lista 4 de Cálculo II'))
    expect(folha('Editar tarefa')).toBeNull()
    // o texto que tinha falhado já não vale
    await userEvent.click(botao('Editar Lista 4 de Cálculo II'))
    expect(titulo()).toHaveValue('Lista 4 de Cálculo II')
  })

  it('reabrir com a gravação pendente e tocar Salvar sem mexer também grava de novo', async () => {
    const resposta = espera()
    vi.mocked(updateTask).mockReturnValueOnce(resposta.promise)
    abrir(uma)
    await userEvent.click(botao('Editar Lista 4'))
    await userEvent.type(titulo(), ' de Cálculo{Enter}')
    await userEvent.click(botao('Cancelar'))
    await userEvent.click(botao('Editar Lista 4 de Cálculo'))
    await resposta.falha()
    await userEvent.click(botao('Salvar'))
    expect(updateTask).toHaveBeenCalledTimes(2)
    await waitFor(() => expect(banco[0].title).toBe('Lista 4 de Cálculo'))
  })

  it('a resposta de uma edição fechada não fecha a folha aberta depois', async () => {
    const resposta = espera()
    vi.mocked(updateTask).mockReturnValueOnce(resposta.promise)
    abrir(todas)
    await userEvent.click(botao('Editar Lista 4'))
    await userEvent.type(titulo(), '!{Enter}')
    await userEvent.click(botao('Cancelar'))
    await userEvent.click(botao('Editar Comprar whey'))
    await resposta.ok()
    expect(titulo()).toHaveValue('Comprar whey')
  })

  it('campo não tocado acompanha outro aparelho e não é regravado', async () => {
    const { queryClient } = abrir(uma)
    await userEvent.click(botao('Editar Lista 4'))
    act(() => void queryClient.setQueryData(['tasks'], [{ ...uma[0], title: 'Lista 4 revisada' }]))
    await waitFor(() => expect(titulo()).toHaveValue('Lista 4 revisada'))
    await userEvent.click(botao('Amanhã'))
    await userEvent.click(botao('Salvar'))
    expect(updateTask).toHaveBeenCalledWith(expect.anything(), 't1', { due: '2026-12-19' })
    await waitFor(() => expect(folha('Editar tarefa')).toBeNull())
  })

  it('sem mudança, Salvar só fecha', async () => {
    abrir(uma)
    await userEvent.click(botao('Editar Lista 4'))
    await userEvent.click(botao('Salvar'))
    expect(folha('Editar tarefa')).toBeNull()
    expect(updateTask).not.toHaveBeenCalled()
    expect(botao('Editar Lista 4')).toHaveFocus()
  })

  it('apagar pede confirmação', async () => {
    abrir(uma)
    await userEvent.click(botao('Editar Lista 4'))
    await userEvent.click(botao('Apagar tarefa'))
    const pergunta = screen.getByRole('alertdialog', { name: 'Apagar esta tarefa?' })
    expect(pergunta).toHaveTextContent('“Lista 4” sai da lista e não volta.')
    await userEvent.click(within(pergunta).getByRole('button', { name: 'Cancelar' }))
    expect(deleteTask).not.toHaveBeenCalled()

    await userEvent.click(botao('Apagar tarefa'))
    await userEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Apagar tarefa' }))
    expect(deleteTask).toHaveBeenCalledWith(expect.anything(), 't1')
    await waitFor(() => expect(folha('Editar tarefa')).toBeNull())
    expect(screen.queryByText('Lista 4')).toBeNull()
  })

  it('enquanto apaga dá para fechar; se falhar, a folha continua aberta e a tarefa volta', async () => {
    const resposta = espera()
    vi.mocked(deleteTask).mockReturnValueOnce(resposta.promise)
    abrir(uma)
    await userEvent.click(botao('Editar Lista 4'))
    await userEvent.type(titulo(), '!')
    await userEvent.click(botao('Apagar tarefa'))
    await userEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Apagar tarefa' }))
    expect(botao('Apagando...')).toBeDisabled()
    expect(botao('Salvar')).toBeDisabled()
    expect(botao('Cancelar')).toBeEnabled()
    await waitFor(() => expect(folha('Editar tarefa')).toHaveFocus())
    await resposta.falha()
    expect(titulo()).toHaveValue('Lista 4!')
    await userEvent.click(botao('Cancelar'))
    expect(screen.getByText('Lista 4')).toBeInTheDocument()
  })
})

describe('em Hoje', () => {
  it('em Hoje, sem tarefa urgente, a seção não aparece', () => {
    abrir([tarefa('m', 'Renovar a CNH', '2026-12-30'), tarefa('f', 'Feita', HOJE, { completedOn: HOJE })], '/')
    expect(screen.getByRole('heading', { name: 'Hábitos' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Tarefas' })).toBeNull()
  })

  it('mostra atrasadas, de hoje e de amanhã depois dos hábitos, e conclui em 1 toque', async () => {
    abrir(todas, '/')
    expect(screen.getAllByRole('heading').map((n) => n.textContent)).toEqual([
      'Hoje', 'Hábitos', 'Tarefas', 'Ficaram para trás', 'Hoje', 'Amanhã',
    ])
    expect(screen.getByText('3 urgentes')).toBeInTheDocument()
    await concluir('Lista 4')
    expect(screen.getByText('2 urgentes')).toBeInTheDocument()
    await concluir('Comprar whey')
    expect(screen.getByText('1 urgente')).toBeInTheDocument()
  })

  it('sem hábitos, as tarefas urgentes aparecem junto do convite', () => {
    localStorage.setItem('comecou:u1', '1') // já passou pelo primeiro uso
    abrir(uma, '/', [])
    expect(botao('Criar hábito')).toBeInTheDocument()
    expect(screen.getByText('Lista 4')).toBeInTheDocument()
  })
})

describe('botão Anotar tarefa', () => {
  it('no celular fica só em Hoje e Tarefas', async () => {
    abrir(uma, '/')
    expect(botao('Anotar tarefa')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('link', { name: 'Hábitos' }))
    expect(screen.queryByRole('button', { name: 'Anotar tarefa' })).toBeNull()
    await userEvent.click(screen.getByRole('link', { name: 'Tarefas' }))
    await userEvent.click(botao('Anotar tarefa'))
    expect(folha('Nova tarefa')).toBeInTheDocument()
  })
})

it('folha de editar tarefa sem internet explica', async () => {
  abrir(uma)
  onlineManager.setOnline(false)
  onTestFinished(() => onlineManager.setOnline(true))
  await userEvent.click(botao('Editar Lista 4'))
  expect(within(folha('Editar tarefa')!).getByRole('alert')).toHaveTextContent('Para editar ou apagar a tarefa, conecte-se à internet.')
})
