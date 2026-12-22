# Roteiro de construção do MVP

**Spec:** `docs/superpowers/specs/2026-12-20-habit-tracker-mvp-design.md`

O MVP foi dividido em 5 planos. Cada um entrega algo que funciona e pode ser testado sozinho. Cada plano é escrito quando chega a vez dele, porque depende das decisões dos anteriores (nomes de funções, banco, visual).

| # | Plano | O que entrega | Depende de | Situação |
|---|---|---|---|---|
| 1 | **Fundação e regras** | Projeto criado e todas as regras do app (datas, hábitos, foguinho, grade do mês, agenda, metas, tarefas) em funções testadas, sem tela e sem banco | nada | ✅ construído e testado: `2026-12-20-plano-1-fundacao-e-regras.md` |
| 2 | **Banco e login** | Projeto no Supabase com as tabelas do modelo de dados (spec, seção 8), políticas RLS, login por código no e-mail e Google, SMTP próprio, backup semanal e a camada de dados com TanStack Query. Inclui: tipo de bloco em uso não pode ser apagado | 1 | ✅ construído e testado: `2026-12-20-plano-2-banco-e-login.md` |
| 3 | **Design system** | Cores, tipografia, componentes, animações e tom, a partir das referências do criador e da vibe "lock-in" (spec, seção 7). Sai de uma conversa própria, não de código | nada | ✅ aprovado em 2026-12-21: pasta `lume-entrega/` e spec, seção 7 |
| 4 | **Telas** | Hoje, Tarefas, Hábitos (com a grade), Agenda, Metas, navegação, Ajustes e primeiro uso | 1, 2 e 3 | ✅ construído e testado em 2026-12-21: `2026-12-21-plano-4-telas.md`. Inclui mutações otimistas (a marcação aparece na hora, antes de o banco responder), temas claro e escuro, versão de computador e testes de ponta a ponta (`npm run test:e2e`) |
| 5 | **Instalação, offline e amigos** | PWA instalável, fila offline, publicação na Vercel, testes no iPhone e a lista do que fazer antes de convidar amigos | 4 | escrito em 2026-12-21: `2026-12-21-plano-5-instalacao-offline-amigos.md` (13 tarefas); falta o criador ler e aprovar Publicado em https://habit-tracker-app-nu-coral.vercel.app (login por código e Google funcionando) |

Os planos 1, 2 e 3 são independentes: dá para começar a construção enquanto o criador junta as referências visuais. O design system só precisa estar pronto antes do plano 4 (telas).

**Método de execução escolhido pelo criador:** Subagent-driven (`superpowers:subagent-driven-development`). Ele vai ler cada plano antes de começar a execução.

## Requisitos herdados do plano 1 (para o plano 2 e o plano 4)

- Carregar os períodos de cada hábito ordenados por `start` (`canDeleteHabit`, `archiveHabit` e `unarchiveHabit` assumem isso).
- `createdAt` das tarefas sempre no mesmo formato ISO UTC (o Supabase devolve `+00:00`, o JS gera `Z`): normalizar ao carregar.
- Persistir o "modo automático" das metas (spec, seção 8).
- `blocksForWeek` e `needsOwnCopy` aceitam `null`. Os ids materializados `${base.id}@${date}` são texto: aceitar como chave ou remapear ao salvar a cópia.
- Não mutar arrays devolvidos (`blocksForWeek` devolve `stored.blocks`; `carryOver` compartilha `linkedTypeIds`), o que é importante com o cache do TanStack Query.
- Plano 4: usar `canToggleHabit` em todo toque de marcação; passar `autoDoneById` para `pendingGoals`; decidir se `carryOver` mantém `parentId` quando o novo período sai do período da meta-mãe.

## Requisitos herdados do plano 3 (para os planos 4 e 5)

- Copiar `theme.css` e `bundle.css` para `src/styles/` e escrever os componentes em `.tsx`; `referencia/bundle.js` é só consulta. Trocar os ícones provisórios por Lucide.
- Não levar `fireNeed` e `fireMissing` para o app: o foguinho já está em `src/domain/streak.ts`.
- Acrescentar os marcos de 180 e 730 dias em `MILESTONES` (`src/domain/streak.ts`); um teste atual espera que 730 não seja marco.
- Criar no domínio o contador "Dia N na caverna" (spec, 6.2, regra 12).
- O tema "automático" é `system` no banco e `auto` em `theme.ts`: usar um nome só. Trocar também a chave `lume-theme`, já que o nome é provisório.
- Hábito sem cor: a coluna `color` de hábitos é obrigatória no banco. Gravar um valor fixo até a próxima migração, que remove a coluna.
- Os tipos de bloco guardam a cor pelo nome (`ardosia`, `musgo`…), não em hexadecimal, porque ela muda conforme o tema.
- Reordenar hábitos também por "Subir" e "Descer".
- Plano 5: ícones, manifest e telas de abertura já estão em `lume-entrega/public`; testar a abertura nos dois temas num iPhone. Tratar "sair da conta" com ações na fila (spec, 6.11).

