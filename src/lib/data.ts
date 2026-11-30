import { useLiveQuery } from 'dexie-react-hooks'
import { db } from './db'
import { summarize, type GradeSummary } from './grades'
import { summarizeAbsences, type AbsenceSummary } from './absences'
import { minutes, nowHHMM, today, addDays, weekday } from './dates'
import type { Assessment, Attendance, CalendarEvent, ClassSlot, Semester, Subject } from './types'

export interface SemesterData {
  semester: Semester
  subjects: Subject[]
  assessments: Assessment[]
  slots: ClassSlot[]
  attendance: Attendance[]
  events: CalendarEvent[]
}

export interface SubjectView {
  subject: Subject
  assessments: Assessment[]
  slots: ClassSlot[]
  attendance: Attendance[]
  grade: GradeSummary
  absences: AbsenceSummary
}

/**
 * Carrega o semestre ativo e tudo o que pertence a ele.
 * undefined = carregando; null = nenhum semestre ainda.
 */
export function useSemesterData(): SemesterData | null | undefined {
  return useLiveQuery(async () => {
    const semester = (await db.semesters.filter((s) => s.active).first()) ?? (await db.semesters.toCollection().last())
    if (!semester) return null
    const subjects = (await db.subjects.where('semesterId').equals(semester.id).toArray()).sort((a, b) =>
      a.name.localeCompare(b.name, 'pt-BR'),
    )
    const ids = subjects.map((s) => s.id)
    const [assessments, slots, attendance, events] = await Promise.all([
      db.assessments.where('subjectId').anyOf(ids).toArray(),
      db.slots.where('subjectId').anyOf(ids).toArray(),
      db.attendance.where('subjectId').anyOf(ids).toArray(),
      db.events.where('semesterId').equals(semester.id).toArray(),
    ])
    return { semester, subjects, assessments, slots, attendance, events }
  })
}

export function useSemesters(): Semester[] | undefined {
  return useLiveQuery(() => db.semesters.toArray().then((l) => l.sort((a, b) => b.start.localeCompare(a.start))))
}

export function byDateThenTime<T extends { date?: string; time?: string; start?: string }>(a: T, b: T): number {
  return (a.date ?? '').localeCompare(b.date ?? '') || (a.time ?? a.start ?? '').localeCompare(b.time ?? b.start ?? '')
}

export function subjectViews(d: SemesterData): SubjectView[] {
  return d.subjects.map((subject) => {
    const assessments = d.assessments.filter((a) => a.subjectId === subject.id).sort(byDateThenTime)
    const slots = d.slots.filter((s) => s.subjectId === subject.id).sort((a, b) => a.weekday - b.weekday || a.start.localeCompare(b.start))
    const attendance = d.attendance.filter((a) => a.subjectId === subject.id).sort((a, b) => b.date.localeCompare(a.date))
    const classHours = slots[0]?.hours ?? 2
    return {
      subject,
      assessments,
      slots,
      attendance,
      grade: summarize(assessments, subject.recovery, subject.gradingMode ?? 'sum'),
      absences: summarizeAbsences(subject.hours, attendance, classHours),
    }
  })
}

// ---------- Agenda ----------

export type AgendaKind = 'assessment' | 'event' | 'recovery'

export interface AgendaItem {
  key: string
  kind: AgendaKind
  title: string
  subtitle: string
  date: string
  start?: string
  end?: string
  location?: string
  color: string
  subject?: Subject
  assessment?: Assessment
  event?: CalendarEvent
}

export function locationOf(x: { block?: string; room?: string; campus?: string }): string | undefined {
  const parts = [x.block && `Bloco ${x.block}`, x.room && (/^\d/.test(x.room) ? `Sala ${x.room}` : x.room), x.campus]
  const s = parts.filter(Boolean).join(', ')
  return s || undefined
}

