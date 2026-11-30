import type { Attendance } from './types'

export const MIN_ATTENDANCE = 0.75
export const DEFAULT_CLASS_HOURS = 2

export type AbsenceStatus = 'ok' | 'warning' | 'failed'

export interface AbsenceSummary {
  /** Limite de faltas em horas (25% da carga horária). */
  limit: number
  /** Horas de falta lançadas. */
  used: number
  /** Horas que ainda pode faltar (0 se passou). */
  remaining: number
  /** Aulas que ainda pode faltar, considerando aulas de `classHours`. */
  remainingClasses: number
  /** Aulas perdidas (horas usadas ÷ horas por aula). */
  usedClasses: number
  status: AbsenceStatus
}

export function absenceLimit(hours: number): number {
  return hours * (1 - MIN_ATTENDANCE)
}

export function summarizeAbsences(
  hours: number,
  records: Attendance[],
  classHours = DEFAULT_CLASS_HOURS,
): AbsenceSummary {
  const limit = absenceLimit(hours)
  const used = records.filter((r) => r.status === 'absent').reduce((s, r) => s + r.hours, 0)
  const remaining = Math.max(0, limit - used)
  let status: AbsenceStatus = 'ok'
  if (used > limit) status = 'failed'
  else if (remaining <= limit * 0.25) status = 'warning'
  return {
    limit,
    used,
    remaining,
    remainingClasses: Math.floor(remaining / classHours),
    usedClasses: Math.round((used / classHours) * 10) / 10,
    status,
  }
}
