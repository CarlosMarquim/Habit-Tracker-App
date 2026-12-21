import { NavLink } from 'react-router'
import { Button } from './Button'
import { cx } from './classes'
import { Icon } from './Icon'
import { NAV_ITEMS } from './navItems'

export interface SideNavProps {
  /** Sem ele, o botão "Anotar tarefa" não aparece. */
  onAdd?: () => void
  className?: string
}

/** Menu lateral da tela larga. */
export function SideNav({ onAdd, className }: SideNavProps) {
  return (
    <nav className={cx('lm-root lm-glass lm-side', className)} aria-label="Navegação principal">
      <p className="lm-side__brand">
        <Icon name="fogo" size={20} />
        Lume
      </p>
      {NAV_ITEMS.map((item) => (
        <NavLink key={item.to} to={item.to} end={item.end} className="lm-side__item">
          <Icon name={item.icon} size={20} />
          {item.label}
        </NavLink>
      ))}
      <div className="lm-side__foot">
        {onAdd ? <Button fullWidth onClick={onAdd}>Anotar tarefa</Button> : null}
        <NavLink to="/ajustes" className="lm-btn lm-btn--ghost lm-btn--full">Ajustes</NavLink>
      </div>
    </nav>
  )
}
