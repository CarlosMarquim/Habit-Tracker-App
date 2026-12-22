# Habit Tracker App

> Nome provisório · **Planos 1 (fundação e regras), 2 (banco e login), 3 (design system) e 4 (telas) concluídos.** Falta o plano 5: instalar no celular, funcionar sem internet e publicar na internet.

Um web app instalável (PWA) que junta, num só lugar, os **hábitos diários**, a **rotina da semana**, as **tarefas** e as **metas** de ano, mês e semana. Feito para substituir o caderno de papel e a agenda separada por algo simples de abrir todo dia no celular.

## Visão

É para quem sente que a vida está bagunçada, que o dia vai embora no celular e os planos ficam parados, e decide virar a chave. O app é a ferramenta dessa virada: a pessoa marca os hábitos que quer manter todo dia, organiza a semana a partir de uma rotina base que se repete sozinha, anota as tarefas que aparecem e acompanha as metas, das grandes (do ano) às pequenas (da semana).

Um foguinho motiva sem punir: deixar um hábito de lado num dia é permitido, e um dia ruim por semana é perdoado.

O diferencial é a **simplicidade**. Ferramentas como o Notion fazem de tudo, mas confundem. Este app faz poucas coisas, e cada uma deve ser óbvia de enxergar e rápida de usar.

## Identidade

A vibe é de **lock-in**, de "entrar na caverna": a pessoa se fecha, foca no que importa e, meses depois, volta outra pessoa. A interface é escura, com o fogo como a luz principal, um único laranja de destaque e um tom curto e sério. O visual está no design system Lume, na pasta [lume-entrega](lume-entrega/README.md). O nome "Lume" é provisório.

## Para quem

1. **O criador**, que hoje marca hábitos e metas num caderno e não organiza a agenda em lugar nenhum.
2. **Amigos e família**, se o uso diário provar valor.
3. **Público geral**, talvez, com publicação nas lojas e plano pago.

## Princípios

- **Simples acima de tudo:** pouca coisa por tela, navegação óbvia.
- **Entrar, marcar, sair:** o app não pode virar mais um motivo para ficar no celular.
- **Marcar custa 1 toque** (2, no máximo, quando é preciso ajustar algo).
- **Falhar faz parte:** o app ajuda a retomar ("recomeçar"), não pune ("perdeu").
- **Gamificação elegante:** um foguinho e marcos discretos, sem pontos nem níveis.
- **Celular primeiro**, funcionando bem também no computador.
- **Pessoal primeiro:** só entra o que o uso diário pedir.

## Funcionalidades do MVP

### Hoje

A tela principal. Mostra:

- o **foguinho** e os quadradinhos dos hábitos do dia, com o aviso de quanto falta para acender ("falta 1 para acender") e se o congelamento da semana ainda está disponível;
- a **rotina do dia** em ordem, com o bloco atual destacado e marcação de feito com um toque;
- as **tarefas urgentes**: atrasadas e as que vencem hoje e amanhã;
- um **resumo das metas da semana**, com acesso rápido às do mês.

### Hábitos e foguinho

- Hábitos **diários e sem horário**, do jeito que cada pessoa quiser: ler, rezar o terço, dieta limpa, treinar, estudar um pouco. Cada um tem nome, ícone e uma meta opcional em texto ("15 minutos").
- Criar, editar, arquivar e marcar como feito. Dá para corrigir o dia de ontem; os anteriores ficam travados.
- Hábitos e agenda são **independentes**: marcar um bloco da agenda não marca nenhum hábito, e vice-versa.
- **Um foguinho só, para o dia**, no estilo Duolingo:
  - o dia **acende** se você deixar de fazer **no máximo 1 hábito** (com só 1 ou 2 hábitos, é preciso fazer todos);
  - um dia que não acende **congela** o foguinho, que não cresce mas também não apaga. Vale um congelamento por semana (de segunda a domingo);
  - se o congelamento da semana já foi usado, o próximo dia apagado faz o foguinho **recomeçar** do zero;
  - marcos de 7, 30, 100, 180, 365 e 730 dias, com animações discretas.
- **Grade do mês**: um quadradinho por hábito e por dia, como no caderno e no gráfico de contribuições do GitHub (■ feito, ✕ não feito). Tocar num dia abre a lista dele; hoje e ontem podem ser marcados ali.

### Agenda (rotina da semana)

