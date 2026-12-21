// @vitest-environment jsdom
import { useQuery } from '@tanstack/react-query'
import { act, fireEvent, screen, waitFor } from '@testing-library/react'
import { useState } from 'react'
import { expect, it, vi } from 'vitest'
import { renderApp } from '../test/render'
import { useOptimistic } from './useOptimistic'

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
