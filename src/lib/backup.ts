import { db as currentDb, TABLES, type PlannerDB, type TableName } from './db'

export const BACKUP_APP = 'ufu-planner'
export const BACKUP_VERSION = 1

export interface BackupFile {
  app: typeof BACKUP_APP
  version: number
  exportedAt: string
  data: Record<TableName, unknown[]>
}

export async function exportBackup(db: PlannerDB = currentDb): Promise<BackupFile> {
  const data = {} as Record<TableName, unknown[]>
  for (const t of TABLES) data[t] = await db.table(t).toArray()
  return { app: BACKUP_APP, version: BACKUP_VERSION, exportedAt: new Date().toISOString(), data }
}

export class BackupError extends Error {}

export function parseBackup(text: string): BackupFile {
  let json: unknown
  try {
    json = JSON.parse(text)
  } catch {
    throw new BackupError('O arquivo não é um backup válido (JSON inválido).')
  }
  const b = json as Partial<BackupFile>
  if (!b || b.app !== BACKUP_APP || typeof b.data !== 'object' || b.data === null) {
    throw new BackupError('Este arquivo não é um backup do UFU Planner.')
  }
  if (typeof b.version !== 'number' || b.version > BACKUP_VERSION) {
    throw new BackupError('Este backup é de uma versão mais nova do app. Atualize o app e tente de novo.')
  }
  for (const t of TABLES) {
    const rows = (b.data as Record<string, unknown>)[t]
    if (rows !== undefined && !Array.isArray(rows)) throw new BackupError(`Backup corrompido: "${t}" inválido.`)
    if (Array.isArray(rows) && rows.some((r) => !r || typeof (r as { id?: unknown }).id !== 'string')) {
      throw new BackupError(`Backup corrompido: registro sem id em "${t}".`)
    }
  }
  return b as BackupFile
}

/** Substitui todos os dados do aparelho pelos do backup. */
export async function importBackup(backup: BackupFile, db: PlannerDB = currentDb): Promise<void> {
  const tables = TABLES.map((t) => db.table(t))
  await db.transaction('rw', tables, async () => {
    for (const t of TABLES) {
      await db.table(t).clear()
      const rows = backup.data[t] ?? []
      if (rows.length) await db.table(t).bulkAdd(rows)
    }
  })
}

export function backupFileName(d = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0')
  return `ufu-planner-backup-${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}.json`
}

const LAST_KEY = 'ufu-last-backup'

export function getLastBackup(): string | null {
  try {
    return localStorage.getItem(LAST_KEY)
  } catch {
    return null
  }
}

export function setLastBackup(iso: string): void {
  try {
    localStorage.setItem(LAST_KEY, iso)
  } catch {
    /* sem armazenamento: ignora */
  }
}
