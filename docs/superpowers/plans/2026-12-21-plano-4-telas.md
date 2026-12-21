# Plano 4: Telas — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Transformar as telas aprovadas do Lume em um app de verdade, ligado às regras do plano 1 e ao banco do plano 2, pronto para o criador usar no dia a dia com internet.

**Architecture:** Componentes visuais sem dados em `src/ui/`, escritos em `.tsx` sobre as classes `lm-*` do CSS do Lume. Cada área do app (`src/features/<área>/`) tem hooks que juntam as consultas de `src/data/queries.ts` com as funções puras de `src/domain/`, e telas que só desenham o resultado. Toda gravação passa por um único ajudante de mutação otimista, que muda a tela na hora e desfaz se o banco recusar.

**Tech Stack:** React 19, TypeScript, Vite 8, Tailwind CSS v4 (`@tailwindcss/vite`), React Router (`react-router`), TanStack Query v5, Radix Dialog (`@radix-ui/react-dialog`), `lucide-react`, `@dnd-kit/core` + `@dnd-kit/sortable`, Vitest + Testing Library + jsdom, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-20-habit-tracker-mvp-design.md` (seções 6 e 7). Requisitos herdados: `docs/superpowers/plans/2026-12-20-roteiro-do-mvp.md`.

**Referência visual:** `lume-entrega/`. `telas/<Nome>.dc.html` são as telas aprovadas (as props com `{{ kN }}` têm o valor no `renderVals` do próprio arquivo); `referencia/bundle.js` mostra a estrutura HTML e os estados de cada componente; `referencia/index.d.ts` traz as props; `README.md`, os princípios.

## Como o criador acompanha

No começo da execução, o controlador liga `npm run dev -- --host` em segundo plano e passa o endereço `http://<ip>:5173` para abrir no iPhone, no mesmo Wi-Fi. Pelo celular, o login é por código (o Google só aceita `localhost`). O servidor precisa rodar na pasta em que a construção acontece (a worktree), com uma cópia do `.env.local`.

O que aparece a cada etapa:

| Etapa | Tarefas | O que dá para ver |
|---|---|---|
| A. Base | 1 a 4 | Login com o visual do Lume e a navegação entre as cinco abas |
| B. Dia a dia | 5 a 8 | Hoje com o fogo, hábitos, grade do mês e tarefas |
| C. Semana e metas | 9 a 12 | Agenda completa e metas que somam sozinhas |
| D. Acabamento | 13 e 14 | Primeiro uso, ajustes, computador, modo claro e testes de ponta a ponta |

## Decisões deste plano

- **Fora deste plano, no plano 5:** instalação (`InstalarIphone`, `InstalarAndroid`), offline (`Offline`, `OfflineExige`, fila e cache no aparelho), manifest, ícones e telas de abertura. Neste plano, sem internet, o app não promete funcionar.
- **Sem migração no banco.** `habits.color` recebe sempre `'accent'`. `block_types.color` guarda o nome da cor (`ardosia`, `musgo`…).
- **Animações só com o CSS do Lume.** Ele já cobre marcar, fogo, barra, marco, folhas e movimento reduzido. A biblioteca Motion não entra.
- **Sem `date-fns`:** as datas do app já saem de `src/domain/dates.ts`; os textos em português ficam em `src/domain/format.ts`.
- **Cópia da semana.** Antes de criar uma cópia, o app pergunta ao banco se ela já existe. Assim, um aparelho com dados velhos não traz de volta um bloco apagado em outro.
- **Rotina base vazia não vira cópia.** Sem isso, quem abre o app antes de montar a rotina ficaria com a semana atual vazia para sempre.
- **Semana atual depois de mudar a rotina.** A mudança continua não alterando a semana atual sozinha. Mas, se nenhum bloco dela foi marcado como feito, o aviso `RotinaMudou` também oferece refazê-la. A Tarefa 9 atualiza a spec (6.4).
- **"Repetir semana passada"** troca todos os blocos da semana pelos da anterior, com confirmação. Some se a semana já tiver bloco feito ou se a anterior estiver vazia.
- **Trazer metas pendentes** não oferece de novo uma meta cujo título já existe no período atual. A ligação com a meta-mãe é mantida só se o período da mãe ainda cobrir o novo período.
- **Total do mês no hábito** ("14/17"): dias feitos sobre dias em que o hábito contou no mês, até hoje. Hoje só entra se estiver marcado.
- **Editar e apagar meta:** não havia tela. Tocar no título abre a folha de criar meta preenchida, com "Apagar meta" e confirmação.
- **Erros:** falha ao carregar mostra "Não foi possível carregar." e o botão "Tentar de novo". Falha ao salvar desfaz a mudança e mostra o aviso "Não deu para salvar. Tente de novo."

## Global Constraints

