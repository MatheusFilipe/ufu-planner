import { useState, type FormEvent, type ReactNode } from 'react'
import { db, newId } from '../lib/db'
import { today, WEEKDAYS_LONG } from '../lib/dates'
import {
  ASSESSMENT_TYPES,
  GRADING_MODES,
  RECOVERY_RULES,
  SUBJECT_COLORS,
  type Assessment,
  type AssessmentType,
  type CalendarEvent,
  type ClassSlot,
  type GradingMode,
  type Recovery,
  type RecoveryRule,
  type Semester,
  type Subject,
} from '../lib/types'
import { Button, Field, inputCls, numStr, parseNum, Sheet, cx } from './ui'

function Form({ onSubmit, children, onDelete, submitLabel = 'Salvar' }: { onSubmit: () => void; children: ReactNode; onDelete?: () => void; submitLabel?: string }) {
  const submit = (e: FormEvent) => {
    e.preventDefault()
    onSubmit()
  }
  return (
    <form onSubmit={submit} className="space-y-4">
      {children}
      <div className="flex gap-2 pt-2">
        {onDelete && (
          <Button variant="danger" onClick={onDelete}>
            Excluir
          </Button>
        )}
        <Button type="submit" className="flex-1">
          {submitLabel}
        </Button>
      </div>
    </form>
  )
}

function ErrorText({ msg }: { msg: string | null }) {
  return msg ? (
    <p role="alert" className="rounded-xl bg-danger-soft px-3 py-2 text-sm text-danger">
      {msg}
    </p>
  ) : null
}

function confirmDelete(what: string): boolean {
  return window.confirm(`Excluir ${what}? Essa ação não pode ser desfeita.`)
}

// ---------------- Semestre ----------------

export function SemesterForm({ open, onClose, semester }: { open: boolean; onClose: () => void; semester?: Semester }) {
  const y = new Date().getFullYear()
  const half = new Date().getMonth() >= 6 ? 2 : 1
  const [name, setName] = useState(semester?.name ?? `${y}/${half}`)
  const [start, setStart] = useState(semester?.start ?? today())
  const [end, setEnd] = useState(semester?.end ?? '')
  const [err, setErr] = useState<string | null>(null)

  const save = async () => {
    if (!name.trim()) return setErr('Dê um nome ao semestre, por exemplo 2026/2.')
    if (end && end < start) return setErr('O fim precisa ser depois do início.')
    if (semester) {
      await db.semesters.update(semester.id, { name: name.trim(), start, end, updatedAt: Date.now() })
    } else {
      await db.transaction('rw', db.semesters, async () => {
        await db.semesters.toCollection().modify({ active: false })
        await db.semesters.add({ id: newId(), name: name.trim(), start, end, active: true, updatedAt: Date.now() })
      })
    }
    onClose()
  }

  return (
    <Sheet open={open} onClose={onClose} title={semester ? 'Editar semestre' : 'Novo semestre'}>
      <Form onSubmit={save} submitLabel={semester ? 'Salvar' : 'Criar semestre'}>
        <Field label="Nome">{(id) => <input id={id} className={inputCls} value={name} onChange={(e) => setName(e.target.value)} placeholder="2026/2" />}</Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Início">{(id) => <input id={id} type="date" className={inputCls} value={start} onChange={(e) => setStart(e.target.value)} />}</Field>
          <Field label="Fim">{(id) => <input id={id} type="date" className={inputCls} value={end} onChange={(e) => setEnd(e.target.value)} />}</Field>
        </div>
        <ErrorText msg={err} />
      </Form>
    </Sheet>
  )
}

// ---------------- Disciplina ----------------

