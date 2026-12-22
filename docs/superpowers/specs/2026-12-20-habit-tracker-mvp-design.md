# Habit Tracker App: design do MVP

- **Data:** 2026-12-20
- **Status:** aprovado pelo criador em 2026-12-20; revisado no mesmo dia (análise de lacunas e lista de tarefas); decisões do design system registradas em 2026-12-21
- **Próximos passos:** plano 4 (telas)

## 1. Intenção

Hoje o criador marca hábitos e metas num caderno:

- **Metas em camadas:** do ano ("terminar X cursos", "faturar R$ X", "fazer X projetos de portfólio"), do mês e da semana ("estudar 10 h", "terminar a feature Y", "adiantar o trabalho da faculdade").
- **Grade do mês:** um quadradinho por hábito e por dia; feito é preenchido, não feito leva ✕, como no gráfico de contribuições do GitHub.
- **Metas de número:** ele anota o resultado ("a meta era 10 h de curso e fiz 8").

A agenda ele não organiza em lugar nenhum, embora a rotina seja parecida todo dia: faculdade de manhã (no período de aulas), tarde para estudar, trabalhar e criar, e treino no fim da tarde ou à noite. Ele é triatleta, e o treinador lança os treinos no TrainingPeaks toda segunda à tarde, valendo de terça até a segunda seguinte. O que varia é o recheio de cada bloco: qual treino é, ou se a tarde vai para aula, prática ou projeto.

Ele também precisa anotar, na hora em que aparecem, as tarefas pontuais com prazo, como o trabalho que o professor passou na quarta para entregar na quarta seguinte.

Ele já tentou o Notion e outras ferramentas, e achou tudo confuso. Quer algo simples de ver no celular, que **ajude a manter a rotina**, e onde ele marque cada coisa logo depois de fazê-la, para ver o dia avançando.

## 2. Para quem

1. O criador, no uso diário.
2. Amigos e família, se o uso provar valor.
3. Talvez o público geral, com publicação nas lojas e plano pago. O nicho pensado é o de quem quer "entrar no modo lock-in" (seção 7).

## 3. Objetivos, não objetivos e anti-objetivos

**Objetivos**
- Substituir o caderno: hábitos diários com grade do mês e metas de ano, mês e semana.
- Organizar a semana com pouco esforço: uma rotina base que se repete, mais ajustes pontuais.
- Anotar tarefas com prazo em segundos, na hora em que aparecem, e ver as urgentes sem procurar.
- Ver o dia de relance e marcar em 1 toque, inclusive sem internet.
- Ter, desde o início, uma base pronta para vários usuários.

**Não objetivos:** tudo o que está na seção 10.

**Anti-objetivos** (seria um fracasso mesmo funcionando)
- Ficar confuso ou carregado.
- Punir falhas a ponto de dar vontade de abandonar o app.
- Gamificação infantil.
- Exigir lançar a mesma informação duas vezes (por exemplo, as horas na agenda e de novo na meta).
- Um planejamento semanal longo e chato.
- Virar mais um motivo para ficar no celular.

## 4. Restrições

- PWA, pensado primeiro para o celular e fluido no computador.
- Custo zero ou quase zero nas fases pessoal e de amigos, com os planos gratuitos do Supabase e da Vercel (que valem enquanto o uso não for comercial; ver seção 10).
- Marcar precisa funcionar sem internet.
- O criador está aprendendo: cada etapa termina testada e compreendida.
- Português do Brasil; semana de segunda a domingo.

## 5. Abordagens e stack

O criador deixou a decisão técnica com o Claude, pedindo a melhor qualidade possível de visual, navegação e velocidade, e lembrando que o app pode ir para as lojas no futuro.

| Abordagem | Prós | Contras |
|---|---|---|
| A) Next.js + Supabase + PWA | Muito usado, conta pontos no portfólio | Brilha em sites com páginas públicas e SEO, mas o app fica todo atrás do login; o modo offline exige configuração extra |
| **B) React + Vite + Supabase + PWA** ✅ | O app inteiro roda no aparelho, então é rápido; marcar offline fica mais simples de construir e de entender | Ensina menos Next.js; uma futura página de vendas seria um site à parte |
| C) Offline primeiro, com motor de sincronização (PowerSync, Dexie Cloud) | 100% offline | Mais uma ferramenta e mais casos de conflito; exagero, já que só as marcações precisam funcionar offline |

