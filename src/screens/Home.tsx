import { useMemo } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Plus } from 'lucide-react'
import { AgendaRow } from '../components/AgendaRow'
import { AlertRow, NextClassCard } from '../components/blocks'
import { Button, Dot, EmptyState, ProgressTo60, SectionTitle } from '../components/ui'
import { agendaItems, alertsFor, nextClass, nextDays, subjectViews, type SemesterData } from '../lib/data'
import { formatNumber, longDate, today } from '../lib/dates'
import { CalendarCheck } from 'lucide-react'
import { useUserName } from '../lib/profile'

export function HomeScreen({ data }: { data: SemesterData }) {
  const nav = useNavigate()
  const views = useMemo(() => subjectViews(data), [data])
  const alerts = useMemo(() => alertsFor(views), [views])
  const upcoming = useMemo(() => nextDays(agendaItems(data)), [data])
  const next = nextClass(data)
  const dateLabel = longDate(today()).toUpperCase()
  const name = useUserName()

  const upcomingList = (
    <section className="space-y-3">
      <SectionTitle right={<Link to="/agenda" className="text-sm font-semibold text-primary">Ver agenda</Link>}>Próximos 7 dias</SectionTitle>
      {upcoming.length === 0 ? (
        <EmptyState icon={<CalendarCheck className="size-6" />} title="Semana tranquila" text="Nenhuma prova ou evento nos próximos 7 dias." />
      ) : (
        <div className="space-y-2.5">
          {upcoming.map((i) => (
            <AgendaRow key={i.key} item={i} onOpen={i.subject ? () => nav(`/disciplinas/${i.subject!.id}`) : () => nav('/agenda')} />
          ))}
        </div>
      )}
    </section>
  )

  const alertList = alerts.length > 0 && (
    <section className="space-y-3">
      <SectionTitle>Alertas</SectionTitle>
      <div className="space-y-2.5">
        {alerts.map((a) => (
          <AlertRow key={a.key} alert={a} />
        ))}
      </div>
    </section>
  )

  return (
    <div className="space-y-6">
      <header className="flex items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold tracking-wide text-muted">
            {dateLabel}
            <span className="lg:hidden"> · {data.semester.name}</span>
          </p>
          <h1 className="text-2xl font-bold tracking-tight">{name ? `Olá, ${name}` : 'Olá!'}</h1>
        </div>
        <div className="hidden lg:block">
          <Button onClick={() => nav('/agenda?novo=1')}>
            <Plus className="size-4" /> Novo evento
          </Button>
        </div>
      </header>

      {/* Celular: uma coluna */}
      <div className="space-y-6 lg:hidden">
        <NextClassCard next={next} />
        {alertList}
        {upcomingList}
      </div>

      {/* Computador: duas colunas */}
      <div className="hidden gap-7 lg:grid lg:grid-cols-[minmax(0,1fr)_400px]">
        <div className="space-y-6">
          <NextClassCard next={next} />
          {upcomingList}
        </div>
        <div className="space-y-6">
          {alertList}
          <section className="space-y-3">
            <SectionTitle>Disciplinas</SectionTitle>
            <div className="divide-y divide-border rounded-2xl border border-border bg-surface">
              {views.map((v) => (
                <button key={v.subject.id} type="button" onClick={() => nav(`/disciplinas/${v.subject.id}`)} className="block w-full space-y-2 px-4 py-3 text-left hover:bg-surface-2">
                  <div className="flex items-center gap-2">
                    <Dot color={v.subject.color} size={8} />
                    <span className="flex-1 truncate text-sm font-medium">{v.subject.name}</span>
                    <span className="text-xs text-muted">{formatNumber(v.grade.final)} / 100</span>
                  </div>
                  <ProgressTo60 value={v.grade.final} color={v.subject.color} />
                </button>
              ))}
              {views.length === 0 && <p className="p-4 text-sm text-muted">Nenhuma disciplina ainda.</p>}
            </div>
          </section>
        </div>
      </div>
    </div>
  )
}