export function SubjectForm({
  open,
  onClose,
  semesterId,
  subject,
  usedColors = [],
  onDeleted,
}: {
  open: boolean
  onClose: () => void
  semesterId: string
  subject?: Subject
  usedColors?: string[]
  onDeleted?: () => void
}) {
  const firstFree = SUBJECT_COLORS.find((c) => !usedColors.includes(c)) ?? SUBJECT_COLORS[0]
  const [name, setName] = useState(subject?.name ?? '')
  const [code, setCode] = useState(subject?.code ?? '')
  const [teacher, setTeacher] = useState(subject?.teacher ?? '')
  const [hours, setHours] = useState(numStr(subject?.hours ?? 60))
  const [color, setColor] = useState(subject?.color ?? firstFree)
  const [mode, setMode] = useState<GradingMode>(subject?.gradingMode ?? 'sum')
  const [err, setErr] = useState<string | null>(null)

  const save = async () => {
    const h = parseNum(hours)
    if (!name.trim()) return setErr('Informe o nome da disciplina.')
    if (h === null || h <= 0) return setErr('A carga horária precisa ser um número de horas maior que zero.')
    const base = { name: name.trim(), code: code.trim().toUpperCase(), teacher: teacher.trim(), hours: h, color, gradingMode: mode, updatedAt: Date.now() }
    if (subject) await db.subjects.update(subject.id, base)
    else await db.subjects.add({ id: newId(), semesterId, recovery: { rule: 'none', worth: 100, score: null }, ...base })
    onClose()
  }

  const remove = async () => {
    if (!subject || !confirmDelete(`a disciplina "${subject.name}" com todas as avaliações, aulas e faltas`)) return
    await db.transaction('rw', [db.subjects, db.assessments, db.slots, db.attendance, db.events], async () => {
      await db.assessments.where('subjectId').equals(subject.id).delete()
      await db.slots.where('subjectId').equals(subject.id).delete()
      await db.attendance.where('subjectId').equals(subject.id).delete()
      await db.events.where('subjectId').equals(subject.id).modify({ subjectId: undefined })
      await db.subjects.delete(subject.id)
    })
    onClose()
    onDeleted?.()
  }

  return (
    <Sheet open={open} onClose={onClose} title={subject ? 'Editar disciplina' : 'Nova disciplina'}>
      <Form onSubmit={save} onDelete={subject ? remove : undefined}>
        <Field label="Nome">{(id) => <input id={id} className={inputCls} value={name} onChange={(e) => setName(e.target.value)} placeholder="Cálculo I" />}</Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Código">{(id) => <input id={id} className={inputCls} value={code} onChange={(e) => setCode(e.target.value)} placeholder="GMA001" />}</Field>
          <Field label="Carga horária (h)" hint="Define o limite de faltas">
            {(id) => <input id={id} inputMode="decimal" className={inputCls} value={hours} onChange={(e) => setHours(e.target.value)} />}
          </Field>
        </div>
        <Field label="Professor(a)">{(id) => <input id={id} className={inputCls} value={teacher} onChange={(e) => setTeacher(e.target.value)} placeholder="Prof. Ana Souza" />}</Field>
        <Field
          label="Como a nota final é calculada"
          hint={mode === 'sum' ? 'As avaliações somam 100 pontos; aprova com 60.' : 'Média simples das porcentagens de cada avaliação; aprova com média 60.'}
        >
          {(id) => (
            <select id={id} className={inputCls} value={mode} onChange={(e) => setMode(e.target.value as GradingMode)}>
              {Object.entries(GRADING_MODES).map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
          )}
        </Field>
        <fieldset>
          <legend className="mb-2 text-sm font-medium">Cor</legend>
          <div className="flex flex-wrap gap-2">
            {SUBJECT_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                aria-label={`Cor ${c}`}
                aria-pressed={color === c}
                onClick={() => setColor(c)}
                className={cx('size-9 rounded-full ring-offset-2 ring-offset-surface transition', color === c && 'ring-2 ring-ink')}
                style={{ background: c }}
              />
            ))}
          </div>
        </fieldset>
        <ErrorText msg={err} />
      </Form>
    </Sheet>
  )
}

// ---------------- Avaliação ----------------