O **Expo (React Native)** foi descartado porque a versão web, que é o produto principal agora, é a parte mais fraca dele. Para as lojas, o caminho é o **Capacitor**, que empacota o app da abordagem B sem reescrevê-lo.

**Stack:** React + TypeScript + Vite · Tailwind CSS v4 + componentes próprios do design system Lume (seção 7; Radix nas folhas e nos diálogos; ícones Lucide) · animações em CSS do design system Lume · Supabase (Auth + Postgres com RLS) · TanStack Query com persistência e fila de mutações offline · vite-plugin-pwa · React Router · Vercel · Vitest + Playwright · Capacitor (no futuro, para as lojas).

## 6. Comportamento

### 6.1 Hábitos

- **Sempre diários e sem horário.** Qualquer coisa pode ser hábito: ler 15 minutos, rezar o terço, dieta limpa, treinar, "estudar um pouco" (aula, projeto ou programar, desde que tenha feito algo no dia).
- **Campos:** nome, ícone, meta opcional em texto ("15 minutos"; aparece junto ao nome, sem cronômetro) e ordem. O hábito não tem cor própria: todo "feito" usa o laranja do fogo.
- **Ordem:** vale na lista, na tela Hoje e na grade do mês.
- **Na lista,** cada hábito mostra o total do mês ("14/20"), nunca uma sequência só dele.
- **Ações:** criar, editar, reordenar, arquivar, desarquivar, marcar e desmarcar.
- **Apagar:** só no dia em que o hábito foi criado, para desfazer um engano. Depois disso, só arquivar: como o foguinho é recalculado a partir do histórico, apagar um hábito antigo mudaria dias que já passaram. Pede confirmação e remove também a marcação do dia.
- **Estado num dia:** feito ou não feito. Enquanto o dia não termina, o que falta fica **pendente**; depois que termina, o que não foi marcado vira **não feito** (✕).
- **Edição:** hoje e ontem. Os dias anteriores ficam só para leitura. Além disso, só dá para marcar um hábito num dia em que ele estava ativo: não antes da criação e não durante um período arquivado.
- **Ciclo de vida:**
  - Um hábito novo entra na conta no dia em que é criado, mas **nesse primeiro dia só conta se for marcado**. Criar hábitos à noite, pensando no dia seguinte, não pode estragar o dia nem gastar o congelamento.
  - Arquivar tira o hábito da conta a partir daquele dia; desarquivar o devolve a partir do dia em que ele voltou, e nesse dia vale a mesma regra do dia da criação: só conta se for marcado. O período arquivado fica neutro, e o histórico é sempre preservado.
- **Hábitos e agenda são independentes.** Marcar um bloco não marca nenhum hábito, e vice-versa. Quem tiver "Treinar" como hábito marca à parte, e o dia de descanso conta como falha, por escolha da própria pessoa.

### 6.2 Foguinho

**Regras**
1. Um foguinho por usuário, para o dia. Não existe foguinho por hábito.
2. O dia **acende** se faltar **no máximo 1 hábito**, seja qual for o total (5, 7 ou 9). Com só 1 ou 2 hábitos na conta, é preciso fazer todos.
3. Um dia que não acende (faltaram 2 hábitos ou mais) **congela** o foguinho: ele não cresce nem apaga. Há **1 congelamento por semana** (de segunda a domingo), gasto automaticamente e sem acumular de uma semana para outra.
4. **Se o congelamento da semana já foi gasto**, o próximo dia apagado faz o foguinho **recomeçar** do zero. A linguagem é sempre "recomeçar", nunca "perdeu".
5. Com a sequência em 0, um dia apagado não gasta o congelamento, porque não há o que proteger.
6. Um dia sem nenhum hábito na conta é neutro: não acende, não congela e não quebra.
7. O dia vira à **meia-noite**, no fuso atual do aparelho. Quem ler depois da meia-noite marca em "ontem".
8. Durante o dia, nada é falha ainda: o dia só pode acender. O número exibido é a sequência até ontem, mais 1 se hoje já acendeu.
9. Corrigir ontem recalcula a sequência. A sequência é sempre **derivada do histórico de registros**, que é a fonte da verdade, nunca um contador solto.
10. **Marcos:** 7, 30, 100, 180, 365 e 730 dias, com animações discretas.
11. **Brasa** é o nome, na interface, do dia congelado. Brasa e recomeço falam sempre de **ontem**: hoje só pode estar pendente ou aceso, e, quando hoje acende, o topo mostra o fogo aceso.
12. **"Dia N na caverna"** conta os dias corridos desde o primeiro dia com hábito ativo, que é o dia 1. Nunca zera, nem quando o fogo recomeça.

