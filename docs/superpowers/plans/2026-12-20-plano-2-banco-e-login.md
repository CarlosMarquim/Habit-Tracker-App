# Plano 2: Banco e login — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.
>
> **Tarefas marcadas [Criador]** (1 e 10) não vão para subagentes: o controlador para, guia o criador passo a passo e só segue quando ele confirmar. São as duas únicas pausas do plano.

**Goal:** Pôr os dados do app num banco Supabase seguro (cada pessoa só vê o que é dela), com login por código no e-mail e pelo Google, backup semanal e uma camada de dados pronta para as telas do plano 4.

**Architecture:** O esquema do banco vive em migrações SQL (`supabase/migrations/`), aplicadas no projeto real pelo Supabase CLI. Cada tabela tem `user_id` e políticas RLS. Em `src/data/`, funções de repositório recebem o cliente do Supabase como parâmetro e convertem linhas do banco nos tipos de `src/domain/` (plano 1) por meio de mapeadores puros. Por cima delas, fábricas `queryOptions` do TanStack Query. Como não há Docker na máquina, os testes do banco rodam contra o projeto real, com dois usuários de teste criados e apagados a cada execução (`npm run test:integration`). Os testes rápidos (`npm test`) continuam sem rede.

**Tech Stack:** Supabase (Auth + Postgres 17 com RLS), `@supabase/supabase-js` v2, `@tanstack/react-query` v5, Supabase CLI (pacote npm `supabase`), Vitest, GitHub Actions (backup), Brevo (SMTP).

**Spec:** `docs/superpowers/specs/2026-12-20-habit-tracker-mvp-design.md` (seções 6.10, 6.11 e 8; regras de 6.1 a 6.6). Roteiro e requisitos herdados do plano 1: `docs/superpowers/plans/2026-12-20-roteiro-do-mvp.md`.

## Decisões deste plano

- **Testes do banco no projeto real**, não num banco local: o Supabase local exige Docker, que não está instalado. Os testes criam dois usuários (`teste-<aleatório>@example.com`), testam e apagam os dois; o `on delete cascade` apaga os dados deles.
- **Tipos das linhas escritos à mão** (`src/data/rows.ts`), sem gerar tipos pelo CLI (gerar exigiria token de acesso ou Docker). Os testes de integração pegam qualquer divergência.
- **Ids gerados no aparelho:** toda tabela aceita o id enviado pelo app (`uuid` com `default gen_random_uuid()`), o que o plano 5 precisa para criar tarefas offline. Exceção: `week_blocks.id` é `text`, para aceitar os ids materializados `${baseBlock.id}@${date}` do plano 1 sem remapear.
- **"Tipo de bloco em uso não pode ser apagado"** é garantido pelo banco (`on delete restrict` em toda referência a `block_types`) e traduzido em `BlockTypeInUseError` pelo repositório.
- **Desmarcar um hábito grava `done = false`** (upsert), em vez de apagar a linha. Assim, com "vale a última alteração" (6.11), marcar e desmarcar são a mesma operação.
- **Refazer uma semana** a partir da rotina base = apagar a cópia da semana (os blocos vão junto) e salvar uma cópia nova. Se a segunda parte falhar, a semana volta a mostrar a rotina base, que é o resultado pedido.
- **TanStack Query neste plano:** cliente, `QueryClientProvider` e fábricas de consulta. As mutações otimistas ficam para o plano 4 (telas), e a fila offline para o plano 5.
- **Login:** só uma tela mínima e sem estilo, para testar o fluxo. O visual vem no plano 4.
- **Backup:** GitHub Actions semanal com `pg_dump`, **criptografado** com senha (o repositório é público), guardado como artefato por 90 dias.
- **SMTP: Brevo** (300 e-mails por dia grátis e sem domínio próprio). O Resend grátis só envia para outras pessoas com domínio próprio.

## Global Constraints

- **Segredos:** `SUPABASE_SECRET_KEY` e `SUPABASE_DB_URL` nunca levam o prefixo `VITE_`, nunca aparecem em código do app (só em `scripts/`, `vitest.integration.config.ts` e `src/data/integration-helpers.ts`) e nunca são commitados. O repositório é **público**.
- Variáveis em `.env.local` (já ignorado pelo Git): `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`, `SUPABASE_DB_URL` (connection string do **Session pooler**, porta 5432). `.env.example` lista as quatro, vazias.
- Toda tabela de dados tem `user_id uuid not null default auth.uid() references auth.users on delete cascade`, RLS ativado e as quatro políticas do modelo da Task 2.
- Referências entre tabelas do mesmo usuário usam chave estrangeira composta (`(x_id, user_id)` → `(id, user_id)`), para ninguém apontar para um registro de outra pessoa.
- Datas de calendário em colunas `date` (chegam como `'YYYY-MM-DD'`); horários de bloco em `text` no formato `'HH:MM'`, com `check (start_time < end_time)`.
- Dependências novas permitidas: `@supabase/supabase-js`, `@tanstack/react-query` e `supabase` (CLI, só em dev). Nenhuma outra.
- Repositórios: `if (error) throw error`; nunca devolvem arrays compartilhados com o cache (sempre objetos novos vindos do mapeador).
- Requisitos herdados do plano 1: períodos de hábito ordenados por `start` ao carregar; `createdAt` das tarefas normalizado para ISO UTC com `Z`; modo automático das metas persistido; `null` (não `undefined`) para "semana sem cópia".
- Identificadores de código em inglês; textos de interface, descrições de teste e documentos em português do Brasil.
- `npm test` continua rodando sem rede e sem `.env.local`. Os testes de integração só rodam com `npm run test:integration`.

