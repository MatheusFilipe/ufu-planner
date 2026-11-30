import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { PlannerDB } from './db'
import { copyLegacyInto, getClaim, legacySummary, setClaim } from './migrate'

const store = new Map<string, string>()
beforeEach(() => {
  store.clear()
  globalThis.localStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
    clear: () => store.clear(),
    key: () => null,
    length: 0,
  } as Storage
})

let n = 0
const open: PlannerDB[] = []
function fresh(prefix: string) {
  const db = new PlannerDB(`${prefix}-${n++}`)
  open.push(db)
  return db
}
afterEach(async () => {
  for (const db of open.splice(0)) await db.delete()
})

const sem = (id: string, active = true) => ({ id, name: id, start: '2026-08-01', end: '2026-12-15', active, updatedAt: 1 })

describe('migração dos dados antigos', () => {
  it('não oferece nada quando o aparelho não tem dados antigos', async () => {
    expect(await legacySummary('nao-existe')).toBeNull()
    const empty = fresh('legacy')
    await empty.open()
    expect(await legacySummary(empty.name)).toBeNull()
  })

  it('resume os dados antigos', async () => {
    const legacy = fresh('legacy')
    await legacy.semesters.add(sem('s1'))
    await legacy.events.add({ id: 'e1', semesterId: 's1', title: 'x', date: '2026-12-01', updatedAt: 1 })
    expect(await legacySummary(legacy.name)).toEqual({ semesters: 1, subjects: 0, total: 2 })
  })

  it('copia tudo para a conta e não pergunta de novo', async () => {
    const legacy = fresh('legacy')
    await legacy.semesters.add(sem('s1'))
    await legacy.events.add({ id: 'e1', semesterId: 's1', title: 'x', date: '2026-12-01', updatedAt: 1 })
    const user = fresh('user')
    await copyLegacyInto(user, 'uid-1', legacy.name)
    expect(await user.semesters.get('s1')).toMatchObject({ active: true })
    expect(await user.events.count()).toBe(1)
    expect(getClaim()).toBe('uid-1')
    expect(await legacySummary(legacy.name)).toBeNull()
    // o banco antigo continua lá, como garantia
    expect(await legacy.semesters.count()).toBe(1)
  })

  it('copiar de novo não duplica e não cria dois semestres ativos', async () => {
    const legacy = fresh('legacy')
    await legacy.semesters.add(sem('old'))
    const user = fresh('user')
    await user.semesters.add(sem('new'))
    await copyLegacyInto(user, 'uid-1', legacy.name)
    await copyLegacyInto(user, 'uid-1', legacy.name)
    expect(await user.semesters.count()).toBe(2)
    expect((await user.semesters.filter((s) => s.active).toArray()).map((s) => s.id)).toEqual(['new'])
  })

  it('respeita a escolha de não levar os dados', async () => {
    const legacy = fresh('legacy')
    await legacy.semesters.add(sem('s1'))
    setClaim('recusado')
    expect(await legacySummary(legacy.name)).toBeNull()
  })
})
