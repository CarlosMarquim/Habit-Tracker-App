import { weekStart, type CalendarDate, type Weekday } from '../domain/dates'
import type { BaseBlock, WeekBlock } from '../domain/agenda'
import type { Goal } from '../domain/goals'
import type { DoneIndex } from '../domain/habits'
import type { Task } from '../domain/tasks'
import type { BlockType, HabitRecord, Profile } from './records'
import type {
  BaseBlockRow, BlockTypeRow, GoalRow, HabitLogRow, HabitRow, ProfileRow, TaskRow, WeekBlockRow,
} from './rows'

export function profileFromRow(row: ProfileRow): Profile {
  return { id: row.id, name: row.name, theme: row.theme }
}

export function habitFromRow(row: HabitRow): HabitRecord {
  return {
    id: row.id,
    name: row.name,
    icon: row.icon,
    color: row.color,
    targetText: row.target_text,
    position: row.position,
    periods: row.periods
      .map((p) => ({ start: p.start, end: p.end }))
      .sort((a, b) => (a.start < b.start ? -1 : a.start > b.start ? 1 : 0)),
  }
}

export function habitToRow(habit: HabitRecord): HabitRow {
  return {
    id: habit.id,
    name: habit.name,
    icon: habit.icon,
    color: habit.color,
    target_text: habit.targetText,
    position: habit.position,
    periods: habit.periods.map((p) => ({ start: p.start, end: p.end })),
  }
}

export function doneIndexFromRows(rows: HabitLogRow[]): DoneIndex {
  const index = new Map<CalendarDate, Set<string>>()
  for (const row of rows) {
    if (!row.done) continue
    const ids = index.get(row.date) ?? new Set<string>()
    ids.add(row.habit_id)
    index.set(row.date, ids)
  }
  return index
}

export function blockTypeFromRow(row: BlockTypeRow): BlockType {
  return { id: row.id, name: row.name, color: row.color }
}

export function blockTypeToRow(type: BlockType): BlockTypeRow {
  return { id: type.id, name: type.name, color: type.color }
}

export function baseBlockFromRow(row: BaseBlockRow): BaseBlock {
  return {
    id: row.id,
    weekday: row.weekday as Weekday,
    start: row.start_time,
    end: row.end_time,
    typeId: row.type_id,
    detail: row.detail,
  }
}

export function baseBlockToRow(block: BaseBlock): BaseBlockRow {
  return {
    id: block.id,
    weekday: block.weekday,
    start_time: block.start,
    end_time: block.end,
    type_id: block.typeId,
    detail: block.detail,
  }
}

export function baseBlockPatchToRow(patch: Partial<Omit<BaseBlock, 'id'>>): Partial<BaseBlockRow> {
  const row: Partial<BaseBlockRow> = {}
  if (patch.weekday !== undefined) row.weekday = patch.weekday
  if (patch.start !== undefined) row.start_time = patch.start
  if (patch.end !== undefined) row.end_time = patch.end
  if (patch.typeId !== undefined) row.type_id = patch.typeId
  if (patch.detail !== undefined) row.detail = patch.detail
  return row
}

export function weekBlockFromRow(row: WeekBlockRow): WeekBlock {
  return {
    id: row.id,
    date: row.date,
    start: row.start_time,
    end: row.end_time,
    typeId: row.type_id,
    detail: row.detail,
    done: row.done,
    actualMinutes: row.actual_minutes,
    origin: row.origin,
  }
}

export function weekBlockToRow(block: WeekBlock): WeekBlockRow {
  return {
    id: block.id,
    week_start: weekStart(block.date),
    date: block.date,
    start_time: block.start,
    end_time: block.end,
    type_id: block.typeId,
    detail: block.detail,
    done: block.done,
    actual_minutes: block.actualMinutes,
    origin: block.origin,
  }
}

/** O dia muda só dentro da mesma semana, então `week_start` não vai junto; o banco recusa o que sair dela. */
export function weekBlockPatchToRow(patch: Partial<Omit<WeekBlock, 'id' | 'origin'>>): Partial<WeekBlockRow> {
  const row: Partial<WeekBlockRow> = {}
  if (patch.date !== undefined) row.date = patch.date
  if (patch.start !== undefined) row.start_time = patch.start
  if (patch.end !== undefined) row.end_time = patch.end
  if (patch.typeId !== undefined) row.type_id = patch.typeId
  if (patch.detail !== undefined) row.detail = patch.detail
  if (patch.done !== undefined) row.done = patch.done
  if (patch.actualMinutes !== undefined) row.actual_minutes = patch.actualMinutes
  return row
}

export function goalFromRow(row: GoalRow, linkedTypeIds: string[]): Goal {
  return {
    id: row.id,
    layer: row.layer,
    period: row.period,
    title: row.title,
    kind: row.kind,
    target: row.target,
    unit: row.unit,
    manualProgress: row.manual_progress,
    done: row.done,
    parentId: row.parent_id,
    linkedTypeIds: [...linkedTypeIds],
    autoMode: row.auto_mode,
  }
}

export function goalToRow(goal: Goal): GoalRow {
  return {
    id: goal.id,
    layer: goal.layer,
    period: goal.period,
    title: goal.title,
    kind: goal.kind,
    target: goal.target,
    unit: goal.unit,
    manual_progress: goal.manualProgress,
    done: goal.done,
    parent_id: goal.parentId,
    auto_mode: goal.autoMode,
  }
}

/** Só os campos da tabela `goals` presentes em `patch`: as ligações com tipos de bloco vão à parte. */
export function goalPatchToRow(patch: Partial<Omit<Goal, 'id'>>): Partial<GoalRow> {
  const row: Partial<GoalRow> = {}
  if (patch.layer !== undefined) row.layer = patch.layer
  if (patch.period !== undefined) row.period = patch.period
  if (patch.title !== undefined) row.title = patch.title
  if (patch.kind !== undefined) row.kind = patch.kind
  if (patch.target !== undefined) row.target = patch.target
  if (patch.unit !== undefined) row.unit = patch.unit
  if (patch.manualProgress !== undefined) row.manual_progress = patch.manualProgress
  if (patch.done !== undefined) row.done = patch.done
  if (patch.parentId !== undefined) row.parent_id = patch.parentId
  if (patch.autoMode !== undefined) row.auto_mode = patch.autoMode
  return row
}

export function taskFromRow(row: TaskRow): Task {
  return {
    id: row.id,
    title: row.title,
    due: row.due,
    createdAt: new Date(row.created_at).toISOString(),
    completedOn: row.completed_on,
  }
}

export function taskToRow(task: Task): TaskRow {
  return {
    id: task.id,
    title: task.title,
    due: task.due,
    created_at: task.createdAt,
    completed_on: task.completedOn,
  }
}

/** Só os campos presentes em `patch`: os que faltam não vão para o banco. */
export function taskPatchToRow(patch: Partial<Pick<Task, 'title' | 'due' | 'completedOn'>>): Partial<TaskRow> {
  const row: Partial<TaskRow> = {}
  if (patch.title !== undefined) row.title = patch.title
  if (patch.due !== undefined) row.due = patch.due
  if (patch.completedOn !== undefined) row.completed_on = patch.completedOn
  return row
}
