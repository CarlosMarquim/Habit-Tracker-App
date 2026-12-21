import { useLayoutEffect } from 'react'
import { Outlet, useLocation } from 'react-router'
import { GlassTabBar } from '../ui/GlassTabBar'
import { SideNav } from '../ui/SideNav'
import { useMediaQuery } from './useMediaQuery'

export interface ShellProps {
  /** Ajustes não tem barra de abas no celular: volta-se pelo botão do topo. */
  tabBar?: boolean
}

/** Moldura das áreas: barra de abas até 1023 px, menu lateral a partir de 1024 px. */
export function Shell({ tabBar = true }: ShellProps) {
  const wide = useMediaQuery('(min-width: 1024px)')
  const { pathname } = useLocation()

  useLayoutEffect(() => {
    document.documentElement.scrollTop = 0
  }, [pathname])

  return (
    <div className="lm-root app-shell">
      {wide ? (
        <div className="app-side">
          <SideNav />
        </div>
      ) : null}
      <main className="app-main">
        <Outlet />
      </main>
      {!wide && tabBar ? (
        <div className="app-tabbar">
          <GlassTabBar />
        </div>
      ) : null}
    </div>
  )
}
