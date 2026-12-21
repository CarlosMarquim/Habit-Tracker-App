import { expect, test, type Page } from '@playwright/test'
import { createTestUser, deleteTestUsers, type TestUser } from '../src/data/integration-helpers.ts'
import { openAs, skipFirstUse } from './session.ts'

// Cada teste cria a própria conta e a apaga no fim, mesmo quando falha.
let user: TestUser | undefined

test.beforeEach(async () => {
  user = await createTestUser()
})

test.afterEach(async () => {
  const created = user
  user = undefined
  await deleteTestUsers(created)
})

function me(): TestUser {
  if (!user) throw new Error('Sem usuário de teste')
  return user
}

const WEEKDAYS = ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo']

/** O dia da semana de hoje, como o app escreve ("Segunda"). */
function todayTitle(): string {
  return WEEKDAYS[(new Date().getDay() + 6) % 7]
}

/** 'YYYY-MM-DD' de hoje, no fuso deste computador (o mesmo do navegador dos testes). */
function todayDate(): string {
  const now = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

type Row = Record<string, unknown>

/**
 * Espera dar certo a gravação de uma tabela (nomes de src/data), pelos métodos dados, com uma linha
 * que combine com `match`. Outras gravações em andamento (primeiro uso, cópia da semana) não servem.
 */
function writeTo(page: Page, table: string, methods: string[], match: (row: Row) => boolean) {
  return page.waitForResponse((r) => {
    const request = r.request()
    if (new URL(r.url()).pathname !== `/rest/v1/${table}` || !methods.includes(request.method()) || !r.ok()) return false
    const body: unknown = request.postDataJSON()
    const rows = (Array.isArray(body) ? body : [body]) as Row[]
    return rows.some(match)
  })
}

/** 'YYYY-MM-DD' da segunda-feira desta semana. */
function mondayDate(): string {
  const d = new Date()
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7))
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

/** A barra de progresso de uma meta (em Hoje, no resumo; em Metas, no cartão), pelo título. */
const goalBar = (page: Page, title: string) => page.getByRole('progressbar', { name: title })

/** O primeiro uso: escolhe os hábitos, chega na rotina. */
async function chooseHabits(page: Page, names: string[]) {
  await page.getByRole('button', { name: 'Começar' }).click()
  await expect(page.getByRole('heading', { name: 'Seus primeiros hábitos' })).toBeVisible()
  for (const name of names) await page.getByRole('button', { name: `Adicionar ${name}` }).click()
  await page.getByRole('button', { name: 'Continuar' }).click()
  await expect(page.getByRole('heading', { name: 'Sua rotina base' })).toBeVisible()
}

test('primeiro uso: escolhe hábitos, marca um em Hoje, recarrega e ele continua marcado', async ({ page }) => {
  await openAs(page, me())
  await page.goto('/')

  await expect(page.getByRole('heading', { name: 'Dia 1 na caverna.' })).toBeVisible()
  await chooseHabits(page, ['Ler', 'Treinar'])
  await page.getByRole('button', { name: 'Pular por agora' }).click()

  await expect(page.getByRole('heading', { name: 'Hoje', level: 1 })).toBeVisible()
  const ler = page.getByRole('checkbox', { name: /^Ler:/ })
  await expect(ler).not.toBeChecked()
  await expect(page.getByRole('checkbox', { name: /^Treinar:/ })).toBeVisible()

  const saved = writeTo(page, 'habit_logs', ['POST'], (row) => row.done === true && row.date === todayDate())
  await ler.click()
  await expect(ler).toBeChecked()
  await saved
  // Antes de recarregar, a marcação já está no banco (lida como a própria pessoa).
  await expect
    .poll(async () => (await me().db.from('habit_logs').select('date, done').eq('done', true)).data)
    .toEqual([{ date: todayDate(), done: true }])

  await page.reload()
  await expect(page.getByRole('heading', { name: 'Hoje', level: 1 })).toBeVisible()
  await expect(page.getByRole('checkbox', { name: /^Ler:/ })).toBeChecked()
  await expect(page.getByRole('checkbox', { name: /^Treinar:/ })).not.toBeChecked()
})

