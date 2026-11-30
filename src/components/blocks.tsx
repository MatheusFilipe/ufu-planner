import { useNavigate } from 'react-router-dom'
import { AlertTriangle, MapPin, OctagonAlert } from 'lucide-react'
import type { Alert, NextClass, SubjectView } from '../lib/data'
import { locationOf } from '../lib/data'
import { formatHours, formatNumber, relativeDay } from '../lib/dates'
import { STATUS_LABEL, type GradeStatus } from '../lib/grades'
import { Card, Chip, cx, ProgressTo60, type Tone } from './ui'

export const STATUS_TONE: Record<GradeStatus, Tone> = {
  approved: 'success',
  'in-progress': 'primary',
  'high-risk': 'warning',
  'no-chance': 'danger',
  failed: 'danger',
}

export function StatusChip({ v }: { v: SubjectView }) {
  if (v.absences.status === 'failed') return <Chip tone="danger">Reprovado por falta</Chip>
  return <Chip tone={STATUS_TONE[v.grade.status]}>{STATUS_LABEL[v.grade.status]}</Chip>
}

export function NextClassCard({ next }: { next: NextClass | null }) {
  const nav = useNavigate()
  if (!next) {
    return (
      <Card className="p-4">
        <p className="text-xs font-semibold tracking-wide text-muted uppercase">Próxima aula</p>
        <p className="mt-1 text-sm text-muted">Cadastre os horários das aulas no detalhe de cada disciplina para ver a próxima aula aqui.</p>
      </Card>
    )
  }
  const { slot, subject, date, now } = next
  return (
    <button
      type="button"
      onClick={() => nav(`/disciplinas/${subject.id}`)}
      className="block w-full rounded-2xl p-4 text-left text-white shadow-lg shadow-primary/20 transition active:scale-[0.99]"
      style={{ background: `linear-gradient(135deg, ${subject.color}, #4338CA)` }}
    >
      <p className="text-xs font-semibold tracking-wide uppercase opacity-80">{now ? 'Acontecendo agora' : `Próxima aula · ${relativeDay(date)}`}</p>
      <p className="mt-1 text-xl font-bold">{subject.name}</p>
      <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
        <span className="rounded-lg bg-white/20 px-2 py-1 font-semibold">
          {slot.start}–{slot.end}
        </span>
        <span className="inline-flex items-center gap-1 rounded-lg bg-white/20 px-2 py-1 font-semibold">
          <MapPin className="size-4" />
          {locationOf(slot) ?? 'Local não informado'}
        </span>
      </div>
    </button>
  )
}

export function AlertRow({ alert }: { alert: Alert }) {
  const nav = useNavigate()
  const danger = alert.tone === 'danger'
  const Icon = danger ? OctagonAlert : AlertTriangle
  return (
    <button
      type="button"
      onClick={() => nav(`/disciplinas/${alert.subjectId}`)}
      className={cx(
        'flex w-full items-center gap-3 rounded-2xl border p-3 text-left transition hover:brightness-[0.98]',
        danger ? 'border-danger/20 bg-danger-soft' : 'border-warning/20 bg-warning-soft',
      )}
    >
      <span className={cx('grid size-9 shrink-0 place-items-center rounded-xl bg-surface', danger ? 'text-danger' : 'text-warning')}>
        <Icon className="size-5" />
      </span>
      <span className="min-w-0">
        <span className="block truncate text-sm font-semibold">{alert.title}</span>
        <span className="block text-xs text-muted">{alert.detail}</span>
      </span>
    </button>
  )
}

export function SubjectCard({ v }: { v: SubjectView }) {
  const nav = useNavigate()
  const { subject: s, grade: g, absences: a } = v
  let need: string
  if (g.status === 'approved') need = 'Já passou por nota'
  else if (g.recovery.applicable && (g.allGraded || g.status === 'no-chance'))
    need = g.recovery.needed !== null ? `${formatNumber(g.recovery.needed)} de ${s.recovery.worth} na recuperação` : 'Sem chance nem com recuperação'
  else if (g.status === 'no-chance' || g.status === 'failed') need = '60 não é mais alcançável'
  else if (g.atStake === 0) need = 'Sem avaliações pendentes'
  else if (g.mode === 'average') need = g.pendingCount === 1 ? `${Math.round(g.neededPct ?? 0)}% na que falta` : `Média de ${Math.round(g.neededPct ?? 0)}% nas ${g.pendingCount} que faltam`
  else need = `${formatNumber(g.needed)} pts (${Math.round(g.neededPct ?? 0)}% do que resta)`

  return (
    <Card onClick={() => nav(`/disciplinas/${s.id}`)} className="overflow-hidden">
      <div className="h-1.5" style={{ background: s.color }} />
      <div className="space-y-3 p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="truncate text-base font-semibold">{s.name}</p>
            <p className="truncate text-xs text-muted">{[s.code, s.teacher].filter(Boolean).join(' · ')}</p>
          </div>
          <StatusChip v={v} />
        </div>
        <div>
          <div className="mb-1.5 flex items-baseline justify-between">
            <span className="text-2xl font-bold">
              {formatNumber(g.final)}
              <span className="text-sm font-medium text-muted"> / 100</span>
            </span>
            <span className="text-xs text-muted">meta 60</span>
          </div>
          <ProgressTo60 value={g.final} color={s.color} />
        </div>
        <div className="grid grid-cols-2 gap-3 text-xs">
          <div className="rounded-xl bg-surface-2 p-2.5">
            <p className="text-muted">Quanto preciso</p>
            <p className="mt-0.5 font-semibold">{need}</p>
          </div>
          <div className={cx('rounded-xl p-2.5', a.status === 'ok' ? 'bg-surface-2' : a.status === 'warning' ? 'bg-warning-soft' : 'bg-danger-soft')}>
            <p className="text-muted">Faltas restantes</p>
            <p className="mt-0.5 font-semibold">
              {formatHours(a.remaining)} ({a.remainingClasses} {a.remainingClasses === 1 ? 'aula' : 'aulas'})
            </p>
          </div>
        </div>
        {g.worthWarning && <p className="text-xs text-warning">Avaliações somam {formatNumber(g.totalWorth)} pts, não 100.</p>}
      </div>
    </Card>
  )
}
