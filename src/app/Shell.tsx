import { useLayoutEffect } from 'react'
import { Outlet, useLocation, useMatch } from 'react-router'
import { OfflineBanner } from '../features/offline/OfflineBanner'
import { useAddTask } from '../features/tasks/useAddTask'
import { OfflineSync } from '../offline/OfflineSync'
import { Fab } from '../ui/Fab'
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
  const addTask = useAddTask()
  const inToday = useMatch('/')
  const inTasks = useMatch('/tarefas')

  useLayoutEffect(() => {
    document.documentElement.scrollTop = 0
  }, [pathname])

  return (
    <div className="lm-root app-shell">
      <OfflineSync />
      {wide ? (
        <div className="app-side">
          <SideNav onAdd={addTask} />
        </div>
      ) : null}
      <main className="app-main">
        <OfflineBanner />
        <Outlet />
      </main>
      {!wide && tabBar ? (
        <div className="app-tabbar">
          <GlassTabBar />
          {inToday || inTasks ? <Fab accent className="flex-none" onClick={addTask} /> : null}
        </div>
      ) : null}
    </div>
  )
}