- **Segredos:** nunca mostrar, copiar para o chat nem commitar valores do `.env.local`. O repositório é **público**. `SUPABASE_SECRET_KEY` e `SUPABASE_DB_URL` nunca aparecem em código do app nem ganham o prefixo `VITE_`.
- **Regras só no domínio.** Nenhuma tela recalcula fogo, grade, agenda, metas ou grupos de tarefa. Não usar `fireNeed` nem `fireMissing` do Lume.
- **Cores e medidas só por token** (`bg-surface-1`, `text-label-2`, `var(--accent-text)`). Nenhum hexadecimal em `.tsx`.
- **Vermelho (`--danger`) só para apagar.** Nunca em falha, atraso ou erro de campo.
- **Textos** em português do Brasil, copiados das telas aprovadas. "Recomeçar", nunca "perder".
- **Toque** de pelo menos 44 px; todo controle com nome acessível; foco visível pelo teclado.
- **Semana** de segunda a domingo; datas `YYYY-MM-DD`; "hoje" só vem de `useToday()`.
- **Ids novos** só por `newId()` (Tarefa 1). `crypto.randomUUID` não existe fora de HTTPS, então quebraria no iPhone durante a construção.
- **Não mutar** dados que vêm do cache do TanStack Query.
- **Testes** rodam numa pasta aberta com a letra do disco em maiúscula (`C:\`); com `c:\` o Vitest falha com `reading 'config'`.
- Cada tarefa termina com `npm test`, `npm run lint` e `npm run build` limpos, e um commit.

## Review Focus

1. **Marcar e desmarcar rápido o mesmo item:** o estado final na tela e no banco é o do último toque, mesmo se uma gravação do meio falhar (Tarefa 4).
2. **App aberto na virada da meia-noite, ou reaberto no dia seguinte:** Hoje passa para o novo dia sem recarregar (Tarefa 4).
3. **Semana que atravessa dois meses ou dois anos** (28/12/2026 a 3/1/2027): texto, metas-mãe e grade continuam certos (Tarefas 2 e 12).
4. **Pessoa sem nada cadastrado,** ou que arquivou todos os hábitos: toda aba mostra o que fazer, sem "0/0", "NaN" ou "Falta 0 para acender" (Tarefas 5, 7, 8, 10 e 11).
5. **Texto comprido e número quebrado:** nome de 60 letras não empurra o botão de marcar para fora; "7,5" digitado com vírgula vira 7,5 (Tarefas 3 e 11).

## Estrutura de arquivos

```
src/
  styles/theme.css, bundle.css     cópias da entrega
  index.css                        importa os dois e o ajuste da página
  lib/id.ts, theme.ts, storage.ts  utilitários sem React
  ui/                              componentes do Lume, sem dados
  app/                             router, Shell, useToday, useOptimistic, ToastProvider, QueryBoundary
  features/
    auth/ today/ habits/ tasks/ agenda/ goals/ settings/ onboarding/
  test/setup.ts, render.tsx        apoio aos testes de tela
e2e/                               Playwright
```

`src/auth/` (funções e sessão do plano 2) continua onde está; só a `LoginScreen.tsx` sai de lá, para `src/features/auth/`.

---

## Etapa A: Base

### Task 1: Estilo, tema e testes de tela

**Files:**
- Create: `src/styles/theme.css`, `src/styles/bundle.css` (cópias de `lume-entrega/src/styles/`), `src/lib/id.ts`, `src/lib/theme.ts`, `src/lib/storage.ts`, `src/test/setup.ts`
- Modify: `src/index.css` (substituir tudo), `index.html`, `vite.config.ts`, `package.json`
- Test: `src/lib/id.test.ts`, `src/lib/theme.test.ts`

**Interfaces:**
- Produces:
  - `newId(): string` — UUID v4 por `crypto.getRandomValues`
  - `applyTheme(theme: Theme): void` e `storedTheme(): Theme`, com `Theme = 'system' | 'dark' | 'light'` importado de `src/data/records.ts`; chave `app-theme` no `localStorage`
  - `readFlag(key: string): boolean`, `setFlag(key: string): void` — `localStorage` que nunca lança erro

- [ ] **Step 1: Instalar** `tailwindcss @tailwindcss/vite react-router @radix-ui/react-dialog lucide-react @dnd-kit/core @dnd-kit/sortable @dnd-kit/utilities` e, como dev, `@testing-library/react @testing-library/user-event @testing-library/jest-dom jsdom`.
- [ ] **Step 2: Configurar.** `vite.config.ts`: plugin do Tailwind, `include: ['src/**/*.test.{ts,tsx}']`, `setupFiles: ['src/test/setup.ts']`. O `setup.ts` carrega `@testing-library/jest-dom/vitest` e limpa a tela depois de cada teste. Testes de tela começam com `// @vitest-environment jsdom`.
- [ ] **Step 3: Escrever os testes que falham**

```ts
// id.test.ts
it('gera UUID v4 mesmo sem crypto.randomUUID', () => {
  vi.stubGlobal('crypto', { getRandomValues: crypto.getRandomValues.bind(crypto) })
  const ids = new Set(Array.from({ length: 200 }, newId))
  expect(ids.size).toBe(200)
  for (const id of ids) expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
})
// theme.test.ts (jsdom)
it('escuro e claro marcam o html; automático remove a marca', () => {
  applyTheme('light'); expect(document.documentElement.dataset.theme).toBe('light')
  applyTheme('system'); expect(document.documentElement.dataset.theme).toBeUndefined()
  expect(storedTheme()).toBe('system')
})
it('valor estranho guardado vira automático', () => {
  localStorage.setItem('app-theme', 'roxo'); expect(storedTheme()).toBe('system')
})
```

- [ ] **Step 4: Rodar** `npm test`. Esperado: falha, módulos não existem.
- [ ] **Step 5: Implementar.** `theme.ts` parte de `lume-entrega/src/theme.ts`, com `system` no lugar de `auto`. `src/index.css`: `@import "./styles/theme.css"; @import "./styles/bundle.css" layer(components);` `@source not "../lume-entrega"; @source not "../docs";` (senão o Tailwind gera classes a partir das telas de referência) e o mínimo da página (fundo `--bg`, `--font-sans`, sem margem). A partir daqui, `src/styles/` é a versão que vale; `lume-entrega/` não é mais editada. `index.html`: título "Habit Tracker", viewport com `viewport-fit=cover`, `color-scheme`, os dois `theme-color` e o script que aplica o tema antes da primeira pintura (de `lume-entrega/index-head.html`, com a chave `app-theme`). Sem manifest nem splash.
- [ ] **Step 6: Rodar** `npm test && npm run lint && npm run build`. Esperado: tudo verde.
- [ ] **Step 7: Commit** `feat: estilo do Lume, tema e testes de tela`

### Task 2: O que falta no domínio

**Files:**
- Create: `src/domain/format.ts`, `src/domain/format.test.ts`
- Modify: `src/domain/streak.ts`, `src/domain/habits.ts`, `src/domain/goals.ts`, `src/domain/agenda.ts`, `src/domain/tasks.ts` e os testes de cada um

**Interfaces:**
- Produces:

```ts
// streak.ts
export const MILESTONES = [7, 30, 100, 180, 365, 730] as const
// habits.ts
export function caveDay(habits: Habit[], today: CalendarDate): number        // 0 sem hábitos
export function monthTally(habit: Habit, done: DoneIndex, today: CalendarDate): { done: number; counted: number }
export function unmarkedOn(habits: Habit[], done: DoneIndex, date: CalendarDate): Habit[] // contam no dia e não foram feitos
// tasks.ts
export function nextMonday(today: CalendarDate): CalendarDate                 // sempre depois de hoje
// goals.ts
export function periodDays(layer: GoalLayer, period: string): { from: CalendarDate; to: CalendarDate }
export function shiftPeriod(layer: GoalLayer, period: string, by: number): string
export function periodsOverlap(aLayer: GoalLayer, aPeriod: string, bLayer: GoalLayer, bPeriod: string): boolean
export function carryCandidates(pending: Goal[], current: Goal[]): Goal[]     // tira as de mesmo título
export function carryOver(goal: Goal, newPeriod: string, newId: string, parent: Goal | null): Goal
// agenda.ts
export function shouldCopyWeek(weekStart: CalendarDate, today: CalendarDate, base: BaseBlock[], stored?: StoredWeek | null): boolean
export function weeksToOfferRedo(stored: StoredWeek[], today: CalendarDate): CalendarDate[]
export function canRepeatWeek(previous: WeekBlock[], current: WeekBlock[]): boolean
// format.ts
export function dayTitle(date): string            // 'Sexta, 18 de dezembro'
export function shortDay(date): string            // 'Segunda, 14'
export function weekRange(weekStart): string      // '14 a 20 de dezembro'
export function periodTitle(layer, period): string // semana: weekRange; mês: 'Dezembro' (com o ano se não for o atual, 3º parâmetro today); ano: '2026'
export function dueLabel(due, today): string      // 'Hoje', 'Amanhã', 'Desde quinta', 'Quarta', '22 de dezembro'
export function formatNumber(n: number): string   // vírgula, até 2 casas
export function parseNumber(text: string): number | null // aceita '7,5', '1.500' e '1.500,50'; recusa texto e negativo
export function formatMinutes(min: number): string // '45 min', '2 h', '1 h 30'
```

- [ ] **Step 1: Escrever os testes que falham.** Casos obrigatórios:

```ts
// streak: trocar o teste de 730 dias para milestoneToday: 730 e acrescentar 180
// habits
expect(caveDay([h('a', ['2026-12-01', null])], '2026-12-18')).toBe(18)
expect(caveDay([h('a', ['2026-12-01', '2026-12-05'])], '2026-12-18')).toBe(18) // não zera ao arquivar
expect(caveDay([], '2026-12-18')).toBe(0)
// criado em 10/12 sem marcar no dia, feito em 11 e 12, hoje (13) pendente
expect(monthTally(a, done, '2026-12-13')).toEqual({ done: 2, counted: 2 })
// tasks
expect(nextMonday('2026-12-21')).toBe('2026-12-28') // numa segunda, é a seguinte
expect(nextMonday('2026-12-20')).toBe('2026-12-21')
// goals
expect(periodDays('week', '2026-12-28')).toEqual({ from: '2026-12-28', to: '2027-01-03' })
expect(shiftPeriod('month', '2026-12', 1)).toBe('2027-01')
expect(shiftPeriod('week', '2026-12-28', 1)).toBe('2027-01-04')
expect(periodsOverlap('week', '2026-12-28', 'month', '2027-01')).toBe(true)
expect(periodsOverlap('week', '2026-12-28', 'year', '2027')).toBe(true)
expect(periodsOverlap('week', '2026-12-21', 'month', '2027-01')).toBe(false)
expect(carryOver(weekGoal, '2027-01-04', 'n', decemberGoal).parentId).toBeNull()
expect(carryOver(weekGoal, '2026-12-28', 'n', decemberGoal).parentId).toBe(decemberGoal.id)
expect(carryCandidates([ler, estudar], [{ ...ler, id: 'x' }])).toEqual([estudar])
// agenda
expect(shouldCopyWeek('2026-12-21', '2026-12-21', [], null)).toBe(false)     // rotina vazia
expect(shouldCopyWeek('2026-12-21', '2026-12-21', base, null)).toBe(true)
expect(shouldCopyWeek('2026-12-28', '2026-12-21', base, null)).toBe(false)   // futura
expect(weeksToOfferRedo([atualSemFeitos, futura], hoje)).toEqual(['2026-12-21', '2026-12-28'])
expect(weeksToOfferRedo([atualComFeito, passada], hoje)).toEqual([])
expect(canRepeatWeek([bloco], [{ ...bloco, done: true }])).toBe(false)
expect(canRepeatWeek([], [bloco])).toBe(false)
// format
expect(dayTitle('2026-12-18')).toBe('Sexta, 18 de dezembro')
expect(weekRange('2026-12-14')).toBe('14 a 20 de dezembro')
expect(weekRange('2026-12-28')).toBe('28 de dezembro a 3 de janeiro')
expect(dueLabel('2026-12-17', '2026-12-18')).toBe('Desde quinta')
expect(dueLabel('2026-12-03', '2026-12-18')).toBe('Desde 3 de dezembro')    // mais de 6 dias
expect(dueLabel('2026-12-20', '2026-12-18')).toBe('Domingo')                // ainda nesta semana
expect(dueLabel('2026-12-22', '2026-12-18')).toBe('22 de dezembro')
expect(parseNumber('7,5')).toBe(7.5)
expect(parseNumber('1.500')).toBe(1500)
expect(parseNumber('1.500,50')).toBe(1500.5)
expect(parseNumber('abc')).toBeNull()
expect(formatNumber(7.5)).toBe('7,5')
expect(formatMinutes(90)).toBe('1 h 30')
```

- [ ] **Step 2: Rodar** `npm test`. Esperado: só os casos novos falham.
- [ ] **Step 3: Implementar** as funções acima. `format.ts` usa listas fixas de nomes de dias e meses, sem `Intl`.
- [ ] **Step 4: Rodar** `npm test && npm run lint && npm run build`. Esperado: tudo verde.
- [ ] **Step 5: Commit** `feat: marcos, dia na caverna, períodos e textos de data`

### Task 3: Componentes de base

**Files:**
- Create em `src/ui/`: `Icon`, `Button`, `Card`, `Flame`, `ProgressBar`, `Fab`, `GlassTabBar`, `SideNav`, `ScreenHeader`, `PeriodNav`, `SegmentedControl`, `ChipGroup`, `TextField`, `CodeInput`, `IconPicker`, `ColorSwatches`, `Switch`, `Stepper`, `Calendar`, `DateField`, `ListRow`, `ListGroup`, `Sheet`, `ConfirmDialog`, `Toast`, `EmptyState`, `Skeleton`, `AmbientLight` (um arquivo `.tsx` cada)
- Test: `src/ui/ui.test.tsx`

**Interfaces:**
- Consumes: classes de `src/styles/bundle.css`; estrutura de `lume-entrega/referencia/bundle.js`.
- Produces: componentes nomeados com as props de `lume-entrega/referencia/index.d.ts`, com estas mudanças:
  - sem `forceState`, `forceIndex`, `inline` e `flameSize` (serviam às prévias);
  - `Icon` aceita os mesmos nomes do Lume e desenha com `lucide-react`; `HABIT_ICONS: IconName[]` exporta os 12 ícones de hábito da tela `HabitoCriar`; nome desconhecido desenha `habitos`;
  - `GlassTabBar` e `SideNav` usam `NavLink` do React Router, sem `onChange`;
  - `SegmentedControl`, `ChipGroup`: `options: { value: string; label: string }[]`;
  - `Sheet`: `{ title; subtitle?; open: boolean; onClose(): void; children; footer?: ReactNode }`;
  - `DateField`: `value: CalendarDate | null`, com atalhos Hoje, Amanhã, Semana que vem (`nextMonday`) e Escolher dia; tocar no atalho já escolhido tira o prazo.

- [ ] **Step 1: Escrever os testes que falham** (jsdom, por papel e nome acessível):

```tsx
it('Sheet prende o foco, fecha com Esc e devolve o foco a quem abriu')
it('ConfirmDialog abre com o foco em Cancelar e só confirma no botão')
it('ConfirmDialog com loading não deixa confirmar duas vezes')
it('CodeInput distribui um código colado "482 913" e chama onComplete("482913") uma vez')
it('CodeInput ignora letras')
it('Stepper não passa de min e max')                       // min 0: o botão "−" não gera negativo
it('DateField: "Semana que vem" em 2026-12-21 devolve 2026-12-28; tocar de novo devolve null')
it('TextField liga a mensagem de erro ao campo por aria-describedby e marca aria-invalid')
it('SegmentedControl muda com as setas do teclado')
it('Toast mostra Desfazer e chama onUndo')
it('Icon com nome desconhecido desenha o ícone padrão')
it('ListRow com título de 60 letras mantém a ação da direita no documento, com flex-shrink 0 no CSS')
```

- [ ] **Step 2: Rodar** `npm test`. Esperado: falha, componentes não existem.
- [ ] **Step 3: Implementar.** `Sheet` e `ConfirmDialog` usam Radix Dialog com as classes `lm-sheet*` e `lm-dialog*`. Conferir cada um com a tela que o usa em `lume-entrega/telas/`.
- [ ] **Step 4: Rodar** `npm test && npm run lint && npm run build`. Esperado: tudo verde.
- [ ] **Step 5: Commit** `feat: componentes de base do Lume`

### Task 4: Entrada, navegação e gravação otimista

**Files:**
- Create: `src/app/router.tsx`, `src/app/Shell.tsx`, `src/app/useToday.ts`, `src/app/useOptimistic.ts`, `src/app/ToastProvider.tsx`, `src/app/QueryBoundary.tsx`, `src/features/auth/LoginScreen.tsx`, `src/test/render.tsx`
- Modify: `src/App.tsx`, `src/main.tsx`; Delete: `src/auth/LoginScreen.tsx`
- Test: `src/app/useToday.test.tsx`, `src/app/useOptimistic.test.tsx`, `src/features/auth/LoginScreen.test.tsx`, `src/app/Shell.test.tsx`

**Telas:** `Entrar`, `EntrarCodigo`, `EntrarCodigoCurto`, `EntrarCodigoErrado`, `EntrarEmailInvalido`, `EntrarFalhaEnvio`, `Desktop` (navegação).

**Interfaces:**
- Produces:

```ts
export function useToday(): CalendarDate           // muda à meia-noite e quando o app volta a ficar visível
export function useNow(): Time                     // 'HH:MM', atualiza a cada minuto
export interface OptimisticSpec<V> {
  scope: string                                    // gravações do mesmo escopo saem em ordem
  mutate: (vars: V) => Promise<void>
  apply: (qc: QueryClient, vars: V) => void        // muda o cache na hora, sem mutar
  keys: QueryKey[]                                 // prefixos afetados
}
export function useOptimistic<V>(spec: OptimisticSpec<V>): { run(vars: V): void; runAsync(vars: V): Promise<void>; pending: boolean }
export function useToast(): { show(t: { message: string; icon?: IconName; onUndo?: () => void }): void } // 8 s
export function QueryBoundary(p: { queries: UseQueryResult[]; skeleton: ReactNode; children: ReactNode }): ReactNode
// test/render.tsx
export function renderApp(ui: ReactElement, o?: { route?: string; seed?: [QueryKey, unknown][] }): RenderResult
```

  - Rotas: `/` Hoje, `/tarefas`, `/habitos`, `/agenda`, `/agenda/rotina`, `/agenda/tipos`, `/metas`, `/ajustes`, `/comecar`; endereço desconhecido volta para `/`. Cada área começa com o `ScreenHeader` e um `EmptyState`, trocados nas próximas tarefas.
  - `main.tsx` mantém a limpeza do cache ao trocar de conta (`shouldClearCache`).

- [ ] **Step 1: Escrever os testes que falham**

```tsx
// useToday, com relógio falso
it('passa de 2026-12-21 para 2026-12-22 à meia-noite')
it('atualiza ao voltar a ficar visível depois de horas em segundo plano')
// useOptimistic
it('muda o cache antes de o banco responder')
it('desfaz a mudança e avisa "Não deu para salvar. Tente de novo." quando o banco recusa')
it('liga, desliga e liga: o banco recebe as três gravações nessa ordem e a tela termina ligada')
it('se a 1ª de duas falha, a tela mantém a 2ª e o cache é refeito uma vez, no fim')
// LoginScreen
it('e-mail inválido mostra "E-mail inválido." e não chama o banco')
it('depois de enviar, pede o código; 6 dígitos entram sozinhos')
it('código recusado mostra "Código errado ou vencido. Peça outro."')
it('"Usar outro e-mail" volta com o e-mail preenchido e o código vazio')
// Shell
it('mostra as cinco abas na ordem Hoje, Tarefas, Hábitos, Agenda, Metas e marca a atual com aria-current')
// QueryBoundary
it('só mostra o skeleton depois de 150 ms')
it('erro mostra "Não foi possível carregar." e Tentar de novo refaz a consulta')
```

- [ ] **Step 2: Rodar** `npm test`. Esperado: falha.
- [ ] **Step 3: Implementar.** `useOptimistic`: `useMutation` com `scope: { id }` e `mutationKey: [scope]`; `onMutate` cancela as consultas de `keys`, guarda uma cópia e aplica; `onError` só restaura a cópia se não houver outra gravação do escopo na fila; `onSettled` só invalida quando for a última do escopo. O `Shell` usa `GlassTabBar` até 1023 px e `SideNav` a partir de 1024 px, e respeita `env(safe-area-inset-*)`.
- [ ] **Step 4: Rodar** `npm test && npm run lint && npm run build`, e conferir login e abas no navegador em 390 px e 1280 px. Esperado: tudo verde e igual às telas.
- [ ] **Step 5: Commit** `feat: login do Lume, navegação e gravação otimista`

---

## Etapa B: Dia a dia

### Task 5: Hoje, com fogo e hábitos

**Files:**
- Create: `src/features/habits/useHabits.ts`, `src/features/habits/DaySheet.tsx`, `src/ui/HabitCheck.tsx`, `src/ui/HabitRow.tsx`, `src/ui/FireHeader.tsx`, `src/ui/MilestoneMoment.tsx`, `src/features/today/TodayScreen.tsx`, `src/features/today/fireView.ts`
- Test: `src/features/today/fireView.test.ts`, `src/features/today/TodayScreen.test.tsx`, `src/features/habits/DaySheet.test.tsx`

**Telas:** `Main`, `HojeAceso`, `HojeBrasa`, `HojeRecomeco`, `HojeMarco`, `HabitosDia`, `HabitosDiaTravado`.

**Interfaces:**
- Consumes: `computeStreak`, `caveDay`, `monthTally`, `unmarkedOn`, `canToggleHabit`, `useOptimistic`, `useToday`.
- Produces:

```ts
export function useHabits(): {
  queries: UseQueryResult[]; habits: HabitRecord[]; active: HabitRecord[]; archived: HabitRecord[]
  done: DoneIndex; streak: StreakResult; today: CalendarDate
}
export function useToggleHabit(): (habit: HabitRecord, date: CalendarDate, done: boolean) => void
export function fireView(s: StreakResult, today: CalendarDate, caveDay: number): { state: FireState; message: string }
export function DaySheet(p: { date: CalendarDate | null; onDateChange(d: CalendarDate): void; onClose(): void }): ReactNode
```

  - `useHabits` busca as marcações de `firstDay(habits)` até hoje; sem hábitos, não busca.
  - `useToggleHabit` não faz nada se `canToggleHabit` for falso.

- [ ] **Step 1: Escrever os testes que falham**

```ts
// fireView
pendente: 'Falta 1 para acender.'                 // e 'Faltam 2 para acender.'
aceso: 'Dia 47. Fogo aceso.'
ontem congelado, hoje pendente: estado 'brasa', 'Brasa. Hoje você reacende.'
ontem apagado, hoje pendente: estado 'apagado', 'De volta à caverna. Hoje o fogo recomeça.'
ontem congelado, hoje aceso: estado 'aceso'
marco: '30 dias. Marco alcançado.'
nenhum hábito na conta hoje: 'Hoje não conta para o fogo.'
```

```tsx
// TodayScreen
it('marcar o 4º de 5 hábitos acende o fogo na hora e a contagem vira 4 de 5')
it('mostra "Marcar ontem" com "3 hábitos ficaram sem marcar" e abre a folha de ontem; some quando não falta nada')
it('o marco aparece uma vez: desmarcar e marcar de novo no mesmo dia não repete')
it('sem hábitos ativos, mostra um convite para criar o primeiro, sem o cabeçalho do fogo')
// DaySheet
it('ontem é editável; anteontem aparece travado; hábito inexistente no dia fica neutro')
it('as setas passam de dia e a da direita para em hoje')
```

- [ ] **Step 2: Rodar** `npm test`. Esperado: falha.
- [ ] **Step 3: Implementar.** O marco guarda a marca `marco:<userId>:<dias>:<data>` com `setFlag`. As seções de rotina, tarefas e metas entram nas Tarefas 8, 10 e 11; até lá, não aparecem.
- [ ] **Step 4: Rodar** `npm test && npm run lint && npm run build` e comparar com as telas em 390 px. Esperado: tudo verde.
- [ ] **Step 5: Commit** `feat: tela Hoje com fogo e hábitos`

### Task 6: Aba Hábitos

**Files:**
- Create: `src/features/habits/HabitsScreen.tsx`, `HabitSheet.tsx`, `HabitOrder.tsx`, `useHabitActions.ts` (em `src/features/habits/`)
- Modify: `src/data/habits.ts`
- Test: `src/features/habits/HabitsScreen.test.tsx`, `src/features/habits/HabitOrder.test.tsx`, `src/data/habits.integration.test.ts`

**Telas:** `Habitos`, `HabitoCriar`, `HabitoEditar`, `HabitoEditarHoje`, `HabitoApagar`, `HabitosArquivados`, `HabitosOrdem`, `HabitosVazio`.

**Interfaces:**
- Produces:

```ts
// data/habits.ts
export function saveHabits(db: SupabaseClient, habits: HabitRecord[]): Promise<void> // um upsert só
// features/habits
export const HABIT_SUGGESTIONS: { name: string; icon: IconName; targetText: string | null }[] // Ler, Rezar, Treinar, Dieta limpa, Estudar um pouco
export function useHabitActions(): {
  create(v: { name: string; icon: IconName; targetText: string | null }[]): Promise<void>
  update(h: HabitRecord): void; archive(h: HabitRecord): void; unarchive(h: HabitRecord): void
  remove(h: HabitRecord): void; reorder(ids: string[]): void
}
```

- [ ] **Step 1: Escrever os testes que falham**

```tsx
it('criar com nome só de espaços mostra "Dê um nome ao hábito." e não grava')
it('o hábito novo entra no fim da ordem, começa hoje e tem color "accent"')
it('criado hoje: mostra Apagar e Arquivar; criado antes: só Arquivar')
it('apagar pede confirmação com o nome do hábito')
it('arquivar tira da lista ativa e põe em Arquivados; desarquivar volta a partir de hoje')
it('arquivar no próprio dia da criação ainda deixa desarquivar')
it('a linha mostra 14/17 no mês')
it('sem hábitos, as sugestões criam com um toque')
// HabitOrder
it('Descer em "Ler" troca com o seguinte; Subir no primeiro fica desativado')
it('Concluir grava todas as posições numa chamada só')
```

Integração: `saveHabits` grava a nova ordem e outro usuário não consegue alterá-la.

- [ ] **Step 2: Rodar** `npm test`. Esperado: falha.
- [ ] **Step 3: Implementar.** `HabitOrder`: arrastar pela alça com dnd-kit (toque e teclado), mais os botões "Subir" e "Descer" em cada linha.
- [ ] **Step 4: Rodar** `npm test && npm run test:integration && npm run lint && npm run build`. Esperado: tudo verde.
- [ ] **Step 5: Commit** `feat: criar, editar, ordenar e arquivar hábitos`

### Task 7: Grade do mês

**Files:**
- Create: `src/ui/HabitGrid.tsx`, `src/features/habits/MonthView.tsx`
- Modify: `src/features/habits/HabitsScreen.tsx`
- Test: `src/features/habits/MonthView.test.tsx`

**Telas:** `HabitosGrade`, `HabitosDia`, `HabitosDiaTravado`.

**Interfaces:**
- Consumes: `buildMonthGrid`, `DaySheet`, `useHabits`.
- Produces: `MonthView(): ReactNode`. Tradução dos estados: `done→f`, `missed→x`, `empty→e`, `neutral→n`; linha do dia `lit→aceso`, `frozen→brasa`, `out→apagado`, demais vazio.

- [ ] **Step 1: Escrever os testes que falham**

```tsx
it('tocar no dia 17 abre a folha do dia 17')
it('dias futuros não abrem a folha')
it('volta para novembro, que tem 30 colunas, e não passa do mês atual')
it('não volta antes do mês do primeiro hábito')
it('marcar ontem na folha atualiza a grade e o fogo')
it('sem nenhum hábito no mês, mostra "Nenhum hábito neste mês."')
it('cada dia tem nome acessível, como "Quinta, 17 de dezembro, 4 de 5 feitos, fogo aceso"')
```

- [ ] **Step 2: Rodar** `npm test`. Esperado: falha.
- [ ] **Step 3: Implementar.** 31 colunas cabem em 360 px sem rolagem lateral.
- [ ] **Step 4: Rodar** `npm test && npm run lint && npm run build`. Esperado: tudo verde.
- [ ] **Step 5: Commit** `feat: grade do mês`

### Task 8: Tarefas

**Files:**
- Create: `src/ui/TaskRow.tsx`, `src/features/tasks/useTasks.ts`, `TasksScreen.tsx`, `TaskSheet.tsx`, `UrgentTasks.tsx` (em `src/features/tasks/`)
- Modify: `src/features/today/TodayScreen.tsx`, `src/app/Shell.tsx`
- Test: `src/features/tasks/TasksScreen.test.tsx`

**Telas:** `Tarefas`, `TarefaAnotar`, `TarefaDia`, `TarefaEditar`, `TarefaApagar`, `TarefasDesfazer`, `TarefasVazio`, `Main` (seção Tarefas).

**Interfaces:**
- Consumes: `groupTasks`, `urgentTasks`, `dueLabel`, `DateField`, `useToast`.
- Produces: `useTasks(): { query; tasks: Task[]; add(title: string, due: CalendarDate | null): void; update(t: Task): void; complete(t: Task): void; reopen(t: Task): void; remove(t: Task): void }`; `UrgentTasks(): ReactNode`; o `Fab` "Anotar tarefa" do `Shell`, em Hoje e Tarefas, abre a `TaskSheet`.

- [ ] **Step 1: Escrever os testes que falham**

```tsx
it('grupos na ordem Ficaram para trás, Hoje, Amanhã, Esta semana, Mais tarde, Sem prazo, Concluídas; os vazios não aparecem')
it('tarefa atrasada mostra "Desde quinta" e nenhum elemento usa a classe de perigo')
it('concluir tira da lista e mostra o aviso; Desfazer traz de volta ao mesmo grupo')
it('a folha anota com Enter, limpa espaços e recusa título vazio')
it('Concluídas começa recolhido, com a quantidade')
it('apagar pede confirmação')
it('em Hoje, sem tarefa urgente, a seção não aparece')
```

- [ ] **Step 2: Rodar** `npm test`. Esperado: falha.
- [ ] **Step 3: Implementar.** Ao abrir a folha, o foco vai para o título.
- [ ] **Step 4: Rodar** `npm test && npm run lint && npm run build`. Esperado: tudo verde.
- [ ] **Step 5: Commit** `feat: aba Tarefas e tarefas urgentes em Hoje`

---

## Etapa C: Semana e metas

### Task 9: Tipos de bloco e rotina base

**Files:**
- Create em `src/features/agenda/`: `useRoutine.ts`, `BlockTypesScreen.tsx`, `BlockTypeSheet.tsx`, `BaseRoutineScreen.tsx`, `BlockSheet.tsx`, `RoutineChangedNotice.tsx`; `src/ui/AgendaBlock.tsx`
- Modify: spec, seção 6.4
- Test: `src/features/agenda/BaseRoutineScreen.test.tsx`, `src/features/agenda/BlockTypesScreen.test.tsx`

**Telas:** `RotinaBase`, `RotinaMudou`, `Tipos`, `TipoEditar`, `TipoEmUso`, `BlocoAdicionar`, `BlocoEditar`.

**Interfaces:**
- Consumes: `isValidBlockTime`, `weeksToOfferRedo`, `deleteWeek`, `BlockTypeInUseError`.
- Produces:

```ts
export const CATEGORY_COLORS = ['ardosia', 'musgo', 'areia', 'argila', 'nevoa', 'aco'] as const
export function categoryOf(color: string): CategoryColor   // valor desconhecido vira 'aco'
export interface BlockDraft { typeId: string; detail: string | null; day: Weekday; start: Time; end: Time }
export function BlockSheet(p: { open: boolean; title: string; initial: BlockDraft | null; onSubmit(d: BlockDraft): void; onRemove?: () => void; removeLabel?: string; onClose(): void }): ReactNode
export function useRoutine(): { queries; types: BlockType[]; base: BaseBlock[]; saveBase(b: BaseBlock): void; removeBase(id: string): void; saveType(t: BlockType): Promise<void>; removeType(id: string): Promise<void>; redoWeeks: CalendarDate[]; redoWeek(weekStart: CalendarDate): void }
```

- [ ] **Step 1: Escrever os testes que falham**

```tsx
it('fim antes do início mostra "O fim precisa ser depois do início." e não grava')
it('sem nenhum tipo, sugere Faculdade, Trabalho, Estudo e Treino e cria o escolhido ao salvar')
it('"Novo tipo" dentro da folha cria o tipo e já o deixa escolhido')
it('dia sem bloco mostra "Dia livre."')
it('apagar tipo em uso mostra a frase da tela TipoEmUso e mantém o tipo')
it('depois de mudar a rotina, o aviso lista as semanas de weeksToOfferRedo; sem nenhuma, não aparece')
it('Refazer pede confirmação e apaga a cópia só daquela semana')
```

- [ ] **Step 2: Rodar** `npm test`. Esperado: falha.
- [ ] **Step 3: Implementar.** Horários com `<input type="time">`. A cor nova sugerida é a primeira ainda não usada.
- [ ] **Step 4: Atualizar a spec, 6.4:** rotina base vazia não vira cópia; editar a rotina nunca muda a semana atual **sozinha**, mas o app oferece refazê-la enquanto nenhum bloco dela tiver sido feito.
- [ ] **Step 5: Rodar** `npm test && npm run lint && npm run build`. Esperado: tudo verde.
- [ ] **Step 6: Commit** `feat: rotina base e tipos de bloco`

### Task 10: Semana na Agenda e rotina em Hoje

**Files:**
- Create em `src/features/agenda/`: `useWeek.ts`, `AgendaScreen.tsx`, `DurationSheet.tsx`, `TodayRoutine.tsx`; `src/ui/WeekStrip.tsx`
- Modify: `src/data/agenda.ts`, `src/features/today/TodayScreen.tsx`
- Test: `src/features/agenda/AgendaScreen.test.tsx`, `src/data/agenda.integration.test.ts`

**Telas:** `Agenda`, `AgendaPassada`, `AgendaVazia`, `AgendaDuracao`, `BlocoAdicionar`, `BlocoEditar`, `Main` e `HojeVazio` (seção Rotina).

**Interfaces:**
- Consumes: `blocksForWeek`, `shouldCopyWeek`, `canEditWeek`, `canRepeatWeek`, `repeatWeek`, `setBlockDone`, `currentBlock`, `BlockSheet`, `useRoutine`, `useNow`.
- Produces:

```ts
// data/agenda.ts
export function ensureWeekCopy(db: SupabaseClient, weekStart: CalendarDate, base: BaseBlock[]): Promise<void>
  // se a semana já existe no banco, não faz nada; senão, saveWeekCopy(materializeWeek(...))
export function replaceWeek(db: SupabaseClient, weekStart: CalendarDate, blocks: WeekBlock[]): Promise<void>
  // grava os novos primeiro e só depois apaga os antigos
// features/agenda
export function useWeek(weekStart: CalendarDate): {
  queries; blocks: WeekBlock[]; editable: boolean; canRepeat: boolean
  toggle(b: WeekBlock): void; setMinutes(b: WeekBlock, minutes: number): void
  save(b: WeekBlock): void; remove(b: WeekBlock): void; repeatPrevious(): void
}
```

  - Toda gravação de bloco chama `ensureWeekCopy` antes. Abrir uma semana em que `shouldCopyWeek` é verdadeiro cria a cópia uma vez.

- [ ] **Step 1: Escrever os testes que falham**

```tsx
it('marcar um bloco de uma semana sem cópia cria a cópia inteira e depois grava o bloco, nessa ordem')
it('feito assume a duração planejada; o segundo toque abre o ajuste; desmarcar limpa a duração')
it('semana passada é só leitura, com "Semana encerrada. Só para leitura."')
it('semana futura pode ser editada, e editar cria a cópia')
it('mudar o dia de um bloco o leva para o outro dia da mesma semana')
it('"Repetir semana passada" some quando já há bloco feito e pede confirmação nos outros casos')
it('Hoje destaca o bloco de agora e muda o destaque quando o relógio passa do fim')
it('sem rotina base, a Agenda convida a montá-la; Hoje mostra "Sem blocos hoje. Monte sua rotina na Agenda."')
it('a semana de 28 de dezembro a 3 de janeiro abre e navega')
```

Integração (banco real):

```ts
it('ensureWeekCopy não traz de volta um bloco apagado por outro aparelho')
it('ensureWeekCopy chamado duas vezes não duplica blocos')
it('replaceWeek deixa só os blocos novos')
```

- [ ] **Step 2: Rodar** `npm test`. Esperado: falha.
- [ ] **Step 3: Implementar.** A semana mostra também as tarefas que vencem nela; as metas da semana entram na Tarefa 11.
- [ ] **Step 4: Rodar** `npm test && npm run test:integration && npm run lint && npm run build`. Esperado: tudo verde.
- [ ] **Step 5: Commit** `feat: semana na Agenda e rotina em Hoje`

### Task 11: Metas

**Files:**
- Create em `src/features/goals/`: `useGoals.ts`, `goalView.ts`, `GoalsScreen.tsx`, `GoalCard.tsx`, `GoalSheet.tsx`, `ProgressSheet.tsx`, `WeekGoalsSummary.tsx`
- Modify: `src/features/today/TodayScreen.tsx`, `src/features/agenda/AgendaScreen.tsx`
- Test: `src/features/goals/goalView.test.ts`, `src/features/goals/GoalsScreen.test.tsx`

**Telas:** `Metas`, `MetasMes`, `MetasAno`, `MetasVazioSemana`, `MetasVazioMes`, `MetasVazioAno`, `MetaCriarConcluir`, `MetaCriarNumero`, `MetaCriarAgenda`, `MetaAjuste`, `Main` e `HojeVazio` (seção Metas).

**Interfaces:**
- Consumes: `weeklyAutoProgress`, `isAutomatic`, `isGoalComplete`, `shiftPeriod`, `periodTitle`, `parseNumber`, `useWeek`.
- Produces:

```ts
export function useGoals(layer: GoalLayer, period: string): { queries; goals: Goal[]; auto: ReadonlyMap<string, AutoProgress>; save(g: Goal): void; remove(g: Goal): void }
export function goalView(goal: Goal, auto: AutoProgress | null, typeNames: ReadonlyMap<string, string>, periodEnded: boolean): {
  progress: { value: number; max: number | null; text: string } | null
  complete: boolean; notes: string[]
}
export function WeekGoalsSummary(p: { weekStart: CalendarDate }): ReactNode
```

- [ ] **Step 1: Escrever os testes que falham**

```ts
// goalView
'9 / 15 h' · notes: 'Planejado: 13 h (9 h feitas e 4 h por fazer)', 'O planejado não chega a 15 h.', 'Somado da agenda: Estudo, Faculdade'
modo vezes: '3 / 5 vezes'
sem alvo: progress.text '86 páginas', max null, nunca completa, sem aviso de falta
período encerrado e não concluída: notes inclui 'Não concluída'; concluída: 'Concluída'
```

```tsx
it('"Somar da agenda" só aparece com Semana e Número; trocar para Mês tira a opção e as ligações')
it('com "Somar da agenda", exige ao menos um tipo e um modo, Horas ou Vezes')
it('alvo "7,5" grava 7.5; alvo "abc" mostra "Use só números."')
it('meta automática não oferece ajuste manual')
it('atualizar progresso: +5 e Salvar grava a soma; o valor nunca fica negativo')
it('tocar no título abre a edição; Apagar meta pede confirmação')
it('sem metas, cada camada mostra a frase da sua tela vazia')
it('Hoje: sem metas na semana, "Nenhuma meta. Defina uma em Metas."; "Metas do mês" abre /metas já em Mês')
it('marcar um bloco de Estudo de 2 h em Hoje soma 2 h na meta na hora')
```

- [ ] **Step 2: Rodar** `npm test`. Esperado: falha.
- [ ] **Step 3: Implementar.** `/metas?camada=mes` abre a camada certa. O progresso automático usa os blocos da semana da própria meta, não os da semana atual.
- [ ] **Step 4: Rodar** `npm test && npm run lint && npm run build`. Esperado: tudo verde.
- [ ] **Step 5: Commit** `feat: metas de semana, mês e ano`

### Task 12: Ligações entre metas e pendentes

**Files:**
- Create em `src/features/goals/`: `useGoalLinks.ts`, `CarryOverCard.tsx`, `ChildGoals.tsx`
- Modify: `GoalSheet.tsx`, `GoalCard.tsx`, `GoalsScreen.tsx`
- Test: `src/features/goals/GoalLinks.test.tsx`

**Telas:** `Metas` (Trazer as pendentes), `MetasMes` e `MetasAno` (Ligadas a esta meta), `MetaCriarAgenda` (Meta-mãe).

**Interfaces:**
- Consumes: `canLinkTo`, `periodsOverlap`, `pendingGoals`, `carryCandidates`, `carryOver`, `childGoalsQuery`, `newId`.
- Produces: `useParentOptions(layer: GoalLayer, period: string): Goal[]`; `useCarryOver(layer: GoalLayer, period: string): { candidates: Goal[]; bring(): Promise<void> }`.

- [ ] **Step 1: Escrever os testes que falham**

```tsx
it('meta da semana de 28/12 pode ligar a metas de dezembro, janeiro, 2026 e 2027')
it('meta do ano não mostra Meta-mãe')
it('a meta-mãe lista as ligadas com "Em aberto", "Concluída" ou "28 / 40 h"')
it('"Trazer as 3 pendentes da semana passada" cria três metas zeradas e o cartão some; com uma, "Trazer a pendente…"')
it('meta automática que bateu o alvo na semana passada não aparece como pendente')
it('se uma das metas falhar, tentar de novo não duplica as que já vieram')
it('o cartão só aparece no período atual')
```

- [ ] **Step 2: Rodar** `npm test`. Esperado: falha.
- [ ] **Step 3: Implementar.** Textos do cartão: "da semana passada", "do mês passado", "do ano passado".
- [ ] **Step 4: Rodar** `npm test && npm run lint && npm run build`. Esperado: tudo verde.
- [ ] **Step 5: Commit** `feat: metas ligadas e pendentes do período anterior`

---

## Etapa D: Acabamento

### Task 13: Ajustes e primeiro uso

**Files:**
- Create: `src/features/settings/SettingsScreen.tsx`, `src/features/settings/useProfile.ts`, `src/features/onboarding/OnboardingScreen.tsx`
- Modify: `src/app/router.tsx`, `src/app/Shell.tsx`
- Test: `src/features/settings/SettingsScreen.test.tsx`, `src/features/onboarding/OnboardingScreen.test.tsx`

**Telas:** `Ajustes`, `AjustesSair`, `EntradaCaverna`, `PrimeiroHabitos`, `PrimeiroRotina`.

**Interfaces:**
- Consumes: `applyTheme`, `updateProfile`, `HABIT_SUGGESTIONS`, `useHabitActions`, `useRoutine`, `BlockSheet`, `readFlag`, `setFlag`, `signOut`.
- Produces: `useProfile(): { query; profile: Profile | undefined; setName(name: string): void; setTheme(t: Theme): void }`; marca `comecou:<userId>`.

- [ ] **Step 1: Escrever os testes que falham**

```tsx
it('trocar o tema muda a tela na hora e grava no perfil')
it('ao entrar em outro aparelho, vale o tema do perfil')
it('o nome é salvo ao sair do campo; vazio grava null')
it('sair pede confirmação com "Para voltar, entre de novo com seu e-mail ou com o Google."')
it('conta sem hábitos e sem a marca vai para /comecar; com hábitos, mesmo arquivados, vai para Hoje')
it('Começar → escolher Ler e Treinar → Continuar cria os dois de uma vez → Pular por agora → Hoje')
it('Continuar fica desativado sem nenhum hábito escolhido')
it('os hábitos criados no passo 1 não tiram a pessoa do passo 2')
```

- [ ] **Step 2: Rodar** `npm test`. Esperado: falha.
- [ ] **Step 3: Implementar.**
- [ ] **Step 4: Rodar** `npm test && npm run lint && npm run build`. Esperado: tudo verde.
- [ ] **Step 5: Commit** `feat: ajustes e primeiro uso`

### Task 14: Computador, modo claro e ponta a ponta

**Files:**
- Create: `playwright.config.ts`, `e2e/session.ts`, `e2e/app.spec.ts`
- Modify: `package.json` (`"test:e2e": "playwright test"`), `.gitignore` (`test-results`, `playwright-report`), telas que precisarem de ajuste, `README.md`, roteiro

**Telas:** `Desktop`, `TemaMainLight`, `TemaAgendaLight`, `TemaHabitosGradeLight`, `TemaHabitoCriarLight`, `TemaTarefasLight` e as versões `Dark`.

**Interfaces:**
- Consumes: `createTestUser` e `deleteTestUsers` de `src/data/integration-helpers.ts`.
- Produces: `openAs(page, user)` — põe a sessão do usuário de teste no `localStorage` da página antes de ela abrir.

- [ ] **Step 1: Escrever os testes de ponta a ponta** (viewport 390 × 844; um usuário de teste por teste, sempre apagado no fim):

```ts
test('primeiro uso: escolhe hábitos, marca um em Hoje, recarrega e ele continua marcado')
test('monta um bloco de Estudo na rotina, cria a meta de 2 h, marca o bloco e a meta mostra 2 / 2 h')
test('anota uma tarefa para hoje, conclui, desfaz e ela volta')
test('no tema claro e no escuro, nenhuma aba tem rolagem lateral em 360, 390 e 1280 px')
```

- [ ] **Step 2: Rodar.** `playwright.config.ts` lê o `.env.local` com `loadEnv` do Vite, como em `vitest.integration.config.ts`, e liga o `npm run dev` sozinho. Depois, `npx playwright install chromium` e `npm run test:e2e`. Corrigir o que falhar, pela causa (superpowers:systematic-debugging).
- [ ] **Step 3: Ajustar Hoje no computador** como na tela `Desktop` (duas colunas a partir de 1024 px).
- [ ] **Step 4: Comparar cada tela com a aprovada,** com capturas em 390 px no escuro e nas cinco telas do tema claro. Corrigir diferenças de texto, ordem, espaçamento e cor. Conferir também navegação só pelo teclado e "reduzir movimento".
- [ ] **Step 5: Atualizar** o README (situação, `npm run test:e2e`, "Como rodar" com `-- --host`) e o roteiro (plano 4 concluído e requisitos herdados para o plano 5).
- [ ] **Step 6: Rodar tudo:** `npm test && npm run test:integration && npm run test:e2e && npm run lint && npm run build`. Esperado: tudo verde, e nenhum usuário `teste-…@example.com` sobrando no banco.
- [ ] **Step 7: Commit** `feat: computador, modo claro e testes de ponta a ponta`
