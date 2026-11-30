import { db, newId } from './db'
import { addDays, startOfWeek, today } from './dates'
import type { Assessment, Attendance, CalendarEvent, ClassSlot, Semester, Subject } from './types'

/** Cria um semestre com dados fictícios, com datas em torno de hoje. */
export async function loadSampleData(): Promise<void> {
  const t = today()
  const monday = startOfWeek(t)
  const now = Date.now()
  const y = Number(t.slice(0, 4))
  const half = Number(t.slice(5, 7)) >= 7 ? 2 : 1

  const sem: Semester = {
    id: newId(), name: `${y}/${half}`, updatedAt: now, active: true,
    start: addDays(t, -80), end: addDays(t, 40),
  }

  const mk = (name: string, code: string, teacher: string, color: string, hours = 60): Subject => ({
    id: newId(), semesterId: sem.id, name, code, teacher, hours, color, updatedAt: now,
    recovery: { rule: 'none', worth: 100, score: null },
  })
  const calc = mk('Cálculo I', 'GMA001', 'Prof. Ana Souza', '#4F46E5')
  calc.recovery = { rule: 'replace-lowest', worth: 40, score: null }
  const fis = mk('Física Básica', 'GFI007', 'Prof. Carlos Lima', '#059669')
  const prog = mk('Programação Procedural', 'GBC014', 'Prof. Bruno Reis', '#D97706', 90)
  const ga = mk('Geometria Analítica', 'GMA003', 'Profa. Júlia Martins', '#E11D48')
  ga.recovery = { rule: 'replace-all', worth: 100, score: null }
  const icc = mk('Intro. à Ciência da Computação', 'GBC011', 'Prof. Rafael Costa', '#0284C7')
  const subjects = [calc, fis, prog, ga, icc]

  const as = (s: Subject, name: string, type: Assessment['type'], dayOffset: number, worth: number, score: number | null, extra: Partial<Assessment> = {}): Assessment => ({
    id: newId(), subjectId: s.id, name, type, date: addDays(t, dayOffset), worth, score, updatedAt: now, ...extra,
  })
  const assessments: Assessment[] = [
    as(calc, 'P1', 'prova', -48, 30, 22),
    as(calc, 'Trabalho 1', 'trabalho', -24, 30, 20),
    as(calc, 'P2', 'prova', 3, 40, null, { time: '08:00', place: 'Bloco 1E, Sala 202' }),
    as(fis, 'P1', 'prova', -40, 35, 18),
    as(fis, 'Lista 1', 'lista', -30, 15, 12),
    as(fis, 'P2', 'prova', 5, 50, null, { time: '10:00', place: 'Bloco 3Q, Sala 201' }),
    as(prog, 'Trabalho prático', 'trabalho', -20, 40, 35),
    as(prog, 'P1', 'prova', -35, 30, 30),
    as(prog, 'Lista final', 'lista', 1, 30, null),
    as(ga, 'P1', 'prova', -42, 40, 12),
    as(ga, 'P2', 'prova', -10, 40, 8),
    as(ga, 'Seminário', 'seminario', 12, 20, null),
    as(icc, 'P1', 'prova', -38, 50, 28),
    as(icc, 'Projeto', 'trabalho', -5, 20, 20),
    as(icc, 'P2', 'prova', 9, 30, null),
  ]

  const sl = (s: Subject, weekday: number, start: string, end: string, block: string, room: string): ClassSlot => ({
    id: newId(), subjectId: s.id, weekday, start, end, block, room, hours: 2, updatedAt: now,
  })
  const slots: ClassSlot[] = [
    sl(calc, 1, '08:00', '09:40', '1E', '202'),
    sl(calc, 3, '08:00', '09:40', '1E', '202'),
    sl(fis, 2, '10:00', '11:40', '3Q', '201'),
    sl(fis, 4, '10:00', '11:40', '3Q', '201'),
    sl(prog, 1, '14:00', '15:40', '1B', 'Lab. 103'),
    sl(prog, 4, '14:00', '15:40', '1B', 'Lab. 103'),
    sl(ga, 2, '08:00', '09:40', '5O', '104'),
    sl(ga, 5, '08:00', '09:40', '5O', '104'),
    sl(icc, 3, '14:00', '15:40', '1B', '205'),
    sl(icc, 5, '14:00', '15:40', '1B', '205'),
  ]

  const ab = (s: Subject, slot: ClassSlot, weeksAgo: number): Attendance => ({
    id: newId(), subjectId: s.id, slotId: slot.id, hours: 2, status: 'absent', updatedAt: now,
    date: addDays(monday, -7 * weeksAgo + ((slot.weekday + 6) % 7)),
  })
  const attendance: Attendance[] = [
    ab(calc, slots[0], 2), ab(calc, slots[1], 3), ab(calc, slots[0], 5),
    ab(fis, slots[2], 1), ab(fis, slots[3], 2), ab(fis, slots[2], 4), ab(fis, slots[3], 6), ab(fis, slots[2], 7), ab(fis, slots[3], 8),
    ab(ga, slots[6], 3),
  ]

  const events: CalendarEvent[] = [
    { id: newId(), semesterId: sem.id, title: 'Monitoria de Cálculo', date: addDays(t, 2), start: '17:00', end: '18:00', block: '1E', room: '108', campus: 'Santa Mônica', updatedAt: now, subjectId: calc.id },
    { id: newId(), semesterId: sem.id, title: 'Palestra: carreira em computação', date: addDays(t, 6), start: '19:00', end: '21:00', block: '3Q', room: 'Anfiteatro', campus: 'Santa Mônica', updatedAt: now },
    { id: newId(), semesterId: sem.id, title: 'Fim do semestre', date: sem.end, updatedAt: now },
  ]

  await db.transaction('rw', [db.semesters, db.subjects, db.assessments, db.slots, db.attendance, db.events], async () => {
    await db.semesters.toCollection().modify({ active: false })
    await db.semesters.add(sem)
    await db.subjects.bulkAdd(subjects)
    await db.assessments.bulkAdd(assessments)
    await db.slots.bulkAdd(slots)
    await db.attendance.bulkAdd(attendance)
    await db.events.bulkAdd(events)
  })
}
