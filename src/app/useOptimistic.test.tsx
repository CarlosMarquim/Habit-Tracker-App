// @vitest-environment jsdom
import { onlineManager, useQuery } from '@tanstack/react-query'
import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { OfflineError } from '../offline/network'
import { renderApp } from '../test/render'
import { useOptimistic } from './useOptimistic'

vi.mock('../data/supabase', () => ({ supabase: {} }))

const FALHA = 'Não deu para salvar. Tente de novo.'

/**
 * Faz algo e espera a tela acompanhar: o cache muda na hora, mas o TanStack Query avisa o React num
 * setTimeout(0), que o act sozinho não espera.
 */
const agir = (fazer: () => void) =>
  act(async () => {
    fazer()
    await new Promise((resolve) => setTimeout(resolve, 0))
    await new Promise((resolve) => setTimeout(resolve, 0))
  })

/** Um banco de mentira: guarda as gravações e só responde quando o teste manda. */
function bancoFalso() {
  const pedidos: { valor: boolean; responder: (erro?: Error) => Promise<void> }[] = []
  let ligado = false
  return {
    pedidos,
    ler: vi.fn(async () => ({ ligado })),
    gravar: (valor: boolean) =>
      new Promise<void>((resolve, reject) => {
        pedidos.push({
          valor,
          responder: (erro) =>
            agir(() => {
              if (erro) reject(erro)
              else {
                ligado = valor
                resolve()
              }
            }),
        })
      }),
  }
}
type Banco = ReturnType<typeof bancoFalso>

function Botoes({ banco, onRejeitado }: { banco: Banco; onRejeitado?: (e: unknown) => void }) {
  const { run, runAsync, pending } = useOptimistic<boolean>({
    scope: 'luz',
    mutate: banco.gravar,
    apply: (qc, ligado) => qc.setQueryData(['luz', 1], { ligado }),
    keys: [['luz']],
  })
  return (
    <>
      <button onClick={() => run(true)}>Ligar</button>
      <button onClick={() => run(false)}>Desligar</button>
      <button onClick={() => runAsync(true).catch(onRejeitado)}>Ligar e esperar</button>
      {pending && <p>Salvando</p>}
    </>
  )
}

function Tela({ banco, onRejeitado }: { banco: Banco; onRejeitado?: (e: unknown) => void }) {
  const { data } = useQuery({ queryKey: ['luz', 1], queryFn: banco.ler })
  const [aberta, setAberta] = useState(true)
  return (
    <>
      <p data-testid="luz">{data?.ligado ? 'ligada' : 'desligada'}</p>
      {aberta && <Botoes banco={banco} onRejeitado={onRejeitado} />}
      <button onClick={() => setAberta(false)}>Fechar</button>
    </>
  )
}

function abrir(onRejeitado?: (e: unknown) => void) {
  const banco = bancoFalso()
  const original = { ligado: false }
  const tela = renderApp(<Tela banco={banco} onRejeitado={onRejeitado} />, { seed: [[['luz', 1], original]] })
  return { banco, original, ...tela }
}
const tocar = (name: string) => agir(() => fireEvent.click(screen.getByRole('button', { name })))
const luz = () => screen.getByTestId('luz').textContent

it('muda o cache antes de o banco responder', async () => {
  const { banco, original } = abrir()
  await tocar('Ligar')
  expect(luz()).toBe('ligada')
  expect(original).toEqual({ ligado: false }) // o objeto do cache não foi mutado
  expect(screen.getByText('Salvando')).toBeInTheDocument()
  expect(banco.ler).not.toHaveBeenCalled()

  await banco.pedidos[0].responder()
  expect(luz()).toBe('ligada')
  expect(screen.queryByText('Salvando')).toBeNull()
  expect(banco.ler).toHaveBeenCalledTimes(1)
})