**Algoritmo de referência**

```
seq = 0
para cada dia D, do primeiro dia com hábito ativo até ontem:
    H = hábitos ativos em D
        (no primeiro dia de um período, seja criação ou desarquivamento,
         o hábito só entra em H se tiver sido marcado em D)
    se H estiver vazio: pular D                                          (neutro)
    tol = 1 se |H| >= 3, senão 0
    falhas = |H| - (quantos hábitos de H foram marcados em D)
    se falhas <= tol:                                  seq = seq + 1     (aceso)
    senão, se seq > 0 e o congelamento da semana de D estiver livre:
                                                       gastar o congelamento (congelado; seq não muda)
    senão:                                             seq = 0           (recomeçar)

hoje (com as mesmas definições de H e tol):
    se H estiver vazio: hoje é neutro (não acende; exibido = seq)
    falta_para_acender = max(0, |H| - tol - feitos(hoje))
    exibido = seq + 1 se falta_para_acender == 0, senão seq
```

### 6.3 Grade do mês (aba Hábitos)

- As linhas são os hábitos ativos no mês e as colunas, os dias.
- Estados: ■ feito, ✕ não feito (dia que já passou), vazio (hoje pendente ou dia futuro) e neutro (antes de o hábito existir, no dia da criação sem marcação ou durante um período arquivado). Dia em que o hábito não estava ativo é sempre neutro, mesmo que exista uma marca perdida nele.
- Uma linha extra mostra o estado de cada dia: aceso, congelado ou apagado.
- Dá para navegar entre os meses.
- **A grade é só leitura.** Com 31 colunas no celular, cada quadradinho fica pequeno demais para marcar com precisão. Tocar num dia abre a **folha do dia**, com os hábitos em linhas grandes: ali, hoje e ontem podem ser marcados (hábitos neutros não respondem ao toque), e os dias anteriores aparecem travados. Setas na folha passam de um dia para o outro.

### 6.4 Agenda

**Conceitos**
- **Tipo de bloco:** nome e cor, criados pelo usuário (Faculdade, Estudo, Treino, Jiu-jitsu, Trabalho). O tipo é o elo com as metas de horas (6.5). Um tipo em uso não pode ser apagado, só renomeado ou recolorido.
- **Bloco:** tipo, detalhe opcional (o recheio, como "Corrida + Natação" ou "Aula do curso"), início e fim no mesmo dia.
- **Rotina base:** **uma só**, com os blocos de cada dia da semana, que se repetem toda semana. Quando a vida muda (as aulas voltam, começam as férias), o usuário a edita.
- **Semana:** enquanto ninguém mexe nela, mostra a rotina base atual. Ela vira uma **cópia própria** quando é editada (inclusive ao marcar um bloco) ou quando começa, o que vier primeiro. Rotina base vazia não vira cópia: sem nenhum bloco nela, a semana continua acompanhando a rotina.
- **A cópia é feita uma vez só.** Uma semana que já existe no banco nunca é copiada de novo, para um bloco apagado em outro aparelho não voltar. Se ela estiver sem nenhum bloco (foi esvaziada, ou a conexão caiu no meio da cópia), o app avisa e, na semana atual e nas futuras, oferece na Agenda trazer os blocos da rotina base.

