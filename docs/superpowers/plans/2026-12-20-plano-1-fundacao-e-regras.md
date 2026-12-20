# Plano 1: Fundação e regras do app — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Criar o projeto e implementar, com testes, todas as regras do app que não dependem de tela nem de banco: datas e semanas, hábitos, foguinho, grade do mês, agenda, metas semanais automáticas e tarefas.

**Architecture:** Projeto Vite + React + TypeScript na raiz da pasta do projeto. As regras ficam em `src/domain/` como funções puras de TypeScript (sem React e sem Supabase), cada módulo com seu teste Vitest ao lado. Datas são strings de calendário `YYYY-MM-DD`, com aritmética em UTC para não depender de fuso nem de horário de verão. O "hoje" vem do relógio do aparelho numa única função e chega às outras como parâmetro. Os planos seguintes (banco, telas, offline) consomem estas funções.

**Tech Stack:** Node.js LTS, Vite (template `react-ts`), TypeScript, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-20-habit-tracker-mvp-design.md` (seções 6.1 a 6.6). Roteiro: `docs/superpowers/plans/2026-12-20-roteiro-do-mvp.md`.

## Glossário (spec → código)

| Spec | Código |
|---|---|
| foguinho | `streak` |
| aceso / congelado / apagado / neutro | `'lit'` / `'frozen'` / `'out'` / `'neutral'` |
| congelamento | freeze |
| hábitos na conta do dia | `countedHabits` |
| período de atividade (criação, arquivamento, desarquivamento) | `ActivityPeriod` |
| rotina base / bloco da semana / tipo de bloco | `BaseBlock` / `WeekBlock` / `typeId` |
| semana que virou cópia própria | `StoredWeek` |
| meta / camada | `Goal` / `GoalLayer` |
| tarefa | `Task` |

## Global Constraints

- Semana de segunda a domingo; `dayOfWeek` devolve 1 = segunda … 7 = domingo.
- Datas são `CalendarDate` (`'YYYY-MM-DD'`), sem hora. O "hoje" vem do fuso atual do aparelho, e o dia vira à meia-noite.
- Nenhuma função de `src/domain/` lê o relógio, exceto `today()` em `dates.ts`. Todas as outras recebem `today` como parâmetro.
- Tolerância do foguinho: 1 hábito quando há 3 ou mais na conta; 0 com 1 ou 2.
- 1 congelamento por semana (de segunda a domingo), gasto automaticamente e sem acumular; com a sequência em 0, ele não é gasto.
- Marcos: 7, 30, 100 e 365 dias.
- Hábitos: edição só hoje e ontem; apagar só no dia da criação.
- Horários de bloco no formato `'HH:MM'` (24 h), com início antes do fim, no mesmo dia.
- Nenhuma dependência além de Vite, React, TypeScript e Vitest neste plano.
- Identificadores de código em inglês; descrições de teste e textos de interface em português do Brasil.

## Review Focus

1. **Virada da meia-noite:** marcar às 00:30 vai para o novo dia, e uma tarefa muda de grupo quando o dia vira. Testes nas Tasks 2 (`today`) e 8 (mudança de grupo).
2. **Semana que atravessa o ano** (28/12/2026 a 03/01/2027): o congelamento, a chave da semana e os blocos a tratam como uma semana só. Testes nas Tasks 2, 4, 6 e 7.
3. **Mudanças nos hábitos no meio da semana** (criar à noite, arquivar, desarquivar): não podem reescrever dias passados nem gastar o congelamento à toa. Testes nas Tasks 3 e 4.
4. **Fusos com horário de verão** (amigos em outros países, ou o Brasil antes de 2019, quando a meia-noite chegou a não existir): somar dias não pode pular nem repetir datas. Teste na Task 2.
5. **Usuário novo, sem nada:** zero hábitos, blocos, metas e tarefas devolvem estados vazios, sem erro, e o foguinho não acende sozinho. Testes nas Tasks 4, 5, 6, 7 e 8.

---

## Estrutura de arquivos

```
src/domain/
  dates.ts        datas de calendário, semanas e o "hoje"
  habits.ts       períodos de atividade e quais hábitos entram na conta do dia
  streak.ts       foguinho: sequência, congelamento e marcos
  month-grid.ts   grade do mês
  agenda.ts       rotina base, semanas e blocos
  goals.ts        metas: períodos, ligação e metas semanais automáticas
  tasks.ts        tarefas: grupos por prazo e urgentes
```

Cada módulo tem seu teste ao lado (`dates.test.ts` etc.).

---

### Task 1: Criar o projeto

**Files:**
- Create (pelo template): `package.json`, `vite.config.ts`, `tsconfig*.json`, `index.html`, `src/main.tsx`, `src/App.tsx`
- Modify: `README.md` (seção "Como rodar"), `.gitignore`

**Interfaces:**
- Produces: os comandos `npm test` (Vitest, uma execução), `npm run dev` e `npm run build`, e a pasta `src/domain/`.

- [ ] **Step 1: Conferir o Node**

Run: `node -v`
Expected: a versão LTS atual. Se o Node não estiver instalado, instalar a LTS de nodejs.org.

- [ ] **Step 2: Gerar o template numa pasta temporária**

A pasta já tem `README.md`, `docs/` e `.claude/`. **Não gere o template direto na raiz:** o `create-vite` oferece apagar os arquivos existentes, e o template traz um `README.md` que sobrescreveria o do projeto.

Run (na raiz): `npm create vite@latest tmp-vite -- --template react-ts`
Expected: pasta `tmp-vite/` criada.

- [ ] **Step 3: Mover o template para a raiz**

Apague `tmp-vite/README.md`, mova todo o resto de `tmp-vite/` para a raiz (inclusive arquivos ocultos, como o `.gitignore`) e apague `tmp-vite/`.
Expected: `package.json` na raiz; `README.md` e `docs/` intactos.

- [ ] **Step 4: Instalar as dependências e o Vitest**

Run: `npm install`, depois `npm install -D vitest`
Expected: sem erros.

- [ ] **Step 5: Configurar os testes e o `.gitignore`**

- `package.json`: scripts `"test": "vitest run"` e `"test:watch": "vitest"`.
- `vite.config.ts`: `/// <reference types="vitest/config" />` na primeira linha e `test: { include: ['src/**/*.test.ts'] }` dentro de `defineConfig`.
- `.gitignore`: acrescente `.claude/settings.local.json`, `.env*` e `!.env.example`.

- [ ] **Step 6: Trocar a tela do template**

`src/App.tsx` passa a renderizar só `<main><h1>Habit Tracker</h1><p>Em construção.</p></main>`. Apague `src/App.css` e `src/assets/react.svg`, junto com os imports deles.

- [ ] **Step 7: Verificar**