it('desfaz a mudança e avisa "Não deu para salvar. Tente de novo." quando o banco recusa', async () => {
  const { banco } = abrir()
  banco.ler.mockImplementation(() => new Promise(() => {})) // sem a releitura: só o desfazer conta
  await tocar('Ligar')
  await banco.pedidos[0].responder(new Error('recusado'))
  expect(luz()).toBe('desligada')
  expect(screen.getByRole('status')).toHaveTextContent(FALHA)
})

it('liga, desliga e liga: o banco recebe as três gravações nessa ordem e a tela termina ligada', async () => {
  const { banco, queryClient } = abrir()
  await tocar('Ligar')
  await tocar('Desligar')
  await tocar('Ligar')
  expect(queryClient.getQueryData(['luz', 1])).toEqual({ ligado: true })
  expect(luz()).toBe('ligada')
  expect(banco.pedidos.map((p) => p.valor)).toEqual([true]) // uma de cada vez

  await banco.pedidos[0].responder()
  await banco.pedidos[1].responder()
  expect(luz()).toBe('ligada')
  expect(banco.ler).not.toHaveBeenCalled()
  await banco.pedidos[2].responder()
  expect(banco.pedidos.map((p) => p.valor)).toEqual([true, false, true])
  expect(luz()).toBe('ligada')
  expect(banco.ler).toHaveBeenCalledTimes(1)
})

it('se a 1ª de duas falha, a tela mantém a 2ª e o cache é refeito uma vez, no fim', async () => {
  const { banco } = abrir() // desfazer a 1ª deixaria a luz desligada
  await tocar('Desligar')
  await tocar('Ligar')
  await banco.pedidos[0].responder(new Error('recusado'))
  expect(screen.getByRole('status')).toHaveTextContent(FALHA)
  expect(luz()).toBe('ligada')
  expect(banco.ler).not.toHaveBeenCalled()

  await banco.pedidos[1].responder()
  expect(luz()).toBe('ligada')
  expect(banco.ler).toHaveBeenCalledTimes(1)
})

it('uma releitura que já estava a caminho não apaga o toque', async () => {
  const { banco, queryClient } = abrir()
  let chegar: (dado: { ligado: boolean }) => void = () => {}
  banco.ler.mockImplementationOnce(() => new Promise((resolve) => (chegar = resolve)))
  await agir(() => void queryClient.invalidateQueries({ queryKey: ['luz'] }))
  expect(banco.ler).toHaveBeenCalledTimes(1)
  await tocar('Ligar')
  await agir(() => chegar({ ligado: false })) // resposta velha, de antes do toque
  expect(luz()).toBe('ligada')
})

it('se a tela fecha logo depois do toque, ainda desfaz, avisa e refaz o cache', async () => {
  const { banco } = abrir()
  await tocar('Ligar')
  await tocar('Fechar')
  expect(luz()).toBe('ligada')
  await banco.pedidos[0].responder(new Error('recusado'))
  expect(luz()).toBe('desligada')
  expect(screen.getByRole('status')).toHaveTextContent(FALHA)
  expect(banco.ler).toHaveBeenCalledTimes(1)
})

it('runAsync rejeita para quem chamou poder reagir', async () => {
  const onRejeitado = vi.fn()
  const { banco } = abrir(onRejeitado)
  await tocar('Ligar e esperar')
  const erro = new Error('recusado')
  await banco.pedidos[0].responder(erro)
  await waitFor(() => expect(onRejeitado).toHaveBeenCalledWith(erro))
})

/*
 * Filas com falhas. Cada gravação acrescenta o seu número à lista, então o cache mostra quais ficaram e em
 * que ordem. A releitura nunca responde: o que está no cache no fim veio só do desfazer.
 */
type Acao = 'lista' | 'total' | 'nova'

