import { useRef, useState } from 'react'
import { CloudCheck, Download, GraduationCap, Info, LogOut, Moon, Pencil, Plus, Trash2, Upload, User } from 'lucide-react'
import { useBackupActions } from '../components/backupActions'
import { SemesterForm } from '../components/forms'
import { Button, Chip, Field, inputCls, ListGroup, ListRow, PageHeader, Segmented, Sheet } from '../components/ui'
import { BackupError, importBackup, parseBackup } from '../lib/backup'
import { db } from '../lib/db'
import { useSemesters, type SemesterData } from '../lib/data'
import { setDisplayName } from '../lib/firebase'
import { getUserName, setUserName } from '../lib/profile'
import { useSession } from '../lib/session'
import type { Theme } from '../lib/theme'
import type { Semester } from '../lib/types'

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-2">
      <h2 className="px-1 text-xs font-semibold tracking-wide text-muted uppercase">{title}</h2>
      {children}
    </section>
  )
}

async function activate(id: string) {
  await db.transaction('rw', db.semesters, async () => {
    await db.semesters.toCollection().modify({ active: false })
    await db.semesters.update(id, { active: true, updatedAt: Date.now() })
  })
}

async function deleteSemester(s: Semester) {
  if (!window.confirm(`Excluir o semestre ${s.name} com todas as disciplinas, notas, faltas e eventos? Essa ação não pode ser desfeita.`)) return
  await db.transaction('rw', [db.semesters, db.subjects, db.assessments, db.slots, db.attendance, db.events], async () => {
    const ids = (await db.subjects.where('semesterId').equals(s.id).primaryKeys()) as string[]
    await db.assessments.where('subjectId').anyOf(ids).delete()
    await db.slots.where('subjectId').anyOf(ids).delete()
    await db.attendance.where('subjectId').anyOf(ids).delete()
    await db.subjects.bulkDelete(ids)
    await db.events.where('semesterId').equals(s.id).delete()
    await db.semesters.delete(s.id)
    if (s.active) {
      const next = await db.semesters.toCollection().last()
      if (next) await db.semesters.update(next.id, { active: true })
    }
  })
}