**Efeito de editar a rotina base**
- Nunca muda a semana atual **sozinha**, nem as passadas. Enquanto nenhum bloco da semana atual tiver sido feito, o app oferece refazê-la.
- Vale para as semanas futuras que ainda não foram mexidas.
- **Limitação aceita:** uma semana passada que nunca foi aberta é copiada da rotina base atual na primeira vez que for vista.
- Semanas futuras já planejadas mantêm o plano. O app avisa quais são (e a atual, no caso acima) e oferece refazer cada uma a partir da nova rotina, com confirmação, o que descarta os ajustes dela. O aviso fica até a pessoa refazer as semanas ou escolher "Manter como estão", e volta se a rotina mudar de novo.

**O que dá para editar**
- Na semana atual e nas futuras: preencher ou trocar o detalhe de um bloco, trocar o tipo, mudar o horário ou o dia, remover um bloco só daquela semana e adicionar blocos avulsos (compromissos pontuais).
- Na semana atual, dá para adicionar e marcar blocos em qualquer dia, inclusive nos que já passaram, porque blocos não afetam o foguinho.
- Semanas passadas ficam só para leitura.

**Planejamento**
- Qualquer semana futura pode ser planejada a qualquer momento, e a atual pode ser ajustada a qualquer hora.
- Na aba Agenda, a semana mostra também as metas daquela semana e as tarefas que vencem nela, para planejar tudo num lugar só. Para reservar tempo para uma tarefa, você cria ou ajusta um bloco; não há ligação automática entre os dois.
- O atalho "repetir semana passada" troca os blocos da semana pelos da anterior, com os detalhes. Pede confirmação e some quando a semana já tem bloco feito.
- Os treinos do TrainingPeaks são digitados à mão.

**Marcação**
- Só se marca na semana atual. Marcar um bloco como feito custa 1 toque. A duração realizada assume a planejada e pode ser ajustada com um segundo toque.
- Bloco não marcado não gera falha nem penalidade, e blocos não afetam o foguinho.

### 6.5 Metas

- **Camadas:** ano (civil), mês (civil) e semana (de segunda a domingo).
- **Tipos:** concluir (feito ou não) e número (alvo e unidade livre: horas, R$, cursos, vezes).
- **Progresso das metas de número:** atualizado à mão, exceto nas metas semanais automáticas.
- **Ligação:** uma meta pode ter uma meta-mãe numa camada acima (semana → mês ou ano; mês → ano). A meta-mãe lista as ligadas a ela e o status de cada uma, mas o progresso dela continua manual. Os períodos das duas precisam se tocar: ao trocar a camada de uma meta, as ligações que deixam de valer, com a meta-mãe e com as metas ligadas a ela, são desfeitas ao salvar, com aviso na folha. Apagar a meta-mãe não apaga as ligadas.
- **Metas semanais automáticas:** uma meta de número da semana pode ser ligada a um ou mais tipos de bloco.
  - Unidade **horas:** soma a duração realizada dos blocos feitos daqueles tipos na semana.
  - Unidade **vezes:** conta os blocos feitos daqueles tipos.
  - **Planejado** = o que já foi feito + os blocos daqueles tipos ainda não feitos, de hoje em diante. Se o planejado for menor que o alvo, a meta avisa. Blocos de dias passados que não foram feitos não contam.
  - **Modo automático:** cada meta ligada guarda se conta `horas` ou `vezes`, e a unidade mostrada segue o modo. Só existe nas metas da semana ligadas a tipos de bloco.
  - Não há ajuste manual. Horas feitas fora da agenda entram como um bloco avulso já marcado como feito, para que o número tenha uma origem só.
- **Meta de número sem alvo:** nunca fica completa e não mostra aviso de falta.
- **Fim do período:** as metas não concluídas ficam registradas como não concluídas. Ao abrir a semana ou o mês seguinte, o app oferece trazer as pendentes com um toque. Elas vêm zeradas, e a ligação com a meta-mãe só vem se ela cobrir o novo período. Uma pendente cujo título já existe no período atual não é oferecida. "Agora não" dispensa as listadas. O aparelho lembra das já trazidas ou dispensadas e não as oferece de novo.