- **Rotina base**: você define uma vez como é cada dia da semana (faculdade de manhã, estudo à tarde, treino à noite), e ela se repete sozinha. Quando a vida muda (as aulas voltam, começam as férias), basta editá-la.
- **Semana**: nasce pronta a partir da rotina base. Você só preenche o que muda ("Treino → Corrida + Natação", "Estudo → Aula do curso"), muda blocos de dia e adiciona compromissos avulsos.
- **Planeje quando quiser**: no domingo, na segunda (quando o treinador lança os treinos) ou dias antes, vendo as metas e as tarefas daquela semana, e ajuste ao longo dela.
- Marque cada bloco como feito ao terminar.

### Metas

- Três camadas: **ano, mês e semana**.
- Metas de **concluir** ("entregar a feature de login") ou de **número** ("estudar 10 horas", "faturar R$ 5.000").
- Uma meta pode ser **ligada a outra da camada de cima** (a da semana ajuda a do mês, que ajuda a do ano), para você ver o que já fez por ela.
- **Metas de horas da semana somam sozinhas**: ao marcar um bloco de estudo como feito, as horas entram na meta. A meta também avisa quando o que está planejado na agenda não basta para cumpri-la.

### Tarefas

- Para o que aparece de repente e tem prazo: "Trabalho de Redes, até quarta".
- **Anotar em segundos:** toque no "+", escreva e, se quiser, escolha o prazo (hoje, amanhã, semana que vem ou um dia específico). Funciona até sem internet.
- Lista completa numa aba própria, agrupada por prazo: atrasadas, hoje, amanhã, esta semana, mais tarde e sem prazo.
- Concluir custa 1 toque. Tarefa atrasada aparece destacada, sem punição, e não mexe no foguinho.
- **Tarefa não é meta:** tarefa é uma obrigação com prazo; meta é o que você decide conquistar.

### Conta, nuvem e offline

- Login com e-mail ou Google; os dados ficam na nuvem e cada pessoa vê só os seus.
- Instalável na tela inicial do celular (PWA), com um primeiro uso guiado que ensina a instalar (no iPhone, pelo Safari) e a criar os primeiros hábitos.
- **Marcar funciona sem internet** (saindo da piscina, no meio do pedal) e sincroniza quando o sinal volta.
- Modos claro e escuro.

### Navegação

Barra inferior com cinco abas, como a do WhatsApp: **Hoje · Tarefas · Hábitos · Agenda · Metas**. No computador, ela vira uma navegação lateral.

## Fora do MVP

Ficam para depois, se o uso real pedir:

- IA que monta a semana a partir de um texto ou da voz;
- importação dos treinos do TrainingPeaks;
- sincronização com Google Calendar ou Apple Calendar;
- notificações e lembretes, inclusive de prazo das tarefas;
- subtarefas, prioridades e tarefas repetidas;
- hábitos que não são diários e foguinho por hábito;
- estatísticas e relatórios;
- pontos, níveis, conquistas e recursos sociais;
- pagamentos e app nas lojas (o caminho previsto é o Capacitor, sem reescrever o app).

## Stack

| Parte | Tecnologia | Por quê |
|---|---|---|
| Interface | React + TypeScript + Vite | O app roda inteiro no aparelho, então abre e responde rápido; o TypeScript pega erros antes de chegarem à tela |
| Visual | Tailwind CSS v4 + componentes próprios (design system Lume) | Identidade própria, com cores e medidas definidas num lugar só |
| Animações | CSS do design system Lume | Animações curtas: marcar, acender o foguinho, marcos e folhas. Com "reduzir movimento" ligado no aparelho, viram um esmaecimento curto |
| Login e banco | Supabase (Auth + Postgres) | Login pronto, banco de verdade e regras para cada usuário ver só os próprios dados |
| Dados no app | TanStack Query (com persistência) | A marcação aparece na hora, inclusive sem internet, e sincroniza depois |
| Instalação | vite-plugin-pwa | Ícone na tela inicial e funcionamento offline |
| Hospedagem | Vercel | Nova versão no ar a cada push; grátis enquanto o uso for pessoal, e plano pago quando o app for vendido |
| Testes | Vitest + Testing Library + Playwright | Testes das regras, de cada tela e dos fluxos principais num navegador de verdade |
| Lojas (futuro) | Capacitor | Empacota este mesmo app para Android e iPhone |

## Como rodar

