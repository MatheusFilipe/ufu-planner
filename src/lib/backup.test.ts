import { beforeEach, describe, expect, it } from 'vitest'
import { db } from './db'
import { BackupError, exportBackup, importBackup, parseBackup } from './backup'

beforeEach(async () => {
  await Promise.all(db.tables.map((t) => t.clear()))
})

describe('backup', () => {
  it('exporta e importa os mesmos dados', async () => {
    await db.semesters.add({ id: 's1', name: '2026/2', start: '2026-09-01', end: '2027-01-31', active: true, updatedAt: 1 })
    await db.events.add({ id: 'e1', semesterId: 's1', title: 'Semana acadêmica', date: '2026-12-10', updatedAt: 1 })
    const text = JSON.stringify(await exportBackup())

    await db.semesters.clear()
    await db.events.clear()
    await db.subjects.add({
      id: 'lixo', semesterId: 'x', name: 'x', code: '', teacher: '', hours: 60, color: '#000',
      recovery: { rule: 'none', worth: 100, score: null }, updatedAt: 1,
    })

    await importBackup(parseBackup(text))
    expect(await db.semesters.count()).toBe(1)
    expect((await db.events.get('e1'))?.title).toBe('Semana acadêmica')
    expect(await db.subjects.count()).toBe(0)
  })

  it('recusa arquivos que não são backup', () => {
    expect(() => parseBackup('oi')).toThrow(BackupError)
    expect(() => parseBackup('{"app":"outro","version":1,"data":{}}')).toThrow(BackupError)
    expect(() => parseBackup('{"app":"ufu-planner","version":99,"data":{}}')).toThrow(/versão mais nova/)
    expect(() => parseBackup('{"app":"ufu-planner","version":1,"data":{"events":[{}]}}')).toThrow(/sem id/)
  })
})