## Review Focus

1. **Isolamento:** o usuário B nunca lê, altera ou apaga dados de A, nem os referencia por id (por exemplo, marcar o hábito de A). Testes na Task 3.
2. **Tipo de bloco em uso:** não pode ser apagado se estiver na rotina base, numa semana ou ligado a uma meta, mas pode ser renomeado e recolorido. Testes nas Tasks 3 e 6.
3. **Dados chegando do banco num formato diferente do domínio:** `+00:00` em vez de `Z`, períodos fora de ordem, `numeric` e `null`. Testes na Task 4.
4. **Cópia da semana salva duas vezes** (dois aparelhos, ou um envio repetido): sem erro e sem duplicar blocos. Teste na Task 6.
5. **Marcar duas vezes, desmarcar e apagar:** marcar é idempotente, desmarcar não apaga o histórico de outro dia, e apagar um hábito leva os registros dele. Testes na Task 5.

---

## Estrutura de arquivos

```
supabase/
  config.toml                      gerado por `supabase init`
  migrations/
    <timestamp>_profiles.sql        Task 2
    <timestamp>_app_tables.sql      Task 3
scripts/
  db-push.mjs                      aplica as migrações no projeto real
vitest.integration.config.ts       testes que falam com o Supabase
.env.example
.github/workflows/backup.yml       Task 9
docs/backup.md                     como o backup funciona e como restaurar
src/data/
  supabase.ts                      cliente do app (singleton)
  integration-helpers.ts           usuários de teste (só para testes de integração)
  rows.ts                          tipos das linhas do banco
  records.ts                       tipos de dados que o domínio não tem (HabitRecord, BlockType, Profile)
  mappers.ts (+ .test.ts)          linha ↔ tipo do domínio
  profile.ts, habits.ts, agenda.ts, goals.ts, tasks.ts   repositórios (+ .integration.test.ts)
  queries.ts (+ .integration.test.ts)                    fábricas do TanStack Query
src/auth/
  auth.ts (+ .test.ts)             enviar e conferir o código, Google, sair
  useSession.ts                    sessão atual em React
  LoginScreen.tsx                  tela mínima de login
```

---

### Task 1 [Criador]: Criar o projeto no Supabase

O controlador guia; o criador faz no navegador.

- [ ] **Step 1:** Criar conta em supabase.com (pode entrar com o GitHub) e um projeto chamado `habit-tracker`, região **South America (São Paulo)**, com uma senha forte de banco guardada num gerenciador de senhas.
- [ ] **Step 2:** Em *Project Settings → API Keys*, copiar a URL do projeto, a **publishable key** e a **secret key**.
- [ ] **Step 3:** Em *Connect → Session pooler*, copiar a connection string e trocar `[YOUR-PASSWORD]` pela senha do banco.
- [ ] **Step 4:** O controlador cria e commita `.env.example` com as quatro variáveis vazias (Global Constraints). O criador copia para `.env.local` e cola os valores no VS Code (os segredos **não** passam pelo chat). O controlador confere com `git check-ignore .env.local` (deve imprimir o nome do arquivo) e checa só que as quatro variáveis estão preenchidas, sem ler os valores.
- [ ] **Step 5:** Em *Authentication → Sign In / Providers → Email*, deixar ligado "Enable Email provider" (o login por senha também fica ligado, porque os testes de integração o usam).

Expected: `.env.local` existe, está ignorado pelo Git, e o criador viu o painel do projeto.

---

### Task 2: Ferramentas de integração e tabela de perfis

**Files:**
- Create: `supabase/` (via `npx supabase init`), `supabase/migrations/<timestamp>_profiles.sql`, `scripts/db-push.mjs`, `vitest.integration.config.ts`, `src/data/integration-helpers.ts`, `src/data/profile.integration.test.ts`
- Modify: `package.json` (dependências e scripts), `vite.config.ts` (excluir `*.integration.test.ts` do `npm test`), `tsconfig.node.json` (incluir `vitest.integration.config.ts`)

**Interfaces:**
- Produces:

