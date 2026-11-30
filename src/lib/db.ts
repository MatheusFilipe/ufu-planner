import Dexie, { type EntityTable } from 'dexie'
import type { Assessment, Attendance, CalendarEvent, ClassSlot, Semester, Subject } from './types'

export class PlannerDB extends Dexie {
  semesters!: EntityTable<Semester, 'id'>
  subjects!: EntityTable<Subject, 'id'>
  assessments!: EntityTable<Assessment, 'id'>
  slots!: EntityTable<ClassSlot, 'id'>
  attendance!: EntityTable<Attendance, 'id'>
  events!: EntityTable<CalendarEvent, 'id'>

  constructor(name = 'ufu-planner') {
    super(name)
    this.version(1).stores({
      semesters: 'id, active, updatedAt',
      subjects: 'id, semesterId, updatedAt',
      assessments: 'id, subjectId, date, updatedAt',
      slots: 'id, subjectId, weekday, updatedAt',
      attendance: 'id, subjectId, [slotId+date], date, updatedAt',
      events: 'id, semesterId, subjectId, date, updatedAt',
    })
  }
}

export const db = new PlannerDB()

export const TABLES = ['semesters', 'subjects', 'assessments', 'slots', 'attendance', 'events'] as const
export type TableName = (typeof TABLES)[number]

export function newId(): string {
  return crypto.randomUUID()
}

export function stamp<T extends object>(obj: T): T & { updatedAt: number } {
  return { ...obj, updatedAt: Date.now() }
}
