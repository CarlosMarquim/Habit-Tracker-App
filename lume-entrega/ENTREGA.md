# Entrega para o programador

## Componentes e props

39 componentes: 18 do Lume original, 11 pedidos no fechamento e 10 criados durante as telas.

## Originais

### Flame
```ts
state?: FireState; size?: number; label?: string
```

### FireHeader
```ts
done: number; total: number; yesterday?: 'aceso' | 'brasa' | 'apagado'; milestone?: boolean; streak: number; caveDay: number; freeze?: 'disponivel' | 'usado'; state?: FireState; message?: string; flameSize?: number
```

### MilestoneMoment
```ts
days: 7 | 30 | 100 | 180 | 365 | 730; line?: string; onDone?: () => void
```

### Button
```ts
variant?: 'primary' | 'secondary' | 'ghost' | 'destructive'; size?: 'sm' | 'md' | 'lg'; icon?: IconName; loading?: boolean; loadingLabel?: string; fullWidth?: boolean; disabled?: boolean; onClick?: () => void; children?: any
```

### GlassTabBar
```ts
active?: 'hoje' | 'tarefas' | 'habitos' | 'agenda' | 'metas'; onChange?: (id: string) => void
```

### Fab
```ts
accent?: boolean; icon?: IconName; label?: string; onClick?: () => void
```

### HabitCheck
```ts
state?: 'pendente' | 'feito' | 'neutro'; locked?: boolean; label?: string; onToggle?: () => void
```

### HabitRow
```ts
name: string; meta?: string; icon?: IconName; month?: string; state?: 'pendente' | 'feito' | 'neutro'; locked?: boolean; onToggle?: () => void
```

### HabitGrid
```ts
month?: string; days?: number; today?: number; dayStates?: ('aceso' | 'brasa' | 'apagado' | '')[]; habits: { name: string; days: ('f' | 'x' | 'e' | 'n')[] }[]; onDayClick?: (day: number) => void; onPrev?: () => void; onNext?: () => void; nextDisabled?: boolean
```

### DaySheet
```ts
title: string; subtitle?: string; editable?: boolean; unlitState?: FireState; habits: { name: string; meta?: string; icon?: IconName; state: 'pendente' | 'feito' | 'neutro' }[]; onToggle?: (index: number) => void; onClose?: () => void; inline?: boolean; onPrevDay?: () => void; onNextDay?: () => void
```

### AgendaBlock
```ts
start: string; end?: string; type: string; detail?: string; category?: 'ardosia' | 'musgo' | 'areia' | 'argila' | 'nevoa' | 'aco' | 'accent'; now?: boolean; past?: boolean; done?: boolean; planned?: number; actual?: number | null; onToggle?: () => void; onAdjust?: () => void
```

### DurationSheet
```ts
block?: string; planned: number; actual?: number | null; onSave?: (minutes: number) => void; onUnmark?: () => void; onClose?: () => void; inline?: boolean
```

### TaskRow
```ts
title: string; due?: string; overdue?: boolean; done?: boolean; onToggle?: () => void; onOpen?: () => void
```

### Toast
```ts
message: string; icon?: IconName; onUndo?: () => void; undoLabel?: string
```

### Sheet
```ts
title: string; subtitle?: string; open?: boolean; onClose?: () => void; onSave?: () => void; saveLabel?: string; cancelLabel?: string; inline?: boolean; children?: any
```

### ProgressBar
```ts
value: number; max?: number; label?: string; size?: 'md' | 'lg'; showValue?: boolean; format?: (v: number, m: number) => any
```

### Card
```ts
eyebrow?: string; glow?: boolean; children?: any
```

### Icon
```ts
name: IconName; size?: number; strokeWidth?: number; filled?: boolean
```

## Pedidos no fechamento

### TextField
```ts
label: string; value?: string; defaultValue?: string; placeholder?: string; hint?: string; error?: string; disabled?: boolean; type?: 'text' | 'email' | 'number'; inputMode?: string; autoComplete?: string; autoFocus?: boolean; maxLength?: number; onChange?: (value: string) => void; forceState?: 'focus' | 'pressed'
```