### 6.6 Tarefas

Servem para o que aparece de repente e tem prazo: o trabalho que o professor passou para quarta que vem, um e-mail para mandar, uma pendência rápida.

- **Campos:** título e prazo opcional (só a data, sem hora).
- **Anotar:** tocar no "+", escrever e, se quiser, escolher o prazo com atalhos (hoje, amanhã, semana que vem ou um dia específico).
- **Lista completa na aba Tarefas,** agrupada por prazo: atrasadas, hoje, amanhã, esta semana, mais tarde e sem prazo.
- **Concluir** custa 1 toque e dá para desfazer. As concluídas vão para um grupo recolhido. Também dá para editar e apagar.
- **Uma tarefa atrasada** sobe para o grupo "Ficaram para trás", com uma etiqueta neutra ("Desde quinta"), sem vermelho e sem punição. Tarefas não afetam o foguinho.
- **"Semana que vem"** é a próxima segunda-feira. O "Desfazer" de uma tarefa concluída fica visível por 8 segundos.
- **Tarefa ou meta:** tarefa é uma obrigação com prazo ("Trabalho de Redes, até quarta"); meta da semana é o que a pessoa decide conquistar ("terminar o trabalho de Redes já nesta semana"). As duas podem existir juntas, sem ligação entre elas.

### 6.7 Tela Hoje

É a tela mais importante: enxuta, para ser entendida de relance. **Ordem:** fogo → marcar ontem → hábitos → rotina → tarefas urgentes → metas da semana. A ação principal é o botão "+", que anota uma tarefa.

- **Topo:**
  - o foguinho, a sequência, o "Dia N na caverna", os quadradinhos dos hábitos e a contagem ("3/5");
  - o aviso "falta N para acender";
  - a situação do congelamento da semana (disponível ou já usado), para a pessoa saber o que acontece se o dia não acender.
- **Hábitos:** a lista do dia, com marcação em 1 toque no próprio lugar.
- **Rotina do dia:** os blocos em ordem, com o atual destacado e marcação de feito.
- **Tarefas urgentes:** as atrasadas e as que vencem hoje e amanhã, com conclusão em 1 toque. Se não houver nenhuma, a seção não aparece.
- **Resumo das metas da semana:** barras de progresso, com acesso de 1 toque às metas do mês.
- Se ontem ficou algum hábito sem marcar, aparece um atalho para marcar ontem.

### 6.8 Navegação

- **Barra inferior com cinco abas,** como a do WhatsApp: Hoje · Tarefas · Hábitos (lista e grade do mês) · Agenda (semana, rotina base e tipos de bloco) · Metas (semana, mês e ano). No computador, a partir de 1024 px, ela vira uma navegação lateral.
- Ir de Hoje às metas da semana ou do mês custa 1 toque.
- Os **Ajustes** (nome, tema, sair da conta) ficam num ícone no topo da tela Hoje.

### 6.9 Primeiro uso

Um dos critérios de sucesso é ter 3 pessoas usando o app sem ajuda, então o primeiro uso precisa se explicar sozinho.

1. **Instalar.** Aberto no navegador do celular, o app mostra como instalá-lo, com a opção de continuar no navegador. No computador, instalar é opcional.
   - **iPhone:** no Safari, Compartilhar → Adicionar à Tela de Início, porque o iPhone não tem botão de instalar. A instalação vem antes do login, porque o app instalado não compartilha o login com o Safari.
   - **Android:** botão de instalar. Quando o navegador não oferece o botão, a tela explica como instalar pelo menu do navegador (⋮ → Instalar app).
2. **Entrar:** e-mail com código ou Google.
3. **Criar os primeiros hábitos,** com sugestões que é só tocar para adicionar (ler, rezar, treinar, dieta limpa, estudar um pouco).
4. **Montar a rotina base:** opcional; dá para pular e fazer depois.

Cada tela vazia explica, em uma frase, o que fazer ali.

### 6.10 Conta, dados e infraestrutura

