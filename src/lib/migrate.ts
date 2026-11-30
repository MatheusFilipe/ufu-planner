import Dexie from 'dexie'
import { LEGACY_DB_NAME, PlannerDB, TABLES } from './db'

/**
 * Dados cadastrados antes das contas existirem ficam no banco antigo do
 * aparelho. Na primeira vez que alguém entra, o app oferece levar esses
 * dados para a conta. O banco antigo não é apagado (fica como garantia).
 */

const CLAIM_KEY = 'ufu-legacy-migrated'

export interface LegacySummary {
  semesters: number
  subjects: number
  total: number
}

/** Resumo do que existe no banco antigo, ou null se não há nada a levar. */
export async function legacySummary(name = LEGACY_DB_NAME): Promise<LegacySummary | null> {
  if (getClaim()) return null
  if (!(await Dexie.exists(name))) return null
  const legacy = new PlannerDB(name)
  try {
    const counts = await Promise.all(TABLES.map((t) => legacy.table(t).count()))
    const total = counts.reduce((a, b) => a + b, 0)
    if (total === 0) return null
    return { semesters: counts[TABLES.indexOf('semesters')], subjects: counts[TABLES.indexOf('subjects')], total }
  } finally {
    legacy.close()
  }
}

/**
 * Copia tudo do banco antigo para o banco da conta (mantendo os mesmos ids,
 * então repetir a cópia não duplica nada) e marca o aparelho como migrado.
 */
export async function copyLegacyInto(target: PlannerDB, uid: string, name = LEGACY_DB_NAME): Promise<void> {
  const legacy = new PlannerDB(name)
  try {
    const rows = await Promise.all(TABLES.map((t) => legacy.table(t).toArray()))
    const hasActive = (await target.semesters.filter((s) => s.active).count()) > 0
    await target.transaction('rw', TABLES.map((t) => target.table(t)), async () => {
      for (const [i, t] of TABLES.entries()) {
        let list = rows[i] as Record<string, unknown>[]
        // Se a conta já tem um semestre ativo, os semestres trazidos entram como antigos.
        if (t === 'semesters' && hasActive) list = list.map((s) => ({ ...s, active: false }))
        if (list.length) await target.table(t).bulkPut(list)
      }
    })
  } finally {
    legacy.close()
  }
  setClaim(uid)
}

/** O aparelho não deve perguntar de novo (dados levados ou recusados). */
export function getClaim(): string | null {
  try {
    return localStorage.getItem(CLAIM_KEY)
  } catch {
    return null
  }
}

export function setClaim(value: string): void {
  try {
    localStorage.setItem(CLAIM_KEY, value)
  } catch {
    /* sem armazenamento: ignora */
  }
}
