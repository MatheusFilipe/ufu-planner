import type { Assessment, Recovery } from './types'

export const PASS_MARK = 60
export const HIGH_RISK_PCT = 80

export type GradeStatus = 'approved' | 'in-progress' | 'high-risk' | 'no-chance' | 'failed'

export interface RecoveryInfo {
  /** A recuperação se aplica (nota abaixo de 60 e regra configurada). */
  applicable: boolean
  /** Pontos necessários na recuperação, na escala dela (null se impossível). */
  needed: number | null
  /** Nota final já considerando a recuperação lançada (maior entre original e com recuperação). */
  finalWithRecovery: number | null
  /** Avaliação que seria substituída (replace-one / replace-lowest). */
  replacedId?: string
}

export interface GradeSummary {
  /** Soma de "tirei" das avaliações corrigidas. */
  current: number
  /** Soma de "vale" das avaliações sem nota. */
  atStake: number
  /** Soma de "vale" de todas as avaliações. */
  totalWorth: number
  /** Pontos que faltam para 60 (0 se já passou). */
  needed: number
  /** Porcentagem do que está em jogo que precisa tirar (null se nada em jogo). */
  neededPct: number | null
  /** Nota final considerando recuperação (igual a current se não houver). */
  final: number
  status: GradeStatus
  /** A soma de "vale" não dá 100. */
  worthWarning: boolean
  /** Todas as avaliações já têm nota. */
  allGraded: boolean
  recovery: RecoveryInfo
}

const round = (n: number) => Math.round(n * 100) / 100

function ratio(a: Assessment): number {
  return a.worth > 0 && a.score !== null ? a.score / a.worth : 0
}

export function lowestAssessment(assessments: Assessment[]): Assessment | undefined {
  const graded = assessments.filter((a) => a.score !== null && a.worth > 0)
  if (graded.length === 0) return undefined
  return graded.reduce((min, a) => (ratio(a) < ratio(min) ? a : min))
}

/** Nota final se a recuperação tirar `recScore` (na escala recovery.worth). */
export function totalWithRecovery(
  assessments: Assessment[],
  recovery: Recovery,
  recScore: number,
): { total: number; replacedId?: string } | null {
  const current = assessments.reduce((s, a) => s + (a.score ?? 0), 0)
  const recWorth = recovery.worth > 0 ? recovery.worth : 100
  const pct = Math.min(Math.max(recScore / recWorth, 0), 1)

  if (recovery.rule === 'replace-all') return { total: round(pct * 100) }

  let target: Assessment | undefined
  if (recovery.rule === 'replace-one') target = assessments.find((a) => a.id === recovery.targetId)
  else if (recovery.rule === 'replace-lowest') target = lowestAssessment(assessments)
  if (!target) return null

  const total = current - (target.score ?? 0) + pct * target.worth
  return { total: round(total), replacedId: target.id }
}

function recoveryInfo(assessments: Assessment[], recovery: Recovery | undefined, current: number): RecoveryInfo {
  const none: RecoveryInfo = { applicable: false, needed: null, finalWithRecovery: null }
  if (!recovery || recovery.rule === 'none' || current >= PASS_MARK) return none

  const recWorth = recovery.worth > 0 ? recovery.worth : 100
  const best = totalWithRecovery(assessments, recovery, recWorth)
  if (!best) return none

  const base = totalWithRecovery(assessments, recovery, 0)!
  // total(x) = base + x * (best - base) / recWorth  ->  resolve total(x) = 60
  const slope = (best.total - base.total) / recWorth
  let needed: number | null = null
  if (best.total >= PASS_MARK && slope > 0) {
    needed = round(Math.max(0, (PASS_MARK - base.total) / slope))
  }

  let finalWithRecovery: number | null = null
  if (recovery.score !== null && recovery.score !== undefined) {
    const withRec = totalWithRecovery(assessments, recovery, recovery.score)!
    finalWithRecovery = Math.max(current, withRec.total)
  }

  return { applicable: true, needed, finalWithRecovery, replacedId: best.replacedId }
}

export function summarize(assessments: Assessment[], recovery?: Recovery): GradeSummary {
  let current = 0
  let atStake = 0
  let totalWorth = 0
  for (const a of assessments) {
    totalWorth += a.worth
    if (a.score === null) atStake += a.worth
    else current += a.score
  }
  current = round(current)
  atStake = round(atStake)
  totalWorth = round(totalWorth)

  const needed = round(Math.max(0, PASS_MARK - current))
  const neededPct = atStake > 0 ? round((needed / atStake) * 100) : null
  const allGraded = atStake === 0
  const rec = recoveryInfo(assessments, recovery, current)
  const final = rec.finalWithRecovery ?? current

  let status: GradeStatus
  if (final >= PASS_MARK) status = 'approved'
  else if (current + atStake < PASS_MARK) status = allGraded && !rec.applicable ? 'failed' : 'no-chance'
  else if (neededPct !== null && neededPct > HIGH_RISK_PCT) status = 'high-risk'
  else status = 'in-progress'

  return {
    current,
    atStake,
    totalWorth,
    needed,
    neededPct,
    final,
    status,
    worthWarning: assessments.length > 0 && totalWorth !== 100,
    allGraded,
    recovery: rec,
  }
}

export const STATUS_LABEL: Record<GradeStatus, string> = {
  approved: 'Aprovado por nota',
  'in-progress': 'Em andamento',
  'high-risk': 'Risco alto',
  'no-chance': 'Sem chance por nota',
  failed: 'Reprovado por nota',
}
