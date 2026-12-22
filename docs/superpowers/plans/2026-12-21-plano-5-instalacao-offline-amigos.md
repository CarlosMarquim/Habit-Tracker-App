# Plano 5: Instalação, offline e amigos — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Deixar o app instalável no celular, funcionando sem internet nas marcações (spec 6.11), publicado na Vercel e com tudo conferido para convidar amigos.

**Architecture:** O cache do TanStack Query passa a ser guardado no aparelho (`localStorage`), junto com as gravações que ainda não foram enviadas. Quatro gravações viram "ações offline", registradas por nome no `QueryClient`: elas ficam na fila sem internet e voltam a ser enviadas depois de fechar e abrir o app. Todas as outras gravações exigem internet e avisam com clareza. O `vite-plugin-pwa` gera o service worker que abre o app sem rede. Telas de instalação aparecem antes do login, no navegador do celular.

**Tech Stack:** o do plano 4, mais `@tanstack/react-query-persist-client`, `@tanstack/query-sync-storage-persister` e `vite-plugin-pwa`. Vercel para publicar.

**Spec:** `docs/superpowers/specs/2026-12-20-habit-tracker-mvp-design.md` (seções 6.9, 6.10, 6.11 e 10). Requisitos herdados: `docs/superpowers/plans/2026-12-20-roteiro-do-mvp.md` (todas as seções "para o plano 5").

**Referência visual:** `lume-entrega/telas/{Offline,OfflineExige,InstalarIphone,InstalarAndroid}.dc.html`, `lume-entrega/public/` (ícones, manifest e telas de abertura) e `lume-entrega/index-head.html` (o `<head>` com as telas de abertura do iPhone). A classe `lm-banner` (e `lm-banner--exige-internet`) já está em `src/styles/bundle.css`.

## Como o criador acompanha

Como no plano 4: o controlador liga `npm run dev -- --host` na worktree, com uma cópia do `.env.local`, e passa `http://<ip>:5173` para o iPhone. **Atenção:** o service worker e a instalação só funcionam em HTTPS. Pelo endereço `http://` do Wi-Fi, o iPhone mostra as telas novas, mas não instala nem abre sem rede. Isso só dá para testar no endereço da Vercel (Tarefa 10 em diante).

| Etapa | Tarefas | O que dá para ver |
|---|---|---|
| A. Sem internet | 1 a 6 | Modo avião: o app continua aberto, marca, anota e envia quando a rede volta |
| B. Sem duplicadas | 7 | Nada aparece duas vezes, mesmo com dois aparelhos ou internet ruim |
| C. Instalar e publicar | 8 a 10 | Ícone na tela de início, telas de instalação e o app no endereço da Vercel |
| D. Conferir no iPhone e para amigos | 11 a 13 | Testes de ponta a ponta sem internet, checklist no iPhone, backup ensaiado e lista para convidar amigos |

## Decisões deste plano

- **Fila offline = mutações pausadas do TanStack Query, guardadas no aparelho.** A spec já escolheu esse caminho (seção 5). Sem biblioteca de sincronização.
- **Só quatro ações vão para a fila** (spec 6.11):

  | Ação | Escopo |
  |---|---|
  | `habit.mark`: marcar e desmarcar um hábito | `done` |
  | `week.mark`: marcar um bloco e ajustar a duração | `agenda` |
  | `task.add`: anotar tarefa | `tasks` |
  | `task.complete`: concluir e desfazer | `tasks` |

  Todo o resto exige internet.
- **Sem internet, uma gravação que exige internet nem começa.** Ela mostra o aviso "Sem conexão. Para salvar isto, conecte-se à internet." e a folha fica aberta com o rascunho. Cada tela que só edita mostra a faixa `OfflineExige` com o texto da tabela da Tarefa 5.
- **"Sem internet" vem do `onlineManager` do TanStack** (eventos `online`/`offline` do navegador). Um Wi-Fi que conecta mas não tem internet (comum em sala de aula) não mostra a faixa. Mesmo assim, as ações offline continuam seguras: erro de rede é tentado de novo, sem limite, e a ação fica na fila.
- **Erro de rede** é um `TypeError` ou um erro do Supabase sem `code` cuja mensagem tem `Failed to fetch`, `Load failed` ou `NetworkError` (Tarefa 3, `isNetworkError`). Só ele é tentado de novo. Erro do banco desfaz como hoje.
- **Sessão vencida sem internet não manda para o login.** O token de acesso vence em 1 hora, e sem rede o `getSession()` devolve `null`. Nesse caso o app usa a sessão guardada no aparelho e mostra os dados guardados. Quando a rede volta, o supabase-js renova a sessão sozinho antes de cada envio.
- **Cache do aparelho por pessoa.** O `localStorage` guarda também o id de quem é o cache (`app-cache-owner`). Se a pessoa da sessão for outra, o cache e a fila são jogados fora antes de qualquer envio. Sair da conta apaga os dois.
- **Mudar o formato do cache:** a constante `CACHE_VERSION` (Tarefa 1) muda quando o formato dos dados guardados mudar. Mudar a versão descarta o cache e a fila do aparelho. Só se muda numa versão que precisa disso.
- **Duplicadas sem migração.** Em vez de uma regra no banco, as cópias passam a ter um id calculado a partir da origem (`stableId`, Tarefa 7). Dois aparelhos que trazem a mesma meta ou repetem a mesma semana gravam o mesmo id, e o banco fica com uma só.
- **Nome do app:** continua provisório. Manifest, título e telas de instalação usam a constante `APP_NAME = 'Habit Tracker'` (Tarefa 8), num lugar só, para o criador trocar depois.
- **Domínio de e-mail próprio** custa dinheiro e depende do nome do app. Ele fica na lista "antes de convidar amigos" (Tarefa 13) como decisão do criador, não como código.
- **Migração de arrumação (Tarefa 13, parte B):** opcional, e só com a autorização do criador na hora de aplicar.

## Global Constraints