- **Login:** e-mail com código de 6 dígitos, mais Google. O código substitui o link mágico porque, no iPhone, o link abre no Safari e não no app instalado. O login do Google foi testado dentro do app instalado, uma vez, em um iPhone: a volta do Google abriu o app já logado, então o botão continua na tela de entrada. Se algum aparelho falhar, o plano é esconder o botão no app instalado do iPhone e mostrar "No app instalado no iPhone, entre com o código do e-mail."
- **E-mail de login:** o serviço de e-mail padrão do Supabase serve só para testes. Ele envia 2 e-mails por hora e só entrega para membros da organização do projeto. Antes de convidar amigos, é preciso configurar um SMTP próprio (por exemplo, Resend ou Brevo, que têm plano gratuito).
- **Sair da conta:** vale só para o aparelho em uso; os outros continuam na conta. Funciona sem internet. Quem entrar depois não vê nada da pessoa anterior, nem o tema.
- **Cadastro:** aberto, mas sem divulgação; revisar antes de publicar.
- **Isolamento:** cada linha pertence a um usuário, e as políticas RLS do Postgres garantem que ninguém leia dados de outra pessoa.
- **Datas:** o "hoje" vem do fuso atual do aparelho. Os registros guardam a data de calendário (sem hora), então viajar não muda o histórico.
- **Backup:** o plano gratuito do Supabase não tem backup automático. Antes de depender do app no dia a dia, é preciso configurar um backup semanal simples do banco (por exemplo, um pg_dump agendado). O plano gratuito também pausa o projeto depois de 1 semana sem uso, o que o uso diário evita.

### 6.11 Offline

- O app abre sem internet e mostra os dados mais recentes.
- **Funciona sem internet,** inclusive na primeira abertura da semana:
  - marcar e desmarcar hábitos (hoje e ontem);
  - marcar blocos como feitos e ajustar a duração;
  - anotar e concluir tarefas (a tarefa costuma aparecer na sala de aula, às vezes sem sinal).

  As ações vão para uma fila e são enviadas ao abrir o app e quando a conexão volta. O app só relê os dados do servidor depois de enviar a fila, para nada marcado sumir da tela. Se o servidor recusar uma ação da fila, o app avisa: "Uma ação feita sem internet não pôde ser salva." Com internet, o app já lê a semana que vem, para a segunda-feira abrir sem rede.
- **Wi-Fi sem internet** (comum em sala de aula): o aparelho diz que está conectado, então a faixa de "sem conexão" não aparece. Mesmo assim, essas ações ficam guardadas na fila e são tentadas de novo, sem limite, até a internet voltar.
- **Abrir sem internet com o login vencido:** o app usa o login guardado no aparelho e abre normalmente. O login é renovado quando a conexão voltar.
- **No iPhone não há sincronização em segundo plano:** a fila é enviada na próxima vez que o app estiver aberto com conexão. Até lá, essas ações não aparecem em outros aparelhos.
- **Exige internet, com aviso claro:** criar, editar e reordenar hábitos, a rotina base, as semanas e as metas, e editar ou apagar tarefas.
- **Sair da conta com ações na fila:** o app avisa quantas ainda não foram enviadas e recomenda esperar a conexão. Sair mesmo assim é possível, com confirmação, e descarta essas ações.
- **Conflito entre aparelhos:** vale a última alteração, registro a registro.

## 7. Visual e identidade

O visual foi definido no **design system Lume** (nome provisório), feito pelo criador no Claude Design e aprovado em 2026-12-21.