function Fila({ banco, ler }: { banco: ReturnType<typeof filaFalsa>['gravar']; ler: () => Promise<never> }) {
  const { data: lista } = useQuery<number[]>({ queryKey: ['lista'], queryFn: ler })
  useQuery<number>({ queryKey: ['total'], queryFn: ler })
  const naLista = useOptimistic<number>({
    scope: 'fila',
    mutate: banco,
    apply: (qc, n) => qc.setQueryData<number[]>(['lista'], (antes = []) => [...antes, n]),
    keys: [['lista']],
  })
  const noTotal = useOptimistic<number>({
    scope: 'fila',
    mutate: banco,
    apply: (qc, n) => qc.setQueryData<number>(['total'], (antes = 0) => antes + n),
    keys: [['total']],
  })
  const emNova = useOptimistic<number>({
    scope: 'fila',
    mutate: banco,
    apply: (qc, n) => qc.setQueryData(['nova', n], n),
    keys: [['nova']],
  })
  const acoes: Record<Acao, (n: number) => void> = { lista: naLista.run, total: noTotal.run, nova: emNova.run }
  return (
    <>
      <p data-testid="lista">{lista?.join(' ')}</p>
      {(['lista', 'total', 'nova'] as const).flatMap((acao) =>
        [1, 2, 3].map((n) => (
          <button key={acao + n} onClick={() => acoes[acao](n)}>{`${acao} ${n}`}</button>
        )),
      )}
    </>
  )
}

function filaFalsa() {
  const respostas: { ok: () => void; falha: () => void }[] = []
  return {
    respostas,
    gravar: () =>
      new Promise<void>((resolve, reject) => {
        respostas.push({ ok: resolve, falha: () => reject(new Error('recusado')) })
      }),
  }
}

function abrirFila() {
  const { respostas, gravar } = filaFalsa()
  const ler = vi.fn(() => new Promise<never>(() => {}))
  const { queryClient } = renderApp(<Fila banco={gravar} ler={ler} />, { seed: [[['lista'], [0]], [['total'], 10]] })
  let proxima = 0
  return {
    ler,
    queryClient,
    /** Responde a gravação mais antiga ainda sem resposta. */
    responder: (como: 'ok' | 'falha') => agir(() => respostas[proxima++][como]()),
    lista: () => queryClient.getQueryData(['lista']),
    total: () => queryClient.getQueryData(['total']),
  }
}

it('duas gravações seguidas que falham voltam ao valor do começo da fila', async () => {
  const { responder, lista } = abrirFila()
  await tocar('lista 1')
  await tocar('lista 2')
  await responder('falha')
  expect(screen.getByTestId('lista')).toHaveTextContent('0 2') // a 2ª, pendente, continua na tela
  await responder('falha')
  expect(lista()).toEqual([0])
})

it('certo, falha, falha: fica só a 1ª', async () => {
  const { responder, lista } = abrirFila()
  for (const n of [1, 2, 3]) await tocar(`lista ${n}`)
  await responder('ok')
  await responder('falha')
  expect(lista()).toEqual([0, 1, 3])
  await responder('falha')
  expect(lista()).toEqual([0, 1])
})

it('certo, falha, certo: ficam a 1ª e a 3ª, na ordem', async () => {
  const { responder, lista } = abrirFila()
  for (const n of [1, 2, 3]) await tocar(`lista ${n}`)
  await responder('ok')
  await responder('falha')
  await responder('ok')
  expect(lista()).toEqual([0, 1, 3])
})

it('duas telas no mesmo escopo, com chaves diferentes: desfaz e refaz as chaves das duas', async () => {
  const { responder, lista, total, ler } = abrirFila()
  await tocar('lista 1')
  await tocar('total 2')
  await tocar('lista 3')
  await responder('falha')
  expect([lista(), total()]).toEqual([[0, 3], 12])
  await responder('falha')
  expect([lista(), total()]).toEqual([[0, 3], 10])
  expect(ler).not.toHaveBeenCalled()
  await responder('ok')
  expect([lista(), total()]).toEqual([[0, 3], 10])
  expect(ler).toHaveBeenCalledTimes(2) // uma releitura por chave
})

