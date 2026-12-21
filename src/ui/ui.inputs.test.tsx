// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { Calendar } from './Calendar'
import { CodeInput } from './CodeInput'
import { DateField } from './DateField'
import { SegmentedControl } from './SegmentedControl'
import { Stepper } from './Stepper'
import { TextField } from './TextField'

const lerCss = (arquivo: string) => readFileSync(`${process.cwd()}/src/${arquivo}`, 'utf8')
const bundleCss = lerCss('styles/bundle.css')
const themeCss = lerCss('styles/theme.css')

describe('CodeInput', () => {
  it('distribui um código colado "482 913" e chama onComplete("482913") uma vez', async () => {
    const user = userEvent.setup()
    const onComplete = vi.fn()
    function Exemplo() {
      const [v, setV] = useState('')
      return <CodeInput value={v} onChange={setV} onComplete={onComplete} />
    }
    render(<Exemplo />)
    const campo = screen.getByRole('textbox', { name: 'Código de 6 dígitos' })
    expect(campo).toHaveAttribute('autocomplete', 'one-time-code')
    expect(campo).toHaveAttribute('inputmode', 'numeric')
    await user.click(campo)
    await user.paste('482 913')
    expect(campo).toHaveValue('482913')
    expect(onComplete).toHaveBeenCalledTimes(1)
    expect(onComplete).toHaveBeenCalledWith('482913')

    await user.paste('482913') // mesmo valor: não repete
    expect(onComplete).toHaveBeenCalledTimes(1)

    await user.keyboard('{Backspace}1') // mudou: completa de novo
    expect(onComplete).toHaveBeenCalledTimes(2)
    expect(onComplete).toHaveBeenLastCalledWith('482911')
  })

  it('ignora letras', async () => {
    const user = userEvent.setup()
    const onComplete = vi.fn()
    render(<CodeInput onComplete={onComplete} />)
    const campo = screen.getByRole('textbox')
    await user.type(campo, 'a4b8c2')
    expect(campo).toHaveValue('482')
    expect(onComplete).not.toHaveBeenCalled()
  })
})

describe('Stepper', () => {
  it('não passa de min e max', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    const { rerender } = render(<Stepper value={0} min={0} max={3} onChange={onChange} label="Meta" quickSteps={[1, 5, 10]} />)
    expect(screen.getByRole('button', { name: 'Menos 1' })).toBeDisabled() // não gera negativo

    rerender(<Stepper value={1} min={0} max={3} onChange={onChange} label="Meta" quickSteps={[1, 5, 10]} />)
    await user.click(screen.getByRole('button', { name: '+10' }))
    expect(onChange).toHaveBeenLastCalledWith(3)
    await user.click(screen.getByRole('button', { name: 'Menos 1' }))
    expect(onChange).toHaveBeenLastCalledWith(0)

    rerender(<Stepper value={3} min={0} max={3} onChange={onChange} label="Meta" />)
    expect(screen.getByRole('button', { name: 'Mais 1' })).toBeDisabled()
  })

  it('aceita digitar "7,5" com vírgula', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    function Exemplo() {
      const [v, setV] = useState<number | null>(2)
      return <Stepper value={v} onChange={(n) => { onChange(n); setV(n) }} label="Meta" step={0.5} />
    }
    render(<Exemplo />)
    const campo = screen.getByRole('textbox', { name: 'Meta' })
    await user.clear(campo)
    await user.type(campo, '7,5')
    expect(onChange).toHaveBeenLastCalledWith(7.5)
    await user.tab()
    expect(campo).toHaveValue('7,5')
  })
})