**Onde está**
- `lume-entrega/`: a entrega para o código (cores e medidas em `src/styles/theme.css`, estilos dos componentes em `src/styles/bundle.css`, referência dos 39 componentes, ícones e telas de abertura). O `README.md` da pasta explica os princípios.
- [Design system](https://claude.ai/artifact/5fH6doKHUA3ADz7Fobs6KS) e [telas aprovadas](https://claude.ai/artifact/Y2n71gt5JAg4faxFKLv1AY).

Se a entrega e este documento discordarem sobre uma **regra** do app, vale este documento. Em especial, o cálculo do foguinho é o de 6.2 (já pronto em `src/domain`), não as funções `fireNeed` e `fireMissing` da entrega.

**Decisões**
- **Cor:** preto real em camadas e um único destaque, o laranja do fogo, reservado ao fogo, ao feito, ao agora, ao progresso e ao botão principal. Seis cores discretas, só para os tipos de bloco da agenda, sempre junto do nome do tipo.
- **Vermelho:** só para apagar. Nunca em falha, atraso ou erro de campo.
- **Temas:** escuro é a identidade principal; claro e automático (segue o aparelho) ficam nos Ajustes. O padrão é automático.
- **Letra:** a do sistema (SF Pro no iPhone), com números arredondados e de largura fixa.
- **Vidro:** só no que flutua (barra de abas, "+", cabeçalho fixo e topo das folhas).
- **Movimento:** curto e físico, sem repetição. Com "reduzir movimento", tudo vira um esmaecimento breve.
- **Tela de carregamento:** só aparece depois de 150 ms de espera.
- **Confirmações:** abrem com o foco em "Cancelar".

**Requisitos**
- Animações curtas ao marcar, ao acender o foguinho e nos marcos, respeitando a preferência "reduzir movimento".
- **Acessibilidade:**
  - contraste mínimo AA (4,5:1) nos textos e 3:1 nos elementos gráficos, nos dois temas;
  - áreas de toque de pelo menos 44 px. Exceções: os dias da grade do mês, que têm as setas da folha do dia como alternativa, e o calendário em telas com menos de 360 px;
  - reordenar hábitos também por "Subir" e "Descer", para quem não consegue arrastar;
  - rótulos para leitores de tela, como "Leitura, terça 22, feito".
- Pensado primeiro para o celular; no computador, o layout se adapta.
- Interface em português do Brasil.

**A vibe, nas palavras do criador:** "modo caverna", "lock-in". A vida está bagunçada, o dia vai embora no celular, sem disciplina, longe dos próprios sonhos. A pessoa decide dar um jeito e "entra na caverna": sozinha, no escuro, faz acontecer por pura disciplina, aconteça o que acontecer. Some por 6 meses, 1 ano, 2 anos, e volta outra pessoa, disciplinada e com as próprias conquistas. Quem transforma é a pessoa; o app é a ferramenta dessa jornada.

**O que saiu dessa vibe para o app**
- interface escura, com o fogo como a luz quente principal da tela;
- o congelamento vira **brasa**: o fogo baixa, mas não apaga;
- a retomada vira "voltar para a caverna", sem punir;
- o contador "Dia N na caverna", que nunca zera, ao lado do fogo, que pode apagar;
- as metas do ano apresentadas como "quem você vai ser quando sair da caverna";
- tom curto, sério e direto ("Dia 47. Fogo aceso." / "Brasa. Hoje você reacende."), sem ser cruel nem fofo.

**Nome e marca:** serão próprios do criador, definidos depois. Não usar nada do Batman (nome, símbolo, "Batcaverna", que são marcas da DC Comics) nem o nome "Modo Caverna", que já pertence a um [app brasileiro](https://apps.apple.com/app/id6544803387).

## 8. Modelo de dados (conceitual)

Toda entidade pertence a um usuário, e só ele pode lê-la ou alterá-la.

- **Perfil:** nome e tema.
- **Hábito:** nome, ícone, meta em texto (opcional), ordem e períodos de atividade (início e fim opcional). Criar abre o primeiro período; arquivar fecha o atual; desarquivar abre um novo.
- **Registro de hábito:** hábito, data (de calendário, sem hora) e feito. A ausência de registro significa não feito.
- **Tipo de bloco:** nome e cor.
- **Bloco da rotina base:** dia da semana, início, fim, tipo e detalhe padrão (opcional).
- **Semana:** data de início (segunda-feira). Existir como registro significa que já virou cópia própria (6.4).
- **Bloco da semana:** semana, data, início, fim, tipo, detalhe, feito, duração realizada e origem (rotina base ou avulso).
- **Meta:** camada (ano, mês ou semana), período, título, tipo (concluir ou número), alvo, unidade, progresso manual, concluída, meta-mãe (opcional), modo automático (`horas` ou `vezes`, só nas metas da semana ligadas a tipos de bloco) e tipos de bloco ligados (só nas metas da semana).
- **Tarefa:** título, prazo (data, opcional), data de criação e data de conclusão (opcional).
- **Foguinho:** não é armazenado como fonte da verdade; é calculado a partir dos registros (6.2). Um cache é permitido.

## 9. Deixado para quem construir

- Quando e onde criar a cópia de cada semana (ao abrir, ao editar, no aparelho ou no servidor), desde que 6.4 e 6.11 sejam respeitados.
- Estrutura de pastas, versões das bibliotecas e bibliotecas auxiliares.
- **Testes:**
  - **foguinho (6.2), teste unitário para cada caso:** tolerância, congelamento, recomeço, sequência em 0, dia neutro, hábito criado no dia (marcado ou não), hábito arquivado e desarquivado e correção de ontem;
  - **agenda:** editar a rotina base não muda semanas passadas, a atual nem as futuras já planejadas;
  - **metas:** planejado e realizado das metas automáticas;
  - **tarefas:** agrupamento por prazo e mudança de grupo na virada do dia;
  - **de ponta a ponta:** marcar um hábito (inclusive offline), anotar uma tarefa offline, planejar a semana e ver uma meta de horas somar sozinha.

## 10. Fora do MVP

**Podem entrar depois, se o uso real pedir:**
- IA que monta a semana a partir de um texto ou da voz;
- importação dos treinos do TrainingPeaks (o link de calendário só existe no plano Premium e pode atrasar até 24 h);
- sincronização com Google Calendar ou Apple Calendar;
- notificações e lembretes, inclusive de prazo das tarefas;
- vínculo opcional entre hábito e bloco (marcar o bloco de treino marca o hábito "Treinar");
- hábitos que não são diários e foguinho por hábito;
- a regra "o mesmo hábito não pode falhar 2 dias seguidos";
- modo pausa ou férias para o foguinho;
- observações nos registros de hábito;
- subtarefas, prioridades e tarefas repetidas (o que se repete vira hábito ou bloco da rotina);
- metas de semestre;
- estatísticas, relatórios semanais e exportação dos dados;
- pontos, níveis, conquistas, rankings e recursos sociais;
- pagamentos e app nas lojas (via Capacitor).

**Antes de vender ou publicar:**
- política de privacidade e termos de uso (LGPD);
- exclusão de conta dentro do app, que a Apple exige de apps com cadastro, e exportação dos dados;
- revisar o cadastro aberto;
- plano pago da Vercel (o gratuito é só para uso pessoal e não comercial) ou outra hospedagem;
- plano pago do Supabase, com backup automático e sem pausa por falta de uso;
- nome, marca e domínio próprios.

## 11. Critérios de sucesso

- O criador usa o app todos os dias por 30 dias seguidos, no lugar do caderno.
- Marcar um hábito leva menos de 5 segundos.
- Pelo menos 3 pessoas próximas usam o app por duas semanas sem ajuda.
- Cada atrito do uso diário vira um item da lista de melhorias.

## 12. Riscos

- **Excesso de funcionalidades:** o MVP já cresceu (grade do mês, metas de ano e mês, tarefas). Todo o resto deve continuar fora.
- **Recorrência da agenda:** contida pelo modelo "rotina base + semanas", sem regras genéricas de recorrência (como "a cada 2 semanas").
- **Sincronização offline:** limitada a marcações e à criação de tarefas, para conter os casos de conflito.
- **Limitações de PWA no iPhone:** sem botão de instalar, sem sincronização em segundo plano e com login separado do Safari. Mitigadas pelo guia de primeiro uso (6.9) e pela fila enviada ao abrir o app (6.11).
- **Perda de dados no plano gratuito:** mitigada pelo backup semanal (6.10).
- **Gamificação que cansa ou infantiliza:** foguinho e marcos discretos, nada além.
- **Código gerado sem revisão:** cada etapa termina testada e compreendida.