export function AssessmentForm({
  open,
  onClose,
  subjectId,
  assessment,
  mode = 'sum',
}: {
  open: boolean
  onClose: () => void
  subjectId: string
  assessment?: Assessment
  mode?: GradingMode
}) {
  const [name, setName] = useState(assessment?.name ?? '')
  const [type, setType] = useState<AssessmentType>(assessment?.type ?? 'prova')
  const [date, setDate] = useState(assessment?.date ?? '')
  const [time, setTime] = useState(assessment?.time ?? '')
  const [place, setPlace] = useState(assessment?.place ?? '')
  const [worth, setWorth] = useState(numStr(assessment?.worth))
  const [score, setScore] = useState(numStr(assessment?.score))
  const [hasExtra, setHasExtra] = useState(assessment?.maxScore !== undefined)
  const [maxScore, setMaxScore] = useState(numStr(assessment?.maxScore))
  const [err, setErr] = useState<string | null>(null)

  const save = async () => {
    const w = parseNum(worth)
    const s = parseNum(score)
    const m = hasExtra ? parseNum(maxScore) : null
    if (!name.trim()) return setErr('Dê um nome, por exemplo P1.')
    if (w === null || w <= 0) return setErr(mode === 'sum' ? 'Informe quanto a avaliação vale, em pontos.' : 'Informe a nota máxima da avaliação.')
    if (hasExtra && (m === null || m <= w)) return setErr(`Os pontos na prova precisam ser maiores que ${w}.`)
    const top = m ?? w
    if (score.trim() !== '' && s === null) return setErr('A nota precisa ser um número.')
    if (s !== null && (s < 0 || s > top)) return setErr(`A nota precisa estar entre 0 e ${top}.`)
    const base = {
      name: name.trim(),
      type,
      date: date || undefined,
      time: time || undefined,
      place: place.trim() || undefined,
      worth: w,
      maxScore: m ?? undefined,
      score: s,
      updatedAt: Date.now(),
    }
    if (assessment) await db.assessments.update(assessment.id, base)
    else await db.assessments.add({ id: newId(), subjectId, ...base })
    onClose()
  }

  const remove = async () => {
    if (!assessment || !confirmDelete(`a avaliação "${assessment.name}"`)) return
    await db.assessments.delete(assessment.id)
    onClose()
  }

  return (
    <Sheet open={open} onClose={onClose} title={assessment ? 'Editar avaliação' : 'Nova avaliação'}>
      <Form onSubmit={save} onDelete={assessment ? remove : undefined}>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Nome">{(id) => <input id={id} className={inputCls} value={name} onChange={(e) => setName(e.target.value)} placeholder="P1" />}</Field>
          <Field label="Tipo">
            {(id) => (
              <select id={id} className={inputCls} value={type} onChange={(e) => setType(e.target.value as AssessmentType)}>
                {Object.entries(ASSESSMENT_TYPES).map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
              </select>
            )}
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label={mode === 'sum' ? 'Vale (pontos)' : 'Nota máxima'}>
            {(id) => <input id={id} inputMode="decimal" className={inputCls} value={worth} onChange={(e) => setWorth(e.target.value)} placeholder={mode === 'sum' ? '30' : '10'} />}
          </Field>
          <Field label="Tirei" hint={hasExtra ? `De 0 a ${maxScore || '…'}; conta no máximo ${worth || '…'}` : 'Deixe vazio até sair a nota'}>
            {(id) => <input id={id} inputMode="decimal" className={inputCls} value={score} onChange={(e) => setScore(e.target.value)} placeholder="—" />}
          </Field>
        </div>
        <label className="flex items-center gap-2 text-sm font-medium">
          <input type="checkbox" className="size-4 accent-primary" checked={hasExtra} onChange={(e) => setHasExtra(e.target.checked)} />
          Tem questões extras
        </label>
        {hasExtra && (
          <Field label="Pontos na prova" hint="Total das questões, com as extras. Acertando o valor da avaliação ou mais, fica com a nota cheia.">
            {(id) => <input id={id} inputMode="decimal" className={inputCls} value={maxScore} onChange={(e) => setMaxScore(e.target.value)} placeholder="30" />}
          </Field>
        )}
        <div className="grid grid-cols-2 gap-3">
          <Field label="Data">{(id) => <input id={id} type="date" className={inputCls} value={date} onChange={(e) => setDate(e.target.value)} />}</Field>
          <Field label="Horário">{(id) => <input id={id} type="time" className={inputCls} value={time} onChange={(e) => setTime(e.target.value)} />}</Field>
        </div>
        <Field label="Local">{(id) => <input id={id} className={inputCls} value={place} onChange={(e) => setPlace(e.target.value)} placeholder="Bloco 1E, Sala 202" />}</Field>
        <ErrorText msg={err} />
      </Form>
    </Sheet>
  )
}

// ---------------- Aula da grade ----------------

export function SlotForm({ open, onClose, subjectId, slot }: { open: boolean; onClose: () => void; subjectId: string; slot?: ClassSlot }) {
  const [weekday, setWeekday] = useState(slot?.weekday ?? 1)
  const [start, setStart] = useState(slot?.start ?? '08:00')
  const [end, setEnd] = useState(slot?.end ?? '09:40')
  const [block, setBlock] = useState(slot?.block ?? '')
  const [room, setRoom] = useState(slot?.room ?? '')
  const [hours, setHours] = useState(numStr(slot?.hours ?? 2))
  const [err, setErr] = useState<string | null>(null)

  const save = async () => {
    const h = parseNum(hours)
    if (!start || !end || end <= start) return setErr('O fim da aula precisa ser depois do início.')
    if (h === null || h <= 0) return setErr('Informe quantas horas a aula conta (normalmente 2).')
    const base = { weekday, start, end, block: block.trim().toUpperCase(), room: room.trim(), hours: h, updatedAt: Date.now() }
    if (slot) await db.slots.update(slot.id, base)
    else await db.slots.add({ id: newId(), subjectId, ...base })
    onClose()
  }

  const remove = async () => {
    if (!slot || !confirmDelete('esta aula da grade')) return
    await db.slots.delete(slot.id)
    onClose()
  }

  return (
    <Sheet open={open} onClose={onClose} title={slot ? 'Editar aula' : 'Nova aula na grade'}>
      <Form onSubmit={save} onDelete={slot ? remove : undefined}>
        <Field label="Dia da semana">
          {(id) => (
            <select id={id} className={inputCls} value={weekday} onChange={(e) => setWeekday(Number(e.target.value))}>
              {[1, 2, 3, 4, 5, 6].map((d) => (
                <option key={d} value={d}>
                  {WEEKDAYS_LONG[d]}
                </option>
              ))}
            </select>
          )}
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Início">{(id) => <input id={id} type="time" className={inputCls} value={start} onChange={(e) => setStart(e.target.value)} />}</Field>
          <Field label="Fim">{(id) => <input id={id} type="time" className={inputCls} value={end} onChange={(e) => setEnd(e.target.value)} />}</Field>
        </div>
        <div className="grid grid-cols-3 gap-3">
          <Field label="Bloco">{(id) => <input id={id} className={inputCls} value={block} onChange={(e) => setBlock(e.target.value)} placeholder="1E" />}</Field>
          <Field label="Sala">{(id) => <input id={id} className={inputCls} value={room} onChange={(e) => setRoom(e.target.value)} placeholder="202" />}</Field>
          <Field label="Horas">{(id) => <input id={id} inputMode="decimal" className={inputCls} value={hours} onChange={(e) => setHours(e.target.value)} />}</Field>
        </div>
        <ErrorText msg={err} />
      </Form>
    </Sheet>
  )
}

// ---------------- Falta manual ----------------

export function AbsenceForm({ open, onClose, subjectId, defaultHours = 2 }: { open: boolean; onClose: () => void; subjectId: string; defaultHours?: number }) {
  const [date, setDate] = useState(today())
  const [hours, setHours] = useState(numStr(defaultHours))
  const [err, setErr] = useState<string | null>(null)
  const save = async () => {
    const h = parseNum(hours)
    if (!date) return setErr('Escolha a data.')
    if (h === null || h <= 0) return setErr('Informe as horas de falta.')
    await db.attendance.add({ id: newId(), subjectId, date, hours: h, status: 'absent', updatedAt: Date.now() })
    onClose()
  }
  return (
    <Sheet open={open} onClose={onClose} title="Lançar falta">
      <Form onSubmit={save} submitLabel="Lançar falta">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Data">{(id) => <input id={id} type="date" className={inputCls} value={date} onChange={(e) => setDate(e.target.value)} />}</Field>
          <Field label="Horas" hint="Cada aula = 2 h">
            {(id) => <input id={id} inputMode="decimal" className={inputCls} value={hours} onChange={(e) => setHours(e.target.value)} />}
          </Field>
        </div>
        <ErrorText msg={err} />
      </Form>
    </Sheet>
  )
}

// ---------------- Recuperação ----------------

export function RecoveryForm({ open, onClose, subject, assessments }: { open: boolean; onClose: () => void; subject: Subject; assessments: Assessment[] }) {
  const r = subject.recovery
  const [rule, setRule] = useState<RecoveryRule>(r.rule)
  const [targetId, setTargetId] = useState(r.targetId ?? assessments[0]?.id ?? '')
  const [worth, setWorth] = useState(numStr(r.worth))
  const [score, setScore] = useState(numStr(r.score))
  const [date, setDate] = useState(r.date ?? '')
  const [err, setErr] = useState<string | null>(null)

  const save = async () => {
    const w = parseNum(worth)
    const s = parseNum(score)
    if (rule !== 'none') {
      if (w === null || w <= 0) return setErr('Informe quanto a recuperação vale.')
      if (s !== null && (s < 0 || s > w)) return setErr(`A nota precisa estar entre 0 e ${w}.`)
      if (rule === 'replace-one' && !targetId) return setErr('Escolha a avaliação que a recuperação substitui.')
    }
    const recovery: Recovery = {
      rule,
      worth: w ?? 100,
      score: s,
      targetId: rule === 'replace-one' ? targetId : undefined,
      date: date || undefined,
    }
    await db.subjects.update(subject.id, { recovery, updatedAt: Date.now() })
    onClose()
  }

  return (
    <Sheet open={open} onClose={onClose} title="Recuperação">
      <Form onSubmit={save}>
        <p className="text-sm text-muted">Só é usada se a nota ficar abaixo de 60. O app fica com a maior entre a nota original e a nota com recuperação.</p>
        <fieldset className="space-y-2">
          <legend className="mb-1 text-sm font-medium">Regra do professor</legend>
          {(Object.keys(RECOVERY_RULES) as RecoveryRule[]).map((k) => (
            <label key={k} className={cx('flex cursor-pointer items-center gap-3 rounded-xl border p-3 text-sm', rule === k ? 'border-primary bg-primary-soft' : 'border-border')}>
              <input type="radio" name="rule" value={k} checked={rule === k} onChange={() => setRule(k)} className="accent-[var(--color-primary)]" />
              {RECOVERY_RULES[k]}
            </label>
          ))}
        </fieldset>
        {rule === 'replace-one' && (
          <Field label="Substitui qual avaliação">
            {(id) => (
              <select id={id} className={inputCls} value={targetId} onChange={(e) => setTargetId(e.target.value)}>
                {assessments.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name} (vale {a.worth})
                  </option>
                ))}
              </select>
            )}
          </Field>
        )}
        {rule !== 'none' && (
          <>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Recuperação vale" hint={rule === 'replace-all' ? 'Vira a nota final de 100' : 'Convertida para a escala da avaliação'}>
                {(id) => <input id={id} inputMode="decimal" className={inputCls} value={worth} onChange={(e) => setWorth(e.target.value)} />}
              </Field>
              <Field label="Tirei" hint="Vazio até sair a nota">
                {(id) => <input id={id} inputMode="decimal" className={inputCls} value={score} onChange={(e) => setScore(e.target.value)} placeholder="—" />}
              </Field>
            </div>
            <Field label="Data da recuperação" hint="Aparece na agenda">
              {(id) => <input id={id} type="date" className={inputCls} value={date} onChange={(e) => setDate(e.target.value)} />}
            </Field>
          </>
        )}
        <ErrorText msg={err} />
      </Form>
    </Sheet>
  )
}