Run: `npm run build` → Expected: termina sem erros.
Run: `npx vitest --version` → Expected: imprime a versão.
Run: `npm run dev` e abra o endereço mostrado → Expected: aparece "Habit Tracker" e "Em construção.".

- [ ] **Step 8: Escrever "Como rodar" no README**

Substitua o "A definir" por: o pré-requisito (Node.js LTS) e os comandos `npm install`, `npm run dev` (abre o app em modo de desenvolvimento) e `npm test` (roda os testes). Avise que login, banco e instalação no celular chegam nos próximos planos (veja o roteiro).

- [ ] **Step 9: Criar o repositório e fazer o primeiro commit**

```bash
git init
git add .
git commit -m "chore: cria o projeto (Vite + React + TypeScript + Vitest)"
```

Expected: `git status` limpo.

---

### Task 2: Datas e semanas

**Files:**
- Create: `src/domain/dates.ts`
- Test: `src/domain/dates.test.ts`

**Interfaces:**
- Produces:

```ts
export type CalendarDate = string // 'YYYY-MM-DD'
export type Weekday = 1 | 2 | 3 | 4 | 5 | 6 | 7 // 1 = segunda
export function today(now?: Date): CalendarDate
export function addDays(date: CalendarDate, days: number): CalendarDate
export function diffDays(a: CalendarDate, b: CalendarDate): number // a − b, em dias
export function dayOfWeek(date: CalendarDate): Weekday
export function weekStart(date: CalendarDate): CalendarDate // a segunda-feira da semana
export function weekDays(weekStartDate: CalendarDate): CalendarDate[] // 7 datas, de segunda a domingo
export function eachDay(from: CalendarDate, to: CalendarDate): CalendarDate[] // inclusivo; [] se from > to
export function monthDays(year: number, month: number): CalendarDate[] // month de 1 a 12
```

- [ ] **Step 1: Escrever os testes**

```ts
import { afterEach, describe, expect, it } from 'vitest'
import { addDays, dayOfWeek, diffDays, eachDay, monthDays, today, weekDays, weekStart } from './dates'

const originalTZ = process.env.TZ
afterEach(() => { process.env.TZ = originalTZ })

describe('today', () => {
  it('usa a data local do aparelho e vira à meia-noite', () => {
    expect(today(new Date(2026, 11, 20, 23, 59))).toBe('2026-12-20')
    expect(today(new Date(2026, 11, 21, 0, 30))).toBe('2026-12-21')
  })
})

describe('aritmética de datas', () => {
  it('atravessa mês, ano e ano bissexto', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(addDays('2027-03-01', -1)).toBe('2027-02-28')
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29')
    expect(diffDays('2027-01-01', '2026-12-31')).toBe(1)
  })

  it('não pula nem repete datas em fusos com horário de verão', () => {
    for (const tz of ['America/New_York', 'America/Sao_Paulo', 'Europe/Lisbon']) {
      process.env.TZ = tz
      expect(eachDay('2018-11-03', '2018-11-05')).toEqual(['2018-11-03', '2018-11-04', '2018-11-05'])
      expect(eachDay('2026-03-07', '2026-03-09')).toEqual(['2026-03-07', '2026-03-08', '2026-03-09'])
    }
  })

  it('gera 2 anos de datas consecutivas', () => {
    const days = eachDay('2026-01-01', '2027-12-31')
    expect(days).toHaveLength(730)
    expect(new Set(days).size).toBe(730)
    expect(days.every((d, i) => i === 0 || diffDays(d, days[i - 1]) === 1)).toBe(true)
  })

  it('devolve lista vazia quando o início é depois do fim', () => {
    expect(eachDay('2027-01-02', '2026-12-30')).toEqual([])
  })
})

describe('semanas', () => {
  it('começam na segunda', () => {
    expect(dayOfWeek('2026-12-20')).toBe(7)
    expect(dayOfWeek('2026-12-21')).toBe(1)
    expect(weekStart('2026-12-20')).toBe('2026-12-14')
    expect(weekStart('2026-12-21')).toBe('2026-12-21')
  })

  it('tratam a virada do ano como uma semana só', () => {
    expect(weekStart('2027-01-03')).toBe('2026-12-28')
    expect(weekDays('2026-12-28')).toEqual([
      '2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03',
    ])
  })
})

describe('meses', () => {
  it('têm o número certo de dias', () => {
    expect(monthDays(2027, 2)).toHaveLength(28)
    expect(monthDays(2028, 2)).toHaveLength(29)
    const dec = monthDays(2026, 12)
    expect([dec[0], dec[30], dec.length]).toEqual(['2026-12-01', '2026-12-31', 31])
  })
})
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `npm test -- src/domain/dates.test.ts`
Expected: FAIL (o módulo `./dates` não existe).

- [ ] **Step 3: Implementar `src/domain/dates.ts`**

Converta `CalendarDate` com `Date.UTC(ano, mês − 1, dia)`, faça as contas somando dias em milissegundos e formate com `getUTCFullYear`, `getUTCMonth` e `getUTCDate`. Assim, nenhum fuso nem horário de verão interfere. `today(now = new Date())` é a única função que usa os getters locais (`getFullYear`, `getMonth`, `getDate`). `dayOfWeek` converte o `getUTCDay()` (0 = domingo) para 7.

- [ ] **Step 4: Rodar e ver passar**

Run: `npm test -- src/domain/dates.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/domain/dates.ts src/domain/dates.test.ts
git commit -m "feat(domain): datas de calendário e semanas"
```

---

### Task 3: Hábitos, períodos e a conta do dia

**Files:**
- Create: `src/domain/habits.ts`
- Create: `src/domain/test-helpers.ts` (fixtures reaproveitadas nos testes das Tasks 3, 4 e 5)
- Test: `src/domain/habits.test.ts`

**Interfaces:**
- Consumes: `CalendarDate`, `addDays` (Task 2).
- Produces:

```ts
export interface ActivityPeriod { start: CalendarDate; end: CalendarDate | null } // end exclusivo: no dia do arquivamento o hábito já não conta
export interface Habit { id: string; periods: ActivityPeriod[] } // o banco guarda mais campos; as regras só precisam destes
export type DoneIndex = ReadonlyMap<CalendarDate, ReadonlySet<string>> // data → ids dos hábitos feitos
export function isDone(done: DoneIndex, habitId: string, date: CalendarDate): boolean
export function isActiveOn(habit: Habit, date: CalendarDate): boolean
export function startsPeriodOn(habit: Habit, date: CalendarDate): boolean // dia de criação ou de desarquivamento
export function countedHabits(habits: Habit[], date: CalendarDate, done: DoneIndex): Habit[]
export function firstDay(habits: Habit[]): CalendarDate | null // o início mais antigo entre todos os períodos
export function canEditDay(date: CalendarDate, today: CalendarDate): boolean
export function canDeleteHabit(habit: Habit, today: CalendarDate): boolean
export function archiveHabit(habit: Habit, on: CalendarDate): Habit
export function unarchiveHabit(habit: Habit, on: CalendarDate): Habit
```

**Regras:**
- `countedHabits`: os hábitos ativos na data, exceto os que começam um período nela e não foram marcados.
- `archiveHabit`: fecha o período aberto com `end = on`. Se esse período começou em `on`, remove o período, que ficaria vazio.
- `unarchiveHabit`: se o último período terminou exatamente em `on`, reabre esse período (`end = null`). Senão, acrescenta `{ start: on, end: null }`. Se o hábito já estiver ativo, devolve-o sem mudança.
- `canEditDay`: verdadeiro só para `today` e para o dia anterior a ele.
- `canDeleteHabit`: verdadeiro só se o primeiro período começou em `today`.

- [ ] **Step 1: Escrever os helpers de teste e os testes**

`src/domain/test-helpers.ts`:

```ts
import type { DoneIndex, Habit } from './habits'