export function SettingsScreen({ data, theme, setTheme }: { data: SemesterData; theme: Theme; setTheme: (t: Theme) => void }) {
  const semesters = useSemesters() ?? []
  const { exportNow, lastLabel } = useBackupActions()
  const fileRef = useRef<HTMLInputElement>(null)
  const [sheet, setSheet] = useState<'semesters' | 'rules' | 'name' | null>(null)
  const [semForm, setSemForm] = useState<{ semester?: Semester } | null>(null)
  const [msg, setMsg] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null)
  const [name, setName] = useState(getUserName())
  const session = useSession()
  const [leaving, setLeaving] = useState(false)

  const onSignOut = async () => {
    if (!session) return
    if (!window.confirm('Sair da conta? Os dados continuam salvos na nuvem, e a cópia deste aparelho é apagada.')) return
    setMsg(null)
    setLeaving(true)
    try {
      await session.signOut()
    } catch (e) {
      setMsg({ tone: 'error', text: e instanceof Error ? e.message : 'Não foi possível sair.' })
      setLeaving(false)
    }
  }

  const onImport = async (file: File) => {
    setMsg(null)
    try {
      const backup = parseBackup(await file.text())
      const when = new Date(backup.exportedAt).toLocaleString('pt-BR')
      if (!window.confirm(`Importar o backup de ${when}? Os dados atuais deste aparelho serão substituídos.`)) return
      await importBackup(backup)
      setMsg({ tone: 'ok', text: 'Backup importado com sucesso.' })
    } catch (e) {
      setMsg({ tone: 'error', text: e instanceof BackupError ? e.message : 'Não foi possível importar o arquivo.' })
    } finally {
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  const n = data.subjects.length

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <PageHeader eyebrow="UFU Planner" title="Ajustes" />

      <Group title="Você">
        <ListGroup>
          <ListRow icon={<User className="size-[18px]" />} title="Seu nome" subtitle={name || 'Aparece na saudação do Início'} onClick={() => setSheet('name')} />
          {session && (
            <>
              <ListRow icon={<CloudCheck className="size-[18px]" />} title="Conta" subtitle={session.user.email ?? ''} />
              <ListRow icon={<LogOut className="size-[18px]" />} title={leaving ? 'Saindo…' : 'Sair da conta'} subtitle="Apaga a cópia deste aparelho; seus dados continuam na nuvem" onClick={leaving ? undefined : onSignOut} />
            </>
          )}
        </ListGroup>
      </Group>

      <Group title="Semestre">
        <ListGroup>
          <ListRow
            icon={<GraduationCap className="size-[18px]" />}
            title="Semestre ativo"
            subtitle={`${data.semester.name} · ${n} ${n === 1 ? 'disciplina' : 'disciplinas'}`}
            onClick={() => setSheet('semesters')}
          />
          <ListRow title="Gerenciar semestres" subtitle="Criar, trocar e consultar semestres antigos" onClick={() => setSheet('semesters')} />
        </ListGroup>
      </Group>

      <Group title="Seus dados">
        <ListGroup>
          <ListRow icon={<Download className="size-[18px]" />} title="Exportar backup" subtitle={lastLabel ? `Último backup: ${lastLabel}` : 'Nenhum backup feito ainda'} onClick={exportNow} />
          <ListRow icon={<Upload className="size-[18px]" />} title="Importar backup" subtitle="Substitui os dados atuais por um arquivo exportado" onClick={() => fileRef.current?.click()} />
        </ListGroup>
        <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={(e) => e.target.files?.[0] && onImport(e.target.files[0])} />
        {msg && (
          <p role="status" className={msg.tone === 'ok' ? 'rounded-xl bg-success-soft px-3 py-2 text-sm text-success' : 'rounded-xl bg-danger-soft px-3 py-2 text-sm text-danger'}>
            {msg.text}
          </p>
        )}
        <p className="px-1 text-xs text-muted">
          {session
            ? 'Seus dados ficam salvos na sua conta e aparecem em qualquer aparelho em que você entrar. O backup é uma cópia extra.'
            : 'Seus dados ficam salvos só neste aparelho. Exporte um backup de vez em quando.'}
        </p>
      </Group>

      <Group title="Aparência">
        <ListGroup>
          <ListRow
            icon={<Moon className="size-[18px]" />}
            title="Tema"
            right={
              <Segmented
                label="Tema"
                value={theme}
                onChange={setTheme}
                options={[
                  { value: 'light', label: 'Claro' },
                  { value: 'dark', label: 'Escuro' },
                  { value: 'auto', label: 'Auto' },
                ]}
              />
            }
          />
        </ListGroup>
      </Group>

      <Group title="Sobre">
        <ListGroup>
          <ListRow icon={<Info className="size-[18px]" />} title="Regras da UFU usadas" subtitle="Aprovação com 60 pts e 75% de frequência; cada aula = 2 h" onClick={() => setSheet('rules')} />
          <ListRow title="Versão 1.0" subtitle="Código aberto, funciona offline" />
        </ListGroup>
      </Group>

      <Sheet open={sheet === 'name'} onClose={() => setSheet(null)} title="Seu nome">
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault()
            setUserName(name.trim())
            if (session) void setDisplayName(name.trim()).catch(() => {})
            setSheet(null)
          }}
        >
          <Field label="Nome">{(id) => <input id={id} className={inputCls} value={name} onChange={(e) => setName(e.target.value)} placeholder="Matheus" />}</Field>
          <Button type="submit" className="w-full">
            Salvar
          </Button>
        </form>
      </Sheet>

      <Sheet open={sheet === 'semesters'} onClose={() => setSheet(null)} title="Semestres">
        <div className="space-y-2">
          {semesters.map((s) => (
            <div key={s.id} className="flex items-center gap-2 rounded-xl border border-border p-3">
              <button type="button" onClick={() => activate(s.id)} className="min-w-0 flex-1 text-left">
                <span className="flex items-center gap-2 font-semibold">
                  {s.name} {s.active && <Chip tone="primary">Ativo</Chip>}
                </span>
                <span className="block text-xs text-muted">{s.active ? 'Semestre em uso' : 'Toque para usar este semestre'}</span>
              </button>
              <button type="button" aria-label={`Editar ${s.name}`} onClick={() => setSemForm({ semester: s })} className="grid size-9 place-items-center rounded-lg text-muted hover:bg-surface-2">
                <Pencil className="size-4" />
              </button>
              <button type="button" aria-label={`Excluir ${s.name}`} onClick={() => deleteSemester(s)} className="grid size-9 place-items-center rounded-lg text-muted hover:bg-surface-2 hover:text-danger">
                <Trash2 className="size-4" />
              </button>
            </div>
          ))}
          <Button variant="secondary" className="w-full" onClick={() => setSemForm({})}>
            <Plus className="size-4" /> Novo semestre
          </Button>
          <p className="text-xs text-muted">Criar um semestre novo deixa o atual guardado para consulta.</p>
        </div>
      </Sheet>

      <Sheet open={sheet === 'rules'} onClose={() => setSheet(null)} title="Regras usadas">
        <div className="space-y-3 text-sm">
          <p>
            <b>Aprovação:</b> 60 pontos ou mais (de 100) e frequência de pelo menos 75%.
          </p>
          <p>
            <b>Nota atual:</b> soma do que você tirou nas avaliações já corrigidas. <b>Em jogo:</b> soma do que vale nas avaliações ainda sem nota.
          </p>
          <p>
            <b>Quanto preciso:</b> 60 − nota atual, também mostrado como porcentagem do que está em jogo. Acima de 80% é risco alto.
          </p>
          <p>
            <b>Faltas:</b> limite de 25% da carga horária. Cada aula conta 2 h (dá para mudar por aula). Uma disciplina de 60 h permite 15 h, ou 7 aulas. O app avisa quando resta 25% do limite.
          </p>
          <p>
            <b>Recuperação:</b> configurada por disciplina (substitui uma avaliação escolhida, a menor nota ou tudo). Só vale se a nota ficar abaixo de 60, e o app fica com a maior nota.
          </p>
        </div>
      </Sheet>

      {semForm && <SemesterForm open onClose={() => setSemForm(null)} semester={semForm.semester} />}
    </div>
  )
}