test('monta um bloco de Estudo na rotina, cria a meta de 2 h, marca o bloco e a meta mostra 2 / 2 h', async ({ page }) => {
  await openAs(page, me())
  await page.goto('/')

  // A rotina base é o passo 2 do primeiro uso.
  await chooseHabits(page, ['Ler'])
  await page.getByRole('button', { name: `Adicionar bloco: ${todayTitle()}` }).click()
  const block = page.getByRole('dialog', { name: 'Novo bloco' })
  await block.getByRole('button', { name: 'Estudo', exact: true }).click()
  await block.getByLabel('Início').fill('08:00')
  await block.getByLabel('Fim').fill('10:00')
  await block.getByRole('button', { name: 'Adicionar bloco' }).click()
  await expect(block).toBeHidden()
  await expect(page.getByText('08:00 Estudo')).toBeVisible()
  await page.getByRole('button', { name: 'Salvar rotina' }).click()

  // Hoje já mostra o bloco, copiado da rotina para a semana.
  await expect(page.getByRole('heading', { name: 'Hoje', level: 1 })).toBeVisible()
  const study = page.getByRole('checkbox', { name: 'Estudo: marcar bloco como feito' })
  await expect(study).toBeVisible()

  await page.getByRole('navigation', { name: 'Navegação principal' }).getByRole('link', { name: 'Metas' }).click()
  await page.getByLabel('Criar meta').click() // o + do topo
  const goal = page.getByRole('dialog', { name: 'Nova meta' })
  await goal.getByRole('radio', { name: 'Número' }).click()
  await goal.getByLabel('Título').fill('Horas de estudo')
  await goal.getByRole('switch', { name: 'Somar da agenda' }).click()
  await goal.getByRole('group', { name: 'Tipos de bloco' }).getByRole('button', { name: 'Estudo' }).click()
  await goal.getByRole('radio', { name: 'Horas' }).click()
  await goal.getByLabel('Alvo').fill('2')
  await goal.getByRole('button', { name: 'Criar meta' }).click()
  await expect(goal).toBeHidden()
  await expect(goalBar(page, 'Horas de estudo')).toHaveAttribute('aria-valuetext', '0 / 2 h')

  await page.getByRole('navigation', { name: 'Navegação principal' }).getByRole('link', { name: 'Hoje' }).click()
  const saved = writeTo(page, 'week_blocks', ['PATCH', 'POST'], (row) => row.done === true)
  await study.click()
  await expect(page.getByRole('checkbox', { name: 'Estudo: feito. Toque para ajustar a duração' })).toBeVisible()
  await saved
  await expect
    .poll(async () => (await me().db.from('week_blocks').select('start_time, done').eq('done', true)).data?.length)
    .toBe(1)

  // Em Hoje, o resumo da semana já soma; em Metas, também, mesmo depois de recarregar.
  await expect(goalBar(page, 'Horas de estudo')).toHaveAttribute('aria-valuetext', '2 / 2 h')
  await page.getByRole('navigation', { name: 'Navegação principal' }).getByRole('link', { name: 'Metas' }).click()
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Metas', level: 1 })).toBeVisible()
  await expect(goalBar(page, 'Horas de estudo')).toHaveAttribute('aria-valuetext', '2 / 2 h')
})