export const h = (id: string, ...periods: [string, string | null][]): Habit =>
  ({ id, periods: periods.map(([start, end]) => ({ start, end })) })
export const doneIdx = (entries: Record<string, string[]>): DoneIndex =>
  new Map(Object.entries(entries).map(([d, ids]) => [d, new Set(ids)]))
```

`src/domain/habits.test.ts`:

```ts
import { describe, expect, it } from 'vitest'
import {
  archiveHabit, canDeleteHabit, canEditDay, countedHabits, firstDay, isActiveOn, unarchiveHabit, type Habit,
} from './habits'
import { doneIdx, h } from './test-helpers'

const ids = (habits: Habit[]) => habits.map((x) => x.id)

describe('hábitos', () => {
  it('um hábito arquivado deixa de contar no dia do arquivamento', () => {
    const a = h('a', ['2026-12-07', '2026-12-10'])
    expect(isActiveOn(a, '2026-12-09')).toBe(true)
    expect(isActiveOn(a, '2026-12-10')).toBe(false)
  })

  it('hábito criado no dia só entra na conta se for marcado', () => {
    const habits = [h('a', ['2026-12-01', null]), h('new', ['2026-12-09', null])]
    expect(ids(countedHabits(habits, '2026-12-09', doneIdx({})))).toEqual(['a'])
    expect(ids(countedHabits(habits, '2026-12-09', doneIdx({ '2026-12-09': ['new'] })))).toEqual(['a', 'new'])
    expect(ids(countedHabits(habits, '2026-12-10', doneIdx({})))).toEqual(['a', 'new'])
  })

  it('o dia do desarquivamento segue a mesma regra', () => {
    const e = h('e', ['2026-12-01', '2026-12-09'], ['2026-12-11', null])
    expect(isActiveOn(e, '2026-12-10')).toBe(false)
    expect(ids(countedHabits([e], '2026-12-11', doneIdx({})))).toEqual([])
    expect(ids(countedHabits([e], '2026-12-11', doneIdx({ '2026-12-11': ['e'] })))).toEqual(['e'])
  })

  it('arquivar e desarquivar no mesmo dia não cria buraco', () => {
    const a = h('a', ['2026-12-01', null])
    expect(unarchiveHabit(archiveHabit(a, '2026-12-15'), '2026-12-15').periods).toEqual(a.periods)
  })

  it('arquivar no dia da criação remove o período vazio', () => {
    expect(archiveHabit(h('a', ['2026-12-15', null]), '2026-12-15').periods).toEqual([])
  })

  it('só deixa editar hoje e ontem', () => {
    expect(canEditDay('2026-12-20', '2026-12-20')).toBe(true)
    expect(canEditDay('2026-12-19', '2026-12-20')).toBe(true)
    expect(canEditDay('2026-12-18', '2026-12-20')).toBe(false)
    expect(canEditDay('2026-12-21', '2026-12-20')).toBe(false)
  })

  it('só deixa apagar no dia da criação', () => {
    const a = h('a', ['2026-12-20', null])
    expect(canDeleteHabit(a, '2026-12-20')).toBe(true)
    expect(canDeleteHabit(a, '2026-12-21')).toBe(false)
  })

  it('encontra o primeiro dia de todos os hábitos', () => {
    expect(firstDay([h('a', ['2026-12-07', null]), h('b', ['2026-11-30', '2026-12-01'])])).toBe('2026-11-30')
    expect(firstDay([])).toBeNull()
  })
})
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `npm test -- src/domain/habits.test.ts`
Expected: FAIL (o módulo `./habits` não existe).

- [ ] **Step 3: Implementar `src/domain/habits.ts`** com as assinaturas e regras acima. As datas são comparadas como strings: `'YYYY-MM-DD'` ordena corretamente.

- [ ] **Step 4: Rodar e ver passar**

Run: `npm test -- src/domain/habits.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/domain/habits.ts src/domain/habits.test.ts src/domain/test-helpers.ts
git commit -m "feat(domain): períodos de hábitos e a conta do dia"
```

---

### Task 4: Foguinho

**Files:**
- Create: `src/domain/streak.ts`
- Test: `src/domain/streak.test.ts`

**Interfaces:**
- Consumes: `addDays`, `eachDay`, `weekStart` (Task 2); `Habit`, `DoneIndex`, `countedHabits`, `firstDay`, `isDone` (Task 3).
- Produces:

```ts
export const MILESTONES = [7, 30, 100, 365] as const
export type DayStatus = 'lit' | 'frozen' | 'out' | 'neutral'
export function tolerance(countedCount: number): 0 | 1 // 1 quando há 3 ou mais na conta
export interface StreakResult {
  current: number                               // número exibido hoje
  todayLit: boolean
  countedToday: number                          // o "5" de "3/5"
  doneToday: number                             // o "3" de "3/5"
  missingToLight: number                        // "falta N para acender"
  freezeAvailable: boolean                      // congelamento da semana atual ainda livre
  history: ReadonlyMap<CalendarDate, DayStatus> // de firstDay até ontem
  milestoneToday: number | null                 // marco alcançado hoje, para a animação
}
export function computeStreak(habits: Habit[], done: DoneIndex, today: CalendarDate): StreakResult
```

**Regras:** siga o algoritmo de referência da spec (6.2):
- Dia ruim (não acendeu): fica `'frozen'` se a sequência era maior que 0 e o congelamento da semana estava livre. Senão, fica `'out'` e a sequência vai a 0.
- Dia sem hábitos na conta: `'neutral'`.
- Hoje: com `countedToday === 0`, `todayLit` é falso e `missingToLight` é 0.
- `milestoneToday` é `current` quando hoje acendeu e `current` está em `MILESTONES`; senão, `null`.
- O custo deve ser linear no número de dias × hábitos.

- [ ] **Step 1: Escrever os testes**