describe('DateField', () => {
  it('"Semana que vem" em 2026-12-21 devolve 2026-12-28; tocar de novo devolve null', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    function Exemplo() {
      const [v, setV] = useState<string | null>(null)
      return <DateField value={v} today="2026-12-21" onChange={(d) => { onChange(d); setV(d) }} />
    }
    render(<Exemplo />)
    await user.click(screen.getByRole('button', { name: 'Semana que vem' }))
    expect(onChange).toHaveBeenLastCalledWith('2026-12-28')
    expect(screen.getByRole('button', { name: 'Semana que vem' })).toHaveAttribute('aria-pressed', 'true')
    await user.click(screen.getByRole('button', { name: 'Semana que vem' }))
    expect(onChange).toHaveBeenLastCalledWith(null)
  })

  it('Escolher dia abre o calendário, começa na segunda e não deixa dia passado', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<DateField value={null} today="2026-12-21" onChange={onChange} />)
    await user.click(screen.getByRole('button', { name: 'Escolher dia' }))
    // 1º de dezembro de 2026 é terça: a grade começa com uma casa vazia depois do cabeçalho
    expect(screen.getByRole('button', { name: /^20 de dezembro/ })).toBeDisabled()
    await user.click(screen.getByRole('button', { name: /^25 de dezembro/ }))
    expect(onChange).toHaveBeenCalledWith('2026-12-25')
  })
})

describe('TextField', () => {
  it('liga a mensagem de erro ao campo por aria-describedby e marca aria-invalid', () => {
    render(<TextField label="E-mail" error="Esse e-mail não parece certo." />)
    const campo = screen.getByRole('textbox', { name: 'E-mail' })
    expect(campo).toHaveAttribute('aria-invalid', 'true')
    expect(campo).toHaveAccessibleDescription('Esse e-mail não parece certo.')
  })

  it('sem erro, não marca inválido', () => {
    render(<TextField label="Nome" hint="Como quiser." />)
    const campo = screen.getByRole('textbox', { name: 'Nome' })
    expect(campo).not.toHaveAttribute('aria-invalid')
    expect(campo).toHaveAccessibleDescription('Como quiser.')
  })

  it('usa fonte de pelo menos 16px, para o iPhone não dar zoom', () => {
    expect(bundleCss).toMatch(/\.lm-input\s*\{[^}]*font-size:\s*var\(--text-body\)/)
    expect(themeCss).toMatch(/--text-body:\s*(\d+)px/)
    expect(Number(/--text-body:\s*(\d+)px/.exec(themeCss)?.[1])).toBeGreaterThanOrEqual(16)
  })
})

describe('SegmentedControl', () => {
  it('muda com as setas do teclado', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    const opcoes = [{ value: 'dia', label: 'Dia' }, { value: 'semana', label: 'Semana' }, { value: 'mes', label: 'Mês' }]
    function Exemplo() {
      const [v, setV] = useState('dia')
      return <SegmentedControl label="Período" options={opcoes} value={v} onChange={(x) => { onChange(x); setV(x) }} />
    }
    render(<Exemplo />)
    screen.getByRole('radio', { name: 'Dia' }).focus()
    await user.keyboard('{ArrowRight}')
    expect(onChange).toHaveBeenLastCalledWith('semana')
    expect(screen.getByRole('radio', { name: 'Semana' })).toHaveFocus()
    expect(screen.getByRole('radio', { name: 'Semana' })).toBeChecked()
    await user.keyboard('{ArrowLeft}{ArrowLeft}')
    expect(onChange).toHaveBeenLastCalledWith('mes') // dá a volta
  })
})

describe('CodeInput depois de erro', () => {
  it('digitar ou colar o mesmo código de novo, depois de enviando → erro, chama onComplete outra vez', async () => {
    const user = userEvent.setup()
    const onComplete = vi.fn()
    const { rerender } = render(<CodeInput value="482913" onChange={() => {}} onComplete={onComplete} status="idle" />)
    rerender(<CodeInput value="482913" onChange={() => {}} onComplete={onComplete} status="enviando" />)
    rerender(<CodeInput value="482913" onChange={() => {}} onComplete={onComplete} status="erro" />)
    await user.click(screen.getByRole('textbox'))
    await user.paste('482913')
    expect(onComplete).toHaveBeenCalledTimes(1)
    expect(onComplete).toHaveBeenCalledWith('482913')
  })
})

describe('DateField: dia escolhido no calendário', () => {
  it('tocar de novo no dia já escolhido tira o prazo', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<DateField value="2026-12-25" today="2026-12-21" onChange={onChange} open />)
    await user.click(screen.getAllByRole('button', { name: /^25 de dezembro/ }).at(-1)!) // o do calendário
    expect(onChange).toHaveBeenCalledWith(null)
  })
})

