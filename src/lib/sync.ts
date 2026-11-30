import type { Transaction } from 'dexie'
import { TABLES, type PlannerDB, type TableName } from './db'

/** Uma alteração vinda da nuvem. `data` ausente = registro apagado. */
export interface RemoteChange {
  id: string
  data?: Record<string, unknown>
}

/**
 * O que a sincronização precisa da nuvem. A implementação real usa o
 * Firestore (firebase.ts); os testes usam uma versão em memória.
 */
export interface Remote {
  put(table: TableName, id: string, data: Record<string, unknown>): Promise<void>
  delete(table: TableName, id: string): Promise<void>
  /** Recebe as alterações feitas em outros aparelhos (e a carga inicial). Devolve a função para parar. */
  subscribe(table: TableName, onChanges: (changes: RemoteChange[]) => void, onError?: (e: unknown) => void): () => void
}

/**
 * Liga o banco local (Dexie) à nuvem:
 * - tudo o que o app grava no Dexie é enviado para a nuvem quando a transação termina;
 * - o que chega da nuvem é gravado no Dexie sem ser reenviado.
 * `ready` termina quando a primeira leitura de todas as tabelas foi gravada
 * localmente (ou depois de `readyTimeout` ms, por exemplo sem internet).
 * `detach` desliga a sincronização.
 */
export function attachSync(
  db: PlannerDB,
  remote: Remote,
  { onError = console.error, readyTimeout = 8000 }: { onError?: (e: unknown) => void; readyTimeout?: number } = {},
): { ready: Promise<void>; detach: () => void } {
  // Transações abertas por nós para aplicar dados da nuvem: não reenviar.
  const fromRemote = new WeakSet<object>()
  // Registros tocados em cada transação local, enviados quando ela termina.
  const pending = new WeakMap<object, Map<TableName, Set<string>>>()
  let active = true

  const touch = (table: TableName, key: unknown, tx: Transaction) => {
    if (!active || fromRemote.has(tx) || typeof key !== 'string') return
    let byTable = pending.get(tx)
    if (!byTable) {
      byTable = new Map()
      pending.set(tx, byTable)
      tx.on('complete', () => {
        void flush(byTable!)
      })
    }
    let keys = byTable.get(table)
    if (!keys) byTable.set(table, (keys = new Set()))
    keys.add(key)
  }

  const flush = async (byTable: Map<TableName, Set<string>>) => {
    for (const [table, keys] of byTable) {
      const ids = [...keys]
      const rows = await db.table(table).bulkGet(ids)
      await Promise.all(
        ids.map((id, i) => {
          const row = rows[i] as Record<string, unknown> | undefined
          return (row ? remote.put(table, id, row) : remote.delete(table, id)).catch(onError)
        }),
      )
    }
  }

  const unhook: (() => void)[] = []
  for (const table of TABLES) {
    const t = db.table(table)
    const creating = function (key: unknown, obj: { id?: unknown }, tx: Transaction) {
      touch(table, key ?? obj.id, tx)
    }
    const updating = function (_mods: object, key: unknown, _obj: unknown, tx: Transaction) {
      touch(table, key, tx)
    }
    const deleting = function (key: unknown, _obj: unknown, tx: Transaction) {
      touch(table, key, tx)
    }
    t.hook('creating', creating)
    t.hook('updating', updating)
    t.hook('deleting', deleting)
    unhook.push(() => {
      t.hook('creating').unsubscribe(creating)
      t.hook('updating').unsubscribe(updating)
      t.hook('deleting').unsubscribe(deleting)
    })
  }

  const apply = (table: TableName, changes: RemoteChange[]): Promise<unknown> => {
    if (!active || changes.length === 0) return Promise.resolve()
    const t = db.table(table)
    return db.transaction('rw', t, (tx) => {
      fromRemote.add(tx)
      const puts = changes.filter((c) => c.data).map((c) => ({ ...c.data, id: c.id }))
      const dels = changes.filter((c) => !c.data).map((c) => c.id)
      return Promise.all([puts.length ? t.bulkPut(puts) : null, dels.length ? t.bulkDelete(dels) : null])
    }).catch(onError)
  }

  const firstLoads: Promise<void>[] = []
  const unsubscribe = TABLES.map((table) => {
    let loaded!: () => void
    firstLoads.push(new Promise<void>((r) => (loaded = r)))
    return remote.subscribe(
      table,
      (changes) => void apply(table, changes).finally(loaded),
      (e) => {
        loaded()
        onError(e)
      },
    )
  })
  const ready = Promise.race([
    Promise.all(firstLoads).then(() => undefined),
    new Promise<void>((r) => setTimeout(r, readyTimeout)),
  ])

  return {
    ready,
    detach: () => {
      active = false
      unhook.forEach((f) => f())
      unsubscribe.forEach((f) => f())
    },
  }
}