```ts
import { describe, expect, it } from 'vitest'
import { eachDay } from './dates'
import { computeStreak, tolerance } from './streak'
import { doneIdx, h } from './test-helpers'

// cinco hábitos criados num domingo, para o dia da criação (neutro) não interferir na semana de teste
const five = ['a', 'b', 'c', 'd', 'e'].map((id) => h(id, ['2026-12-06', null]))
const ALL = ['a', 'b', 'c', 'd', 'e']
const FOUR = ['a', 'b', 'c', 'd']
const THREE = ['a', 'b', 'c']
const run = (habits: typeof five, days: Record<string, string[]>, today: string) =>
  computeStreak(habits, doneIdx(days), today)

describe('foguinho', () => {
  it('acende com no máximo 1 faltando e mostra o que falta hoje', () => {
    const r = run(five, { '2026-12-07': FOUR, '2026-12-08': FOUR, '2026-12-09': FOUR }, '2026-12-10')
    expect(r).toMatchObject({ current: 3, todayLit: false, countedToday: 5, doneToday: 0, missingToLight: 4, freezeAvailable: true })
    expect(r.history.get('2026-12-06')).toBe('neutral')
  })

  it('hoje aceso soma 1 ao número exibido', () => {
    const r = run(five, { '2026-12-07': FOUR, '2026-12-08': FOUR, '2026-12-09': FOUR, '2026-12-10': FOUR }, '2026-12-10')
    expect(r).toMatchObject({ current: 4, todayLit: true, missingToLight: 0 })
  })

  it('o primeiro dia ruim congela sem perder a sequência', () => {
    const r = run(five, { '2026-12-07': ALL, '2026-12-08': ALL, '2026-12-09': THREE }, '2026-12-10')
    expect(r.history.get('2026-12-09')).toBe('frozen')
    expect(r).toMatchObject({ current: 2, freezeAvailable: false })
  })

  it('com o congelamento já gasto, o próximo dia ruim recomeça', () => {
    const r = run(five, { '2026-12-07': ALL, '2026-12-08': THREE, '2026-12-09': THREE }, '2026-12-10')
    expect([r.history.get('2026-12-08'), r.history.get('2026-12-09')]).toEqual(['frozen', 'out'])
    expect(r.current).toBe(0)
  })

  it('um dia ruim com a sequência em 0 não gasta o congelamento', () => {
    const r = run(five, { '2026-12-07': THREE, '2026-12-08': ALL, '2026-12-09': ALL, '2026-12-10': THREE }, '2026-12-11')
    expect([r.history.get('2026-12-07'), r.history.get('2026-12-10')]).toEqual(['out', 'frozen'])
    expect(r).toMatchObject({ current: 2, freezeAvailable: false })
  })

  it('o congelamento renova toda segunda e não acumula', () => {
    const fullWeek = Object.fromEntries(eachDay('2026-12-07', '2026-12-13').map((d) => [d, ALL]))
    const noAccumulation = run(five, { ...fullWeek, '2026-12-14': THREE, '2026-12-15': THREE }, '2026-12-16')
    expect([noAccumulation.history.get('2026-12-14'), noAccumulation.history.get('2026-12-15')]).toEqual(['frozen', 'out'])

    const renewed = run(five, { ...fullWeek, '2026-12-08': THREE, '2026-12-14': THREE }, '2026-12-15')
    expect(renewed.history.get('2026-12-14')).toBe('frozen')
    expect(renewed.current).toBe(6)
  })

  it('com 1 ou 2 hábitos, é preciso fazer todos', () => {
    const two = [h('a', ['2026-12-06', null]), h('b', ['2026-12-06', null])]
    const r = computeStreak(two, doneIdx({ '2026-12-07': ['a', 'b'], '2026-12-08': ['a'] }), '2026-12-09')
    expect(r.history.get('2026-12-08')).toBe('frozen')
    expect(r.current).toBe(1)
    expect([tolerance(2), tolerance(3)]).toEqual([0, 1])
  })

  it('dia sem hábitos na conta é neutro e não quebra a sequência', () => {
    const three = ['a', 'b', 'c'].map((id) => h(id, ['2026-12-06', '2026-12-10'], ['2026-12-12', null]))
    const abc = ['a', 'b', 'c']
    const r = computeStreak(three, doneIdx({ '2026-12-07': abc, '2026-12-08': abc, '2026-12-09': abc, '2026-12-12': abc }), '2026-12-13')
    expect([r.history.get('2026-12-10'), r.history.get('2026-12-11'), r.history.get('2026-12-12')]).toEqual(['neutral', 'neutral', 'lit'])
    expect(r.current).toBe(4)
  })

  it('criar hábitos à noite não estraga o dia', () => {
    const withNew = [...five, h('f', ['2026-12-09', null]), h('g', ['2026-12-09', null])]
    const r = run(withNew, { '2026-12-07': FOUR, '2026-12-08': FOUR, '2026-12-09': FOUR }, '2026-12-10')
    expect(r.history.get('2026-12-09')).toBe('lit')
    expect(r).toMatchObject({ current: 3, countedToday: 7, missingToLight: 6 })
  })

  it('arquivar hoje não muda o passado', () => {
    const days = { '2026-12-07': ALL, '2026-12-08': THREE, '2026-12-09': FOUR }
    const archived = [...five.slice(0, 4), h('e', ['2026-12-06', '2026-12-10'])]
    const before = run(five, days, '2026-12-10')
    const after = run(archived, days, '2026-12-10')
    expect([...after.history]).toEqual([...before.history])
    expect(after.countedToday).toBe(4)
  })

  it('o período arquivado é neutro para aquele hábito', () => {
    const habits = [...five.slice(0, 4), h('e', ['2026-12-06', '2026-12-09'], ['2026-12-11', null])]
    const r = run(habits, { '2026-12-07': ALL, '2026-12-08': ALL, '2026-12-09': THREE, '2026-12-10': THREE }, '2026-12-11')
    expect([r.history.get('2026-12-09'), r.history.get('2026-12-10')]).toEqual(['lit', 'lit'])
  })

  it('corrigir ontem recalcula a sequência', () => {
    const before = run(five, { '2026-12-07': ALL, '2026-12-08': THREE }, '2026-12-09')
    expect(before.history.get('2026-12-08')).toBe('frozen')
    expect(before).toMatchObject({ current: 1, freezeAvailable: false })
    const after = run(five, { '2026-12-07': ALL, '2026-12-08': FOUR }, '2026-12-09')
    expect(after.history.get('2026-12-08')).toBe('lit')
    expect(after).toMatchObject({ current: 2, freezeAvailable: true })
  })

  it('a semana da virada do ano tem um congelamento só', () => {
    const newYear = ['a', 'b', 'c', 'd', 'e'].map((id) => h(id, ['2026-12-27', null]))
    const r = run(newYear, {
      '2026-12-28': ALL, '2026-12-29': THREE, '2026-12-30': ALL, '2026-12-31': ALL, '2027-01-01': THREE,
    }, '2027-01-02')
    expect([r.history.get('2026-12-29'), r.history.get('2027-01-01')]).toEqual(['frozen', 'out'])
    expect(r.current).toBe(0)
  })

  it('usuário sem hábitos não acende o foguinho', () => {
    const r = computeStreak([], new Map(), '2026-12-20')
    expect(r).toMatchObject({
      current: 0, todayLit: false, countedToday: 0, doneToday: 0, missingToLight: 0, freezeAvailable: true, milestoneToday: null,
    })
    expect(r.history.size).toBe(0)
  })

  it('avisa o marco de 7 dias no dia em que ele é alcançado', () => {
    const sixDays = Object.fromEntries(eachDay('2026-12-07', '2026-12-12').map((d) => [d, ALL]))
    expect(run(five, { ...sixDays, '2026-12-13': ALL }, '2026-12-13')).toMatchObject({ current: 7, milestoneToday: 7 })
    expect(run(five, sixDays, '2026-12-13')).toMatchObject({ current: 6, milestoneToday: null })
  })

  it('aguenta 2 anos de histórico', () => {
    const three = ['a', 'b', 'c'].map((id) => h(id, ['2025-01-01', null]))
    const days = Object.fromEntries(eachDay('2025-01-01', '2026-12-31').map((d) => [d, ['a', 'b', 'c']]))
    expect(computeStreak(three, doneIdx(days), '2026-12-31')).toMatchObject({ current: 730, milestoneToday: null })
  })
})
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `npm test -- src/domain/streak.test.ts`
Expected: FAIL (o módulo `./streak` não existe).

- [ ] **Step 3: Implementar `src/domain/streak.ts`**

Use o algoritmo de referência da spec (6.2). Percorra `eachDay(firstDay, ontem)`, guarde os congelamentos gastos num `Set` com a chave `weekStart(dia)` e calcule hoje à parte, com a mesma definição de `countedHabits`.

- [ ] **Step 4: Rodar e ver passar**

Run: `npm test -- src/domain/streak.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/domain/streak.ts src/domain/streak.test.ts
git commit -m "feat(domain): foguinho com tolerância, congelamento e marcos"
```

---

### Task 5: Grade do mês

**Files:**
- Create: `src/domain/month-grid.ts`
- Test: `src/domain/month-grid.test.ts`

**Interfaces:**
- Consumes: `monthDays` (Task 2); `Habit`, `DoneIndex`, `isActiveOn`, `startsPeriodOn`, `isDone` (Task 3); `StreakResult`, `DayStatus` (Task 4).
- Produces:

```ts
export type CellState = 'done' | 'missed' | 'empty' | 'neutral'
export type DayRowState = DayStatus | 'pending' | 'future'
export interface MonthGrid {
  days: CalendarDate[]
  rows: { habitId: string; cells: CellState[] }[]
  dayRow: DayRowState[] // a linha extra com o estado de cada dia
}
export function buildMonthGrid(
  habits: Habit[], done: DoneIndex, streak: StreakResult, year: number, month: number, today: CalendarDate,
): MonthGrid
```

**Regras:**
- **Linhas:** os hábitos ativos em pelo menos um dia do mês até hoje, na ordem recebida.
- **Células:**
  - dia futuro: `'empty'`;
  - hoje: `'done'` se marcado, senão `'empty'`;
  - dia passado marcado: `'done'`;
  - dia passado em que o hábito não estava ativo: `'neutral'`;
  - primeiro dia de um período, sem marcação: `'neutral'`;
  - qualquer outro dia passado: `'missed'`.
- **Linha de dias:**
  - dia futuro: `'future'`;
  - hoje: `'lit'` se `streak.todayLit`, senão `'pending'`;
  - dia passado: `streak.history.get(dia) ?? 'neutral'`.

- [ ] **Step 1: Escrever os testes**

```ts
import { describe, expect, it } from 'vitest'
import { buildMonthGrid } from './month-grid'
import { computeStreak } from './streak'
import { doneIdx, h } from './test-helpers'