test('anota uma tarefa para hoje, conclui, desfaz e ela volta', async ({ page }) => {
  await openAs(page, me())
  await skipFirstUse(page, me())
  await page.goto('/tarefas')

  await page.getByRole('button', { name: 'Anotar tarefa' }).click()
  const sheet = page.getByRole('dialog', { name: 'Nova tarefa' })
  await sheet.getByLabel('Título').fill('Lista 4 de Cálculo II')
  await sheet.getByRole('button', { name: 'Hoje' }).click()
  const created = writeTo(page, 'tasks', ['POST'], (row) => row.title === 'Lista 4 de Cálculo II')
  await sheet.getByRole('button', { name: 'Anotar tarefa' }).click()
  await expect(sheet).toBeHidden()
  await created

  const pending = page.getByRole('checkbox', { name: 'Lista 4 de Cálculo II: concluir' })
  await expect(pending).toBeVisible()

  const completed = writeTo(page, 'tasks', ['PATCH'], (row) => typeof row.completed_on === 'string')
  await pending.click()
  await completed
  await expect(pending).toBeHidden()
  const undone = writeTo(page, 'tasks', ['PATCH'], (row) => 'completed_on' in row && row.completed_on === null)
  await page.getByRole('status').getByRole('button', { name: 'Desfazer' }).click()
  await undone
  await expect(pending).toBeVisible()

  // No banco ela também voltou: aberta e para hoje.
  const { data, error } = await me().db.from('tasks').select('title, due, completed_on')
  expect(error).toBeNull()
  expect(data).toEqual([{ title: 'Lista 4 de Cálculo II', due: todayDate(), completed_on: null }])

  await page.reload()
  await expect(page.getByRole('checkbox', { name: 'Lista 4 de Cálculo II: concluir' })).toBeVisible()
})

const WIDTHS = [360, 390, 1280]
const THEMES = ['dark', 'light'] as const
const LONG = 'Responderoemaildaprofessoradecálculosobrealistaquatrocomtodososexercícios'

interface Place {
  where: string
  /** Larguras medidas; por padrão, 360, 390 e 1280 px. */
  widths?: number[]
  /** Telas dentro da moldura do app: a 1024 px ou mais, espera o menu lateral (e o que mais for só do computador). */
  wide?: (page: Page) => Promise<void>
}

/**
 * O menu lateral, que a moldura só desenha no computador. Pela classe, e não pelo papel: com uma folha
 * aberta, o resto da página sai da árvore de acessibilidade.
 */
const sideNav = (page: Page) => page.locator('.app-side')
const shell = async (page: Page) => expect(sideNav(page)).toBeVisible()

/** Em cada largura e tema, a página não pode ser mais larga que a tela. */
async function expectNoSideScroll(page: Page, { where, widths = WIDTHS, wide }: Place) {
  const backgrounds = new Set<string>()
  for (const colorScheme of THEMES) {
    await page.emulateMedia({ colorScheme })
    backgrounds.add(await page.evaluate(() => getComputedStyle(document.body).backgroundColor))
    for (const width of widths) {
      await page.setViewportSize({ width, height: 844 })
      // A troca de layout vem depois do redimensionamento: mede só quando ela já aconteceu.
      if (wide && width >= 1024) await wide(page)
      else if (wide) await expect(sideNav(page)).toBeHidden()
      const sizes = await page.evaluate(() => ({
        page: document.documentElement.scrollWidth,
        screen: document.documentElement.clientWidth,
        // Quem passa da borda, para achar a causa quando falha.
        over: [...document.querySelectorAll('body *')]
          .filter((el) => el.getBoundingClientRect().right > document.documentElement.clientWidth + 1)
          .slice(0, 3)
          .map((el) => `${el.tagName.toLowerCase()}.${el.getAttribute('class') ?? ''}`),
      }))
      expect(sizes.page, `${where}, ${colorScheme}, ${width} px: ${sizes.over.join(' | ')}`).toBeLessThanOrEqual(sizes.screen)
    }
  }
  // O tema mudou de verdade: o fundo do claro não é o do escuro.
  expect(backgrounds.size, `${where}: o tema não mudou`).toBe(2)
  await page.setViewportSize({ width: 390, height: 844 })
}