it('uma fila nova, depois de outra que falhou, parte do valor atual', async () => {
  const { responder, lista } = abrirFila()
  await tocar('lista 1')
  await responder('falha')
  await tocar('lista 2')
  await responder('ok')
  await tocar('lista 3')
  await responder('falha')
  expect(lista()).toEqual([0, 2])
})

it('desfazer também tira do cache o que a gravação criou do zero', async () => {
  const { responder, queryClient } = abrirFila()
  await tocar('nova 1')
  expect(queryClient.getQueryData(['nova', 1])).toBe(1)
  await responder('falha')
  expect(queryClient.getQueryData(['nova', 1])).toBeUndefined()
})

it('trocar de conta no meio: a falha antiga não traz de volta dados da conta anterior', async () => {
  const { responder, queryClient, lista } = abrirFila()
  await tocar('lista 1')
  await agir(() => {
    queryClient.clear() // o que o main.tsx faz ao trocar de conta
    queryClient.setQueryData(['lista'], [7])
  })
  await tocar('lista 2')
  await responder('falha') // a da conta anterior
  expect(lista()).toEqual([7, 2])
  await responder('falha')
  expect(lista()).toEqual([7])
})

describe('sem internet', () => {
  afterEach(() => {
    cleanup()
    act(() => onlineManager.setOnline(true))
  })

  function Gravar({ mutate, background = false, onRejeitado }: { mutate: () => Promise<void>; background?: boolean; onRejeitado: (e: unknown) => void }) {
    const { run, runAsync } = useOptimistic<number>({
      scope: 'luz',
      mutate,
      apply: (qc, n) => qc.setQueryData(['luz', 1], n),
      keys: [['luz']],
      background,
    })
    return (
      <>
        <button onClick={() => run(1)}>Gravar</button>
        <button onClick={() => runAsync(2).catch(onRejeitado)}>Gravar e esperar</button>
      </>
    )
  }

  it('gravação que exige internet, sem rede, não começa e avisa', async () => {
    act(() => onlineManager.setOnline(false))
    const mutate = vi.fn().mockResolvedValue(undefined)
    const onRejeitado = vi.fn()
    const { queryClient } = renderApp(<Gravar mutate={mutate} onRejeitado={onRejeitado} />, { seed: [[['luz', 1], 0]] })
    await tocar('Gravar e esperar')
    await waitFor(() => expect(onRejeitado).toHaveBeenCalledWith(expect.any(OfflineError)))
    await tocar('Gravar')
    expect(mutate).not.toHaveBeenCalled()
    expect(queryClient.getQueryData(['luz', 1])).toBe(0) // nada muda na tela
    expect(screen.getByText('Sem conexão. Para salvar isto, conecte-se à internet.')).toBeVisible()
    expect(queryClient.isMutating()).toBe(0)
  })

  it('gravação de fundo sem rede não avisa', async () => {
    act(() => onlineManager.setOnline(false))
    const mutate = vi.fn().mockResolvedValue(undefined)
    const onRejeitado = vi.fn()
    renderApp(<Gravar mutate={mutate} background onRejeitado={onRejeitado} />, { seed: [[['luz', 1], 0]] })
    await tocar('Gravar e esperar')
    await tocar('Gravar')
    expect(onRejeitado).toHaveBeenCalledWith(expect.any(OfflineError))
    expect(mutate).not.toHaveBeenCalled()
    expect(screen.queryByRole('status')).toBeNull()
  })

  it('erro de rede numa gravação que exige internet desfaz e explica que faltou conexão', async () => {
    const mutate = vi.fn().mockRejectedValue(new TypeError('Failed to fetch'))
    const { queryClient } = renderApp(<Gravar mutate={mutate} onRejeitado={() => {}} />, { seed: [[['luz', 1], 0]] })
    await tocar('Gravar')
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Sem conexão. Tente de novo quando a internet voltar.'))
    expect(mutate).toHaveBeenCalledTimes(1) // sem nova tentativa
    expect(queryClient.getQueryData(['luz', 1])).toBe(0)
  })
})
