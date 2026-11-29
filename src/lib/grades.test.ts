import { describe, expect, it } from 'vitest'
import { summarize, totalWithRecovery } from './grades'
import type { Assessment, Recovery } from './types'

let n = 0
const a = (worth: number, score: number | null, name = `A${++n}`): Assessment => ({
  id: name,
  subjectId: 's',
  name,
  type: 'prova',
  worth,
  score,
  updatedAt: 0,
})
const rec = (r: Partial<Recovery>): Recovery => ({ rule: 'none', worth: 100, score: null, ...r })

describe('summarize', () => {
  it('segue o exemplo do plano (42 pontos, 40 em jogo, 45%)', () => {
    const s = summarize([a(30, 22, 'P1'), a(30, 20, 'T1'), a(40, null, 'P2')])
    expect(s.current).toBe(42)
    expect(s.atStake).toBe(40)
    expect(s.needed).toBe(18)
    expect(s.neededPct).toBe(45)
    expect(s.status).toBe('in-progress')
    expect(s.worthWarning).toBe(false)
  })

  it('aprova com 60 ou mais', () => {
    const s = summarize([a(50, 40), a(50, 20)])
    expect(s.status).toBe('approved')
    expect(s.needed).toBe(0)
  })

  it('marca risco alto acima de 80% do que resta', () => {
    const s = summarize([a(60, 20), a(40, null)])
    expect(s.neededPct).toBe(100)
    expect(s.status).toBe('high-risk')
  })

  it('marca sem chance quando 60 não é alcançável', () => {
    const s = summarize([a(60, 10), a(40, null)])
    expect(s.status).toBe('no-chance')
  })

  it('reprovado quando tudo corrigido, abaixo de 60 e sem recuperação', () => {
    expect(summarize([a(100, 50)]).status).toBe('failed')
  })

  it('avisa quando a soma de vale não dá 100', () => {
    expect(summarize([a(30, null), a(30, null)]).worthWarning).toBe(true)
    expect(summarize([]).worthWarning).toBe(false)
  })
})

describe('recuperação', () => {
  const p1 = () => a(30, 10, 'P1') // 33%
  const p2 = () => a(30, 15, 'P2') // 50%
  const p3 = () => a(40, 25, 'P3') // 62,5%  -> total 50

  it('substitui a menor nota', () => {
    const list = [p1(), p2(), p3()]
    const r = rec({ rule: 'replace-lowest', worth: 30 })
    // sem P1: 40; precisa de 20 dos 30 pontos da P1 -> 20 na escala 30
    const s = summarize(list, r)
    expect(s.recovery.applicable).toBe(true)
    expect(s.recovery.replacedId).toBe('P1')
    expect(s.recovery.needed).toBe(20)
    expect(s.status).toBe('no-chance')
  })

  it('substitui uma avaliação escolhida, convertendo a escala', () => {
    const list = [p1(), p2(), p3()]
    const r = rec({ rule: 'replace-one', targetId: 'P3', worth: 100, score: 80 })
    // sem P3: 25; 80% de 40 = 32 -> 57
    expect(totalWithRecovery(list, r, 80)!.total).toBe(57)
    const s = summarize(list, r)
    expect(s.final).toBe(57)
    // precisa de (60-25)/40 = 87,5%
    expect(s.recovery.needed).toBe(87.5)
  })

  it('substitui tudo', () => {
    const r = rec({ rule: 'replace-all', worth: 100, score: 70 })
    const s = summarize([p1(), p2(), p3()], r)
    expect(s.recovery.needed).toBe(60)
    expect(s.final).toBe(70)
    expect(s.status).toBe('approved')
  })

  it('fica com a maior entre a original e a com recuperação', () => {
    const r = rec({ rule: 'replace-all', worth: 100, score: 20 })
    expect(summarize([p1(), p2(), p3()], r).final).toBe(50)
  })

  it('não se aplica quando a nota já é 60 ou mais', () => {
    const r = rec({ rule: 'replace-all', worth: 100 })
    expect(summarize([a(100, 70)], r).recovery.applicable).toBe(false)
  })

  it('needed é null quando nem a nota máxima na recuperação basta', () => {
    const r = rec({ rule: 'replace-lowest', worth: 10 })
    const s = summarize([a(50, 5), a(50, 0)], r)
    expect(s.recovery.needed).toBeNull()
  })
})
