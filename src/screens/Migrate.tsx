import { useState } from 'react'
import { HardDriveDownload } from 'lucide-react'
import { Button } from '../components/ui'
import { backupFileName, exportBackup } from '../lib/backup'
import { db, LEGACY_DB_NAME, PlannerDB } from '../lib/db'
import { downloadFile } from '../lib/download'
import type { User } from '../lib/firebase'
import { copyLegacyInto, setClaim, type LegacySummary } from '../lib/migrate'
import { getLegacyUserName, getUserName, setUserName } from '../lib/profile'

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

/** Oferece levar os dados cadastrados antes das contas para a conta que acabou de entrar. */
export function MigrateScreen({ user, summary, onDone }: { user: User; summary: LegacySummary; onDone: () => void }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const migrate = async () => {
    setBusy(true)
    setError(null)
    try {
      // Backup de segurança antes de mexer em qualquer coisa.
      const legacy = new PlannerDB(LEGACY_DB_NAME)
      const backup = await exportBackup(legacy)
      legacy.close()
      downloadFile(backupFileName(), JSON.stringify(backup, null, 2), 'application/json')
      await copyLegacyInto(db, user.uid)
      if (!getUserName() && getLegacyUserName()) setUserName(getLegacyUserName())
      onDone()
    } catch {
      setError('Não foi possível levar os dados. Nada foi apagado; tente de novo.')
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-6 p-6">
      <span className="grid size-14 place-items-center rounded-2xl bg-primary-soft text-primary">
        <HardDriveDownload className="size-7" />
      </span>
      <div className="space-y-2">
        <h1 className="text-2xl font-bold tracking-tight">Dados salvos neste aparelho</h1>
        <p className="text-muted">
          Encontramos {plural(summary.semesters, 'semestre', 'semestres')} e {plural(summary.subjects, 'disciplina', 'disciplinas')} cadastrados antes das contas
          existirem. Quer levar tudo para a conta <b className="text-ink">{user.email}</b>?
        </p>
        <p className="text-sm text-muted">Antes, o app baixa um backup desses dados, por segurança. Nada é apagado deste aparelho.</p>
      </div>
      {error && <p className="rounded-xl bg-danger-soft px-3 py-2 text-sm text-danger">{error}</p>}
      <div className="space-y-2">
        <Button className="w-full" onClick={migrate} disabled={busy}>
          {busy ? 'Levando os dados…' : 'Levar para minha conta'}
        </Button>
        <Button variant="secondary" className="w-full" onClick={onDone} disabled={busy}>
          Agora não
        </Button>
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            setClaim('recusado')
            onDone()
          }}
          className="w-full text-center text-sm text-muted"
        >
          Não são meus, não perguntar de novo
        </button>
      </div>
    </div>
  )
}
