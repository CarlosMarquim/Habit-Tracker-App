# Lume

Um app silencioso e sério, onde a única luz é o seu fogo. Abrir o Lume tem que parecer entrar na caverna: tudo some, e sobra só o que importa hoje.

*Lume é nome provisório (lume = fogo, luz). Troca em um só lugar, o título deste sistema.*

## Princípios

1. **Escuro de verdade.** No tema principal o fundo é preto real (`--bg`). As superfícies sobem em camadas de grafite tão próximas que a interface quase desaparece; o que aparece é conteúdo e luz.
2. **Uma única cor, usada como luz.** Tudo que é colorido sai da mesma família `--accent-*`: o fogo, o "feito", o "agora", o progresso e o botão principal. Se algo colorido não é uma dessas cinco coisas, ele não deveria ter cor.
3. **Entrar, marcar, sair.** Cada tela se entende de relance; marcar custa 1 toque. O app não pode virar mais um motivo para ficar no celular.
4. **Sério, mas não cruel.** Falhar faz parte. Nada de vermelho para falha, número negativo ou ícone de erro: o fogo baixa, vira brasa, recomeça.
5. **Acabamento de iPhone.** Fonte do sistema, cantos contínuos, vidro só no que flutua, movimento curto e físico.

## Cor

### Laranja, a cor do fogo

A cor de destaque é o **laranja**. É o fogo literal, então a metáfora se explica sozinha, e é a opção que mais brilha sobre o preto. Todos os papéis abaixo saem dela; os componentes só leem os papéis.

| Papel | Valor | Uso |
|---|---|---|
| `--accent-900` | `#3A1604` | Tom mais fundo: base de gradiente, brasa |
| `--accent-700` | `#B8480C` | Base do fogo e das barras; dia em brasa |
| `--accent-500` | `#FF7A1A` | **A cor.** Botão principal, célula feita, check, bloco "agora" |
| `--accent-300` | `#FFA65C` | Ponta de luz dos gradientes |
| `--accent-100` | `#FFD9A8` | Miolo do fogo aceso; sempre pequeno |
| `--accent-text` | `#FF9A4D` | Texto e ícone de destaque sobre preto (9,2:1) |
| `--on-accent` | `#140700` | Texto sobre `--accent-500` (7,6:1) |
| `--accent-soft` | laranja 14% | Fundo tingido |
| `--accent-glow`, `--accent-glow-soft` | laranja 45% e 16% | Halos de luz |

`--accent-500` como elemento gráfico sobre `--surface-1` tem 7,4:1. `--danger` (`#FF5A5F`) é um vermelho frio reservado a excluir, e nunca aparece em sequência quebrada nem em tarefa atrasada.

### Preto em camadas

`--bg` `#000000` (tela) → `--surface-1` `#0E0E10` (cartões) → `--surface-2` `#17171A` (algo dentro do cartão) → `--surface-3` `#212125` (sheets, popovers, fallback do vidro). Bordas de 1px em `--separator` separam o que a cor não separa. Sombras escuras não funcionam no preto; profundidade vem de borda, camada e luz.

### Texto

`--label` `#F5F5F7` para o principal, `--label-2` para apoio (horário, meta), `--label-3` para o que pode sumir. Todos passam 4,5:1 sobre qualquer superfície.

### Categorias da agenda

Seis tons dessaturados para o usuário escolher por tipo de bloco: `--cat-ardosia` (Faculdade), `--cat-musgo` (Treino), `--cat-areia` (Trabalho), `--cat-argila` (Casa), `--cat-nevoa` (Leitura, mente), `--cat-aco` (Deslocamento). Ficam abaixo da cor de destaque em saturação de propósito: o destaque continua sendo o "agora" e o "feito".

### Escuro e claro

Os dois temas usam os mesmos nomes de token; muda só o valor. O escuro é o padrão (`:root`), o claro entra com `data-theme="light"` e o "Automático" (sem `data-theme`) segue `prefers-color-scheme`. No claro o fundo é `#F2F2F7` com superfícies brancas, `--accent-text` é `#A33F00` e o brilho do fogo tem cerca de metade da força. A tabela de laranjas acima mostra os valores do escuro; os do claro estão na página de cores.

## Vidro