**Pré-requisito:** [Node.js](https://nodejs.org) na versão LTS (20.19+ ou 22.12+).

**Chaves do Supabase:** copie o `.env.example` para `.env.local` e preencha as quatro variáveis (o próprio arquivo explica de onde vem cada uma). O `.env.local` nunca vai para o GitHub. Só as variáveis que começam com `VITE_` chegam ao navegador; a chave secreta e o endereço do banco ficam só no seu computador.

```bash
npm install               # baixa as dependências (só na primeira vez)
npm run dev -- --host     # abre o app em http://localhost:5173 e também no celular, na mesma rede Wi-Fi
npm test                  # roda os testes das regras e das telas (não precisa de internet)
npm run test:integration  # testa o banco de verdade, com usuários de teste criados e apagados na hora
npm run test:e2e          # abre o app num navegador de verdade e usa como uma pessoa usaria
npm run db:push           # aplica no Supabase as migrações novas de supabase/migrations/
npm run build             # confere os tipos e gera a versão de produção
```

**Abrir no celular:** com o `-- --host`, o terminal mostra também um endereço "Network" (algo como `http://192.168.0.10:5173`). Abra esse endereço no navegador do celular, ligado no mesmo Wi-Fi do computador.

**Testes de ponta a ponta (`npm run test:e2e`):** usam o Playwright. Na primeira vez, rode `npx playwright install chromium` para baixar o navegador dos testes. Se o `npm run dev` já estiver rodando, eles usam esse mesmo servidor; senão, ligam um sozinho. Cada teste cria um usuário `teste-…@example.com` no banco e o apaga no fim, mesmo quando o teste falha.

**Conferir que não sobrou usuário de teste:** no painel do Supabase, abra *Authentication → Users* e busque por `teste-`. A lista deve vir vazia. Se aparecer algum (por exemplo, depois de interromper os testes no meio), anote e confira antes de apagar qualquer coisa: só os `teste-…@example.com` são de teste.

O app já tem todas as telas: Hoje, Tarefas, Hábitos (com a grade do mês), Agenda, Metas, Ajustes e o primeiro uso, nos temas claro e escuro, no celular e no computador (a partir de 1024 px de largura, com menu lateral e Hoje em colunas). Instalar no celular e usar sem internet chegam no plano 5 (veja o [roteiro](docs/superpowers/plans/2026-12-20-roteiro-do-mvp.md)).

**Configurações feitas no painel do Supabase** (não ficam no código; refazer se criar um projeto novo):

- **E-mail (SMTP):** Brevo, `smtp-relay.brevo.com`, porta `587`, remetente "Habit Tracker". O Supabase só deixa editar os modelos de e-mail depois de ligar um SMTP próprio.
- **Modelos "Magic link or OTP" e "Confirm signup":** assunto "Seu código de acesso", corpo `Seu código para entrar: {{ .Token }}`.
- **Tamanho do código (Email OTP Length):** `6`. O padrão do Supabase é 8, e o app espera 6.
- **URL Configuration:** Site URL `https://habit-tracker-app-nu-coral.vercel.app`; Redirect URLs `http://localhost:5173/**` e `https://habit-tracker-app-nu-coral.vercel.app/**`.
- **Google:** cliente OAuth "Habit Tracker" no Google Cloud, em modo de teste: só os e-mails da lista de usuários de teste conseguem entrar.

**Se o código por e-mail parar de chegar:** a chave SMTP do Brevo expira depois de 90 dias sem uso (e, de qualquer jeito, em 1 ano). Gere uma nova no Brevo (*Configurações → SMTP & API → SMTP*) e troque a senha em *Authentication → Emails → SMTP Settings* no Supabase. O login pelo Google continua funcionando nesse meio-tempo.

**Backup:** toda semana o GitHub salva uma cópia criptografada dos dados. Como baixar, abrir e restaurar está em [docs/backup.md](docs/backup.md).

## Publicar

O app está no ar em https://habit-tracker-app-nu-coral.vercel.app. Ele é publicado na Vercel, que gera uma nova versão a cada push. O passo a passo (conta, chaves, endereço e login) está em [docs/publicar-na-vercel.md](docs/publicar-na-vercel.md). As chaves `VITE_…` vão para a Vercel; `SUPABASE_SECRET_KEY` e `SUPABASE_DB_URL` nunca.

## Como saberemos que está funcionando

- O criador usa o app todos os dias por 30 dias seguidos, no lugar do caderno.
- Marcar um hábito leva menos de 5 segundos.
- Pelo menos 3 pessoas próximas usam o app por duas semanas sem ajuda.
- Cada atrito do uso diário vira um item da lista de melhorias.

## Documentação

- [Documento de design do MVP](docs/superpowers/specs/2026-12-20-habit-tracker-mvp-design.md): regras detalhadas, modelo de dados e decisões tomadas.
