import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { CalendarClock, CheckCircle2, ChevronLeft, Clock, Pencil, Plus, Trash2 } from 'lucide-react'
import { StatusChip } from '../components/blocks'
import { AbsenceForm, AssessmentForm, RecoveryForm, SlotForm, SubjectForm } from '../components/forms'
import { Card, cx, ListGroup, ListRow, SectionTitle } from '../components/ui'
import { db } from '../lib/db'
import { effectiveScore, rawMax } from '../lib/grades'
import { locationOf, subjectViews, type SemesterData } from '../lib/data'
import { formatHours, formatNumber, shortDate, WEEKDAYS_LONG } from '../lib/dates'
import { ASSESSMENT_TYPES, RECOVERY_RULES, type Assessment, type ClassSlot } from '../lib/types'

type Editing =
  | { kind: 'subject' }
  | { kind: 'assessment'; item?: Assessment }
  | { kind: 'slot'; item?: ClassSlot }
  | { kind: 'absence' }
  | { kind: 'recovery' }
  | null

export function SubjectDetailScreen({ data }: { data: SemesterData }) {
  const { id } = useParams()
  const nav = useNavigate()
  const v = useMemo(() => subjectViews(data).find((x) => x.subject.id === id), [data, id])
  const [editing, setEditing] = useState<Editing>(null)
  const close = () => setEditing(null)

  if (!v) {
    return (
      <div className="space-y-4">
        <Link to="/disciplinas" className="inline-flex items-center gap-1 text-sm font-semibold text-primary">
          <ChevronLeft className="size-5" /> Disciplinas
        </Link>
        <p className="text-muted">Disciplina não encontrada.</p>
      </div>
    )
  }

  const { subject: s, grade: g, absences: a, assessments, slots, attendance } = v
  const pending = assessments.filter((x) => x.score === null)
  const nextPending = pending[0]
  const absentRecords = attendance.filter((r) => r.status === 'absent')

  const isAverage = g.mode === 'average'
  const hasExtras = pending.some((x) => x.maxScore !== undefined)
  let needMain: string
  let needSub: string
  let needFoot = ''
  if (g.status === 'approved') {
    needMain = '0 pts'
    needSub = 'já passou por nota'
  } else if (g.recovery.applicable && (g.allGraded || g.status === 'no-chance')) {
    needMain = g.recovery.needed !== null ? `${formatNumber(g.recovery.needed)} pts` : '—'
    needSub = g.recovery.needed !== null ? 'na recuperação' : 'sem chance nem com recuperação'
    needFoot = g.recovery.needed !== null ? `de ${s.recovery.worth}` : ''
  } else if (g.current + g.atStake < 60) {
    needMain = '—'
    needSub = '60 não é mais alcançável'
  } else if (pending.length === 1 && nextPending) {
    // Uma avaliação pendente: mostra na escala da própria prova (com as extras)
    const raw = ((g.neededPct ?? 0) / 100) * rawMax(nextPending)
    needMain = `${formatNumber(Math.round(raw * 100) / 100)} de ${formatNumber(rawMax(nextPending))}`
    needSub = `na ${nextPending.name}`
    needFoot = `${Math.round(g.neededPct ?? 0)}% ${nextPending.maxScore ? 'das questões' : 'da prova'}`
  } else if (isAverage) {
    needMain = `${Math.round(g.neededPct ?? 0)}%`
    needSub = `de média nas ${g.pendingCount} que faltam`
    needFoot = 'para chegar a 60'
  } else {
    needMain = `${formatNumber(g.needed)} pts`
    needSub = 'para chegar a 60'
    needFoot = `${Math.round(g.neededPct ?? 0)}% ${hasExtras ? 'das questões que restam' : 'do que resta'}`
  }

  const removeAbsence = async (rid: string) => {
    if (window.confirm('Excluir esta falta?')) await db.attendance.delete(rid)
  }

  const recoveryText =
    s.recovery.rule === 'none'
      ? 'Sem recuperação nesta disciplina'
      : `${RECOVERY_RULES[s.recovery.rule]}${s.recovery.rule === 'replace-one' ? ` (${assessments.find((x) => x.id === s.recovery.targetId)?.name ?? '?'})` : ''}, só se ficar abaixo de 60` +
        (s.recovery.score !== null ? ` · tirou ${formatNumber(s.recovery.score)} de ${s.recovery.worth}` : '')

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <button type="button" onClick={() => nav('/disciplinas')} className="inline-flex items-center gap-1 text-sm font-semibold text-primary">
        <ChevronLeft className="size-5" /> Disciplinas
      </button>

      <header className="flex items-start gap-3">
        <span className="mt-2 size-3 shrink-0 rounded-full" style={{ background: s.color }} />
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-bold tracking-tight">{s.name}</h1>
          <p className="text-xs text-muted">{[s.code, s.teacher, `${s.hours} h`].filter(Boolean).join(' · ')}</p>
          <div className="mt-2">
            <StatusChip v={v} />
          </div>
        </div>
        <button type="button" onClick={() => setEditing({ kind: 'subject' })} aria-label="Editar disciplina" className="grid size-10 place-items-center rounded-xl text-muted hover:bg-surface-2">
          <Pencil className="size-5" />
        </button>
      </header>

      {/* Resumo */}
      <div className="grid grid-cols-3 gap-2.5">
        <Card className="p-3">
          <p className="text-xl font-bold">{formatNumber(g.final)}</p>
          <p className="text-xs text-muted">{isAverage ? 'média, de 100' : 'pontos de 100'}</p>
          {g.recovery.finalWithRecovery !== null && g.final !== g.current && <p className="mt-1 text-xs text-muted">com recuperação</p>}
        </Card>
        <Card className="p-3">
          <p className="text-xl font-bold">{needMain}</p>
          <p className="text-xs text-muted">{needSub}</p>
          {needFoot && <p className="mt-1 text-xs font-semibold text-primary">{needFoot}</p>}
        </Card>
        <Card className={cx('p-3', a.status === 'warning' && 'border-warning/30 bg-warning-soft', a.status === 'failed' && 'border-danger/30 bg-danger-soft')}>
          <p className="text-xl font-bold">{formatHours(a.remaining)}</p>
          <p className="text-xs text-muted">de falta restantes</p>
          <p className="mt-1 text-xs text-muted">
            {formatHours(a.used)} de {formatHours(a.limit)}
          </p>
        </Card>
      </div>

      {/* Avaliações */}
      <section className="space-y-3">
        <SectionTitle right={
            isAverage ? (
              <span className="text-xs text-muted">Média de {assessments.length} {assessments.length === 1 ? 'avaliação' : 'avaliações'}</span>
            ) : (
              <span className={cx('text-xs', g.worthWarning ? 'font-semibold text-warning' : 'text-muted')}>Soma: {formatNumber(g.totalWorth)} pts</span>
            )
          }>
          Avaliações
        </SectionTitle>
        <ListGroup>
          {assessments.map((x) => {
            const eff = effectiveScore(x)
            const pct = eff !== null && x.worth > 0 ? Math.round((eff / x.worth) * 100) : null
            const replaced = g.recovery.replacedId === x.id && s.recovery.score !== null && g.final > g.current
            return (
              <ListRow
                key={x.id}
                onClick={() => setEditing({ kind: 'assessment', item: x })}
                chevron={false}
                title={x.name}
                subtitle={[ASSESSMENT_TYPES[x.type], x.date && shortDate(x.date), x.time, x.place].filter(Boolean).join(' · ')}
                right={
                  <span className="text-right">
                    <span className="block text-sm font-semibold">
                      {x.maxScore !== undefined ? (
                        x.score === null ? (
                          <>— / {formatNumber(x.maxScore)} <span className="font-normal text-muted">(vale {formatNumber(x.worth)})</span></>
                        ) : (
                          <>
                            <span className="font-normal text-muted">{formatNumber(x.score)}/{formatNumber(x.maxScore)} → </span>
                            {formatNumber(eff!)}/{formatNumber(x.worth)}
                          </>
                        )
                      ) : (
                        <>
                          {x.score === null ? '—' : formatNumber(x.score)} / {formatNumber(x.worth)}
                        </>
                      )}
                    </span>
                    <span className="block text-xs text-muted">{replaced ? 'substituída' : pct === null ? 'sem nota' : `${pct}%`}</span>
                  </span>
                }
              />
            )
          })}
          <ListRow icon={<Plus className="size-[18px]" />} title={<span className="text-primary">Adicionar avaliação</span>} chevron={false} onClick={() => setEditing({ kind: 'assessment' })} />
        </ListGroup>
      </section>

      {/* Faltas e recuperação */}
      <section className="space-y-3">
        <SectionTitle>Faltas e recuperação</SectionTitle>
        <ListGroup>
          <ListRow
            icon={<Clock className="size-[18px]" />}
            title={`${formatHours(a.used)} de falta (${formatNumber(a.usedClasses)} ${a.usedClasses === 1 ? 'aula' : 'aulas'})`}
            subtitle={`Limite: ${formatHours(a.limit)} (25% de ${s.hours} h)`}
            chevron={false}
            right={
              <button type="button" onClick={() => setEditing({ kind: 'absence' })} className="rounded-lg bg-primary-soft px-2.5 py-1.5 text-xs font-semibold text-primary">
                + Lançar falta
              </button>
            }
          />
          {absentRecords.map((r) => (
            <div key={r.id} className="flex items-center gap-3 px-4 py-2 pl-16 text-sm">
              <span className="flex-1 text-muted">
                {shortDate(r.date)} · {formatHours(r.hours)}
                {r.slotId ? ' · pela grade' : ''}
              </span>
              <button type="button" onClick={() => removeAbsence(r.id)} aria-label="Excluir falta" className="grid size-8 place-items-center rounded-lg text-muted hover:bg-surface-2 hover:text-danger">
                <Trash2 className="size-4" />
              </button>
            </div>
          ))}
          <ListRow icon={<CheckCircle2 className="size-[18px]" />} title="Recuperação" subtitle={recoveryText} onClick={() => setEditing({ kind: 'recovery' })} />
        </ListGroup>
      </section>

      {/* Aulas */}
      <section className="space-y-3">
        <SectionTitle>Aulas na grade</SectionTitle>
        <ListGroup>
          {slots.map((sl) => (
            <ListRow
              key={sl.id}
              icon={<CalendarClock className="size-[18px]" />}
              title={`${WEEKDAYS_LONG[sl.weekday]}, ${sl.start}–${sl.end}`}
              subtitle={`${locationOf(sl) ?? 'Local não informado'} · conta ${formatHours(sl.hours)}`}
              onClick={() => setEditing({ kind: 'slot', item: sl })}
            />
          ))}
          <ListRow icon={<Plus className="size-[18px]" />} title={<span className="text-primary">Adicionar aula</span>} chevron={false} onClick={() => setEditing({ kind: 'slot' })} />
        </ListGroup>
      </section>

      {editing?.kind === 'subject' && <SubjectForm open onClose={close} semesterId={s.semesterId} subject={s} onDeleted={() => nav('/disciplinas')} />}
      {editing?.kind === 'assessment' && <AssessmentForm open onClose={close} subjectId={s.id} assessment={editing.item} mode={s.gradingMode ?? 'sum'} />}
      {editing?.kind === 'slot' && <SlotForm open onClose={close} subjectId={s.id} slot={editing.item} />}
      {editing?.kind === 'absence' && <AbsenceForm open onClose={close} subjectId={s.id} defaultHours={slots[0]?.hours ?? 2} />}
      {editing?.kind === 'recovery' && <RecoveryForm open onClose={close} subject={s} assessments={assessments} />}
    </div>
  )
}
