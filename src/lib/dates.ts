/** Datas são guardadas como texto local "AAAA-MM-DD" para não sofrer com fuso horário. */

export function toISODate(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function parseISODate(s: string): Date {
  const [y, m, d] = s.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function today(): string {
  return toISODate(new Date())
}

export function addDays(s: string, n: number): string {
  const d = parseISODate(s)
  d.setDate(d.getDate() + n)
  return toISODate(d)
}

/** Segunda-feira da semana de `s`. */
export function startOfWeek(s: string): string {
  const d = parseISODate(s)
  const wd = d.getDay()
  const diff = wd === 0 ? -6 : 1 - wd
  return addDays(s, diff)
}

export function weekday(s: string): number {
  return parseISODate(s).getDay()
}

export function minutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number)
  return h * 60 + m
}

export function nowHHMM(d = new Date()): string {
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

export const WEEKDAYS_SHORT = ['DOM', 'SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB']
export const WEEKDAYS_LONG = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado']
export const MONTHS = [
  'janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho',
  'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro',
]

export function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1)
}

/** "03/12" */
export function shortDate(s: string): string {
  const [, m, d] = s.split('-')
  return `${d}/${m}`
}

/** "Quinta, 3 de dezembro" */
export function longDate(s: string): string {
  const d = parseISODate(s)
  return `${WEEKDAYS_LONG[d.getDay()]}, ${d.getDate()} de ${MONTHS[d.getMonth()]}`
}

/** "Hoje", "Amanhã" ou "Qui, 03/12" */
export function relativeDay(s: string, ref = today()): string {
  if (s === ref) return 'Hoje'
  if (s === addDays(ref, 1)) return 'Amanhã'
  const d = parseISODate(s)
  return `${capitalize(WEEKDAYS_SHORT[d.getDay()].toLowerCase())}, ${shortDate(s)}`
}

export function daysBetween(a: string, b: string): number {
  return Math.round((parseISODate(b).getTime() - parseISODate(a).getTime()) / 86400000)
}

export function formatHours(h: number): string {
  return `${Number.isInteger(h) ? h : h.toFixed(1).replace('.', ',')} h`
}

export function formatNumber(n: number): string {
  return Number.isInteger(n) ? String(n) : n.toFixed(1).replace('.', ',')
}