```ts
// src/data/integration-helpers.ts
export interface TestUser { id: string; email: string; db: SupabaseClient }
export function createTestUser(): Promise<TestUser>   // cria com a secret key (email_confirm: true), entra com senha e devolve um cliente logado
export function deleteTestUser(user: TestUser): Promise<void>
```

- Scripts: `"test:integration": "vitest run --config vitest.integration.config.ts"`, `"db:push": "node scripts/db-push.mjs"`.
- Modelo de RLS que toda tabela segue (copiar trocando o nome):

```sql
alter table public.<t> enable row level security;
create policy "<t>: ler as próprias"     on public.<t> for select to authenticated using ((select auth.uid()) = user_id);
create policy "<t>: criar as próprias"   on public.<t> for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "<t>: alterar as próprias" on public.<t> for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "<t>: apagar as próprias"  on public.<t> for delete to authenticated using ((select auth.uid()) = user_id);
```

- [ ] **Step 1: Instalar e configurar**

Run: `npm install @supabase/supabase-js` e `npm install -D supabase`, depois `npx supabase init` (responder "não" às perguntas sobre VS Code/Deno).
- `vitest.integration.config.ts`: `include: ['src/**/*.integration.test.ts']`, `env: loadEnv('development', process.cwd(), '')` (de `vite`), `testTimeout: 30000`, `fileParallelism: false`.
- `vite.config.ts`: `test.exclude` acrescenta `'src/**/*.integration.test.ts'` (mantendo os padrões do Vitest).
- `scripts/db-push.mjs`: lê `SUPABASE_DB_URL` com `loadEnv` e roda `npx supabase db push --db-url <url>` com `stdio: 'inherit'`; se a variável faltar, sai com a mensagem "Faltou SUPABASE_DB_URL no .env.local".

- [ ] **Step 2: Escrever o teste de integração dos perfis**

`src/data/profile.integration.test.ts` (dois usuários em `beforeAll`, apagados em `afterAll`):
- `'todo usuário novo ganha um perfil'`: `a.db.from('profiles').select('*')` devolve 1 linha com `id === a.id`, `theme === 'system'`.
- `'ninguém lê o perfil de outra pessoa'`: `b.db.from('profiles').select('*').eq('id', a.id)` devolve `[]`.
- `'ninguém altera o perfil de outra pessoa'`: `b.db.from('profiles').update({ name: 'x' }).eq('id', a.id)` e depois A lê o próprio nome: não é `'x'`.

- [ ] **Step 3: Rodar e ver falhar**

Run: `npm run test:integration`
Expected: FAIL (a tabela `profiles` não existe).

- [ ] **Step 4: Escrever a migração `profiles`**

- `profiles`: `id uuid primary key references auth.users on delete cascade`, `name text`, `theme text not null default 'system' check (theme in ('system','dark','light'))`, `created_at timestamptz not null default now()`.
- RLS: as políticas de `select` e `update` do modelo usam `id` no lugar de `user_id`; sem `insert` nem `delete` (quem cria é o gatilho; quem apaga é o cascade).
- Função `public.handle_new_user()` `security definer set search_path = ''`, gatilho `after insert on auth.users`, que insere `(new.id, coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name'))`.

- [ ] **Step 5: Aplicar e ver passar**

Run: `npm run db:push`, depois `npm run test:integration` → Expected: PASS (3 testes).
Run: `npm test` → Expected: os 62 testes do plano 1 passam sem rede.

- [ ] **Step 6: Commit**

```bash
git add supabase scripts vitest.integration.config.ts src/data package.json package-lock.json vite.config.ts tsconfig.node.json
git commit -m "feat(data): ferramentas do Supabase e tabela de perfis com RLS"
```

---

### Task 3: Tabelas do app, isolamento e tipo em uso

**Files:**
- Create: `supabase/migrations/<timestamp>_app_tables.sql`, `src/data/schema.integration.test.ts`

**Interfaces:**
- Consumes: `createTestUser`, `deleteTestUser` (Task 2).
- Produces: as tabelas abaixo. Todas têm `user_id` (Global Constraints), RLS com o modelo da Task 2 e `unique (id, user_id)` quando são referenciadas.

