import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Check, ChevronLeft, ChevronRight, LayoutGrid, X } from 'lucide-react'
import { Button, Card, cx, Dot, EmptyState, PageHeader, SectionTitle, Sheet } from '../components/ui'
import { db, newId } from '../lib/db'
import { locationOf, type SemesterData } from '../lib/data'
import { addDays, minutes, nowHHMM, parseISODate, shortDate, startOfWeek, today, WEEKDAYS_LONG, WEEKDAYS_SHORT } from '../lib/dates'
import type { Attendance, ClassSlot, Subject } from '../lib/types'

const ROW_H = 40 // px por hora

async function setAttendance(slot: ClassSlot, date: string, status: Attendance['status'] | null, existing?: Attendance) {
  if (status === null) {
    if (existing) await db.attendance.delete(existing.id)
    return
  }
  if (existing) await db.attendance.update(existing.id, { status, hours: slot.hours, updatedAt: Date.now() })
  else await db.attendance.add({ id: newId(), subjectId: slot.subjectId, slotId: slot.id, date, hours: slot.hours, status, updatedAt: Date.now() })
}

function AttendanceButtons({ slot, date, record }: { slot: ClassSlot; date: string; record?: Attendance }) {
  const status = record?.status
  return (
    <div className="grid grid-cols-2 gap-2">
      <Button
        variant={status === 'present' ? 'primary' : 'secondary'}
        aria-pressed={status === 'present'}
        onClick={() => setAttendance(slot, date, status === 'present' ? null : 'present', record)}
        className={cx(status === 'present' && 'bg-success hover:bg-success')}
      >
        <Check className="size-4" /> Presente
      </Button>
      <Button
        variant={status === 'absent' ? 'primary' : 'secondary'}
        aria-pressed={status === 'absent'}
        onClick={() => setAttendance(slot, date, status === 'absent' ? null : 'absent', record)}
        className={cx(status === 'absent' && 'bg-danger hover:bg-danger')}
      >
        <X className="size-4" /> Faltei
      </Button>
    </div>
  )
}

