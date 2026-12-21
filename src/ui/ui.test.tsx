// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { Button } from './Button'
import { GlassTabBar } from './GlassTabBar'
import { CATEGORY_OPTIONS } from './categoryColors'
import { HABIT_ICONS } from './habitIcons'
import { Icon } from './Icon'
import { ListRow } from './ListRow'
import { SideNav } from './SideNav'

const lerCss = (arquivo: string) => readFileSync(`${process.cwd()}/src/${arquivo}`, 'utf8')
const indexCss = lerCss('index.css')

describe('Icon', () => {
  it('com nome desconhecido desenha o ícone padrão', () => {
    const { container: a } = render(<Icon name={'nao-existe' as never} />)
    const { container: b } = render(<Icon name="habitos" />)
    expect(a.innerHTML).toBe(b.innerHTML)
    expect(a.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
  })
})

describe('HABIT_ICONS', () => {
  it('são 12 ícones, todos diferentes do ícone padrão', () => {
    expect(HABIT_ICONS).toHaveLength(12)
    const padrao = render(<Icon name="habitos" />).container.innerHTML
    for (const nome of HABIT_ICONS) {
      expect(render(<Icon name={nome} />).container.innerHTML).not.toBe(padrao)
    }
  })
})

describe('ListRow', () => {
  it('com título de 60 letras mantém a ação da direita no documento, com flex-shrink 0 no CSS', () => {
    const titulo = 'A'.repeat(60)
    render(<ListRow title={titulo} trailing={<button type="button">Marcar</button>} />)
    expect(screen.getByText(titulo)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Marcar' })).toBeInTheDocument()
    expect(indexCss).toMatch(/\.lm-item__trailing\s*\{[^}]*flex-shrink:\s*0/)
  })

  it('vira botão só quando tem onClick', async () => {
    const onClick = vi.fn()
    const { rerender } = render(<ListRow title="Ajustes" />)
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
    rerender(<ListRow title="Ajustes" onClick={onClick} />)
    await userEvent.click(screen.getByRole('button', { name: 'Ajustes' }))
    expect(onClick).toHaveBeenCalledTimes(1)
  })
})

describe('Navegação', () => {
  it('GlassTabBar marca a aba da rota atual', () => {
    render(
      <MemoryRouter initialEntries={['/habitos']}>
        <GlassTabBar />
      </MemoryRouter>,
    )
    expect(screen.getByRole('link', { name: 'Hábitos' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('link', { name: 'Hoje' })).not.toHaveAttribute('aria-current')
    expect(screen.getByRole('link', { name: 'Hoje' })).toHaveAttribute('href', '/')
  })

  it('SideNav aponta Ajustes para /ajustes e chama onAdd', async () => {
    const onAdd = vi.fn()
    render(
      <MemoryRouter initialEntries={['/']}>
        <SideNav onAdd={onAdd} />
      </MemoryRouter>,
    )
    expect(screen.getByRole('link', { name: 'Ajustes' })).toHaveAttribute('href', '/ajustes')
    expect(screen.getByRole('link', { name: 'Hoje' })).toHaveAttribute('aria-current', 'page')
    await userEvent.click(screen.getByRole('button', { name: 'Anotar tarefa' }))
    expect(onAdd).toHaveBeenCalledTimes(1)
  })
})

describe('Button', () => {
  it('em loading fica desabilitado e mostra o texto de carregamento', () => {
    render(<Button loading loadingLabel="Entrando...">Entrar</Button>)
    expect(screen.getByRole('button', { name: 'Entrando...' })).toBeDisabled()
  })
})

describe('Chips', () => {
  it('têm 44px de altura, como nas telas aprovadas', () => {
    expect(indexCss).toMatch(/\.lm-chipbtn\s*\{[^}]*min-height:\s*44px/)
  })
})

describe('CATEGORY_OPTIONS', () => {
  it('lista as seis cores de categoria com nome em português', () => {
    expect(CATEGORY_OPTIONS.map((c) => c.value)).toEqual(['ardosia', 'musgo', 'areia', 'argila', 'nevoa', 'aco'])
    expect(CATEGORY_OPTIONS[0].label).toBe('Ardósia')
  })
})
