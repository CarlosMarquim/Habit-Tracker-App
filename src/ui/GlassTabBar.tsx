import { NavLink } from 'react-router'
import { cx } from './classes'
import { Icon } from './Icon'
import { NAV_ITEMS } from './navItems'

export interface GlassTabBarProps {
  className?: string
}

/** Barra de abas de vidro; a aba ativa vem da rota. */
export function GlassTabBar({ className }: GlassTabBarProps) {
  return (
    <nav className={cx('lm-root lm-glass lm-tabbar', className)} aria-label="Navegação principal">
      {NAV_ITEMS.map((item) => (
        <NavLink key={item.to} to={item.to} end={item.end} className="lm-tab">
          {({ isActive }) => (
            <>
              <Icon name={item.icon} size={24} strokeWidth={isActive ? 2.1 : 1.8} />
              {item.label}
            </>
          )}
        </NavLink>
      ))}
    </nav>
  )
}
