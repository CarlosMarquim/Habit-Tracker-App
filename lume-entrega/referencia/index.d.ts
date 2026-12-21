type FireState = 'pendente' | 'aceso' | 'brasa' | 'apagado' | 'marco';
type IconName = 'hoje' | 'tarefas' | 'habitos' | 'agenda' | 'metas' | 'mais' | 'menos' | 'ajustes' | 'check' | 'gelo' | 'fogo' | 'livro' | 'codigo' | 'corrida' | 'agua' | 'lua' | 'idioma' | 'lixo' | 'cadeado' | 'relogio' | 'seta' | 'voltar' | 'fechar' | 'halter' | 'prato' | 'vela' | 'sol' | 'coracao' | 'pena' | 'compartilhar' | 'adicionar-tela' | 'semrede' | 'arquivo' | 'baixo' | 'repetir' | 'arrastar';
/** O fogo do dia. */
export interface FlameProps { state?: FireState; size?: number; label?: string }
/** Topo da Hoje. Calcula o estado a partir de done/total/yesterday, salvo se `state` vier. */
export interface FireHeaderProps { done: number; total: number; yesterday?: 'aceso' | 'brasa' | 'apagado'; milestone?: boolean; streak: number; caveDay: number; freeze?: 'disponivel' | 'usado'; state?: FireState; message?: string; flameSize?: number }
export interface MilestoneMomentProps { days: 7 | 30 | 100 | 180 | 365 | 730; line?: string; onDone?: () => void }
export interface ButtonProps { variant?: 'primary' | 'secondary' | 'ghost' | 'destructive'; size?: 'sm' | 'md' | 'lg'; icon?: IconName; loading?: boolean; loadingLabel?: string; fullWidth?: boolean; disabled?: boolean; onClick?: () => void; children?: any }
export interface GlassTabBarProps { active?: 'hoje' | 'tarefas' | 'habitos' | 'agenda' | 'metas'; onChange?: (id: string) => void }
export interface FabProps { accent?: boolean; icon?: IconName; label?: string; onClick?: () => void }
export interface HabitCheckProps { state?: 'pendente' | 'feito' | 'neutro'; locked?: boolean; label?: string; onToggle?: () => void }
export interface HabitRowProps { name: string; meta?: string; icon?: IconName; month?: string; state?: 'pendente' | 'feito' | 'neutro'; locked?: boolean; onToggle?: () => void }
/** Células: f feito, x não feito, e vazio, n neutro. */
export interface HabitGridProps { month?: string; days?: number; today?: number; dayStates?: ('aceso' | 'brasa' | 'apagado' | '')[]; habits: { name: string; days: ('f' | 'x' | 'e' | 'n')[] }[]; onDayClick?: (day: number) => void; onPrev?: () => void; onNext?: () => void; nextDisabled?: boolean }
export interface DaySheetProps { title: string; subtitle?: string; editable?: boolean; unlitState?: FireState; habits: { name: string; meta?: string; icon?: IconName; state: 'pendente' | 'feito' | 'neutro' }[]; onToggle?: (index: number) => void; onClose?: () => void; inline?: boolean; onPrevDay?: () => void; onNextDay?: () => void }
export interface AgendaBlockProps { start: string; end?: string; type: string; detail?: string; category?: 'ardosia' | 'musgo' | 'areia' | 'argila' | 'nevoa' | 'aco' | 'accent'; now?: boolean; past?: boolean; done?: boolean; planned?: number; actual?: number | null; onToggle?: () => void; onAdjust?: () => void }
export interface DurationSheetProps { block?: string; planned: number; actual?: number | null; onSave?: (minutes: number) => void; onUnmark?: () => void; onClose?: () => void; inline?: boolean }
export interface TaskRowProps { title: string; due?: string; overdue?: boolean; done?: boolean; onToggle?: () => void; onOpen?: () => void }
export interface ToastProps { message: string; icon?: IconName; onUndo?: () => void; undoLabel?: string }
export interface SheetProps { title: string; subtitle?: string; open?: boolean; onClose?: () => void; onSave?: () => void; saveLabel?: string; cancelLabel?: string; inline?: boolean; children?: any }
export interface ProgressBarProps { value: number; max?: number; label?: string; size?: 'md' | 'lg'; showValue?: boolean; format?: (v: number, m: number) => any }
export interface CardProps { eyebrow?: string; glow?: boolean; children?: any }
export interface IconProps { name: IconName; size?: number; strokeWidth?: number; filled?: boolean }
export interface TextFieldProps { label: string; value?: string; defaultValue?: string; placeholder?: string; hint?: string; error?: string; disabled?: boolean; type?: 'text' | 'email' | 'number'; inputMode?: string; autoComplete?: string; autoFocus?: boolean; maxLength?: number; onChange?: (value: string) => void; forceState?: 'focus' | 'pressed' }
export interface CodeInputProps { length?: number; value?: string; onChange?: (digits: string) => void; onComplete?: (digits: string) => void; status?: 'idle' | 'enviando' | 'erro'; pasted?: boolean; error?: string; hint?: string; autoFocus?: boolean; label?: string }
export interface SegmentedControlProps { options: string[]; value: string; onChange?: (value: string) => void; label: string; disabled?: boolean; forceIndex?: number; forceState?: 'focus' | 'pressed' }
export interface IconPickerProps { value: string; onChange?: (icon: string) => void; icons?: string[]; label?: string; disabled?: boolean; forceIndex?: number; forceState?: 'focus' | 'pressed' }
export interface ConfirmDialogProps { title: string; text: string; confirmLabel: string; cancelLabel?: string; tone?: 'danger' | 'neutral'; loading?: boolean; open?: boolean; inline?: boolean; onConfirm?: () => void; onCancel?: () => void }
export interface StepperProps { value: number; onChange?: (value: number) => void; unit?: string; label?: string; step?: number; min?: number; max?: number; quickSteps?: number[]; note?: string; disabled?: boolean; forceState?: 'focus' | 'pressed' }
export interface DateFieldProps { value?: string /* AAAA-MM-DD */; today?: string; onChange?: (date: string) => void; label?: string; disabled?: boolean; open?: boolean }
export interface CalendarProps { value?: string; today: string; min?: string; onChange?: (date: string) => void }
export interface ChipGroupProps { options: string[]; value: string | string[]; multiple?: boolean; disabled?: boolean; label?: string; onChange?: (v: any) => void }
export interface SwitchProps { label: string; checked: boolean; disabled?: boolean; onChange?: (v: boolean) => void }
export interface ColorSwatchesProps { value: 'ardosia' | 'musgo' | 'areia' | 'argila' | 'nevoa' | 'aco'; label?: string; onChange?: (v: string) => void }
export interface ListRowProps { title: string; subtitle?: string; icon?: IconName; chevron?: boolean; trailing?: any; onClick?: () => void; disabled?: boolean; dragHandle?: boolean; dragging?: boolean; onMove?: (dir: -1 | 1) => void; handleProps?: object; forceState?: 'focus' | 'pressed' }
export interface ListGroupProps { title?: string; footer?: string; collapsible?: boolean; defaultOpen?: boolean; children?: any }
export interface BannerProps { kind?: 'offline' | 'salvando' | 'exige-internet'; message?: string; pending?: number }
export interface SkeletonProps { variant?: 'hoje' | 'habitos' | 'agenda' }
export interface ScreenHeaderProps { title: string; eyebrow?: string; action?: { icon: IconName; label: string; onClick?: () => void }; onBack?: () => void }
export interface PeriodNavProps { label: string; sub?: string; prevLabel?: string; nextLabel?: string; prevDisabled?: boolean; nextDisabled?: boolean; onPrev?: () => void; onNext?: () => void }
export interface WeekStripProps { days: { date: string; weekday: string; day: number }[]; value: string; today?: string; onChange?: (date: string) => void }
export interface EmptyStateProps { icon: IconName; text: string; actionLabel?: string; onAction?: () => void }
export interface SideNavProps { active: 'hoje' | 'tarefas' | 'habitos' | 'agenda' | 'metas'; onChange?: (id: string) => void; onAdd?: () => void; onSettings?: () => void }
export interface AmbientLightProps { state: 'pendente' | 'aceso' | 'brasa' | 'apagado' | 'marco' }