- **Segredos:** nunca mostrar, copiar para o chat nem commitar valores do `.env.local`. O repositório é **público**. `SUPABASE_SECRET_KEY` e `SUPABASE_DB_URL` nunca aparecem em código do app nem ganham o prefixo `VITE_`. Na Vercel entram só `VITE_SUPABASE_URL` e `VITE_SUPABASE_PUBLISHABLE_KEY`.
- **Banco:** nenhuma migração nem mudança no projeto do Supabase sem a autorização do criador, pedida na hora.
- **Fora do worktree:** criar contas, publicar na Vercel, mudar URLs no painel do Supabase ou do Google e testar no iPhone são feitos **pelo criador**, guiado passo a passo. Nunca pedir que ele cole chaves no chat.
- **Textos** em português do Brasil, copiados das telas aprovadas quando existirem. Sem vermelho em falha ou falta de conexão.
- **Cores e medidas só por token.** Nenhum hexadecimal em `.tsx` (o manifest e o `index.html` podem ter).
- **Ids novos** só por `newId()` ou `stableId()`.
- **Não mutar** dados do cache. `apply` pode rodar mais de uma vez (regras de `useOptimistic`, plano 4).
- **Testes** numa pasta aberta com `C:\` maiúsculo. Cada tarefa termina com `npm test`, `npm run lint` e `npm run build` limpos e um commit. Tarefas que mexem em `src/data/` rodam também `npm run test:integration`. Nenhum usuário de teste fica no banco.
- **Regra do app mudou → spec atualizada** no mesmo commit (CLAUDE.md).

## Review Focus

1. **Marcar sem internet e fechar o app em menos de 1 segundo:** ao reabrir, a marca está lá e é enviada quando a rede volta (Tarefa 1: gravar no aparelho ao esconder a página).
2. **Abrir o app sem internet na manhã seguinte,** com o token vencido: entra direto nos dados guardados, nunca na tela de login (Tarefa 2).
3. **Primeira abertura da semana sem internet:** Hoje e Agenda mostram a rotina. Marcar um bloco funciona e, quando a rede volta, a cópia da semana é criada antes do bloco (Tarefas 3 e 4).
4. **Rede voltando:** nada marcado sem internet some da tela, nem por um instante. Marcar e desmarcar o mesmo hábito várias vezes sem rede termina no estado do último toque, na tela e no banco (Tarefas 3 e 4).
5. **Sair da conta com ações na fila e entrar com outra pessoa:** nada da anterior aparece, e nada dela é enviado com a conta nova (Tarefa 4).

## Estrutura de arquivos

```
src/
  offline/                 novo: tudo do modo sem internet
    persist.ts             persister, serializar Map/Set, dono do cache, CACHE_VERSION
    actions.ts             registro das 4 ações offline
    network.ts             isNetworkError, retry
    OfflineSync.tsx        enviar a fila ao abrir e quando a rede volta
    prefetch.ts            ler adiantado a semana que vem
    useOnline.ts           onlineManager → React
  auth/storedSession.ts    sessão guardada no aparelho
  features/install/        telas de instalação
  config/missingEnv.ts     aviso de variáveis faltando
public/                    ícones, telas de abertura (cópias de lume-entrega/public)
vercel.json
docs/
  publicar-na-vercel.md, testes-no-iphone.md, restaurar-backup.md, antes-de-convidar-amigos.md
