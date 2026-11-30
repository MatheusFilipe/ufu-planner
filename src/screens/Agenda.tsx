import { useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { CalendarDays, ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import { AgendaRow } from '../components/AgendaRow'
import { EventForm } from '../components/forms'
import { Button, Card, cx, EmptyState, Fab, PageHeader, Segmented } from '../components/ui'
import { agendaItems, type AgendaItem, type SemesterData } from '../lib/data'
import { capitalize, longDate, MONTHS, toISODate, today } from '../lib/dates'
import type { CalendarEvent } from '../lib/types'

type View = 'list' | 'month'

function monthGrid(year: number, month: number): string[] {
  const first = new Date(year, month, 1)
  const start = new Date(year, month, 1 - first.getDay()) // começa no domingo
  return Array.from({ length: 42 }, (_, i) => toISODate(new Date(start.getFullYear(), start.getMonth(), start.getDate() + i)))
}

export function AgendaScreen({ data }: { data: SemesterData }) {
  const nav = useNavigate()
  const [params, setParams] = useSearchParams()
  const t = today()
  const [view, setView] = useState<View>(() => {
    try {
      return localStorage.getItem('ufu-agenda-view') === 'month' ? 'month' : 'list'
    } catch {
      return 'list'
    }
  })
  const [selected, setSelected] = useState(t)
  const [cursor, setCursor] = useState(() => ({ y: Number(t.slice(0, 4)), m: Number(t.slice(5, 7)) - 1 }))
  const [editing, setEditing] = useState<{ event?: CalendarEvent; date?: string } | null>(params.get('novo') ? {} : null)
  const [showPast, setShowPast] = useState(false)

  const items = useMemo(() => agendaItems(data), [data])
  const byDate = useMemo(() => {
    const m = new Map<string, AgendaItem[]>()
    for (const i of items) m.set(i.date, [...(m.get(i.date) ?? []), i])
    return m
  }, [items])

  const changeView = (v: View) => {
    setView(v)
    try {
      localStorage.setItem('ufu-agenda-view', v)
    } catch {
      /* ignora */
    }
  }

  const closeForm = () => {
    setEditing(null)
    if (params.get('novo')) setParams({}, { replace: true })
  }

  const open = (i: AgendaItem) => {
    if (i.event) setEditing({ event: i.event })
    else if (i.subject) nav(`/disciplinas/${i.subject.id}`)
  }

  const renderList = (list: AgendaItem[]) => (
    <div className="space-y-2.5">
      {list.map((i) => (
        <AgendaRow key={i.key} item={i} onOpen={() => open(i)} />
      ))}
    </div>
  )

  const grouped = (list: AgendaItem[]) => {
    const groups: [string, AgendaItem[]][] = []
    for (const i of list) {
      const last = groups[groups.length - 1]
      if (last && last[0] === i.date) last[1].push(i)
      else groups.push([i.date, [i]])
    }
    return groups.map(([d, l]) => (
      <section key={d} className="space-y-2.5">
        <h2 className={cx('text-sm font-semibold', d === t ? 'text-primary' : 'text-muted')}>{d === t ? `Hoje · ${longDate(d)}` : longDate(d)}</h2>
        {renderList(l)}
      </section>
    ))
  }

  const upcoming = items.filter((i) => i.date >= t)
  const past = items.filter((i) => i.date < t).reverse()

  const grid = monthGrid(cursor.y, cursor.m)
  const dayItems = byDate.get(selected) ?? []
  const after = items.filter((i) => i.date > selected).slice(0, 5)
  const moveMonth = (delta: number) => {
    const d = new Date(cursor.y, cursor.m + delta, 1)
    setCursor({ y: d.getFullYear(), m: d.getMonth() })
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={data.semester.name}
        title="Agenda"
        right={
          <div className="flex items-center gap-2">
            <Segmented
              label="Visualização"
              value={view}
              onChange={changeView}
              options={[
                { value: 'list', label: 'Lista' },
                { value: 'month', label: 'Mês' },
              ]}
            />
            <div className="hidden lg:block">
              <Button onClick={() => setEditing({ date: view === 'month' ? selected : undefined })}>
                <Plus className="size-4" /> Novo evento
              </Button>
            </div>
          </div>
        }
      />

      {view === 'list' ? (
        <div className="mx-auto max-w-3xl space-y-6">
          {upcoming.length === 0 ? (
            <EmptyState
              icon={<CalendarDays className="size-6" />}
              title="Nada pela frente"
              text="Provas com data aparecem aqui sozinhas. Use o + para criar eventos com horário e local."
            />
          ) : (
            grouped(upcoming)
          )}
          {past.length > 0 && (
            <div className="space-y-4">
              <Button variant="ghost" onClick={() => setShowPast(!showPast)}>
                {showPast ? 'Esconder passados' : `Ver passados (${past.length})`}
              </Button>
              {showPast && grouped(past)}
            </div>
          )}
        </div>
      ) : (
        <div className="lg:grid lg:grid-cols-[420px_minmax(0,1fr)] lg:gap-7">
          <Card className="p-3">
            <div className="mb-2 flex items-center justify-between px-1">
              <p className="font-semibold">
                {capitalize(MONTHS[cursor.m])} {cursor.y}
              </p>
              <div className="flex">
                <button type="button" aria-label="Mês anterior" onClick={() => moveMonth(-1)} className="grid size-8 place-items-center rounded-lg hover:bg-surface-2">
                  <ChevronLeft className="size-5" />
                </button>
                <button type="button" aria-label="Próximo mês" onClick={() => moveMonth(1)} className="grid size-8 place-items-center rounded-lg hover:bg-surface-2">
                  <ChevronRight className="size-5" />
                </button>
              </div>
            </div>
            <div className="grid grid-cols-7 text-center text-xs font-semibold text-muted">
              {['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].map((d, i) => (
                <span key={i} className="py-1">
                  {d}
                </span>
              ))}
            </div>
            <div className="grid grid-cols-7">
              {grid.map((d) => {
                const inMonth = Number(d.slice(5, 7)) - 1 === cursor.m
                const dots = (byDate.get(d) ?? []).slice(0, 3)
                const isSel = d === selected
                return (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setSelected(d)}
                    aria-label={longDate(d)}
                    aria-pressed={isSel}
                    className="flex flex-col items-center gap-0.5 py-1"
                  >
                    <span
                      className={cx(
                        'grid size-9 place-items-center rounded-full text-sm',
                        !inMonth && 'text-muted/50',
                        d === t && !isSel && 'font-bold text-primary',
                        isSel && 'bg-primary font-semibold text-white dark:text-[#0b0d14]',
                      )}
                    >
                      {Number(d.slice(8))}
                    </span>
                    <span className="flex h-1.5 gap-0.5">
                      {dots.map((i) => (
                        <span key={i.key} className="size-1.5 rounded-full" style={{ background: i.color }} />
                      ))}
                    </span>
                  </button>
                )
              })}
            </div>
          </Card>
          <div className="mt-6 space-y-6 lg:mt-0">
            <section className="space-y-3">
              <h2 className="font-semibold">{longDate(selected)}</h2>
              {dayItems.length === 0 ? <p className="text-sm text-muted">Nada neste dia.</p> : renderList(dayItems)}
            </section>
            {after.length > 0 && (
              <section className="space-y-3">
                <h2 className="font-semibold">Depois</h2>
                {renderList(after)}
              </section>
            )}
          </div>
        </div>
      )}

      <div className="lg:hidden">
        <Fab label="Novo evento" onClick={() => setEditing({ date: view === 'month' ? selected : undefined })}>
          <Plus className="size-6" />
        </Fab>
      </div>

      {editing && (
        <EventForm open onClose={closeForm} semesterId={data.semester.id} subjects={data.subjects} event={editing.event} defaultDate={editing.date} />
      )}
    </div>
  )
}