const TODAY = '2026-12-10'

describe('grade do mês', () => {
  it('mostra feito, não feito, neutro, pendente e futuro', () => {
    const habits = [h('a', ['2026-12-07', null]), h('old', ['2026-11-01', '2026-11-30'])]
    const done = doneIdx({ '2026-12-07': ['a'], '2026-12-09': ['a'] })
    const grid = buildMonthGrid(habits, done, computeStreak(habits, done, TODAY), 2026, 12, TODAY)
    expect(grid.rows.map((r) => r.habitId)).toEqual(['a'])
    expect(grid.rows[0].cells.slice(0, 11)).toEqual([
      'neutral', 'neutral', 'neutral', 'neutral', 'neutral', 'neutral', 'done', 'missed', 'done', 'empty', 'empty',
    ])
    expect([grid.dayRow[0], grid.dayRow[6], grid.dayRow[7], grid.dayRow[9], grid.dayRow[10]])
      .toEqual(['neutral', 'lit', 'frozen', 'pending', 'future'])
  })

  it('o dia da criação sem marcação fica neutro', () => {
    const habits = [h('n', ['2026-12-08', null])]
    const done = doneIdx({})
    const grid = buildMonthGrid(habits, done, computeStreak(habits, done, TODAY), 2026, 12, TODAY)
    expect(grid.rows[0].cells.slice(6, 10)).toEqual(['neutral', 'neutral', 'missed', 'empty'])
  })

  it('usuário sem hábitos recebe a grade vazia', () => {
    const grid = buildMonthGrid([], new Map(), computeStreak([], new Map(), TODAY), 2026, 12, TODAY)
    expect(grid.rows).toEqual([])
    expect(grid.days).toHaveLength(31)
    expect(grid.dayRow[9]).toBe('pending')
  })
})
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `npm test -- src/domain/month-grid.test.ts`
Expected: FAIL (o módulo `./month-grid` não existe).

- [ ] **Step 3: Implementar `src/domain/month-grid.ts`** com as regras acima.

- [ ] **Step 4: Rodar e ver passar**

Run: `npm test -- src/domain/month-grid.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/domain/month-grid.ts src/domain/month-grid.test.ts
git commit -m "feat(domain): grade do mês"
```

---

### Task 6: Agenda, rotina base e semanas

**Files:**
- Create: `src/domain/agenda.ts`
- Test: `src/domain/agenda.test.ts`

**Interfaces:**
- Consumes: `CalendarDate`, `Weekday`, `addDays`, `weekStart`, `weekDays`, `dayOfWeek` (Task 2).
- Produces:

```ts
export type Time = string // 'HH:MM', 24 h
export interface BaseBlock { id: string; weekday: Weekday; start: Time; end: Time; typeId: string; detail: string | null }
export interface WeekBlock {
  id: string; date: CalendarDate; start: Time; end: Time; typeId: string; detail: string | null
  done: boolean; actualMinutes: number | null; origin: 'base' | 'adhoc'
}
export interface StoredWeek { weekStart: CalendarDate; blocks: WeekBlock[] } // existir = a semana virou cópia própria
export function isValidBlockTime(start: Time, end: Time): boolean
export function blockMinutes(block: { start: Time; end: Time }): number
export function materializeWeek(weekStartDate: CalendarDate, base: BaseBlock[]): WeekBlock[]
export function blocksForWeek(weekStartDate: CalendarDate, base: BaseBlock[], stored?: StoredWeek): WeekBlock[]
export function needsOwnCopy(weekStartDate: CalendarDate, today: CalendarDate, stored?: StoredWeek): boolean
export function canEditWeek(weekStartDate: CalendarDate, today: CalendarDate): boolean
export function weeksAffectedByBaseChange(stored: StoredWeek[], today: CalendarDate): CalendarDate[]
export function repeatWeek(previous: WeekBlock[], targetWeekStart: CalendarDate, newId: () => string): WeekBlock[]
export function setBlockDone(block: WeekBlock, done: boolean): WeekBlock
export function currentBlock(blocks: WeekBlock[], date: CalendarDate, now: Time): WeekBlock | null
```

**Regras:**
- `isValidBlockTime`: os dois horários casam com `/^([01]\d|2[0-3]):[0-5]\d$/` e o início vem antes do fim.
- `materializeWeek`: um bloco por bloco base, na data do dia da semana correspondente. O id é `` `${base.id}@${date}` ``, com `done: false`, `actualMinutes: null` e `origin: 'base'`. A lista sai ordenada por data e depois por início.
- `blocksForWeek`: `stored.blocks` se a semana já tiver cópia própria; senão, `materializeWeek`.
- `needsOwnCopy`: verdadeiro quando ainda não há cópia e a semana já começou (`weekStartDate <= weekStart(today)`). Quem persiste os dados (plano 2) cria a cópia quando isso for verdadeiro ou na primeira edição. Limitação aceita: uma semana passada que nunca foi aberta é copiada da rotina base no momento em que for vista pela primeira vez.
- `canEditWeek`: `weekStartDate >= weekStart(today)`. Na semana atual, vale para todos os dias, inclusive os que já passaram.
- `weeksAffectedByBaseChange`: as cópias com `weekStart` depois da semana atual, em ordem crescente. São as semanas que o app oferece refazer.
- `repeatWeek`: copia cada bloco para a semana `targetWeekStart`, no mesmo dia da semana, com `done: false`, `actualMinutes: null` e ids novos (gerados por `newId`).
- `setBlockDone(b, true)`: `actualMinutes` fica com o valor atual ou, se não houver, com `blockMinutes(b)`. `setBlockDone(b, false)`: `actualMinutes` volta a `null`.
- `currentBlock`: o bloco da data com `start <= now < end`. Se houver mais de um, vale o que começou por último.

- [ ] **Step 1: Escrever os testes**