test('no tema claro e no escuro, nenhuma aba tem rolagem lateral em 360, 390 e 1280 px', async ({ page }) => {
  test.setTimeout(120_000)
  await openAs(page, me())
  await page.goto('/')

  // Os três passos do primeiro uso (fora da moldura: não há menu lateral).
  await expect(page.getByRole('heading', { name: 'Dia 1 na caverna.' })).toBeVisible()
  await expectNoSideScroll(page, { where: 'Primeiro uso, início' })
  await page.getByRole('button', { name: 'Começar' }).click()
  await expect(page.getByRole('heading', { name: 'Seus primeiros hábitos' })).toBeVisible()
  await expectNoSideScroll(page, { where: 'Primeiro uso, hábitos' })
  for (const name of ['Ler', 'Treinar', 'Estudar um pouco']) await page.getByRole('button', { name: `Adicionar ${name}` }).click()
  await page.getByRole('button', { name: 'Continuar' }).click()
  await expect(page.getByRole('heading', { name: 'Sua rotina base' })).toBeVisible()
  await expectNoSideScroll(page, { where: 'Primeiro uso, rotina' })
  await page.getByRole('button', { name: 'Pular por agora' }).click()
  await expect(page.getByRole('heading', { name: 'Hoje', level: 1 })).toBeVisible()

  // Texto comprido, sem espaço para quebrar, no tamanho máximo de cada campo: o pior caso para a largura.
  const today = todayDate()
  const weekday = ((new Date().getDay() + 6) % 7) + 1
  const typeId = crypto.randomUUID()
  const db = me().db
  const rows: [string, Row][] = [
    ['habits', { id: crypto.randomUUID(), name: LONG.slice(0, 60), icon: 'livro', color: 'accent', target_text: LONG, position: 9, periods: [{ start: today, end: null }] }],
    ['tasks', { id: crypto.randomUUID(), title: LONG, due: today }],
    ['block_types', { id: typeId, name: LONG.slice(0, 40), color: 'musgo' }],
    ['base_blocks', { id: crypto.randomUUID(), weekday, start_time: '08:00', end_time: '09:00', type_id: typeId, detail: LONG.slice(-60) }],
    ['goals', { id: crypto.randomUUID(), layer: 'week', period: mondayDate(), title: LONG, kind: 'number', target: 10, unit: 'páginaslidasporsemana', manual_progress: 3, done: false, parent_id: null, auto_mode: null }],
  ]
  for (const [table, row] of rows) {
    const { error } = await db.from(table).insert(row)
    expect(error, table).toBeNull()
  }

  const tabs = [
    { path: '/', heading: 'Hoje', ready: LONG.slice(0, 60), widths: [...WIDTHS, 1440], wide: async (p: Page) => {
      await shell(p)
      await expect(p.locator('.today-col').nth(1)).toBeVisible() // Hoje em colunas
    } },
    { path: '/tarefas', heading: 'Tarefas', ready: LONG },
    { path: '/habitos', heading: 'Hábitos', ready: LONG.slice(0, 60) },
    { path: '/agenda', heading: 'Agenda', ready: LONG.slice(-60) },
    { path: '/metas', heading: 'Metas', ready: LONG },
    { path: '/ajustes', heading: 'Ajustes', ready: null },
  ]
  for (const tab of tabs) {
    await page.goto(tab.path)
    await expect(page.getByRole('heading', { name: tab.heading, level: 1 })).toBeVisible()
    if (tab.ready) await expect(page.getByText(tab.ready).first()).toBeVisible()
    await expectNoSideScroll(page, { where: tab.heading, widths: tab.widths, wide: tab.wide ?? shell })
  }

  // A grade do mês em Hábitos.
  await page.goto('/habitos')
  await page.getByRole('radio', { name: 'Mês' }).click()
  await expect(page.getByText('Fogo do dia')).toBeVisible()
  await expectNoSideScroll(page, { where: 'Hábitos, grade do mês', wide: shell })

  // Uma folha aberta: editar o hábito de nome comprido.
  await page.getByRole('radio', { name: 'Lista' }).click()
  await page.getByRole('button', { name: `Editar ${LONG.slice(0, 60)}` }).click()
  await expect(page.getByRole('dialog', { name: 'Editar hábito' })).toBeVisible()
  await expectNoSideScroll(page, { where: 'Folha de editar hábito', wide: shell })
})
