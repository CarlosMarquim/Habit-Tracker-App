import { cx } from './classes'

export interface SkeletonProps {
  variant?: 'hoje' | 'habitos' | 'agenda' | 'lista'
  className?: string
}

type Piece = 't' | 'hero' | 's' | 'row' | 'block' | 'seg' | 'week'

const SHAPES: Record<NonNullable<SkeletonProps['variant']>, [Piece, number][]> = {
  hoje: [['t', 1], ['hero', 1], ['s', 1], ['row', 4], ['s', 1], ['block', 2]],
  habitos: [['t', 1], ['seg', 1], ['row', 5]],
  agenda: [['t', 1], ['week', 1], ['block', 5]],
  lista: [['t', 1], ['row', 6]],
}

/** Placeholder de carregamento com a forma da tela. */
export function Skeleton({ variant = 'hoje', className }: SkeletonProps) {
  const pieces = SHAPES[variant].flatMap(([piece, count]) => Array.from({ length: count }, () => piece))
  return (
    <div className={cx('lm-root lm-skel', className)} role="status" aria-label="Carregando" aria-busy="true">
      {pieces.map((piece, i) => (
        <span key={i} className={`lm-skel__b lm-skel__b--${piece}`} />
      ))}
    </div>
  )
}