export function agendaItems(d: SemesterData): AgendaItem[] {
  const subj = new Map(d.subjects.map((s) => [s.id, s]))
  const items: AgendaItem[] = []
  for (const a of d.assessments) {
    if (!a.date) continue
    const s = subj.get(a.subjectId)
    items.push({
      key: `a-${a.id}`,
      kind: 'assessment',
      title: `${a.name} · ${s?.name ?? ''}`,
      subtitle: `${a.score === null ? 'Vale' : 'Tirou ' + a.score + ' de'} ${a.worth} pts`,
      date: a.date,
      start: a.time,
      location: a.place,
      color: s?.color ?? '#4F46E5',
      subject: s,
      assessment: a,
    })
  }
  for (const s of d.subjects) {
    if (s.recovery.rule !== 'none' && s.recovery.date) {
      items.push({
        key: `r-${s.id}`,
        kind: 'recovery',
        title: `Recuperação · ${s.name}`,
        subtitle: `Vale ${s.recovery.worth} pts`,
        date: s.recovery.date,
        color: s.color,
        subject: s,
      })
    }
  }
  for (const e of d.events) {
    const s = e.subjectId ? subj.get(e.subjectId) : undefined
    items.push({
      key: `e-${e.id}`,
      kind: 'event',
      title: e.title,
      subtitle: s ? s.name : 'Evento',
      date: e.date,
      start: e.start,
      end: e.end,
      location: locationOf(e),
      color: s?.color ?? '#64748B',
      subject: s,
      event: e,
    })
  }
  return items.sort(byDateThenTime)
}

export function nextDays(items: AgendaItem[], days = 7, ref = today()): AgendaItem[] {
  const end = addDays(ref, days)
  return items.filter((i) => i.date >= ref && i.date <= end)
}

// ---------- Grade horária ----------

export interface NextClass {
  slot: ClassSlot
  subject: Subject
  date: string
  /** true quando a aula está acontecendo agora. */
  now: boolean
}

export function nextClass(d: SemesterData, at = new Date()): NextClass | null {
  if (d.slots.length === 0) return null
  const subj = new Map(d.subjects.map((s) => [s.id, s]))
  const t = today()
  const nowMin = minutes(nowHHMM(at))
  for (let i = 0; i < 8; i++) {
    const date = addDays(t, i)
    const wd = weekday(date)
    const candidates = d.slots
      .filter((s) => s.weekday === wd && (i > 0 || minutes(s.end) > nowMin))
      .sort((a, b) => a.start.localeCompare(b.start))
    const slot = candidates[0]
    if (slot && subj.has(slot.subjectId)) {
      return { slot, subject: subj.get(slot.subjectId)!, date, now: i === 0 && minutes(slot.start) <= nowMin }
    }
  }
  return null
}

// ---------- Alertas ----------

export interface Alert {
  key: string
  tone: 'danger' | 'warning'
  title: string
  detail: string
  subjectId: string
}

export function alertsFor(views: SubjectView[]): Alert[] {
  const out: Alert[] = []
  for (const v of views) {
    const { grade: g, absences: a, subject: s } = v
    if (a.status === 'failed') {
      out.push({ key: `af-${s.id}`, tone: 'danger', subjectId: s.id, title: `${s.name}: reprovado por falta`, detail: `${a.used} h de falta, limite de ${a.limit} h` })
    } else if (a.status === 'warning') {
      out.push({ key: `aw-${s.id}`, tone: 'warning', subjectId: s.id, title: `${s.name}: faltas perto do limite`, detail: `Restam ${a.remaining} h (${a.remainingClasses} ${a.remainingClasses === 1 ? 'aula' : 'aulas'})` })
    }
    if (g.status === 'no-chance' || g.status === 'failed') {
      const detail = g.recovery.applicable
        ? g.recovery.needed !== null
          ? `Precisa de ${g.recovery.needed} de ${s.recovery.worth} na recuperação`
          : 'Nem a nota máxima na recuperação basta'
        : '60 pontos não são mais alcançáveis'
      out.push({ key: `gn-${s.id}`, tone: 'danger', subjectId: s.id, title: `${s.name}: sem chance por nota`, detail })
    } else if (g.status === 'high-risk') {
      out.push({ key: `gr-${s.id}`, tone: 'warning', subjectId: s.id, title: `${s.name}: risco alto`, detail: `Precisa de ${g.needed} pts, ${Math.round(g.neededPct ?? 0)}% do que resta` })
    }
    if (g.worthWarning) {
      out.push({ key: `gw-${s.id}`, tone: 'warning', subjectId: s.id, title: `${s.name}: avaliações somam ${g.totalWorth} pts`, detail: 'Confira o cadastro: o total deveria ser 100' })
    }
  }
  return out.sort((a, b) => (a.tone === b.tone ? 0 : a.tone === 'danger' ? -1 : 1))
}
