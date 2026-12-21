import {
  Archive, BookOpen, CalendarDays, Check, ChevronDown, ChevronLeft, ChevronRight, CircleCheck, Clock, Code, Droplet, Dumbbell,
  Feather, Flame, Footprints, GripHorizontal, Heart, House, Lamp, Languages, LayoutGrid, Lock, Minus, Moon,
  Plus, Repeat, Settings, Share, Snowflake, SquarePlus, Sun, Target, Trash2, Utensils, WifiOff, X,
  type LucideIcon,
} from 'lucide-react'

const ICONS = {
  hoje: House,
  tarefas: CircleCheck,
  habitos: LayoutGrid,
  agenda: CalendarDays,
  metas: Target,
  mais: Plus,
  menos: Minus,
  ajustes: Settings,
  check: Check,
  gelo: Snowflake,
  fogo: Flame,
  livro: BookOpen,
  codigo: Code,
  corrida: Footprints,
  agua: Droplet,
  lua: Moon,
  idioma: Languages,
  lixo: Trash2,
  cadeado: Lock,
  relogio: Clock,
  seta: ChevronRight,
  voltar: ChevronLeft,
  fechar: X,
  halter: Dumbbell,
  prato: Utensils,
  vela: Lamp,
  sol: Sun,
  coracao: Heart,
  pena: Feather,
  compartilhar: Share,
  'adicionar-tela': SquarePlus,
  semrede: WifiOff,
  arquivo: Archive,
  baixo: ChevronDown,
  repetir: Repeat,
  arrastar: GripHorizontal,
} satisfies Record<string, LucideIcon>

export type IconName = keyof typeof ICONS

export interface IconProps {
  name: IconName
  size?: number
  strokeWidth?: number
  filled?: boolean
}

/** Desenha o ícone do Lume com lucide-react; nome desconhecido desenha `habitos`. */
export function Icon({ name, size = 24, strokeWidth = 1.8, filled }: IconProps) {
  const Glyph: LucideIcon = (ICONS as Record<string, LucideIcon>)[name] ?? ICONS.habitos
  return <Glyph size={size} strokeWidth={strokeWidth} fill={filled ? 'currentColor' : 'none'} aria-hidden="true" focusable="false" />
}