| Tabela | Colunas (além de `user_id`) | Regras |
|---|---|---|
| `habits` | `id uuid pk default gen_random_uuid()`, `name text not null`, `icon text not null`, `color text not null`, `target_text text`, `position int not null`, `periods jsonb not null default '[]'`, `created_at timestamptz not null default now()` | `check (jsonb_typeof(periods) = 'array')` |
| `habit_logs` | `habit_id uuid`, `date date`, `done boolean not null` | pk `(habit_id, date)`; FK `(habit_id, user_id)` → `habits` **on delete cascade** |
| `block_types` | `id uuid pk default …`, `name text not null`, `color text not null` | |
| `base_blocks` | `id uuid pk default …`, `weekday smallint not null check (weekday between 1 and 7)`, `start_time text`, `end_time text`, `type_id uuid not null`, `detail text` | horários `~ '^([01]\d\|2[0-3]):[0-5]\d$'` e `start_time < end_time`; FK `(type_id, user_id)` → `block_types` **on delete restrict** |
| `weeks` | `week_start date` | pk `(user_id, week_start)`; `check (extract(isodow from week_start) = 1)` |
| `week_blocks` | `id text pk`, `week_start date not null`, `date date not null`, `start_time`, `end_time`, `type_id uuid not null`, `detail text`, `done boolean not null default false`, `actual_minutes int`, `origin text not null check (origin in ('base','adhoc'))` | FK `(user_id, week_start)` → `weeks` **on delete cascade**; FK `(type_id, user_id)` → `block_types` **restrict**; `check (date between week_start and week_start + 6)`; mesmos checks de horário; `check (actual_minutes is null or actual_minutes >= 0)` |
| `goals` | `id uuid pk default …`, `layer text check in ('year','month','week')`, `period text not null`, `title text not null`, `kind text check in ('check','number')`, `target numeric`, `unit text`, `manual_progress numeric not null default 0`, `done boolean not null default false`, `parent_id uuid`, `auto_mode text check in ('hours','times')` | `period` no formato da camada (`'YYYY'`, `'YYYY-MM'` ou uma segunda-feira `'YYYY-MM-DD'`); `check (auto_mode is null or (layer = 'week' and kind = 'number'))`; FK `(parent_id, user_id)` → `goals` **on delete set null (parent_id)** |
| `goal_block_types` | `goal_id uuid`, `type_id uuid` | pk `(goal_id, type_id)`; FK `(goal_id, user_id)` → `goals` **cascade**; FK `(type_id, user_id)` → `block_types` **restrict** |
| `tasks` | `id uuid pk default …`, `title text not null`, `due date`, `created_at timestamptz not null default now()`, `completed_on date` | |

Mais a função `public.set_goal_block_types(p_goal_id uuid, p_type_ids uuid[]) returns void`, `security invoker`, que apaga as ligações da meta que não estão em `p_type_ids` e insere as que faltam, numa transação só.

- [ ] **Step 1: Escrever os testes**

`src/data/schema.integration.test.ts`, com os usuários A e B:
- `'cada pessoa só vê os próprios dados'`: A cria um registro em cada tabela; B faz `select` em cada uma e recebe `[]`.
- `'ninguém altera nem apaga dados de outra pessoa'`: B faz `update` e `delete` no hábito e na tarefa de A; A relê e os dois estão intactos.
- `'ninguém marca o hábito de outra pessoa'`: B faz `insert` em `habit_logs` com o `habit_id` de A → erro (`code` `'23503'` ou violação de RLS).
- `'tipo de bloco em uso não pode ser apagado'`: com o tipo usado num bloco da rotina base, o `delete` falha com `code === '23503'`; o mesmo vale para um tipo usado só num bloco da semana e para um ligado só a uma meta; renomear o tipo em uso funciona.
- `'apagar a meta-mãe solta as filhas'`: depois de apagar a mãe, a filha continua existindo com `parent_id === null`.
- `'a semana começa na segunda'`: `insert` em `weeks` com `'2026-12-22'` (terça) falha; com `'2026-12-21'` funciona.
- `'bloco fora da semana é recusado'`: `week_blocks` com `date` `'2026-12-28'` em `week_start` `'2026-12-21'` falha.
- `'set_goal_block_types troca as ligações'`: ligar `[t1, t2]` e depois `[t2]` deixa só `t2`.

- [ ] **Step 2: Rodar e ver falhar**

Run: `npm run test:integration -- src/data/schema.integration.test.ts`
Expected: FAIL (as tabelas não existem).

- [ ] **Step 3: Escrever a migração** com a tabela, as regras e o modelo de RLS acima.

- [ ] **Step 4: Aplicar e ver passar**

Run: `npm run db:push`, depois `npm run test:integration` → Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add supabase/migrations src/data/schema.integration.test.ts
git commit -m "feat(data): tabelas do app com RLS e regras de integridade"
```

---

### Task 4: Tipos das linhas e mapeadores

**Files:**
- Create: `src/data/rows.ts`, `src/data/records.ts`, `src/data/mappers.ts`, `src/data/mappers.test.ts`

**Interfaces:**
- Consumes: `Habit`, `DoneIndex` (`src/domain/habits.ts`); `BaseBlock`, `WeekBlock` (`src/domain/agenda.ts`); `Goal` (`src/domain/goals.ts`); `Task` (`src/domain/tasks.ts`).
- Produces:

```ts
// rows.ts — uma interface por tabela, com os nomes de coluna em snake_case:
// ProfileRow, HabitRow, HabitLogRow, BlockTypeRow, BaseBlockRow, WeekBlockRow, GoalRow, TaskRow
// (todas com user_id?: string, porque o banco preenche sozinho)