```

---

## Etapa A: Sem internet

### Task 1: Dados guardados no aparelho

**Files:**
- Create: `src/offline/persist.ts`
- Modify: `src/data/queries.ts` (`createQueryClient`, `doneQuery`), `src/features/habits/useHabits.ts`, `src/main.tsx` (trocar `QueryClientProvider` por `PersistQueryClientProvider`), `package.json`
- Test: `src/offline/persist.test.ts`, `src/data/queries.test.ts`

**Interfaces:**
- Produces:
  - `CACHE_KEY = 'app-cache'`, `OWNER_KEY = 'app-cache-owner'`, `CACHE_VERSION = '1'`
  - `persister: Persister`, criado por `createSyncStoragePersister({ storage: window.localStorage, key: CACHE_KEY, serialize, deserialize, throttleTime: 500 })`
  - `serialize(client: PersistedClient): string` e `deserialize(text: string): PersistedClient`: guardam `Map` e `Set` (o `DoneIndex` é `Map<data, Set<id>>`). `deserialize` também põe `state.isPaused = true` em toda mutação restaurada, porque `resumePausedMutations` só envia as pausadas.
  - `persistOptions: Omit<PersistQueryClientOptions, 'queryClient'>`: `{ persister, maxAge: 7 dias, buster: CACHE_VERSION, dehydrateOptions: { shouldDehydrateMutation } }`
  - `shouldDehydrateMutation(m: Mutation): boolean`: verdadeiro quando `m.state.status === 'pending'` e `m.options.meta?.offline` é string. Só as ações offline entram no aparelho (a Tarefa 3 define o `meta.offline`).
  - `cacheOwner(): string | null`, `setCacheOwner(id: string): void`, `forgetDeviceCache(): void` (apaga `CACHE_KEY` e `OWNER_KEY`; nunca lança erro, como `src/lib/storage.ts`)
  - `flushOnHide(queryClient: QueryClient): () => void`: no `visibilitychange` para `hidden` e no `pagehide`, grava na hora (`persistQueryClientSave`) sem esperar o `throttleTime`. Devolve a função que desliga.
  - `createQueryClient()`: `gcTime` de 7 dias (precisa ser ≥ `maxAge`, senão a consulta some antes de ser guardada) e `refetchOnReconnect: false` (a Tarefa 4 relê depois de enviar a fila).
  - `doneQuery(db, from)`: a chave passa a ser `['done', from]`, e `listDone` lê de `from` em diante, sem fim. Assim a virada do dia não troca a chave e, sem internet, as marcações de ontem continuam na tela.

- [ ] **Step 1: Instalar** `@tanstack/react-query-persist-client` e `@tanstack/query-sync-storage-persister` na mesma versão do `@tanstack/react-query`.
- [ ] **Step 2: Escrever os testes que falham**

```ts
it('guarda e devolve Map e Set do índice de marcações', () => {
  const done = new Map([['2026-12-21', new Set(['h1', 'h2'])]])
  const back = deserialize(serialize(clientWith(['done', '2026-12-01'], done)))
  expect(dataOf(back, ['done', '2026-12-01'])).toEqual(done)
})
it('mutação restaurada volta pausada, para ser enviada', () => {
  const back = deserialize(serialize(clientWithMutation({ status: 'pending', isPaused: false })))
  expect(back.clientState.mutations[0].state.isPaused).toBe(true)
})
it('só ações offline pendentes vão para o aparelho', () => {
  expect(shouldDehydrateMutation(mutation({ status: 'pending', meta: { offline: 'habit.mark' } }))).toBe(true)
  expect(shouldDehydrateMutation(mutation({ status: 'pending', meta: {} }))).toBe(false)
  expect(shouldDehydrateMutation(mutation({ status: 'success', meta: { offline: 'habit.mark' } }))).toBe(false)
})
it('esconder a página grava na hora', () => { /* fake timers: mudar visibilityState para hidden → localStorage[CACHE_KEY] já tem o dado, antes de 500 ms */ })
it('forgetDeviceCache apaga o cache e o dono, mesmo sem localStorage', () => { /* ... */ })
// queries.test.ts
it('a chave das marcações não muda na virada do dia', () => {
  expect(doneQuery(db, '2026-12-01').queryKey).toEqual(['done', '2026-12-01'])
})
```

`clientWith`, `clientWithMutation` e `mutation` são ajudantes do próprio arquivo de teste que montam um `PersistedClient` mínimo.

- [ ] **Step 3: Rodar** `npx vitest run src/offline src/data/queries.test.ts`. Esperado: FAIL, porque o módulo `persist` não existe.
- [ ] **Step 4: Implementar.** Em `main.tsx`, `PersistQueryClientProvider` recebe `persistOptions`. O `onSuccess` dele fica para a Tarefa 4. `flushOnHide(queryClient)` é ligado ao lado de `watchAccount`. Trocar todo uso de `doneQuery(…, from, to)` e de `listDone(…, from, to)`, incluindo os testes de integração de `habits`.
- [ ] **Step 5: Rodar** `npm test`, `npm run test:integration`, `npm run lint` e `npm run build`. Esperado: tudo passa.
- [ ] **Step 6: Commit** `feat: dados do app guardados no aparelho`

### Task 2: Sessão e configuração sem tela branca

**Files:**
- Create: `src/auth/storedSession.ts`, `src/config/missingEnv.ts`, `src/config/MissingConfig.tsx`, `src/bootstrap.tsx` (o que hoje está em `main.tsx`)
- Modify: `src/auth/useSession.ts`, `src/main.tsx`, `src/App.tsx`
- Test: `src/auth/storedSession.test.ts`, `src/auth/useSession.test.tsx`, `src/config/missingEnv.test.ts`

**Interfaces:**
- Produces:
  - `authStorageKey(url: string): string`, que dá `sb-<projeto>-auth-token`, a mesma regra de `e2e/session.ts`. Trocar o `e2e/session.ts` para importar daqui.
  - `storedSession(): Session | null`: lê e valida (`access_token`, `refresh_token`, `user.id`) o que o supabase-js guardou, mesmo vencido. Nunca lança erro.
  - `useSession(): { session: Session | null; loading: boolean; offline: boolean; failed: boolean }`:
    - `getSession()` ok: como hoje.
    - Erro de rede (`isAuthRetryableFetchError` do supabase-js) com uma sessão guardada: `session = storedSession()` e `offline = true`. O app entra com os dados guardados.
    - Erro de rede sem sessão guardada: tela de login, como hoje.
    - Qualquer outro erro: `failed = true`.
  - `missingEnv(env: Record<string, string | undefined>): string[]`: os nomes que faltam entre `VITE_SUPABASE_URL` e `VITE_SUPABASE_PUBLISHABLE_KEY`.
  - `main.tsx` verifica `missingEnv(import.meta.env)` **antes** de importar qualquer coisa que importe `src/data/supabase.ts`. Com algo faltando, mostra `MissingConfig`. Se não faltar nada, `import('./bootstrap')` monta o app.

- [ ] **Step 1: Escrever os testes que falham**

```ts
it('sem internet e com o token vencido, continua na conta com a sessão guardada', async () => {
  localStorage.setItem(authStorageKey(URL), JSON.stringify(expiredSession('u1')))
  mockGetSession({ data: { session: null }, error: new AuthRetryableFetchError('Failed to fetch', 0) })
  const { result } = renderHook(useSession)
  await waitFor(() => expect(result.current.loading).toBe(false))
  expect(result.current.session?.user.id).toBe('u1')
  expect(result.current.offline).toBe(true)
})
it('sem sessão guardada, erro de rede leva ao login', async () => { /* session null, offline false */ })
it('outro erro mostra o aviso de falha', async () => { /* failed true */ })
it('aponta as variáveis que faltam', () => {
  expect(missingEnv({ VITE_SUPABASE_URL: 'x' })).toEqual(['VITE_SUPABASE_PUBLISHABLE_KEY'])
  expect(missingEnv({ VITE_SUPABASE_URL: 'x', VITE_SUPABASE_PUBLISHABLE_KEY: 'y' })).toEqual([])
})
```

- [ ] **Step 2: Rodar.** Esperado: FAIL.
- [ ] **Step 3: Implementar.**
  - Em `App.tsx`, `failed` mostra o `EmptyState` com o ícone `semrede`, o texto "Não foi possível abrir sua conta." e o botão "Tentar de novo", que lê a sessão outra vez. Esse é o aviso pendente do roteiro.
  - `MissingConfig` é texto simples com as classes do Lume: "O app está sem configuração. Faltam: VITE_SUPABASE_URL." Ele é para quem publica, não para quem usa.
- [ ] **Step 4: Rodar** `npm test`, `npm run lint` e `npm run build`. Esperado: passa.
- [ ] **Step 5: Commit** `feat: abrir sem internet com a sessão guardada e avisar se faltar configuração`

### Task 3: Fila de ações offline

**Files:**
- Create: `src/offline/actions.ts`, `src/offline/network.ts`
- Modify: `src/app/useOptimistic.ts`, `src/features/habits/useHabits.ts` (`useToggleHabit`), `src/features/agenda/useWeek.ts` (`toggle` e `setMinutes`), `src/features/tasks/useTasks.ts` (`add`, `complete` e `reopen`), `src/data/queries.ts` (`createQueryClient` registra as ações), `docs/superpowers/specs/…` (6.11: o Wi-Fi sem internet e a sessão guardada)
- Test: `src/offline/actions.test.ts`, `src/offline/network.test.ts`, `src/app/useOptimistic.test.tsx` (casos novos), e os testes dos hooks mudados

**Interfaces:**
- Produces:
  - `type OfflineAction = 'habit.mark' | 'week.mark' | 'task.add' | 'task.complete'`
  - `OFFLINE_ACTIONS: Record<OfflineAction, { scope: string; keys: QueryKey[]; mutate(vars): Promise<void> }>`:

    | Ação | `vars` | O que faz |
    |---|---|---|
    | `habit.mark` | `{ habitId, date, done }` | `setHabitDone` |
    | `week.mark` | `{ start, base, id, patch: { done, actualMinutes } }` (`base` é a rotina que estava na tela, para o `apply`) | `ensureWeekCopy` com a rotina lida do banco, depois `updateWeekBlock` |
    | `task.add` | `Task` | `saveTask` |
    | `task.complete` | `{ id, completedOn: CalendarDate \| null }` | `updateTask` só com `completedOn` |

    `vars` só tem dados que viram JSON, porque vão para o aparelho.
  - `registerOfflineActions(queryClient: QueryClient): void`: chama `setMutationDefaults([scope, action], { mutationFn, retry, retryDelay, onSettled, onError })` para cada ação. Os `onSettled` e `onError` dessas opções padrão só valem para as ações restauradas do aparelho, porque as feitas na hora usam os do `useOptimistic`, que têm precedência. `onSettled` relê `keys`. `onError` chama `notifyLostAction()`.
  - `notifyLostAction(): void` e `onLostAction(listener: () => void): () => void`: um emissor simples, no mesmo arquivo. A Tarefa 4 mostra o aviso.
  - `isNetworkError(error: unknown): boolean`, `retryOffline(failureCount: number, error: unknown): boolean` (verdadeiro só para erro de rede, sem limite) e `retryDelay(n) = min(1000 * 2 ** n, 30_000)`.
  - `class OfflineError extends Error` com a mensagem "Sem conexão. Para salvar isto, conecte-se à internet."
  - `useOptimistic` ganha `action?: OfflineAction`:
    - Com `action`, `scope`, `mutate` e `keys` vêm de `OFFLINE_ACTIONS` (não são passados), `mutationKey` é `[scope, action]`, `meta` é `{ background, offline: action }` e usa `retryOffline`.
    - Sem `action`, o comportamento muda em um ponto só: sem internet (`!onlineManager.isOnline()`), `run` e `runAsync` não chamam `mutate`. Se a gravação não for `background`, mostram o aviso do `OfflineError`. `runAsync` rejeita com `OfflineError`, então as folhas ficam abertas com o rascunho.
    - `pendingInScope` passa a contar por prefixo (`isMutating({ mutationKey: [scope] })`, sem `exact`).
    - O aviso geral de falha passa a usar `isNetworkError`: erro de rede mostra "Sem conexão. Tente de novo quando a internet voltar."; os outros continuam com "Não deu para salvar. Tente de novo."
  - `useWeek`: `toggle` e `setMinutes` usam um novo `useOptimistic({ action: 'week.mark', apply })`. As outras mudanças de bloco continuam em `change`, que exige internet. A cópia automática (`copy`, `background: true`) sem internet não faz nada e em silêncio. A Tarefa 4 garante que ela seja tentada quando a rede voltar.
  - `useTasks`: `add` usa `task.add`; `complete` e `reopen` usam `task.complete`. Editar e apagar exigem internet.

- [ ] **Step 1: Escrever os testes que falham** (com `onlineManager.setOnline(false)` antes e `true` no `afterEach`)

```ts
it('sem internet, a marca aparece na hora e só é enviada quando a rede volta', async () => {
  onlineManager.setOnline(false)
  const sent = vi.fn().mockResolvedValue(undefined)
  // OFFLINE_ACTIONS['habit.mark'].mutate trocado por `sent` no teste
  act(() => toggle(habit, today, true))
  expect(doneIn(cache, today)).toContain(habit.id)
  expect(sent).not.toHaveBeenCalled()
  act(() => onlineManager.setOnline(true))
  await waitFor(() => expect(sent).toHaveBeenCalledWith(expect.objectContaining({ habitId: habit.id, done: true })))
})
it('marcar e desmarcar três vezes sem rede envia na ordem e termina no último toque', async () => { /* sent.mock.calls.map(c => c[0].done) == [true, false, true] */ })
it('erro de rede é tentado de novo e não desfaz', async () => { /* 1ª chamada rejeita TypeError('Failed to fetch'), 2ª resolve; a marca nunca sai do cache */ })
it('erro do banco desfaz e avisa', async () => { /* rejeita { code: '42501' }; volta ao estado anterior; "Não deu para salvar" */ })
it('gravação que exige internet, sem rede, não começa e avisa', async () => {
  onlineManager.setOnline(false)
  await expect(runAsync(vars)).rejects.toBeInstanceOf(OfflineError)
  expect(mutate).not.toHaveBeenCalled()
  expect(screen.getByText('Sem conexão. Para salvar isto, conecte-se à internet.')).toBeVisible()
})
it('gravação de fundo sem rede não avisa', async () => { /* background: true → nenhum toast */ })
it('ação guardada no aparelho é enviada depois de reabrir', async () => {
  // dehydrate de um client com a mutação pausada → hydrate num client novo com registerOfflineActions
  await client2.resumePausedMutations()
  expect(sent).toHaveBeenCalledOnce()
})
it('bloco marcado sem rede numa semana sem cópia: a cópia vem antes da marca', async () => { /* ordem das chamadas: ensureWeekCopy, depois updateWeekBlock */ })
// network.test.ts
it.each([new TypeError('Failed to fetch'), { message: 'TypeError: Load failed', code: '' }, { message: 'NetworkError when attempting to fetch resource.', code: '' }])
  ('reconhece erro de rede %#', (e) => expect(isNetworkError(e)).toBe(true))