### CodeInput
```ts
length?: number; value?: string; onChange?: (digits: string) => void; onComplete?: (digits: string) => void; status?: 'idle' | 'enviando' | 'erro'; pasted?: boolean; error?: string; hint?: string; autoFocus?: boolean; label?: string
```

### SegmentedControl
```ts
options: string[]; value: string; onChange?: (value: string) => void; label: string; disabled?: boolean; forceIndex?: number; forceState?: 'focus' | 'pressed'
```

### IconPicker
```ts
value: string; onChange?: (icon: string) => void; icons?: string[]; label?: string; disabled?: boolean; forceIndex?: number; forceState?: 'focus' | 'pressed'
```

### ConfirmDialog
```ts
title: string; text: string; confirmLabel: string; cancelLabel?: string; tone?: 'danger' | 'neutral'; loading?: boolean; open?: boolean; inline?: boolean; onConfirm?: () => void; onCancel?: () => void
```

### Stepper
```ts
value: number; onChange?: (value: number) => void; unit?: string; label?: string; step?: number; min?: number; max?: number; quickSteps?: number[]; note?: string; disabled?: boolean; forceState?: 'focus' | 'pressed'
```

### DateField
```ts
value?: string /* AAAA-MM-DD */; today?: string; onChange?: (date: string) => void; label?: string; disabled?: boolean; open?: boolean
```

### ListRow
```ts
title: string; subtitle?: string; icon?: IconName; chevron?: boolean; trailing?: any; onClick?: () => void; disabled?: boolean; dragHandle?: boolean; dragging?: boolean; onMove?: (dir: -1 | 1) => void; handleProps?: object; forceState?: 'focus' | 'pressed'
```

### ListGroup
```ts
title?: string; footer?: string; collapsible?: boolean; defaultOpen?: boolean; children?: any
```

### Banner
```ts
kind?: 'offline' | 'salvando' | 'exige-internet'; message?: string; pending?: number
```

### Skeleton
```ts
variant?: 'hoje' | 'habitos' | 'agenda'
```

## Criados durante as telas

### ChipGroup
```ts
options: string[]; value: string | string[]; multiple?: boolean; disabled?: boolean; label?: string; onChange?: (v: any) => void
```

### Calendar
```ts
value?: string; today: string; min?: string; onChange?: (date: string) => void
```

### ScreenHeader
```ts
title: string; eyebrow?: string; action?: { icon: IconName; label: string; onClick?: () => void }; onBack?: () => void
```

### PeriodNav
```ts
label: string; sub?: string; prevLabel?: string; nextLabel?: string; prevDisabled?: boolean; nextDisabled?: boolean; onPrev?: () => void; onNext?: () => void
```

### WeekStrip
```ts
days: { date: string; weekday: string; day: number }[]; value: string; today?: string; onChange?: (date: string) => void
```

### Switch
```ts
label: string; checked: boolean; disabled?: boolean; onChange?: (v: boolean) => void
```

### ColorSwatches
```ts
value: 'ardosia' | 'musgo' | 'areia' | 'argila' | 'nevoa' | 'aco'; label?: string; onChange?: (v: string) => void
```

### EmptyState
```ts
icon: IconName; text: string; actionLabel?: string; onAction?: () => void
```

### SideNav
```ts
active: 'hoje' | 'tarefas' | 'habitos' | 'agenda' | 'metas'; onChange?: (id: string) => void; onAdd?: () => void; onSettings?: () => void
```

### AmbientLight
```ts
state: 'pendente' | 'aceso' | 'brasa' | 'apagado' | 'marco'
```

## Peças novas fora do Lume original

