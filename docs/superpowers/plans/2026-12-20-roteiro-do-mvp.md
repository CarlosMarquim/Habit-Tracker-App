# Roteiro de construção do MVP

**Spec:** `docs/superpowers/specs/2026-12-20-habit-tracker-mvp-design.md`

O MVP foi dividido em 5 planos. Cada um entrega algo que funciona e pode ser testado sozinho. Cada plano é escrito quando chega a vez dele, porque depende das decisões dos anteriores (nomes de funções, banco, visual).

| # | Plano | O que entrega | Depende de | Situação |
|---|---|---|---|---|
| 1 | **Fundação e regras** | Projeto criado e todas as regras do app (datas, hábitos, foguinho, grade do mês, agenda, metas, tarefas) em funções testadas, sem tela e sem banco | nada | ✅ construído e testado: `2026-12-20-plano-1-fundacao-e-regras.md` |
| 2 | **Banco e login** | Projeto no Supabase com as tabelas do modelo de dados (spec, seção 8), políticas RLS, login por código no e-mail e Google, SMTP próprio, backup semanal e a camada de dados com TanStack Query. Inclui: tipo de bloco em uso não pode ser apagado | 1 | ✅ escrito: `2026-12-20-plano-2-banco-e-login.md` |
| 3 | **Design system** | Cores, tipografia, componentes, animações e tom, a partir das referências do criador e da vibe "lock-in" (spec, seção 7). Sai de uma conversa própria, não de código | nada | a conversar |
| 4 | **Telas** | Hoje, Tarefas, Hábitos (com a grade), Agenda, Metas, navegação, Ajustes e primeiro uso | 1, 2 e 3 | a escrever |
| 5 | **Instalação, offline e amigos** | PWA instalável, fila offline, publicação na Vercel, testes no iPhone e a lista do que fazer antes de convidar amigos | 4 | a escrever |

Os planos 1, 2 e 3 são independentes: dá para começar a construção enquanto o criador junta as referências visuais. O design system só precisa estar pronto antes do plano 4 (telas).

**Método de execução escolhido pelo criador:** Subagent-driven (`superpowers:subagent-driven-development`). Ele vai ler cada plano antes de começar a execução.

## Requisitos herdados do plano 1 (para o plano 2 e o plano 4)

- Carregar os períodos de cada hábito ordenados por `start` (`canDeleteHabit`, `archiveHabit` e `unarchiveHabit` assumem isso).
- `createdAt` das tarefas sempre no mesmo formato ISO UTC (o Supabase devolve `+00:00`, o JS gera `Z`): normalizar ao carregar.
- Persistir o "modo automático" das metas (spec, seção 8).
- `blocksForWeek` e `needsOwnCopy` aceitam `null`. Os ids materializados `${base.id}@${date}` são texto: aceitar como chave ou remapear ao salvar a cópia.
- Não mutar arrays devolvidos (`blocksForWeek` devolve `stored.blocks`; `carryOver` compartilha `linkedTypeIds`), o que é importante com o cache do TanStack Query.
- Plano 4: usar `canToggleHabit` em todo toque de marcação; passar `autoDoneById` para `pendingGoals`; decidir se `carryOver` mantém `parentId` quando o novo período sai do período da meta-mãe.
