import { describe, expect, it } from 'vitest'
import { absenceLimit, summarizeAbsences } from './absences'
import type { Attendance } from './types'

const absent = (hours = 2): Attendance => ({
  id: crypto.randomUUID(),
  subjectId: 's',
  date: '2026-11-30',
  hours,
  status: 'absent',
  updatedAt: 0,
})

describe('faltas', () => {
  it('60 h permite 15 h, ou seja, 7 aulas', () => {
    expect(absenceLimit(60)).toBe(15)
    const s = summarizeAbsences(60, [])
    expect(s.remaining).toBe(15)
    expect(s.remainingClasses).toBe(7)
    expect(s.status).toBe('ok')
  })

  it('segue o design: 6 h de 15 h, 9 h restantes', () => {
    const s = summarizeAbsences(60, [absent(), absent(), absent()])
    expect(s.used).toBe(6)
    expect(s.remaining).toBe(9)
    expect(s.usedClasses).toBe(3)
  })

  it('ignora presenças', () => {
    const p = { ...absent(), status: 'present' as const }
    expect(summarizeAbsences(60, [p]).used).toBe(0)
  })

  it('avisa quando resta 25% do limite', () => {
    // limite 15, 25% = 3,75 -> com 12 h usadas restam 3
    const s = summarizeAbsences(60, Array.from({ length: 6 }, () => absent()))
    expect(s.status).toBe('warning')
  })

  it('reprova ao passar do limite', () => {
    const s = summarizeAbsences(60, Array.from({ length: 8 }, () => absent()))
    expect(s.used).toBe(16)
    expect(s.remaining).toBe(0)
    expect(s.status).toBe('failed')
  })
})