- **ChipGroup**: opções em pílulas (dias da semana, atalhos).
- **Calendar**: calendário do DateField.
- **ScreenHeader**: título da tela, data e ação do topo.
- **PeriodNav**: navegação entre meses, semanas ou dias.
- **WeekStrip**: faixa da semana na Agenda.
- **Switch**: chave liga/desliga.
- **ColorSwatches**: escolha da cor de categoria.
- **EmptyState**: tela vazia com uma frase.
- **SideNav**: navegação lateral a partir de 1024px.
- **AmbientLight**: luz do fogo no topo da tela.
- **Ícones novos**: halter, prato, vela, sol, coração, pena, compartilhar, adicionar à tela, sem rede, arquivo, seta para baixo, repetir e alças de arrastar.
- **Extensões**: DaySheet ganhou setas de dia; TaskRow e as faixas da grade passaram a responder ao teclado; o Desfazer do toast ganhou área de 44px.
- **Tokens novos**: foco, véus (scrim), lentes e brilhos do vidro, botão da chave, sombra de arrasto, luz ambiente, raios `box` e `mark`, textos `micro` e `numeral-marco`, durações de movimento.
- **Modificadores das telas**: luz ambiente por estado do fogo e modo "Editar ordem" na lista de hábitos.

## Decisões tomadas sem pedido

**Comportamento**
- Semana começa na segunda; "Semana que vem" é a próxima segunda.
- A nova ordem de hábitos vale também em Hoje e na grade; reordenar exige internet.
- Apagar um hábito criado hoje remove também a marcação do dia.
- ConfirmDialog abre com foco em Cancelar e Esc cancela. Tom `danger` para apagar e `neutral` para sair da conta, que não destrói dados.
- Skeleton só deve aparecer após 150ms de espera (regra do app, fora do componente).
- SideNav substitui a barra de abas a partir de 1024px.
- Metas novas pelo "+" do cabeçalho; rotina base e tipos atrás do ícone do topo da Agenda.

**Texto e ordem**
- Hábitos alterna entre Lista e Mês.
- Meta numérica sem alvo mostra só o valor.
- Botão do Google sem logotipo.
- Telas longas em altura total; datas de exemplo em torno de 18/12/2026.

**Visual**
- Vermelho só em apagar. Erro de campo usa a cor do texto principal, borda e uma frase.
- Temas com ids `dark` e `light`; sem `data-theme` o sistema decide.
- Splash com a chama sozinha, sem nome; ícone sempre no fundo escuro.
- Barra de status `default` no iOS, para acompanhar o `theme-color`.

## Pontos em aberto

1. **Congelamento e "Marcar ontem".** Se o usuário marcar ontem depois de o congelamento ser gasto, o que acontece? Sugestão: a brasa é provisória até o fim de hoje e o congelamento volta se ontem acender.
2. **Hábito criado hoje.** Contar para o fogo já no dia da criação pode apagar um dia quase completo. Sugestão: contar a partir do dia seguinte.
3. **Sair da conta com fila offline.** Sugestão: bloquear até sincronizar.
4. **Tarefa criada offline** não pode ser editada antes de sincronizar. Sugestão: permitir editar o que ainda está na fila.
5. **Reordenar por toque sem arrastar.** O teclado move pelas setas na alça; falta um "Subir / Descer" para quem usa leitor de tela no celular.
6. **Grade do mês.** Cada dia tem cerca de 10px de largura, abaixo de 44px.
7. **Splash por tema no iOS.** A media query `prefers-color-scheme` nas imagens de abertura não é confiável em toda versão; teste em aparelho. O manifest aceita uma cor só (usei o preto).
8. **Ardósia e aço** ficam parecidas no escuro, que não mudei por já estar aprovado. No claro a menor diferença é entre musgo e areia. A cor sempre vem acompanhada do nome do tipo.
9. **Medidas de geometria** (larguras, alturas e paddings internos) seguem literais dentro do `bundle.css`. Cores, tipografia, raios, espaços principais e movimento usam tokens.
10. **Componentes em `.tsx`** ainda precisam ser escritos; o bundle é referência.
11. Nome "Lume" e ícones de traço são provisórios (trocar por Lucide ou SF Symbols).

## Arquivos do PWA

`public/icons` (192, 512, maskable, apple-touch, favicon), `public/splash` (10 tamanhos de iPhone, dois temas), `public/manifest.webmanifest`, `index-head.html` e `theme.ts` (tema manual e cor da barra de status). Barra de status: `#000000` no escuro e `#F2F2F7` no claro.
