import { afterEach, describe, expect, it } from 'vitest'
import { PlannerDB, TABLES, type TableName } from './db'
import { attachSync, type Remote, type RemoteChange } from './sync'

/** Nuvem em memória que registra o que recebeu e permite simular outro aparelho. */
class FakeRemote implements Remote {
  docs = new Map<string, Record<string, unknown>>()
  log: string[] = []
  listeners = new Map<TableName, (c: RemoteChange[]) => void>()
  async put(table: TableName, id: string, data: Record<string, unknown>) {
    this.docs.set(`${table}/${id}`, data)
    this.log.push(`put ${table}/${id}`)
  }
  async delete(table: TableName, id: string) {
    this.docs.delete(`${table}/${id}`)
    this.log.push(`delete ${table}/${id}`)
  }
  subscribe(table: TableName, cb: (c: RemoteChange[]) => void) {
    this.listeners.set(table, cb)
    return () => this.listeners.delete(table)
  }
  /** Simula uma alteração feita em outro aparelho. */
  emit(table: TableName, changes: RemoteChange[]) {
    this.listeners.get(table)?.(changes)
  }
}

const tick = () => new Promise((r) => setTimeout(r, 20))
let n = 0
let dbs: PlannerDB[] = []

function setup() {
  const db = new PlannerDB(`sync-test-${n++}`)
  dbs.push(db)
  const remote = new FakeRemote()
  const { detach, ready } = attachSync(db, remote, { readyTimeout: 50 })
  return { db, remote, detach, ready }
}

afterEach(async () => {
  for (const db of dbs) await db.delete()
  dbs = []
})

const sem = (id: string, extra = {}) => ({ id, name: '2026/2', start: '2026-08-01', end: '2026-12-15', active: true, updatedAt: 1, ...extra })

describe('attachSync', () => {
  it('envia para a nuvem o que é criado, alterado e apagado', async () => {
    const { db, remote } = setup()
    await db.semesters.add(sem('s1'))
    await tick()
    expect(remote.docs.get('semesters/s1')).toMatchObject({ name: '2026/2' })

    await db.semesters.update('s1', { name: '2026/1' })
    await tick()
    expect(remote.docs.get('semesters/s1')).toMatchObject({ name: '2026/1' })

    await db.semesters.delete('s1')
    await tick()
    expect(remote.docs.has('semesters/s1')).toBe(false)
  })

  it('envia alterações em lote (modify, delete por consulta e clear)', async () => {
    const { db, remote } = setup()
    await db.semesters.bulkAdd([sem('a'), sem('b'), sem('c', { active: false })])
    await tick()
    await db.semesters.toCollection().modify({ active: false })
    await tick()
    expect(remote.docs.get('semesters/a')).toMatchObject({ active: false })
    expect(remote.docs.get('semesters/b')).toMatchObject({ active: false })

    await db.semesters.where('id').anyOf(['a', 'b']).delete()
    await tick()
    expect([...remote.docs.keys()]).toEqual(['semesters/c'])

    await db.semesters.clear()
    await tick()
    expect(remote.docs.size).toBe(0)
  })

  it('não envia nada se a transação falhar', async () => {
    const { db, remote } = setup()
    await db
      .transaction('rw', db.semesters, async () => {
        await db.semesters.add(sem('x'))
        throw new Error('falhou')
      })
      .catch(() => {})
    await tick()
    expect(remote.log).toEqual([])
  })

  it('grava localmente o que vem da nuvem, sem reenviar', async () => {
    const { db, remote } = setup()
    remote.emit('semesters', [{ id: 'r1', data: sem('r1', { name: 'Remoto' }) }])
    await tick()
    expect(await db.semesters.get('r1')).toMatchObject({ name: 'Remoto' })

    remote.emit('semesters', [{ id: 'r1', data: sem('r1', { name: 'Editado' }) }])
    await tick()
    expect((await db.semesters.get('r1'))?.name).toBe('Editado')

    remote.emit('semesters', [{ id: 'r1' }])
    await tick()
    expect(await db.semesters.get('r1')).toBeUndefined()
    expect(remote.log).toEqual([])
  })

  it('fica pronta depois da primeira leitura de todas as tabelas', async () => {
    const db = new PlannerDB(`sync-test-${n++}`)
    dbs.push(db)
    const remote = new FakeRemote()
    const { ready } = attachSync(db, remote, { readyTimeout: 5000 })
    let done = false
    void ready.then(() => (done = true))
    for (const t of TABLES.filter((t) => t !== 'events')) remote.emit(t, [])
    await tick()
    expect(done).toBe(false)
    remote.emit('events', [{ id: 'e1', data: { id: 'e1', title: 'Prova', date: '2026-12-01', updatedAt: 1 } }])
    await ready
    expect(await db.events.get('e1')).toBeDefined()
  })

  it('não espera para sempre se a nuvem não responder', async () => {
    const { ready } = setup()
    await expect(ready).resolves.toBeUndefined()
  })

  it('para de sincronizar depois de desligada', async () => {
    const { db, remote, detach } = setup()
    detach()
    await db.semesters.add(sem('s1'))
    remote.emit('semesters', [{ id: 'r1', data: sem('r1') }])
    await tick()
    expect(remote.log).toEqual([])
    expect(await db.semesters.get('r1')).toBeUndefined()
  })
})
