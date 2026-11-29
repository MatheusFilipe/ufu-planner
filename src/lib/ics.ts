export interface IcsItem {
  uid: string
  title: string
  date: string // AAAA-MM-DD
  start?: string // HH:MM
  end?: string
  location?: string
  description?: string
  /** Minutos de antecedência do aviso. */
  alarmMinutes?: number
}

function esc(s: string): string {
  return s.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\;')
}

function compactDate(date: string): string {
  return date.replace(/-/g, '')
}

function compactTime(t: string): string {
  return t.replace(':', '') + '00'
}

function nextDay(date: string): string {
  const [y, m, d] = date.split('-').map(Number)
  const dt = new Date(Date.UTC(y, m - 1, d + 1))
  return dt.toISOString().slice(0, 10)
}

function addMinutes(t: string, mins: number): string {
  const [h, m] = t.split(':').map(Number)
  const total = Math.min(h * 60 + m + mins, 23 * 60 + 59)
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`
}

/** Dobra linhas longas (RFC 5545: máximo 75 octetos). */
function fold(line: string): string {
  const out: string[] = []
  let cur = ''
  for (const ch of line) {
    if (new TextEncoder().encode(cur + ch).length > 74) {
      out.push(cur)
      cur = ' ' + ch
    } else cur += ch
  }
  out.push(cur)
  return out.join('\r\n')
}

const TZ = 'America/Sao_Paulo'

export function buildIcs(items: IcsItem[], now = new Date()): string {
  const stampStr = now.toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '')
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//UFU Planner//PT-BR', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH']
  for (const it of items) {
    lines.push('BEGIN:VEVENT', `UID:${it.uid}@ufu-planner`, `DTSTAMP:${stampStr}`)
    if (it.start) {
      const end = it.end && it.end > it.start ? it.end : addMinutes(it.start, 60)
      lines.push(`DTSTART;TZID=${TZ}:${compactDate(it.date)}T${compactTime(it.start)}`)
      lines.push(`DTEND;TZID=${TZ}:${compactDate(it.date)}T${compactTime(end)}`)
    } else {
      lines.push(`DTSTART;VALUE=DATE:${compactDate(it.date)}`)
      lines.push(`DTEND;VALUE=DATE:${compactDate(nextDay(it.date))}`)
    }
    lines.push(`SUMMARY:${esc(it.title)}`)
    if (it.location) lines.push(`LOCATION:${esc(it.location)}`)
    if (it.description) lines.push(`DESCRIPTION:${esc(it.description)}`)
    const alarm = it.alarmMinutes ?? (it.start ? 24 * 60 : 12 * 60)
    lines.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc(it.title)}`, `TRIGGER:-PT${alarm}M`, 'END:VALARM')
    lines.push('END:VEVENT')
  }
  lines.push('END:VCALENDAR')
  return lines.map(fold).join('\r\n') + '\r\n'
}

/** Link para criar o evento direto no Google Agenda. */
export function googleCalendarUrl(it: IcsItem): string {
  let dates: string
  if (it.start) {
    const end = it.end && it.end > it.start ? it.end : addMinutes(it.start, 60)
    dates = `${compactDate(it.date)}T${compactTime(it.start)}/${compactDate(it.date)}T${compactTime(end)}`
  } else {
    dates = `${compactDate(it.date)}/${compactDate(nextDay(it.date))}`
  }
  const p = new URLSearchParams({ action: 'TEMPLATE', text: it.title, dates, ctz: TZ })
  if (it.location) p.set('location', it.location)
  if (it.description) p.set('details', it.description)
  return `https://calendar.google.com/calendar/render?${p.toString()}`
}