it('erro do banco não é de rede', () => expect(isNetworkError({ message: 'violates row-level security', code: '42501' })).toBe(false))
```

- [ ] **Step 2: Rodar.** Esperado: FAIL.
- [ ] **Step 3: Implementar.** `registerOfflineActions` é chamada dentro de `createQueryClient`, para valer também nos testes que criam um client.
- [ ] **Step 4: Rodar** `npm test`, `npm run lint` e `npm run build`. Esperado: passa. Os testes antigos de "Não deu para salvar" continuam valendo para erros do banco.
- [ ] **Step 5: Commit** `feat: marcar, anotar e concluir sem internet entram numa fila`

### Task 4: Enviar a fila e trocar de conta

**Files:**
- Create: `src/offline/OfflineSync.tsx`, `src/offline/prefetch.ts`
- Modify: `src/main.tsx` / `src/bootstrap.tsx` (`onSuccess` do `PersistQueryClientProvider`), `src/auth/watchAccount.ts`, `src/app/Shell.tsx` (monta `OfflineSync`), `src/features/agenda/useWeek.ts` (nova tentativa da cópia ao voltar a rede)
- Test: `src/offline/OfflineSync.test.tsx`, `src/offline/prefetch.test.ts`, `src/auth/watchAccount.test.ts`

**Interfaces:**
- Consumes: `persistOptions`, `cacheOwner`, `setCacheOwner` e `forgetDeviceCache` (Tarefa 1); `storedSession` (Tarefa 2); `registerOfflineActions` (Tarefa 3).
- Produces:
  - `restoreAndSend(queryClient, getUserId: () => Promise<string | null>): Promise<void>`: é o `onSuccess` do provider, e o app espera por ele antes de reler qualquer coisa (o provider segura as consultas enquanto restaura).
    1. Busca quem está na conta, por `getSession()` ou `storedSession()`.
    2. Se `cacheOwner()` existir e for outra pessoa: `queryClient.clear()` e `forgetDeviceCache()`, e para aqui.
    3. Grava `setCacheOwner(userId)`.
    4. Com internet: espera `resumePausedMutations()`, com limite de 5 s para não travar a abertura, e depois `invalidateQueries()`.
  - `OfflineSync`: assina o `onlineManager`. Quando a rede volta, espera `resumePausedMutations()` e então `invalidateQueries()`. Escuta `onLostAction` (Tarefa 3) e mostra: "Uma ação feita sem internet não pôde ser salva." (no plural: "N ações feitas sem internet não puderam ser salvas.")
  - `prefetchAhead(queryClient, today: CalendarDate): void`: com internet, lê adiantado `['week', próxima segunda]` e `['goals', 'week', próxima semana]`, para a segunda-feira abrir sem rede. É chamado pelo `OfflineSync` ao abrir e uma vez por dia.
  - `useWeek`: quando a rede volta, a cópia automática que não deu certo é tentada de novo uma vez. Para isso, o conjunto `tried` é esvaziado ao voltar a rede.
  - `watchAccount`: com `SIGNED_OUT` ou com troca de pessoa, além do que já faz, chama `forgetDeviceCache()`.

- [ ] **Step 1: Escrever os testes que falham**

```ts
it('reabrindo com a fila de outra pessoa: joga fora tudo e não envia nada', async () => {
  setCacheOwner('anterior'); hydrateWithPausedMark(qc)
  await restoreAndSend(qc, async () => 'nova')
  expect(sent).not.toHaveBeenCalled()
  expect(qc.getMutationCache().getAll()).toHaveLength(0)
  expect(localStorage.getItem(CACHE_KEY)).toBeNull()
})
it('reabrindo com internet: envia a fila antes de reler', async () => { /* ordem: sent, depois a releitura */ })
it('a abertura não espera mais de 5 s pela fila', async () => { /* sent nunca resolve; fake timers; resolve em 5 s */ })
it('a rede volta: envia e só depois relê, e a marca nunca some da tela', async () => {
  // offline: marca; online: o fetch do servidor (sem a marca) só pode acontecer depois de `sent`
})
it('ação restaurada que falha avisa uma vez', async () => { /* "Uma ação feita sem internet não pôde ser salva." */ })
it('lê adiantado a semana que vem', () => { /* prefetchQuery com ['week', '2026-12-28'] para today 2026-12-24 */ })
// watchAccount.test.ts
it('sair da conta apaga o cache e a fila do aparelho', () => { /* SIGNED_OUT → CACHE_KEY e OWNER_KEY nulos */ })
```

- [ ] **Step 2: Rodar.** Esperado: FAIL.
- [ ] **Step 3: Implementar.** O texto da confirmação de sair (`signOutText` em `SettingsScreen.tsx`) já conta as gravações pendentes, inclusive as restauradas do aparelho. Conferir que ele as conta, com um teste.
- [ ] **Step 4: Rodar** `npm test`, `npm run lint` e `npm run build`. Esperado: passa.
- [ ] **Step 5: Commit** `feat: fila enviada ao abrir e quando a rede volta; sair apaga o aparelho`

### Task 5: Avisos de sem conexão

**Files:**
- Create: `src/offline/useOnline.ts`, `src/ui/Banner.tsx`, `src/features/offline/OfflineBanner.tsx`, `src/features/offline/NeedsInternet.tsx`
- Modify: `src/app/Shell.tsx`, `src/app/QueryBoundary.tsx`, `src/app/queryState.ts`, as telas da tabela abaixo
- Test: `src/features/offline/OfflineBanner.test.tsx`, `src/app/QueryBoundary.test.tsx`, um teste por tela da tabela

**Interfaces:**
- Produces:
  - `useOnline(): boolean`: `useSyncExternalStore` sobre o `onlineManager`.
  - `Banner({ icon, children, needsInternet? })`: o `lm-banner`, igual a `Offline.dc.html`; com `needsInternet`, também `lm-banner--exige-internet`, igual a `OfflineExige.dc.html`.
  - `OfflineBanner`: no topo do conteúdo do Shell, só sem internet. O texto:
    - `<b>Sem conexão</b>` sozinho, sem ações na fila;
    - com uma: "Sem conexão · 1 ação esperando para enviar";
    - com mais: "Sem conexão · N ações esperando para enviar".

    N conta as mutações pendentes com `meta.offline`. Tem `role="status"`.
  - `NeedsInternet({ text })`: o `Banner` com `needsInternet`, mostrado só sem internet.
  - `queryState.ts`: `offlineQueries(queries)`, as consultas com `fetchStatus === 'paused'` e sem dado. `waitingQueries` deixa de contar essas. O `QueryBoundary`, quando há alguma, mostra o `EmptyState` com o ícone `semrede` e o texto "Sem conexão. Isto aparece quando a internet voltar." Assim a entrada do app não fica parada no esqueleto.

  | Tela | Texto do `NeedsInternet` |
  |---|---|
  | Hábitos (lista, ordem, folha) e primeiro uso | Para editar os hábitos, conecte-se à internet. |
  | Rotina base e Tipos de bloco | Para editar a rotina, conecte-se à internet. |
  | Agenda, semana | Sem internet, dá para marcar os blocos. Para editar a semana, conecte-se à internet. |
  | Metas | Para editar as metas, conecte-se à internet. |
  | Folha de editar tarefa | Para editar ou apagar a tarefa, conecte-se à internet. |

- [ ] **Step 1: Escrever os testes que falham**

```ts
it('sem internet, mostra quantas ações esperam', async () => {
  onlineManager.setOnline(false); queuePausedMarks(2)
  render(<OfflineBanner />)
  expect(screen.getByRole('status')).toHaveTextContent('Sem conexão · 2 ações esperando para enviar')
})
it('com internet, não mostra nada', () => { /* ... */ })
it('consulta pausada sem dado mostra o aviso, não o esqueleto', () => { /* ... */ })
it('rotina base sem internet explica', () => { /* 'Para editar a rotina, conecte-se à internet.' */ })
```

- [ ] **Step 2: Rodar.** Esperado: FAIL.
- [ ] **Step 3: Implementar.**
- [ ] **Step 4: Rodar** `npm test`, `npm run lint` e `npm run build`. Esperado: passa.
- [ ] **Step 5: Commit** `feat: avisos de sem conexão`

### Task 6: Testes de ponta a ponta sem internet

**Files:**
- Modify: `e2e/app.spec.ts` ou criar `e2e/offline.spec.ts`
- Test: o próprio arquivo

Spec 9 pede "marcar um hábito (inclusive offline), anotar uma tarefa offline". Este teste usa o servidor de desenvolvimento, sem service worker, então a página não é recarregada sem rede. A reabertura sem rede fica para a Tarefa 11.

- [ ] **Step 1: Escrever o teste** `sem internet, marca e anota; com a rede de volta, tudo chega ao banco`:
  1. Abrir Hoje com um hábito semeado.
  2. `context.setOffline(true)`.
  3. Marcar o hábito e anotar a tarefa "Ler capítulo 3".
  4. Esperar a faixa com "Sem conexão · 2 ações esperando para enviar".
  5. `context.setOffline(false)`.
  6. Esperar as duas gravações (`writeTo` de `habit_logs` e de `tasks`, como no plano 4).
  7. Conferir no banco, como o usuário, que as duas estão lá.
  8. Recarregar e ver o hábito marcado e a tarefa.
- [ ] **Step 2: Escrever o teste** `com a sessão vencida e sem rede, continua na conta`: o mesmo usuário com `expires_at` no passado em `localStorage`, `setOffline(true)` antes do `goto`. Esse caso precisa do service worker, então pode ficar `test.skip` com o motivo até a Tarefa 11, que o liga no projeto `pwa`.
- [ ] **Step 3: Rodar** `npm run test:e2e` três vezes. Esperado: passa nas três. Conferir que não sobrou usuário de teste.
- [ ] **Step 4: Commit** `test: ponta a ponta sem internet`

## Etapa B: Sem duplicadas

### Task 7: Ids estáveis

**Files:**
- Modify: `src/lib/id.ts`, `src/features/goals/handledGoals.ts` (e quem traz metas: `useGoals`/`CarryOverCard`), `src/domain/agenda.ts` (`repeatWeek`), `src/features/onboarding/useChoices.ts` e `HabitsStep.tsx`, `src/features/agenda/AgendaScreen.tsx` e `BaseRoutineScreen.tsx`, `src/features/onboarding/RoutineStep.tsx`, `docs/superpowers/plans/2026-12-20-roteiro-do-mvp.md` (tirar os 3 itens de duplicadas)
- Test: `src/lib/id.test.ts`, `src/domain/agenda.test.ts`, os testes das telas mudadas, e um teste de integração de metas

**Interfaces:**
- Produces: `stableId(...parts: string[]): string`. É um UUID formado a partir de um hash de 128 bits (cyrb128) de `parts.join('\u0000')`, no formato `xxxxxxxx-xxxx-8xxx-[89ab]xxx-xxxxxxxxxxxx` (versão 8, "própria"; o Postgres aceita). Não usa `crypto.subtle`, que não existe fora de HTTPS.
- Onde entra:
  - **Trazer meta pendente:** id `stableId('carry', origem.id, novoPeriodo)`. A gravação da cópia usa `upsert` com `ignoreDuplicates: true`, também nas ligações com tipos de bloco. Assim o segundo aparelho não zera o progresso que o primeiro já começou.
  - **Repetir semana passada:** cada bloco novo recebe `stableId('repeat', blocoAnterior.id, inicioDaSemana)`.
  - **Primeiros hábitos:** a sugestão escolhida recebe `stableId('habit', userId, nome.trim().toLowerCase())`. Hábito digitado continua com `newId()`.
  - **Bloco novo** (Agenda, rotina base e primeiro uso): o id já nasce quando a folha abre (`AgendaScreen.tsx:99`, `BaseRoutineScreen.tsx:46` e `RoutineStep.tsx:41`). Conferir com um teste que tentar de novo, depois de uma falha, usa o mesmo id, e que só uma nova abertura da folha gera outro.

- [ ] **Step 1: Escrever os testes que falham**

```ts
it('mesma entrada, mesmo id; formato de UUID', () => {
  expect(stableId('carry', 'g1', '2026-W52')).toBe(stableId('carry', 'g1', '2026-W52'))
  expect(stableId('carry', 'g1', '2026-W52')).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-8[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
})
it('entradas diferentes não colidem em 20 mil tentativas', () => { /* Set de stableId('x', String(i)) tem 20000 itens */ })
it('as partes não se misturam', () => expect(stableId('ab', 'c')).not.toBe(stableId('a', 'bc')))
it('repetir a mesma semana em dois aparelhos gera os mesmos ids', () => { /* repeatWeek duas vezes → ids iguais */ })
// integração (banco real): trazer a mesma meta duas vezes, a segunda depois de mudar o progresso
it('trazer a mesma meta em dois aparelhos deixa uma só e não zera o progresso', async () => { /* ... */ })
```

- [ ] **Step 2: Rodar.** Esperado: FAIL.
- [ ] **Step 3: Implementar.**
- [ ] **Step 4: Rodar** `npm test`, `npm run test:integration`, `npm run lint` e `npm run build`. Esperado: passa, sem usuário de teste sobrando.
- [ ] **Step 5: Commit** `fix: cópias com id estável para não duplicar entre aparelhos`

## Etapa C: Instalar e publicar

### Task 8: App instalável (PWA)

**Files:**
- Create: `public/icons/*` e `public/splash/*` (cópias de `lume-entrega/public/`), `src/config/app.ts`
- Modify: `vite.config.ts`, `index.html`, `package.json`, `tsconfig.app.json` (tipos `vite-plugin-pwa/client`), `.gitignore` (`dev-dist/`)
- Remove: `public/favicon.svg` antigo, se ele for diferente do ícone do Lume
- Test: `src/config/app.test.ts`, mais a conferência do build no Step 4

**Interfaces:**
- Produces:
  - `APP_NAME = 'Habit Tracker'` em `src/config/app.ts`. O `<title>` e o manifest usam o mesmo valor; o `vite.config.ts` importa daqui.
  - `vite-plugin-pwa`:
    - `registerType: 'autoUpdate'` e `injectRegister: 'auto'`;
    - `manifest` igual a `lume-entrega/public/manifest.webmanifest`, trocando `name`/`short_name` por `APP_NAME`;
    - `workbox: { navigateFallback: '/index.html', globPatterns: ['**/*.{js,css,html,svg,png,webmanifest}'] }`, **sem** `runtimeCaching`, porque os dados vêm do cache do TanStack e o Supabase nunca é guardado pelo service worker;
    - `devOptions.enabled: false`, para o servidor do iPhone continuar como hoje.
  - `index.html` ganha as linhas de `lume-entrega/index-head.html`, com duas trocas:
    - `apple-mobile-web-app-title` passa a usar `APP_NAME`;
    - a chave do tema fica `app-theme`, que é a que o app usa (`src/lib/theme.ts`), não `lume-theme`.

    O `<link rel="manifest">` é gerado pelo plugin: não duplicar.

- [ ] **Step 1: Instalar** `vite-plugin-pwa` (a v2 aceita o Vite 8).
- [ ] **Step 2: Escrever o teste que falha** `src/config/app.test.ts`: o título do `index.html` (lido com `fs`) é `APP_NAME`.
- [ ] **Step 3: Implementar.**
- [ ] **Step 4: Conferir o build.** Rodar `npm run build` e ver se `dist/` tem `sw.js`, `manifest.webmanifest` (com `name` = `APP_NAME` e os 4 ícones), `icons/` e `splash/` (20 imagens). Depois, `npm run preview` e abrir `http://localhost:4173` no Playwright do Chrome:
  - o service worker está ativo (`navigator.serviceWorker.controller` depois de recarregar);
  - com `setOffline(true)` e recarregando, a página abre.
- [ ] **Step 5: Rodar** `npm test` e `npm run lint`. Esperado: passa.
- [ ] **Step 6: Commit** `feat: app instalável, com ícones e telas de abertura`

### Task 9: Telas de instalação

**Files:**
- Create: `src/features/install/platform.ts`, `src/features/install/InstallGate.tsx`, `src/features/install/InstallIphone.tsx`, `src/features/install/InstallAndroid.tsx`, `src/features/install/installPrompt.ts`
- Modify: `src/App.tsx` (o `InstallGate` envolve o login), `src/bootstrap.tsx` (`listenInstallPrompt()` antes de montar), spec 6.9 (o Android sem o botão do navegador)
- Test: `src/features/install/platform.test.ts`, `src/features/install/InstallGate.test.tsx`

**Interfaces:**
- Produces:
  - `platform(nav = navigator, media = matchMedia): 'iphone' | 'android' | 'desktop'`:
    - iPhone: `/iPhone|iPad|iPod/` no `userAgent`, ou `platform === 'MacIntel'` com `maxTouchPoints > 1`;
    - Android: `/Android/`;
    - o resto é `desktop`.
  - `isInstalled(nav = navigator, media = matchMedia): boolean`: `(display-mode: standalone)` ou `navigator.standalone === true`.
  - `INSTALL_SKIPPED = 'app-install-skipped'` (flag em `src/lib/storage.ts`).
  - `listenInstallPrompt(): void` guarda o `beforeinstallprompt` (com `preventDefault`). `installPrompt(): BeforeInstallPromptEvent | null` devolve o evento guardado.
  - `InstallGate({ children })`: mostra a tela de instalação quando `platform` não é `desktop`, `!isInstalled()` e a flag não está marcada. Fora disso, mostra `children`. "Continuar no navegador" marca a flag.
  - `InstallIphone`: igual a `InstalarIphone.dc.html`, com o nome `APP_NAME`.
  - `InstallAndroid`: igual a `InstalarAndroid.dc.html`.
    - "Instalar" chama `prompt()` do evento guardado; se a pessoa aceitar, mostra os filhos.
    - Sem o evento (o navegador não ofereceu), troca o botão pelo texto: "No menu do navegador (⋮), toque em Instalar app."

- [ ] **Step 1: Escrever os testes que falham**

```ts
it.each([
  ['Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) …', 'MacIntel', 0, 'iphone'],
  ['Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) …', 'MacIntel', 5, 'iphone'], // iPad
  ['Mozilla/5.0 (Linux; Android 15; Pixel 9) …', 'Linux armv8l', 5, 'android'],
  ['Mozilla/5.0 (Windows NT 10.0; Win64; x64) …', 'Win32', 0, 'desktop'],
])('%s → %s', (ua, plat, touch, expected) => expect(platform(fakeNav(ua, plat, touch), noMedia)).toBe(expected))
it('instalado não mostra a tela de instalação', () => { /* ... */ })
it('Continuar no navegador lembra e vai ao login', async () => { /* ... */ })
it('Android sem o botão do navegador explica pelo menu', () => { /* ... */ })
it('no computador vai direto ao login', () => { /* ... */ })
```

- [ ] **Step 2: Rodar.** Esperado: FAIL.
- [ ] **Step 3: Implementar.**
- [ ] **Step 4: Rodar** `npm test`, `npm run lint` e `npm run build`. Esperado: passa. Os testes de ponta a ponta usam `Desktop Chrome`, então não passam pela tela. Conferir que continuam passando.
- [ ] **Step 5: Commit** `feat: telas de instalar no iPhone e no Android`

### Task 10: Publicar na Vercel

**Files:**
- Create: `vercel.json`, `docs/publicar-na-vercel.md`
- Modify: `README.md` (a seção "Publicar"), `docs/superpowers/plans/2026-12-20-roteiro-do-mvp.md`

**Interfaces:**
- Produces:
  - `vercel.json`:
    - `rewrites` de tudo para `/index.html`, porque o app usa rotas do React Router;
    - `headers` com `Cache-Control: no-cache` em `/sw.js`, `/index.html` e `/manifest.webmanifest`, e `public, max-age=31536000, immutable` em `/assets/(.*)`.
  - `docs/publicar-na-vercel.md`: os passos do criador, um por vez, com o que aparece na tela:
    1. Criar a conta na Vercel entrando com o GitHub e importar o repositório `Habit-Tracker-App`. O preset é Vite, o build é `npm run build` e a saída é `dist`.
    2. Em Environment Variables, pôr **só** `VITE_SUPABASE_URL` e `VITE_SUPABASE_PUBLISHABLE_KEY`, copiadas do `.env.local` dele, sem passar pelo chat.
    3. Publicar e anotar o endereço `https://<nome>.vercel.app`.
    4. No Supabase, em Authentication → URL Configuration:
       - Site URL = o endereço da Vercel;
       - em Redirect URLs, acrescentar `https://<nome>.vercel.app/**` e manter `http://localhost:5173/**`.
    5. Conferir que o e-mail do código chega e que entrar pelo código funciona no endereço novo.
    6. No computador, entrar pelo Google no endereço novo.

- [ ] **Step 1: Escrever** `vercel.json` e o guia.
- [ ] **Step 2: Conferir localmente.** Rodar `npm run build` e `npx vercel build --help`; a CLI não precisa de conta para validar o JSON. Se a validação precisar de conta, conferir o JSON contra a documentação da Vercel e anotar isso no relatório.
- [ ] **Step 3: Criador publica.** O controlador guia o criador pelo `docs/publicar-na-vercel.md` e espera ele confirmar cada passo. Não seguir para a Tarefa 11 sem o endereço funcionando com o login por código.
- [ ] **Step 4: Commit** `docs: publicar na Vercel` e atualizar o roteiro com o endereço público. O endereço não é segredo.

## Etapa D: Conferir no iPhone e para amigos

### Task 11: Sem internet de verdade e no iPhone

**Files:**
- Modify: `playwright.config.ts` (projeto `pwa`), `e2e/offline.spec.ts`
- Create: `docs/testes-no-iphone.md`
- Possível: `src/features/auth/LoginScreen.tsx` (Step 4)

**Interfaces:**
- Produces:
  - Um segundo projeto no Playwright, `pwa`, com `baseURL` `http://localhost:4173` e o seu próprio `webServer`: `npm run build && npm run preview -- --port 4173 --strictPort`. Os testes marcados `@pwa` rodam só nele.
  - `docs/testes-no-iphone.md`: a lista que o criador segue no iPhone, com o endereço da Vercel. Cada item tem o que fazer e o que deve acontecer.

- [ ] **Step 1: Escrever os testes `@pwa`**
  - `reabre sem internet com os dados e a fila`:
    1. Abrir com rede e esperar o service worker.
    2. Ficar sem rede e recarregar: os hábitos aparecem.
    3. Marcar um hábito, recarregar ainda sem rede: a marca continua lá.
    4. Voltar a rede: ela chega ao banco.
  - Ligar o teste da sessão vencida que ficou com `test.skip` na Tarefa 6.
- [ ] **Step 2: Rodar** `npm run test:e2e` três vezes. Esperado: passa nas três, sem usuário de teste sobrando.
- [ ] **Step 3: Criador testa no iPhone** pelo `docs/testes-no-iphone.md`:
  1. Abrir no Safari: aparece a tela de instalar. Instalar pela tela de início: o ícone aparece.
  2. Abrir o app instalado: a tela de abertura aparece no tema do aparelho. Repetir com o iPhone no tema claro e depois no escuro.
  3. Entrar pelo código do e-mail no app instalado.
  4. Entrar pelo Google no app instalado (spec 6.10).
  5. Modo avião: abrir o app, marcar um hábito, marcar um bloco, anotar e concluir uma tarefa. A faixa conta 4 ações.
  6. Fechar o app de vez, ainda no modo avião, e abrir de novo: tudo continua lá.
  7. Sair do modo avião com o app aberto: a faixa some e, no computador, as 4 coisas aparecem.
  8. Na manhã seguinte, abrir ainda no modo avião: entra direto, sem pedir login.
  9. O teclado não cobre a folha de anotar tarefa nem os campos de hora (pendência do plano 4).
- [ ] **Step 4: Se o Google não funcionar no app instalado** (comum no iPhone: a volta do Google abre no Safari, não no app), esconder o botão "Entrar com o Google" quando `platform() === 'iphone' && isInstalled()`. No lugar, mostrar o texto: "No app instalado no iPhone, entre com o código do e-mail." Fazer com teste antes e atualizar a spec 6.10 no mesmo commit. Se funcionar, anotar isso na spec.
- [ ] **Step 5: Corrigir o que falhar** nos itens 1 a 9 com `superpowers:systematic-debugging`, um commit por correção.
- [ ] **Step 6: Commit** `test: sem internet de verdade e checklist do iPhone`

### Task 12: Backup ensaiado

**Files:**
- Modify: `.github/workflows/backup.yml`
- Create: `docs/restaurar-backup.md`

- [ ] **Step 1: Atualizar** `actions/upload-artifact` para a versão mais nova que roda no Node 24. Conferir a versão em github.com/actions/upload-artifact/releases e fixar o número maior.
- [ ] **Step 2: Escrever** `docs/restaurar-backup.md`:
  1. Criar um segundo projeto gratuito no Supabase, só para o ensaio.
  2. Aplicar nele as migrações de `supabase/migrations` com `supabase db push --db-url "$URL_DO_ENSAIO"`. A variável fica no terminal dele, nunca no chat nem no repositório.
  3. Baixar o artefato mais recente do GitHub Actions e descriptografar com o Kleopatra (como no plano 2) ou com `gpg -d`.
  4. Rodar `psql "$URL_DO_ENSAIO" -f backup.sql`.
  5. Conferir que os hábitos, as marcações e as tarefas dele aparecem: no painel do projeto de ensaio, ou apontando um `.env.local` temporário para ele e entrando.
  6. Apagar o projeto de ensaio e o `backup.sql` descriptografado.
- [ ] **Step 3: Criador ensaia** com o controlador guiando. Os erros que aparecerem viram correções no guia ou no `backup.yml`. Por exemplo, o dump tem `--data-only` e inclui o schema `auth`, o que pode entrar em conflito com as linhas que um projeto novo já traz.
- [ ] **Step 4: Rodar o workflow à mão** (`workflow_dispatch`) e conferir que passa sem o aviso do Node 20.
- [ ] **Step 5: Commit** `chore: backup no Node 24 e guia de restauração ensaiado`

### Task 13: Antes de convidar amigos

**Files:**
- Create: `docs/antes-de-convidar-amigos.md`
- Modify: `README.md`, `docs/superpowers/plans/2026-12-20-roteiro-do-mvp.md` (plano 5 concluído), spec (status e próximos passos)
- Possível: `supabase/migrations/<data>_arrumacao.sql`, `src/data/habits.ts` (parte B)

**Parte A: a lista.** `docs/antes-de-convidar-amigos.md` tem, para cada item, por que importa, como fazer e quem faz:
- **E-mail do código:** o remetente @gmail.com tende a cair no spam de outras pessoas.
  - Decisão do criador: comprar um domínio (junto com o nome do app) e autenticá-lo no Brevo (SPF/DKIM/DMARC), ou aceitar o risco e avisar os amigos para olhar o spam.
  - Conferir o limite diário do plano gratuito do Brevo.
- **Cadastro aberto:** está aberto e sem divulgação (spec 6.10). Decidir se fica assim ou se só entra quem tiver o endereço.
- **Uso não comercial:** o plano gratuito da Vercel e o do Supabase valem para uso pessoal (spec 4 e 10).
- **O Supabase pausa** depois de 1 semana sem uso. Com amigos usando, não pausa; sem uso, o backup continua valendo.
- **Backup ensaiado** (Tarefa 12).
- **Privacidade:** dizer aos amigos, em uma frase, quem vê os dados (só a própria pessoa, pela regra RLS) e que o criador tem acesso técnico ao banco. A LGPD formal fica para antes de vender (spec 10).
- **Como os amigos entram:** o endereço da Vercel, instalar pela tela (iPhone ou Android) e entrar pelo código.
- **O que observar:** os critérios de sucesso (spec 11) e a lista de atritos.

**Parte B: migração de arrumação (opcional; pedir autorização ao criador antes de aplicar).** São os itens do roteiro:
- `start_time` e `end_time` obrigatórios nos blocos;
- índices em `user_id`;
- permissão de editar só as colunas certas do perfil;
- checagem de camada na ligação meta–tipo de bloco;
- tirar a coluna `habits.color`, e com ela o valor fixo `'accent'` gravado pelo app.

Passos:
- [ ] **Step 1:** Escrever a migração e os testes de integração que provam cada regra (por exemplo, gravar um bloco sem `start_time` é recusado).
- [ ] **Step 2:** **Perguntar ao criador** se pode aplicar, explicando o que muda. Só com o sim dele, rodar `npm run db:push`.
- [ ] **Step 3:** Rodar `npm run test:integration`. Esperado: passa, sem usuário de teste sobrando.
- [ ] **Step 4:** Se ele não autorizar, deixar os itens no roteiro e seguir.
- [ ] **Step 5: Commit** `docs: lista antes de convidar amigos; plano 5 concluído` e, se aplicada, `feat: migração de arrumação`.