Vidro é a camada de controle que flutua sobre o conteúdo. Usa: tab bar, FAB, cabeçalho que fixa ao rolar, barra de topo de sheet. Nunca usa: cartões, blocos da agenda, listas, grade, barras de progresso.

Receita CSS (classe `lm-glass`): `background: var(--glass-bg)`, `backdrop-filter: blur(var(--blur-glass)) saturate(160%)`, borda 1px `--glass-border`, reflexo de topo em `--glass-highlight`, `--shadow-glass`. Com `prefers-reduced-transparency`, `prefers-contrast: more` ou sem suporte a backdrop-filter, vira `--surface-3` sólido. No máximo 3 elementos de vidro visíveis, nunca vidro sobre vidro, nunca animar o blur. Só o FAB, quando é a ação principal, pode receber cor.

## Tipografia

Uma família: a do sistema (`--font-sans`, SF Pro no iPhone). Números de destaque usam `--font-rounded` (SF Pro Rounded) com `font-variant-numeric: tabular-nums`, para "Dia 47" e "3/5" não pularem.

Escala Apple: large-title 34/41, title-1 28/34, title-2 22/28, title-3 20/25, headline 17/22 semibold, body 17/22, callout 16/21, subhead 15/20, footnote 13/18, eyebrow 12/16 caixa alta, caption 11/13 (mínimo absoluto). Números: numeral-hero 64, numeral-lg 40, numeral-md 22. Sem pesos leves; títulos firmes, apoio em cinza. Texto em `rem` no app para respeitar o tamanho escolhido pela pessoa.

## Espaço e forma

Grade de 4/8: `--space-1` 4 … `--space-7` 48. Margem lateral 16 (`--space-4`), entre cartões 12, entre seções 24 a 32. Área de toque mínima `--tap-min` 44px.

Raios: `--radius-cell` 2,5 (grade do mês), `--radius-tile` 10 (ícone, quadradinho do dia), `--radius-control` 14, `--radius-card` 24, `--radius-sheet` 32, `--radius-pill` para botões, chips, tab bar e FAB. Elemento aninhado usa o raio do pai menos o padding.

## O fogo

O elemento mais importante e a principal fonte de luz. Existe **um único fogo, o do dia**; hábitos não têm sequência própria.

**Quando o dia acende:** com 3 hábitos ou mais, o dia acende se faltar no máximo 1. Com 1 ou 2 hábitos, é preciso fazer todos. Com 5 hábitos, 4 acendem: "3/5 · Falta 1 para acender." Deixar um hábito de lado não apaga o dia.

**Hoje nunca é falha.** Durante o dia, hoje só pode estar pendente ou aceso. Brasa e recomeço falam de **ontem**:

| Estado | Quando | Frase |
|---|---|---|
| Pendente | Hoje ainda não acendeu | "Falta 1 para acender." |
| Aceso | Hoje acendeu | "Dia 47. Fogo aceso." |
| Brasa | Ontem não acendeu, o congelamento da semana protegeu, e hoje ainda não acendeu | "Brasa. Hoje você reacende." |
| Recomeço | Ontem não acendeu sem congelamento, e hoje ainda não acendeu | "De volta à caverna. Hoje o fogo recomeça." |
| Marco | Hoje acendeu e a sequência chegou a 7, 30, 100, 180, 365 ou 730 | "30 dias. Marco alcançado." |

Quando hoje acende, o topo vira aceso, mesmo que ontem tenha sido brasa. Ao lado do fogo, sempre: a sequência (que pode zerar), **"Dia N na caverna"** (que nunca zera) e o estado do congelamento da semana. O momento do marco (componente **MilestoneMoment**) aparece uma vez, sem confete, e fecha com qualquer toque.

## Hábitos e a grade do mês

Todo hábito é diário: ou foi feito, ou não foi. O terceiro estado é **neutro**: dias antes de o hábito existir, o dia da criação sem marcação e os períodos arquivado. Neutro não responde ao toque.

A grade do mês é **só leitura**: uma faixa de 31 quadradinhos por hábito (feito, não feito, vazio, neutro) e a faixa do fogo de cada dia (aceso, brasa, apagado). Tocar num dia abre o **DaySheet**: hoje e ontem podem ser marcados ali, dias anteriores ficam travados.

## Agenda

