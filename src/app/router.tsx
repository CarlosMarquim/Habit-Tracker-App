import { Navigate, Route, Routes } from 'react-router'
import { AgendaScreen } from '../features/agenda/AgendaScreen'
import { BaseRoutineScreen } from '../features/agenda/BaseRoutineScreen'
import { BlockTypesScreen } from '../features/agenda/BlockTypesScreen'
import { GoalsScreen } from '../features/goals/GoalsScreen'
import { HabitsScreen } from '../features/habits/HabitsScreen'
import { OnboardingScreen } from '../features/onboarding/OnboardingScreen'
import { StartGate } from '../features/onboarding/StartGate'
import { SettingsScreen } from '../features/settings/SettingsScreen'
import { ThemeSync } from '../features/settings/ThemeSync'
import { AddTaskProvider } from '../features/tasks/AddTaskProvider'
import { TasksScreen } from '../features/tasks/TasksScreen'
import { TodayScreen } from '../features/today/TodayScreen'
import { Shell } from './Shell'

export function AppRoutes() {
  return (
    <AddTaskProvider>
      <ThemeSync />
      <Routes>
        <Route element={<StartGate />}>
          <Route element={<Shell />}>
            <Route index element={<TodayScreen />} />
            <Route path="tarefas" element={<TasksScreen />} />
            <Route path="habitos" element={<HabitsScreen />} />
            <Route path="agenda" element={<AgendaScreen />} />
            <Route path="agenda/rotina" element={<BaseRoutineScreen />} />
            <Route path="agenda/tipos" element={<BlockTypesScreen />} />
            <Route path="metas" element={<GoalsScreen />} />
          </Route>
        </Route>
        <Route element={<Shell tabBar={false} />}>
          <Route path="ajustes" element={<SettingsScreen />} />
        </Route>
        <Route path="comecar" element={<OnboardingScreen />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AddTaskProvider>
  )
}