```ts
import { describe, expect, it } from 'vitest'
import {
  blocksForWeek, canEditWeek, currentBlock, isValidBlockTime, materializeWeek, needsOwnCopy, repeatWeek,
  setBlockDone, weeksAffectedByBaseChange, type BaseBlock, type StoredWeek,
} from './agenda'

const base: BaseBlock[] = [
  { id: 'uni', weekday: 1, start: '08:00', end: '11:40', typeId: 'uni', detail: null },
  { id: 'train', weekday: 2, start: '18:00', end: '19:30', typeId: 'train', detail: null },
  { id: 'study', weekday: 5, start: '14:00', end: '17:00', typeId: 'study', detail: null },
]
const stored = (weekStart: string): StoredWeek => ({ weekStart, blocks: [] })

describe('agenda', () => {
  it('a semana nasce da rotina base', () => {
    const week = materializeWeek('2026-12-21', base)
    expect(week.map((b) => b.id)).toEqual(['uni@2026-12-21', 'train@2026-12-22', 'study@2026-12-25'])
    expect(week[1]).toMatchObject({ date: '2026-12-22', start: '18:00', end: '19:30', done: false, actualMinutes: null, origin: 'base' })
  })

  it('a semana da virada do ano cai nas datas certas', () => {
    expect(materializeWeek('2026-12-28', base).map((b) => b.date)).toEqual(['2026-12-28', '2026-12-29', '2027-01-01'])
  })

  it('uma semana com cópia própria ignora mudanças na rotina base', () => {
    const own: StoredWeek = { weekStart: '2026-12-21', blocks: materializeWeek('2026-12-21', base).slice(0, 1) }
    expect(blocksForWeek('2026-12-21', base, own)).toEqual(own.blocks)
  })

  it('a cópia é criada quando a semana começa', () => {
    expect(needsOwnCopy('2026-12-21', '2026-12-22')).toBe(true)
    expect(needsOwnCopy('2026-12-28', '2026-12-22')).toBe(false)
    expect(needsOwnCopy('2026-12-21', '2026-12-22', stored('2026-12-21'))).toBe(false)
  })

  it('semanas passadas ficam só para leitura', () => {
    expect(canEditWeek('2026-12-14', '2026-12-22')).toBe(false)
    expect(canEditWeek('2026-12-21', '2026-12-22')).toBe(true)
    expect(canEditWeek('2026-12-28', '2026-12-22')).toBe(true)
  })

  it('lista as semanas futuras já planejadas quando a rotina base muda', () => {
    const weeks = [stored('2026-12-14'), stored('2026-12-21'), stored('2027-01-04'), stored('2026-12-28')]
    expect(weeksAffectedByBaseChange(weeks, '2026-12-22')).toEqual(['2026-12-28', '2027-01-04'])
  })

  it('repetir a semana passada copia os blocos sem as marcações', () => {
    const previous = materializeWeek('2026-12-21', base).map((b, i) => (i === 0 ? { ...b, done: true, actualMinutes: 60 } : b))
    let n = 0
    const copy = repeatWeek(previous, '2026-12-28', () => `n${++n}`)
    expect(copy.map((b) => [b.id, b.date, b.done, b.actualMinutes])).toEqual([
      ['n1', '2026-12-28', false, null], ['n2', '2026-12-29', false, null], ['n3', '2027-01-01', false, null],
    ])
  })

  it('marcar como feito assume a duração planejada', () => {
    const train = materializeWeek('2026-12-21', base)[1]
    expect(setBlockDone(train, true).actualMinutes).toBe(90)
    expect(setBlockDone({ ...train, actualMinutes: 60 }, true).actualMinutes).toBe(60)
    expect(setBlockDone({ ...train, done: true, actualMinutes: 90 }, false).actualMinutes).toBeNull()
  })

  it('valida os horários do bloco', () => {
    expect(isValidBlockTime('08:00', '11:40')).toBe(true)
    expect(isValidBlockTime('23:00', '00:30')).toBe(false)
    expect(isValidBlockTime('18:00', '18:00')).toBe(false)
    expect(isValidBlockTime('8:00', '09:00')).toBe(false)
  })

  it('encontra o bloco que está acontecendo agora', () => {
    const week = materializeWeek('2026-12-21', base)
    expect(currentBlock(week, '2026-12-22', '18:30')?.id).toBe('train@2026-12-22')
    expect(currentBlock(week, '2026-12-22', '20:00')).toBeNull()
  })

  it('sem rotina base, a semana fica vazia', () => {
    expect(materializeWeek('2026-12-21', [])).toEqual([])
  })
})
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `npm test -- src/domain/agenda.test.ts`
Expected: FAIL (o módulo `./agenda` não existe).

- [ ] **Step 3: Implementar `src/domain/agenda.ts`** com as regras acima.

- [ ] **Step 4: Rodar e ver passar**

Run: `npm test -- src/domain/agenda.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/domain/agenda.ts src/domain/agenda.test.ts
git commit -m "feat(domain): rotina base, semanas e blocos"
```

---

### Task 7: Metas

**Files:**
- Create: `src/domain/goals.ts`
- Test: `src/domain/goals.test.ts`

**Interfaces:**
- Consumes: `CalendarDate`, `weekStart` (Task 2); `WeekBlock`, `blockMinutes` (Task 6).
- Produces:

```ts
export type GoalLayer = 'year' | 'month' | 'week'
export interface Goal {
  id: string; layer: GoalLayer; period: string; title: string
  kind: 'check' | 'number'; target: number | null; unit: string | null
  manualProgress: number; done: boolean; parentId: string | null
  linkedTypeIds: string[]; autoMode: 'hours' | 'times' | null // só em metas da semana
}
export interface AutoProgress { done: number; planned: number; shortfall: boolean }
export function periodKey(layer: GoalLayer, date: CalendarDate): string // 'YYYY' | 'YYYY-MM' | segunda-feira da semana
export function canLinkTo(child: GoalLayer, parent: GoalLayer): boolean
export function isAutomatic(goal: Goal): boolean
export function weeklyAutoProgress(goal: Goal, weekBlocks: WeekBlock[], today: CalendarDate): AutoProgress
export function isGoalComplete(goal: Goal, autoDone?: number): boolean
export function pendingGoals(goals: Goal[], layer: GoalLayer, period: string, autoDoneById?: ReadonlyMap<string, number>): Goal[]
export function carryOver(goal: Goal, newPeriod: string, newId: string): Goal
```

**Regras:**
- `canLinkTo`: semana → mês ou ano; mês → ano. Todo o resto é falso.
- `isAutomatic`: camada `'week'`, `kind` `'number'`, pelo menos um tipo ligado e `autoMode` preenchido.
- `weeklyAutoProgress` com `'hours'`:
  - `done` = soma de `actualMinutes` dos blocos feitos dos tipos ligados, dividida por 60;
  - `planned` = `done` + soma de `blockMinutes` dos blocos não feitos desses tipos com `date >= today`, dividida por 60;
  - `shortfall` = `planned < target`.
- `weeklyAutoProgress` com `'times'`: a mesma lógica, contando blocos em vez de somar minutos.
- `isGoalComplete`:
  - `'check'`: devolve `done`;
  - `'number'`: `(autoDone ?? manualProgress) >= target`.
- `pendingGoals`: as metas da camada e do período informados que não estão completas. Para metas automáticas, use o valor de `autoDoneById` como `autoDone` em `isGoalComplete`. A ordem de entrada é mantida.
- `carryOver`: cópia com o novo id e o novo período, `done: false` e `manualProgress: 0`.

- [ ] **Step 1: Escrever os testes**

```ts
import { describe, expect, it } from 'vitest'
import type { WeekBlock } from './agenda'
import { canLinkTo, carryOver, pendingGoals, periodKey, weeklyAutoProgress, type Goal } from './goals'

const block = (id: string, typeId: string, date: string, start: string, end: string, actual: number | null): WeekBlock =>
  ({ id, typeId, date, start, end, detail: null, done: actual !== null, actualMinutes: actual, origin: 'base' })
const goal = (over: Partial<Goal>): Goal => ({
  id: 'g', layer: 'week', period: '2026-12-21', title: 'Estudar 10 h', kind: 'number', target: 10, unit: 'horas',
  manualProgress: 0, done: false, parentId: null, linkedTypeIds: ['study'], autoMode: 'hours', ...over,
})
const week: WeekBlock[] = [
  block('b1', 'study', '2026-12-21', '14:00', '17:00', 180),
  block('b2', 'study', '2026-12-22', '14:00', '16:00', 120),
  block('b3', 'study', '2026-12-21', '10:00', '11:00', null),
  block('b4', 'study', '2026-12-23', '14:00', '17:00', null),
  block('b5', 'study', '2026-12-24', '14:00', '16:00', null),
  block('b6', 'train', '2026-12-22', '18:00', '19:30', 90),
]

describe('metas', () => {
  it('calcula a chave do período, inclusive na virada do ano', () => {
    expect(periodKey('week', '2027-01-03')).toBe('2026-12-28')
    expect(periodKey('month', '2026-12-20')).toBe('2026-12')
    expect(periodKey('year', '2026-12-20')).toBe('2026')
  })

  it('só liga uma meta a outra de camada acima', () => {
    expect([canLinkTo('week', 'month'), canLinkTo('week', 'year'), canLinkTo('month', 'year')]).toEqual([true, true, true])
    expect([canLinkTo('month', 'week'), canLinkTo('year', 'year')]).toEqual([false, false])
  })

  it('soma as horas feitas e o que ainda está planejado', () => {
    expect(weeklyAutoProgress(goal({}), week, '2026-12-23')).toEqual({ done: 5, planned: 10, shortfall: false })
    expect(weeklyAutoProgress(goal({}), week, '2026-12-24')).toEqual({ done: 5, planned: 7, shortfall: true })
  })

  it('usa a duração ajustada do bloco', () => {
    const adjusted = week.map((b) => (b.id === 'b2' ? { ...b, actualMinutes: 60 } : b))
    expect(weeklyAutoProgress(goal({}), adjusted, '2026-12-23').done).toBe(4)
  })

  it('conta vezes quando a meta é de vezes', () => {
    const trainGoal = goal({ title: 'Treinar 5 vezes', linkedTypeIds: ['train'], autoMode: 'times', target: 5 })
    expect(weeklyAutoProgress(trainGoal, week, '2026-12-23')).toEqual({ done: 1, planned: 1, shortfall: true })
  })

  it('oferece trazer as metas pendentes e zera o progresso na cópia', () => {
    const goals = [
      goal({ id: 'g1', period: '2026-12-14', kind: 'check', done: true, linkedTypeIds: [], autoMode: null }),
      goal({ id: 'g2', period: '2026-12-14', kind: 'check', done: false, linkedTypeIds: [], autoMode: null }),
      goal({ id: 'g3', period: '2026-12-14', manualProgress: 8, linkedTypeIds: [], autoMode: null }),
      goal({ id: 'g4', period: '2026-12-14', manualProgress: 10, linkedTypeIds: [], autoMode: null }),
      goal({ id: 'g5', period: '2026-12-21', kind: 'check', done: false, linkedTypeIds: [], autoMode: null }),
    ]
    expect(pendingGoals(goals, 'week', '2026-12-14').map((g) => g.id)).toEqual(['g2', 'g3'])
    expect(carryOver(goals[2], '2026-12-21', 'n1')).toMatchObject({ id: 'n1', period: '2026-12-21', manualProgress: 0, done: false, title: 'Estudar 10 h' })
  })

  it('sem blocos, a meta automática fica zerada e avisa', () => {
    expect(weeklyAutoProgress(goal({}), [], '2026-12-23')).toEqual({ done: 0, planned: 0, shortfall: true })
  })
})
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `npm test -- src/domain/goals.test.ts`
Expected: FAIL (o módulo `./goals` não existe).