Blocos e hábitos são **independentes**: marcar um não marca o outro. O bloco tem o próprio feito em 1 toque, com a duração realizada igual à planejada; um segundo toque abre o ajuste (**DurationSheet**). A duração alimenta as metas automáticas da semana.

## Tarefas

Concluir é 1 toque, com aviso de "Desfazer" por 8 segundos. **Atrasada sem castigo:** sem vermelho e sem alerta. Ela sobe para o grupo "Ficaram para trás", ganha um fundo um tom acima e a etiqueta neutra "Desde quinta". O peso vem da posição, não da cor.

## Tela Hoje

Fogo → "Marcar ontem" (só se ontem ficou hábito sem marcar) → hábitos → rotina → tarefas urgentes (a seção some se não houver) → metas da semana, com as do mês a 1 toque. Cada item se marca no próprio lugar; não existe botão "Marcar como feito". A ação principal é o **FAB "+"** de anotar tarefa. Ajustes no ícone do topo. Veja **TelaHoje**.

## Movimento

Curto e físico. Pressionar 100ms (escala 0,97). Marcar 180ms com mola leve. Barra 350ms ease-out. Sheet 300ms seguindo o gesto. Fogo acendendo 420ms. Marco até 1,2s, uma vez, sem confete e sem som. Nada em loop, com duas exceções de espera: o Skeleton (pulso lento) e o spinner.

### Movimento reduzido

| Animação | Com `prefers-reduced-motion` |
|---|---|
| Marcar hábito ou tarefa | preenchimento esmaece em 120ms, sem salto |
| Fogo acendendo | esmaecimento de 200ms, sem anel nem escala |
| Barra de progresso | já aparece no valor, com esmaecimento de 200ms |
| Marco | esmaecimento de 200ms, sem escala |
| Abrir folha, diálogo ou toast | esmaecimento de 200ms, sem deslizar |
| Pressionar botão | opacidade 0,7 no lugar da escala |
| Arrastar na lista | contorno, sem escala |
| Skeleton | parado |
| Spinner | pulso de opacidade, sem giro |
| Chave liga/desliga | muda sem deslizar |

## Ícones

Um conjunto de traço 1,8px com cantos arredondados, herdando `currentColor` (componente **Icon**). Provisório: no app, use Lucide ou SF Symbols no mesmo estilo. Aba ativa ganha traço 2,1.

## Voz

Curta, séria e direta, em português do Brasil. Sem emoji, sem fofura, sem crueldade.

- "Dia 47. Fogo aceso."
- "Falta 1 para acender."
- "Brasa. Hoje você reacende."
- "De volta à caverna. Hoje o fogo recomeça."
- Botões começam com verbo: "Criar hábito", "Anotar tarefa".

Sem pontos, níveis, moedas ou ranking. A gamificação é só o fogo e os marcos.

## Acessibilidade

Texto 4,5:1 ou mais (tabela de cor acima); elementos gráficos 3:1. Nenhum estado depende só de cor. Toque mínimo 44px, com duas exceções: os dias da grade do mês (31 colunas, alternativa pelas setas de dia no DaySheet) e o calendário em telas com menos de 360px. Anel de foco de teclado (`:focus-visible`, token `--focus-ring`) em tudo que é clicável. Respeita `prefers-reduced-motion`, `prefers-contrast` e `prefers-reduced-transparency`. Texto ampliável a 200% sem truncar: em tamanhos grandes, empilhe em vez de cortar.

## Como levar para o app (Vite + React + Tailwind v4)

1. Copie `theme.css` e `components/bundle.css` para `src/styles/`.
2. No `src/index.css`: `@import "./styles/theme.css";` e depois `@import "./styles/bundle.css" layer(components);`. A camada deixa as classes utilitárias vencerem o CSS dos componentes.
3. `theme.css` já mapeia os tokens para o Tailwind (`bg-accent`, `bg-surface-1`, `text-label-2`, `rounded-card`, `text-body`, `shadow-glass`, `tap`, variante `light:`). Nunca use hex numa tela.
4. `components/bundle.js` é um script global (`window.Lume`) feito para as prévias: use como referência de estrutura e estados ao escrever os `.tsx`, e `components/index.d.ts` como contrato de props.
5. Leve `fireNeed(total)` e `fireMissing(done, total)` para a camada de dados, para a tela e o servidor contarem igual.