## Requisitos herdados do plano 2 (para os planos 4 e 5)

- Agenda: chamar `saveWeekCopy(materializeWeek(...))` antes do primeiro `saveWeekBlock` de uma semana. Sem isso, a cópia da semana nasce só com aquele bloco e esconde o resto da rotina base. A fila offline (plano 5) precisa repetir os dois na mesma ordem.
- Agenda: `saveWeekCopy` junta os blocos (não sobrescreve), então um bloco apagado num aparelho pode voltar se outro aparelho, com dados velhos, salvar a cópia. Decidir a regra no plano 4 ou 5.
- Metas: `saveGoal` não é atômico. Se falhar no meio, a fila offline deve repetir a chamada inteira.
- Ao sair da conta, o cache em memória já é apagado (`src/auth/clearCache.ts`). O plano 5 precisa apagar também o cache salvo no aparelho e a fila offline.
- Plano 5: avisar com uma mensagem clara quando faltarem as variáveis `VITE_SUPABASE_*` (hoje o app dá tela branca) e cadastrar a Site URL e a Redirect URL da Vercel no Supabase.
- Plano 4: a tela de login atual é provisória; refazer com o design system.
- Próxima migração (quando algum plano precisar de uma, sempre com autorização do criador): `start_time`/`end_time` obrigatórios nos blocos, índices em `user_id`, permissão de editar só as colunas certas do perfil e checagem de camada na ligação meta–tipo de bloco.
- Backup: trocar `actions/upload-artifact@v4` por uma versão que rode no Node 24 (o GitHub avisa que a v4 usa o Node 20, descontinuado). Ensaiar uma restauração num projeto de teste antes de confiar no app para o dia a dia.

## Requisitos herdados do plano 4 (para o plano 5)

O plano 4 terminou com as telas prontas e testadas, mas sem prometer nada sem internet. O que ficou para o plano 5:

**Sem internet e instalação**

- **Fila offline:** guardar no aparelho o que a pessoa marca sem sinal e mandar quando ele voltar, na mesma ordem (Agenda: a cópia da semana antes do primeiro bloco). Anotar tarefa já fecha a folha na hora pensando nisso.
- **Sair da conta com coisas na fila:** avisar que há gravações pausadas antes de sair, e apagar a fila e o cache do aparelho ao sair (spec, 6.11).
- **Telas `Offline` e `OfflineExige`:** um aviso claro quando algo precisa de internet. Hoje, sem sinal, a entrada fica no esqueleto de carregamento e as gravações só mostram "Não deu para salvar".
- **Instalar o app (PWA):** manifest, ícones e telas de abertura (já estão em `lume-entrega/public`) e as telas `InstalarIphone` e `InstalarAndroid`. Testar a abertura nos dois temas num iPhone.

**Publicação e contas**

- **Publicar na Vercel** e cadastrar a Site URL e a Redirect URL dela no Supabase.
- **Login do Google no iPhone:** testar entrar pelo Google dentro do app instalado no iPhone.
- **Domínio de e-mail próprio** para os códigos de entrada, em vez do remetente atual.
- **Ensaiar a restauração do backup** num projeto de teste antes de confiar no app para o dia a dia.

**Banco**

- ✅ **Duplicadas entre aparelhos e depois de uma resposta perdida** (resolvido no plano 5, sem migração, com ids estáveis): a meta trazida, o bloco de "Repetir semana passada" e o hábito escolhido entre as sugestões do primeiro uso recebem um id calculado a partir da origem (`stableId`), então dois aparelhos chegam ao mesmo id e o banco guarda uma cópia só. A cópia de uma meta trazida não passa por cima de uma que já existe, para não zerar o progresso. O bloco novo já nasce com o id quando a folha abre, então tentar de novo depois de uma resposta perdida manda o mesmo id.

**Pequenos ajustes anotados nas revisões**

- Se a leitura da sessão guardada falhar (rede ruim), hoje a tela fica vazia e depois cai no login; mostrar um aviso.
- Avisar com clareza quando não há internet, em vez de só "Não deu para salvar" (vale para hábitos e para todas as gravações).
- A entrada do app sem internet fica parada no esqueleto de carregamento.
- No primeiro uso sem internet, tirar um hábito já enviado pode repetir o aviso de "Não deu para salvar" a cada tentativa de apagar.