describe('Stepper: texto digitado', () => {
  it('os botões limpam o texto digitado mesmo com o campo ainda em foco', async () => {
    const user = userEvent.setup()
    function Exemplo() {
      const [v, setV] = useState<number | null>(2)
      return <Stepper value={v} onChange={setV} label="Meta" quickSteps={[5]} />
    }
    render(<Exemplo />)
    const campo = screen.getByRole('textbox', { name: 'Meta' })
    await user.clear(campo)
    await user.type(campo, '7,')
    expect(campo).toHaveValue('7,')
    fireEvent.click(screen.getByRole('button', { name: 'Mais 1' })) // sem tirar o foco do campo
    expect(campo).toHaveValue('8')
    await user.type(campo, '{Backspace}3,')
    fireEvent.click(screen.getByRole('button', { name: '+5' }))
    expect(campo).toHaveValue('8')
  })

  it('vazio ou inválido avisa com null e continua na tela; os botões partem do zero', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    function Exemplo() {
      const [v, setV] = useState<number | null>(86)
      return <Stepper value={v} onChange={(n) => { onChange(n); setV(n) }} label="Meta" quickSteps={[5]} />
    }
    render(<Exemplo />)
    const campo = screen.getByRole('textbox', { name: 'Meta' })
    await user.type(campo, '{Backspace}{Backspace}')
    expect(onChange).toHaveBeenLastCalledWith(null)
    await user.tab()
    expect(campo).toHaveValue('')
    await user.click(screen.getByRole('button', { name: '+5' }))
    expect(campo).toHaveValue('5')
    await user.clear(campo)
    await user.type(campo, '1,2,3')
    expect(onChange).toHaveBeenLastCalledWith(null)
    await user.tab()
    expect(campo).toHaveValue('1,2,3')
  })

  it('se quem usa troca o valor, o texto digitado sai, mesmo com o campo em foco', async () => {
    const user = userEvent.setup()
    const { rerender } = render(<Stepper value={7} label="Meta" />)
    const campo = screen.getByRole('textbox', { name: 'Meta' })
    await user.type(campo, ',')
    expect(campo).toHaveValue('7,')
    rerender(<Stepper value={90} label="Meta" />)
    expect(campo).toHaveValue('90')
  })

  it('mostra o valor limitado ao máximo assim que digita', async () => {
    const user = userEvent.setup()
    function Exemplo() {
      const [v, setV] = useState<number | null>(3)
      return <Stepper value={v} onChange={setV} label="Meta" max={3} />
    }
    render(<Exemplo />)
    const campo = screen.getByRole('textbox', { name: 'Meta' })
    await user.clear(campo)
    await user.type(campo, '9')
    expect(campo).toHaveValue('3')
  })
})

describe('SegmentedControl com valor fora das opções', () => {
  it('não marca nenhuma opção, mas deixa a primeira alcançável pelo Tab', () => {
    render(<SegmentedControl label="Período" options={[{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }]} value="x" />)
    expect(screen.getByRole('radio', { name: 'A' })).not.toBeChecked()
    expect(screen.getByRole('radio', { name: 'B' })).not.toBeChecked()
    expect(screen.getByRole('radio', { name: 'A' })).toHaveAttribute('tabindex', '0')
  })
})

describe('Calendar', () => {
  it('marca hoje com aria-current e segue o value que muda de fora', () => {
    const { rerender } = render(<Calendar value="2026-12-25" today="2026-12-21" />)
    expect(screen.getByRole('button', { name: /^21 de dezembro/ })).toHaveAttribute('aria-current', 'date')
    expect(screen.getByRole('button', { name: /^22 de dezembro/ })).not.toHaveAttribute('aria-current')
    rerender(<Calendar value="2027-02-10" today="2026-12-21" />)
    expect(screen.getByRole('button', { name: '10 de fevereiro' })).toHaveAttribute('aria-pressed', 'true')
  })
})