// records.ts
export type Theme = 'system' | 'dark' | 'light'
export interface Profile { id: string; name: string | null; theme: Theme }
export interface HabitRecord extends Habit { name: string; icon: string; color: string; targetText: string | null; position: number }
export interface BlockType { id: string; name: string; color: string }

// mappers.ts — um par por entidade
export function profileFromRow(row: ProfileRow): Profile
export function habitFromRow(row: HabitRow): HabitRecord
export function habitToRow(habit: HabitRecord): HabitRow
export function doneIndexFromRows(rows: HabitLogRow[]): DoneIndex
export function blockTypeFromRow(row: BlockTypeRow): BlockType
export function blockTypeToRow(type: BlockType): BlockTypeRow
export function baseBlockFromRow(row: BaseBlockRow): BaseBlock
export function baseBlockToRow(block: BaseBlock): BaseBlockRow
export function weekBlockFromRow(row: WeekBlockRow): WeekBlock
export function weekBlockToRow(block: WeekBlock): WeekBlockRow   // week_start = weekStart(block.date)
export function goalFromRow(row: GoalRow, linkedTypeIds: string[]): Goal
export function goalToRow(goal: Goal): GoalRow                    // sem linkedTypeIds (ficam em goal_block_types)
export function taskFromRow(row: TaskRow): Task
export function taskToRow(task: Task): TaskRow
```

- [ ] **Step 1: Escrever os testes** (`src/domain/` não muda)

- `'ordena os períodos do hábito pelo início'`: `periods` chegando como `[{start:'2026-12-10',end:null},{start:'2026-12-01',end:'2026-12-05'}]` sai com `'2026-12-01'` primeiro.
- `'normaliza a data de criação da tarefa para UTC com Z'`: `'2026-12-20T10:00:00.123456+00:00'` → `'2026-12-20T10:00:00.123Z'`; `'2026-12-20T07:00:00-03:00'` → `'2026-12-20T10:00:00.000Z'`.
- `'o índice de feitos ignora os desmarcados'`: linhas `done: true` e `done: false` no mesmo dia → o `Set` do dia só tem o feito; dia só com desmarcados não aparece no mapa.
- `'meta guarda o modo automático e copia os tipos ligados'`: `auto_mode: 'hours'` → `autoMode: 'hours'`; o array `linkedTypeIds` do resultado não é o mesmo objeto do argumento (`not.toBe`), mas tem o mesmo conteúdo.
- `'ida e volta não perde nada'`: para hábito, tipo, bloco base, bloco da semana, meta e tarefa, `toRow(fromRow(row))` é igual a `row` (com `created_at` já em formato `Z` no caso da tarefa).
- `'nulos continuam nulos'`: `target`, `unit`, `parent_id`, `due`, `completed_on`, `detail`, `actual_minutes` e `target_text` nulos chegam como `null`.

- [ ] **Step 2: Rodar e ver falhar** — `npm test -- src/data/mappers.test.ts` → FAIL (módulo não existe).
- [ ] **Step 3: Implementar** `rows.ts`, `records.ts` e `mappers.ts`. Datas `date` e textos passam direto; `numeric` chega como `number`.
- [ ] **Step 4: Rodar e ver passar** — `npm test` → PASS (sem rede).
- [ ] **Step 5: Commit** — `git commit -m "feat(data): tipos das linhas e mapeadores para o domínio"`

---

### Task 5: Repositórios de perfil e hábitos

**Files:**
- Create: `src/data/profile.ts`, `src/data/habits.ts`, `src/data/habits.integration.test.ts`
- Modify: `src/data/profile.integration.test.ts` (acrescentar os testes de `getProfile`/`updateProfile`)

**Interfaces:**
- Consumes: mapeadores (Task 4); `createTestUser` (Task 2).
- Produces (o primeiro parâmetro é sempre `db: SupabaseClient`):

```ts
// profile.ts
export function getProfile(db): Promise<Profile>
export function updateProfile(db, changes: { name?: string | null; theme?: Theme }): Promise<void>
// habits.ts
export function listHabits(db): Promise<HabitRecord[]>                 // ordenados por position
export function saveHabit(db, habit: HabitRecord): Promise<void>       // upsert por id
export function deleteHabit(db, id: string): Promise<void>
export function listDone(db, from: CalendarDate, to: CalendarDate): Promise<DoneIndex>   // inclusivo
export function setHabitDone(db, habitId: string, date: CalendarDate, done: boolean): Promise<void>   // upsert
```

- [ ] **Step 1: Escrever os testes**
- `'salva, lista na ordem e edita um hábito'`: dois hábitos com `position` 2 e 1 voltam na ordem 1, 2; salvar de novo com outro nome atualiza (continua 2 hábitos).
- `'arquivar e desarquivar ficam salvos'`: `saveHabit(db, archiveHabit(h, '2026-12-20'))` e relê → o período tem `end: '2026-12-20'`.
- `'marcar duas vezes é o mesmo que marcar uma'`: `setHabitDone(true)` duas vezes → `listDone` tem o hábito naquele dia, sem erro.
- `'desmarcar um dia não mexe nos outros'`: marca 19 e 20, desmarca 20 → `listDone('2026-12-19','2026-12-20')` tem só o 19.
- `'apagar o hábito leva os registros dele'`: depois de `deleteHabit`, `listDone` do período fica vazio.
- `'o perfil pode mudar de nome e tema'`: `updateProfile(db, { name: 'Carlos', theme: 'dark' })` e `getProfile` devolve os dois.
- [ ] **Step 2: Rodar e ver falhar** — `npm run test:integration` → FAIL.
- [ ] **Step 3: Implementar** com `.upsert(row)` e `.select('*')`; `listDone` filtra `gte/lte` em `date`.
- [ ] **Step 4: Rodar e ver passar** — `npm run test:integration` e `npm test` → PASS.
- [ ] **Step 5: Commit** — `git commit -m "feat(data): repositórios de perfil e hábitos"`

---

### Task 6: Repositório da agenda

**Files:**
- Create: `src/data/agenda.ts`, `src/data/agenda.integration.test.ts`

**Interfaces:**
- Consumes: `BaseBlock`, `WeekBlock`, `StoredWeek`, `materializeWeek` (`src/domain/agenda.ts`); mapeadores.
- Produces:

```ts
export class BlockTypeInUseError extends Error {}                         // message: 'Este tipo está em uso e não pode ser apagado.'
export function listBlockTypes(db): Promise<BlockType[]>                  // por nome
export function saveBlockType(db, type: BlockType): Promise<void>
export function deleteBlockType(db, id: string): Promise<void>            // lança BlockTypeInUseError no código '23503'
export function listBaseBlocks(db): Promise<BaseBlock[]>                  // por weekday e start
export function saveBaseBlock(db, block: BaseBlock): Promise<void>
export function deleteBaseBlock(db, id: string): Promise<void>
export function getStoredWeek(db, weekStart: CalendarDate): Promise<StoredWeek | null>   // blocos por date e start
export function listStoredWeeksFrom(db, fromWeekStart: CalendarDate): Promise<StoredWeek[]>   // weekStart >= from, crescente
export function saveWeekCopy(db, weekStart: CalendarDate, blocks: WeekBlock[]): Promise<void> // idempotente
export function saveWeekBlock(db, block: WeekBlock): Promise<void>       // garante a linha em weeks antes
export function deleteWeekBlock(db, id: string): Promise<void>
export function deleteWeek(db, weekStart: CalendarDate): Promise<void>   // os blocos vão junto
```

- [ ] **Step 1: Escrever os testes**
- `'tipo em uso não pode ser apagado'`: `deleteBlockType` de um tipo usado na rotina base rejeita com `BlockTypeInUseError`; o de um tipo livre funciona.
- `'a cópia da semana guarda os blocos da rotina base'`: `saveWeekCopy('2026-12-21', materializeWeek('2026-12-21', base))` e `getStoredWeek` devolve os mesmos blocos, com os ids `${base.id}@${date}`.
- `'salvar a mesma cópia duas vezes não duplica'`: a segunda chamada não lança erro e o número de blocos não muda.
- `'sem cópia, a semana é null'`: `getStoredWeek` de uma semana nunca salva → `null`.
- `'marcar um bloco salva a duração'`: `saveWeekBlock(setBlockDone(b, true))` e relê → `done: true`, `actualMinutes: 90`.
- `'refazer a semana troca os blocos'`: `deleteWeek` seguido de `saveWeekCopy` com outra rotina → só os blocos novos.
- `'lista as semanas planejadas a partir de uma data'`: com cópias em 21/12, 28/12 e 04/01, `listStoredWeeksFrom(db, '2026-12-28')` devolve 28/12 e 04/01, nessa ordem.
- [ ] **Step 2: Rodar e ver falhar** — `npm run test:integration -- src/data/agenda.integration.test.ts` → FAIL.
- [ ] **Step 3: Implementar.** `saveWeekCopy`: `upsert` em `weeks` com `ignoreDuplicates: true`, depois em `week_blocks` também com `ignoreDuplicates: true`.
- [ ] **Step 4: Rodar e ver passar** — `npm run test:integration` e `npm test` → PASS.
- [ ] **Step 5: Commit** — `git commit -m "feat(data): repositório da agenda"`

---

### Task 7: Repositórios de metas e tarefas

**Files:**
- Create: `src/data/goals.ts`, `src/data/tasks.ts`, `src/data/goals.integration.test.ts`, `src/data/tasks.integration.test.ts`

**Interfaces:**
- Consumes: `Goal`, `GoalLayer` (`src/domain/goals.ts`); `Task` (`src/domain/tasks.ts`); mapeadores.
- Produces:

```ts
// goals.ts
export function listGoals(db, layer: GoalLayer, period: string): Promise<Goal[]>   // com linkedTypeIds, por título
export function listChildGoals(db, parentId: string): Promise<Goal[]>
export function saveGoal(db, goal: Goal): Promise<void>       // upsert + rpc set_goal_block_types
export function deleteGoal(db, id: string): Promise<void>
// tasks.ts
export function listTasks(db): Promise<Task[]>
export function saveTask(db, task: Task): Promise<void>       // upsert; o id e o createdAt vêm do app
export function deleteTask(db, id: string): Promise<void>
```

- [ ] **Step 1: Escrever os testes**
- `'meta automática volta com o modo e os tipos'`: salva meta da semana `autoMode: 'hours'`, `linkedTypeIds: [t1, t2]` → `listGoals` devolve os dois tipos e o modo.
- `'trocar os tipos ligados substitui a lista'`: salva de novo com `[t2]` → só `t2`.
- `'a meta-mãe lista as filhas'`: meta do mês com duas metas da semana ligadas → `listChildGoals` devolve as duas.
- `'meta de número sem alvo é salva'`: `target: null`, `unit: null` → voltam `null`.
- `'tarefa criada no aparelho mantém o id e a hora'`: `saveTask` com id e `createdAt` `'2026-12-20T10:00:00.000Z'` → `listTasks` devolve os mesmos valores (formato `Z`).
- `'concluir e desfazer uma tarefa'`: `completedOn: '2026-12-20'` e depois `null` → os dois estados voltam do banco.
- [ ] **Step 2: Rodar e ver falhar** — FAIL.
- [ ] **Step 3: Implementar.** `listGoals` lê `goals` com `goal_block_types(type_id)` embutido (`select('*, goal_block_types(type_id)')`).
- [ ] **Step 4: Rodar e ver passar** — `npm run test:integration` e `npm test` → PASS.
- [ ] **Step 5: Commit** — `git commit -m "feat(data): repositórios de metas e tarefas"`

---

### Task 8: Cliente do app, TanStack Query e login

**Files:**
- Create: `src/data/supabase.ts`, `src/data/queries.ts`, `src/data/queries.integration.test.ts`, `src/auth/auth.ts`, `src/auth/auth.test.ts`, `src/auth/useSession.ts`, `src/auth/LoginScreen.tsx`
- Modify: `src/main.tsx` (`QueryClientProvider`), `src/App.tsx` (login ou "Entrou como …" com botão Sair), `package.json`

**Interfaces:**
- Consumes: todos os repositórios (Tasks 5 a 7).
- Produces:

```ts
// supabase.ts
export const supabase: SupabaseClient   // createClient(VITE_SUPABASE_URL, VITE_SUPABASE_PUBLISHABLE_KEY, { auth: { flowType: 'pkce' } })
// queries.ts — fábricas queryOptions; chaves exatas:
export function profileQuery(db)                       // ['profile']
export function habitsQuery(db)                        // ['habits']
export function doneQuery(db, from, to)                // ['done', from, to]
export function blockTypesQuery(db)                    // ['blockTypes']
export function baseBlocksQuery(db)                    // ['baseBlocks']
export function storedWeekQuery(db, weekStart)         // ['week', weekStart]
export function storedWeeksFromQuery(db, from)         // ['weeksFrom', from]
export function goalsQuery(db, layer, period)          // ['goals', layer, period]
export function childGoalsQuery(db, parentId)          // ['childGoals', parentId]
export function tasksQuery(db)                         // ['tasks']
export function createQueryClient(): QueryClient      // staleTime 30 s
// auth.ts
export function isValidEmail(email: string): boolean
export function normalizeCode(input: string): string | null   // tira espaços; null se não forem 6 dígitos
export function sendLoginCode(db, email: string): Promise<void>                 // signInWithOtp, shouldCreateUser: true
export function verifyLoginCode(db, email: string, code: string): Promise<void> // verifyOtp type 'email'
export function signInWithGoogle(db): Promise<void>                             // redirectTo: window.location.origin
export function signOut(db): Promise<void>
// useSession.ts
export function useSession(): { session: Session | null; loading: boolean }
```

- [ ] **Step 1: Escrever os testes**
- `src/auth/auth.test.ts` (sem rede): `isValidEmail('carlos@gmail.com')` verdadeiro, `'carlos@'` falso; `normalizeCode(' 123 456 ')` → `'123456'`, `'12345'` → `null`, `'12a456'` → `null`.
- `src/data/queries.integration.test.ts`: com um usuário de teste e `createQueryClient()`, `fetchQuery(habitsQuery(user.db))` devolve os hábitos salvos; `fetchQuery(storedWeekQuery(user.db, '2026-12-21'))` devolve `null` para semana sem cópia; as chaves das fábricas são exatamente as da lista acima.
- [ ] **Step 2: Rodar e ver falhar** — `npm test` e `npm run test:integration` → FAIL.
- [ ] **Step 3: Implementar.** `npm install @tanstack/react-query`. Textos da tela de login: título "Entrar", campo "Seu e-mail", botão "Enviar código", depois "Digite o código de 6 dígitos que chegou no seu e-mail", botão "Entrar", link "Usar outro e-mail", botão "Entrar com o Google", e os erros "E-mail inválido.", "O código tem 6 dígitos." e "Código errado ou vencido. Peça outro." Sem estilo além do necessário para ler.
- [ ] **Step 4: Rodar e ver passar** — `npm test`, `npm run test:integration` e `npm run build` → PASS.
- [ ] **Step 5: Commit** — `git commit -m "feat: cliente do Supabase, consultas do TanStack Query e tela mínima de login"`

---

### Task 9: Backup semanal

**Files:**
- Create: `.github/workflows/backup.yml`, `docs/backup.md`

- [ ] **Step 1: Escrever o workflow**
- Gatilhos: `schedule: cron '0 6 * * 0'` (domingo, 03:00 em Brasília) e `workflow_dispatch`.
- Passos: instalar `postgresql-client-17` (repositório PGDG); `pg_dump "$SUPABASE_DB_URL" --schema=public --schema=auth --no-owner --no-privileges --file backup.sql`; criptografar com `gpg --batch --symmetric --cipher-algo AES256 --passphrase "$BACKUP_PASSPHRASE"`; enviar só o `.gpg` com `actions/upload-artifact`, nome `backup-<data>`, `retention-days: 90`.
- Secrets: `SUPABASE_DB_URL` e `BACKUP_PASSPHRASE`. O arquivo `backup.sql` sem criptografia nunca é enviado.
- [ ] **Step 2: Escrever `docs/backup.md`** em linguagem simples: o que é salvo, onde fica, por quanto tempo; como baixar e descriptografar (`gpg --decrypt`); como restaurar num projeto novo (aplicar as migrações e depois o dump); que o GitHub desliga agendamentos depois de 60 dias sem commits num repositório público, e como religar; e que a senha do backup fica guardada fora do GitHub.
- [ ] **Step 3: Commit** (o workflow é testado de verdade na Task 10, Step 6, que o roda à mão e descriptografa o resultado) — `git commit -m "ci: backup semanal criptografado do banco"`

---

### Task 10 [Criador]: Configurar o login, o e-mail e o backup, e testar tudo

O controlador guia; o criador faz.

- [ ] **Step 1: Código no e-mail.** Em *Authentication → Emails → Templates*, nos modelos **Magic Link** e **Confirm signup**, trocar o link por: `Seu código para entrar: {{ .Token }}` (assunto: "Seu código de acesso"). Em *Sign In / Providers → Email*, conferir "Email OTP Length" = 6.
- [ ] **Step 2: Endereços.** Em *Authentication → URL Configuration*: Site URL `http://localhost:5173`; Redirect URLs `http://localhost:5173/**`. (O endereço da Vercel entra no plano 5.)
- [ ] **Step 3: Google.** No Google Cloud Console: criar um projeto, a tela de consentimento (tipo Externo, nome "Habit Tracker") e um "ID do cliente OAuth" do tipo Aplicativo da Web, com a URI de redirecionamento `https://<ref>.supabase.co/auth/v1/callback`. Colar o Client ID e o Client Secret em *Sign In / Providers → Google* no Supabase.
- [ ] **Step 4: SMTP (Brevo).** Criar conta no Brevo, verificar o e-mail remetente e gerar uma chave SMTP. Em *Authentication → Emails → SMTP Settings*: host `smtp-relay.brevo.com`, porta `587`, usuário e senha do Brevo, remetente verificado, nome "Habit Tracker".
- [ ] **Step 5: Testar o login.** `npm run dev`, entrar pelo código no e-mail (o código chega em segundos, pelo Brevo, e não cai no spam; se cair, anotar) e depois pelo Google. Nos dois casos aparece "Entrou como …", e "Sair" volta para a tela de login.
- [ ] **Step 6: Backup.** No GitHub, em *Settings → Secrets and variables → Actions*, criar `SUPABASE_DB_URL` e `BACKUP_PASSPHRASE` (uma senha nova, guardada no gerenciador). Rodar o workflow à mão (*Actions → Backup → Run workflow*), baixar o artefato e descriptografar com `gpg --decrypt`: o arquivo tem as linhas `COPY` das tabelas do app (o backup guarda só os dados).
- [ ] **Step 7: Documentar e fechar.** O controlador atualiza o README ("Como rodar": `.env.local`, `npm run test:integration`, `npm run db:push`) e marca o plano 2 como construído no roteiro, ajustando a linha do plano 4 ("mutações otimistas") e a do plano 5 (Site URL da Vercel, e login do Google dentro do app instalado no iPhone).

Commit: `git commit -m "docs: como rodar com o Supabase e plano 2 concluído"`