// ---------------- Evento ----------------

export function EventForm({
  open,
  onClose,
  semesterId,
  subjects,
  event,
  defaultDate,
}: {
  open: boolean
  onClose: () => void
  semesterId: string
  subjects: Subject[]
  event?: CalendarEvent
  defaultDate?: string
}) {
  const [title, setTitle] = useState(event?.title ?? '')
  const [date, setDate] = useState(event?.date ?? defaultDate ?? today())
  const [start, setStart] = useState(event?.start ?? '')
  const [end, setEnd] = useState(event?.end ?? '')
  const [block, setBlock] = useState(event?.block ?? '')
  const [room, setRoom] = useState(event?.room ?? '')
  const [campus, setCampus] = useState(event?.campus ?? '')
  const [notes, setNotes] = useState(event?.notes ?? '')
  const [subjectId, setSubjectId] = useState(event?.subjectId ?? '')
  const [err, setErr] = useState<string | null>(null)

  const save = async () => {
    if (!title.trim()) return setErr('Dê um título ao evento.')
    if (!date) return setErr('Escolha a data.')
    if (start && end && end <= start) return setErr('O fim precisa ser depois do início.')
    const base = {
      title: title.trim(),
      date,
      start: start || undefined,
      end: end || undefined,
      block: block.trim().toUpperCase() || undefined,
      room: room.trim() || undefined,
      campus: campus.trim() || undefined,
      notes: notes.trim() || undefined,
      subjectId: subjectId || undefined,
      updatedAt: Date.now(),
    }
    if (event) await db.events.update(event.id, base)
    else await db.events.add({ id: newId(), semesterId, ...base })
    onClose()
  }

  const remove = async () => {
    if (!event || !confirmDelete(`o evento "${event.title}"`)) return
    await db.events.delete(event.id)
    onClose()
  }

  return (
    <Sheet open={open} onClose={onClose} title={event ? 'Editar evento' : 'Novo evento'}>
      <Form onSubmit={save} onDelete={event ? remove : undefined}>
        <Field label="Título">{(id) => <input id={id} className={inputCls} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Monitoria de Cálculo" />}</Field>
        <div className="grid grid-cols-3 gap-3">
          <Field label="Data">{(id) => <input id={id} type="date" className={inputCls} value={date} onChange={(e) => setDate(e.target.value)} />}</Field>
          <Field label="Início">{(id) => <input id={id} type="time" className={inputCls} value={start} onChange={(e) => setStart(e.target.value)} />}</Field>
          <Field label="Fim">{(id) => <input id={id} type="time" className={inputCls} value={end} onChange={(e) => setEnd(e.target.value)} />}</Field>
        </div>
        <div className="grid grid-cols-3 gap-3">
          <Field label="Bloco">{(id) => <input id={id} className={inputCls} value={block} onChange={(e) => setBlock(e.target.value)} placeholder="1E" />}</Field>
          <Field label="Sala">{(id) => <input id={id} className={inputCls} value={room} onChange={(e) => setRoom(e.target.value)} placeholder="202" />}</Field>
          <Field label="Campus">{(id) => <input id={id} className={inputCls} value={campus} onChange={(e) => setCampus(e.target.value)} placeholder="Santa Mônica" />}</Field>
        </div>
        <Field label="Disciplina (opcional)">
          {(id) => (
            <select id={id} className={inputCls} value={subjectId} onChange={(e) => setSubjectId(e.target.value)}>
              <option value="">Nenhuma</option>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field label="Observações">
          {(id) => <textarea id={id} rows={3} className={cx(inputCls, 'h-auto py-2')} value={notes} onChange={(e) => setNotes(e.target.value)} />}
        </Field>
        <ErrorText msg={err} />
      </Form>
    </Sheet>
  )
}