export function ScheduleScreen({ data }: { data: SemesterData }) {
  const nav = useNavigate()
  const t = today()
  // No fim de semana (sem aulas no sábado), já mostra a próxima semana.
  const hasSat = data.slots.some((s) => s.weekday === 6)
  const wdToday = parseISODate(t).getDay()
  const currentWeek = wdToday === 0 || (wdToday === 6 && !hasSat) ? addDays(startOfWeek(t), 7) : startOfWeek(t)
  const [weekStart, setWeekStart] = useState(currentWeek)
  const [picked, setPicked] = useState<{ slot: ClassSlot; date: string } | null>(null)

  const subj = useMemo(() => new Map(data.subjects.map((s) => [s.id, s])), [data.subjects])
  const slots = data.slots.filter((s) => subj.has(s.subjectId))
  const hasSaturday = slots.some((s) => s.weekday === 6)
  const days = Array.from({ length: hasSaturday ? 6 : 5 }, (_, i) => addDays(weekStart, i))

  const firstHour = Math.min(7, ...slots.map((s) => Math.floor(minutes(s.start) / 60)))
  const lastHour = Math.max(17, ...slots.map((s) => Math.ceil(minutes(s.end) / 60)))
  const hours = Array.from({ length: lastHour - firstHour }, (_, i) => firstHour + i)

  const recordFor = (slot: ClassSlot, date: string) => data.attendance.find((a) => a.slotId === slot.id && a.date === date)
  const todaySlots = slots.filter((s) => s.weekday === parseISODate(t).getDay()).sort((a, b) => a.start.localeCompare(b.start))
  const nowMin = minutes(nowHHMM())
  const todayIdx = days.indexOf(t)

  const end = addDays(weekStart, days.length - 1)

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={`Semana de ${shortDate(weekStart)} a ${shortDate(end)}`}
        title="Grade"
        right={
          <div className="flex items-center gap-1">
            <button type="button" aria-label="Semana anterior" onClick={() => setWeekStart(addDays(weekStart, -7))} className="grid size-9 place-items-center rounded-xl hover:bg-surface-2">
              <ChevronLeft className="size-5" />
            </button>
            {weekStart !== currentWeek && (
              <button type="button" onClick={() => setWeekStart(currentWeek)} className="rounded-lg px-2 py-1 text-xs font-semibold text-primary hover:bg-primary-soft">
                Atual
              </button>
            )}
            <button type="button" aria-label="Próxima semana" onClick={() => setWeekStart(addDays(weekStart, 7))} className="grid size-9 place-items-center rounded-xl hover:bg-surface-2">
              <ChevronRight className="size-5" />
            </button>
          </div>
        }
      />

      {slots.length === 0 ? (
        <EmptyState
          icon={<LayoutGrid className="size-6" />}
          title="Grade vazia"
          text="Abra uma disciplina e use “Adicionar aula” para montar a grade com dia, horário, bloco e sala."
          action={<Button onClick={() => nav('/disciplinas')}>Ir para disciplinas</Button>}
        />
      ) : (
        <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-7">
          <Card className="overflow-hidden p-3">
            {/* Cabeçalho dos dias */}
            <div className="grid" style={{ gridTemplateColumns: `24px repeat(${days.length}, minmax(0, 1fr))` }}>
              <span />
              {days.map((d) => {
                const isToday = d === t
                return (
                  <div key={d} className="flex flex-col items-center pb-2">
                    <span className={cx('text-[11px] font-semibold', isToday ? 'text-primary' : 'text-muted')}>{WEEKDAYS_SHORT[parseISODate(d).getDay()]}</span>
                    <span className={cx('grid size-7 place-items-center rounded-full text-sm font-semibold', isToday && 'bg-primary text-white dark:text-[#0b0d14]')}>
                      {d.slice(8)}
                    </span>
                  </div>
                )
              })}
            </div>
            {/* Corpo */}
            <div className="relative grid" style={{ gridTemplateColumns: `24px repeat(${days.length}, minmax(0, 1fr))`, height: hours.length * ROW_H }}>
              <div className="relative">
                {hours.map((h, i) => (
                  <span key={h} className="absolute -translate-y-1/2 text-[10px] text-muted" style={{ top: i * ROW_H }}>
                    {String(h).padStart(2, '0')}
                  </span>
                ))}
              </div>
              {days.map((d, col) => {
                const wd = parseISODate(d).getDay()
                return (
                  <div key={d} className={cx('relative border-l border-border', col === todayIdx && 'bg-primary-soft/50')}>
                    {hours.map((h, i) => (
                      <div key={h} className="absolute inset-x-0 border-t border-border/60" style={{ top: i * ROW_H }} />
                    ))}
                    {slots
                      .filter((s) => s.weekday === wd)
                      .map((s) => {
                        const subject = subj.get(s.subjectId) as Subject
                        const top = ((minutes(s.start) - firstHour * 60) / 60) * ROW_H
                        const height = ((minutes(s.end) - minutes(s.start)) / 60) * ROW_H
                        const rec = recordFor(s, d)
                        return (
                          <button
                            key={s.id}
                            type="button"
                            onClick={() => setPicked({ slot: s, date: d })}
                            title={`${subject.name} · ${s.start}–${s.end}`}
                            className={cx('absolute inset-x-0.5 overflow-hidden rounded-lg p-1 text-left text-[10px] leading-tight transition hover:brightness-95', rec?.status === 'absent' && 'opacity-60 ring-2 ring-danger')}
                            style={{ top: top + 1, height: height - 2, background: `${subject.color}22`, borderLeft: `3px solid ${subject.color}` }}
                          >
                            <span className="block truncate font-bold" style={{ color: subject.color }}>
                              {subject.code || subject.name}
                            </span>
                            <span className="block truncate text-ink/80">{[s.block, s.room].filter(Boolean).join('-')}</span>
                            {rec && <span className={cx('block font-semibold', rec.status === 'absent' ? 'text-danger' : 'text-success')}>{rec.status === 'absent' ? 'Falta' : 'Presente'}</span>}
                          </button>
                        )
                      })}
                    {col === todayIdx && nowMin >= firstHour * 60 && nowMin <= lastHour * 60 && (
                      <div className="pointer-events-none absolute inset-x-0 z-10 flex items-center" style={{ top: ((nowMin - firstHour * 60) / 60) * ROW_H }}>
                        <span className="-ml-1 size-2 rounded-full bg-danger" />
                        <span className="h-px flex-1 bg-danger" />
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </Card>

          <section className="mt-6 space-y-3 lg:mt-0">
            <SectionTitle>Hoje · marque presença</SectionTitle>
            {todaySlots.length === 0 ? (
              <p className="text-sm text-muted">Sem aulas hoje.</p>
            ) : (
              <div className="space-y-2.5">
                {todaySlots.map((s) => {
                  const subject = subj.get(s.subjectId) as Subject
                  return (
                    <Card key={s.id} className="space-y-3 p-4">
                      <div className="flex items-start gap-3">
                        <span className="mt-1.5">
                          <Dot color={subject.color} />
                        </span>
                        <div className="min-w-0">
                          <p className="font-semibold">{subject.name}</p>
                          <p className="text-xs text-muted">
                            {s.start}–{s.end} · {locationOf(s) ?? 'Local não informado'}
                          </p>
                        </div>
                      </div>
                      <AttendanceButtons slot={s} date={t} record={recordFor(s, t)} />
                    </Card>
                  )
                })}
              </div>
            )}
          </section>
        </div>
      )}

      {picked && (
        <Sheet open onClose={() => setPicked(null)} title={subj.get(picked.slot.subjectId)?.name ?? 'Aula'}>
          <p className="mb-4 text-sm text-muted">
            {WEEKDAYS_LONG[picked.slot.weekday]}, {shortDate(picked.date)} · {picked.slot.start}–{picked.slot.end} · {locationOf(picked.slot) ?? 'Local não informado'}
          </p>
          {picked.date > t ? (
            <p className="mb-4 rounded-xl bg-surface-2 p-3 text-sm text-muted">Essa aula ainda não aconteceu. Você pode marcar presença ou falta no dia.</p>
          ) : (
            <AttendanceButtons slot={picked.slot} date={picked.date} record={recordFor(picked.slot, picked.date)} />
          )}
          <Button variant="ghost" className="mt-3 w-full" onClick={() => nav(`/disciplinas/${picked.slot.subjectId}`)}>
            Abrir disciplina
          </Button>
        </Sheet>
      )}
    </div>
  )
}