- [ ] **Step 3: Implementar `src/domain/goals.ts`** com as regras acima.

- [ ] **Step 4: Rodar e ver passar**

Run: `npm test -- src/domain/goals.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/domain/goals.ts src/domain/goals.test.ts
git commit -m "feat(domain): metas e metas semanais automáticas"
```

---

### Task 8: Tarefas

**Files:**
- Create: `src/domain/tasks.ts`
- Test: `src/domain/tasks.test.ts`

**Interfaces:**
- Consumes: `CalendarDate`, `addDays`, `weekStart` (Task 2).
- Produces:

```ts
export interface Task { id: string; title: string; due: CalendarDate | null; createdAt: string; completedOn: CalendarDate | null } // createdAt em ISO 8601
export type TaskGroup = 'overdue' | 'today' | 'tomorrow' | 'thisWeek' | 'later' | 'noDate' | 'done'
export const TASK_GROUP_ORDER: TaskGroup[] = ['overdue', 'today', 'tomorrow', 'thisWeek', 'later', 'noDate', 'done']
export function taskGroup(task: Task, today: CalendarDate): TaskGroup
export function groupTasks(tasks: Task[], today: CalendarDate): Record<TaskGroup, Task[]>
export function urgentTasks(tasks: Task[], today: CalendarDate): Task[]
```

**Regras:**
- `taskGroup`, nesta ordem:
  - concluída → `'done'`;
  - sem prazo → `'noDate'`;
  - prazo antes de hoje → `'overdue'`;
  - prazo hoje → `'today'`;
  - prazo amanhã → `'tomorrow'`;
  - prazo até o domingo desta semana → `'thisWeek'`;
  - qualquer outro → `'later'`.
- Ordem dentro de cada grupo: prazo crescente e depois `createdAt` crescente. No grupo `'done'`, `completedOn` decrescente.
- `urgentTasks`: os grupos `'overdue'`, `'today'` e `'tomorrow'`, nessa ordem.

- [ ] **Step 1: Escrever os testes**

```ts
import { describe, expect, it } from 'vitest'
import { groupTasks, taskGroup, urgentTasks, type Task } from './tasks'

const task = (id: string, due: string | null, over: Partial<Task> = {}): Task =>
  ({ id, title: id, due, createdAt: '2026-12-20T10:00:00Z', completedOn: null, ...over })
const WED = '2026-12-23'

describe('tarefas', () => {
  it('agrupa pelo prazo', () => {
    expect([
      taskGroup(task('a', '2026-12-22'), WED), taskGroup(task('b', '2026-12-23'), WED), taskGroup(task('c', '2026-12-24'), WED),
      taskGroup(task('d', '2026-12-27'), WED), taskGroup(task('e', '2026-12-28'), WED), taskGroup(task('f', null), WED),
      taskGroup(task('g', '2026-12-22', { completedOn: '2026-12-22' }), WED),
    ]).toEqual(['overdue', 'today', 'tomorrow', 'thisWeek', 'later', 'noDate', 'done'])
  })

  it('no fim de semana, "amanhã" vem antes de "esta semana"', () => {
    expect(taskGroup(task('a', '2026-12-27'), '2026-12-26')).toBe('tomorrow')
    expect(taskGroup(task('b', '2026-12-28'), '2026-12-27')).toBe('tomorrow')
  })

  it('a tarefa muda de grupo quando o dia vira', () => {
    const t = task('a', '2026-12-24')
    expect([taskGroup(t, '2026-12-23'), taskGroup(t, '2026-12-24'), taskGroup(t, '2026-12-25')]).toEqual(['tomorrow', 'today', 'overdue'])
  })

  it('ordena pelo prazo e depois pela criação', () => {
    const tasks = [
      task('late2', '2026-12-21'),
      task('late1b', '2026-12-20', { createdAt: '2026-12-20T12:00:00Z' }),
      task('late1a', '2026-12-20', { createdAt: '2026-12-19T12:00:00Z' }),
    ]
    expect(groupTasks(tasks, WED).overdue.map((t) => t.id)).toEqual(['late1a', 'late1b', 'late2'])
  })

  it('urgentes são as atrasadas, as de hoje e as de amanhã', () => {
    const tasks = [
      task('week', '2026-12-27'), task('tomorrow', '2026-12-24'), task('none', null),
      task('late', '2026-12-22'), task('today', '2026-12-23'), task('done', '2026-12-23', { completedOn: '2026-12-23' }),
    ]
    expect(urgentTasks(tasks, WED).map((t) => t.id)).toEqual(['late', 'today', 'tomorrow'])
  })

  it('sem tarefas, todos os grupos ficam vazios', () => {
    expect(Object.values(groupTasks([], WED)).every((g) => g.length === 0)).toBe(true)
    expect(urgentTasks([], WED)).toEqual([])
  })
})
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `npm test -- src/domain/tasks.test.ts`
Expected: FAIL (o módulo `./tasks` não existe).

- [ ] **Step 3: Implementar `src/domain/tasks.ts`** com as regras acima.

- [ ] **Step 4: Rodar e ver passar**

Run: `npm test -- src/domain/tasks.test.ts`
Expected: PASS.

- [ ] **Step 5: Verificação final e commit**

Run: `npm test` → Expected: todos os testes passam.
Run: `npm run build` → Expected: termina sem erros.

```bash
git add src/domain/tasks.ts src/domain/tasks.test.ts
git commit -m "feat(domain): tarefas por prazo e urgentes"
```

Depois, marque o plano 1 como concluído no roteiro (`docs/superpowers/plans/2026-12-20-roteiro-do-mvp.md`).
