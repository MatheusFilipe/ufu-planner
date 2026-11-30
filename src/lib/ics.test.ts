import { describe, expect, it } from 'vitest'
import { buildIcs, googleCalendarUrl } from './ics'

describe('ics', () => {
  it('gera evento com horário, local e aviso', () => {
    const ics = buildIcs(
      [{ uid: 'x', title: 'P2 · Cálculo I', date: '2026-12-03', start: '08:00', end: '09:40', location: 'Bloco 1E, Sala 202' }],
      new Date('2026-11-29T12:00:00Z'),
    )
    expect(ics).toContain('BEGIN:VCALENDAR')
    expect(ics).toContain('DTSTART;TZID=America/Sao_Paulo:20261203T080000')
    expect(ics).toContain('DTEND;TZID=America/Sao_Paulo:20261203T094000')
    expect(ics).toContain('LOCATION:Bloco 1E\\, Sala 202')
    expect(ics).toContain('TRIGGER:-PT1440M')
    expect(ics.split('\r\n').every((l) => new TextEncoder().encode(l).length <= 75)).toBe(true)
  })

  it('gera evento de dia inteiro sem horário', () => {
    const ics = buildIcs([{ uid: 'y', title: 'Entrega', date: '2026-12-31' }])
    expect(ics).toContain('DTSTART;VALUE=DATE:20261231')
    expect(ics).toContain('DTEND;VALUE=DATE:20270101')
  })

  it('monta link do Google Agenda', () => {
    const url = googleCalendarUrl({ uid: 'z', title: 'Prova', date: '2026-12-03', start: '14:00' })
    expect(url).toContain('dates=20261203T140000%2F20261203T150000')
  })
})
