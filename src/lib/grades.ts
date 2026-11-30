import type { Assessment, GradingMode, Recovery } from './types'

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
  mode: GradingMode
  /** Nota atual (0 a 100) com as avaliações corrigidas. */
  current: number
  /** Quanto da nota final (0 a 100) ainda está em jogo nas avaliações sem nota. */
  atStake: number
  /** Soma de "vale" de todas as avaliações (só faz sentido na soma). */
  totalWorth: number
  /** Pontos da nota final que faltam para 60 (0 se já passou). */
  needed: number
  /**
   * Porcentagem das questões que ainda faltam que precisa acertar (null se nada em jogo).
   * Sem questões extras, é a porcentagem do valor das avaliações pendentes.
   */
  neededPct: number | null
  /** Avaliações sem nota. */
  pendingCount: number
  /** Nota final considerando recuperação (igual a current se não houver). */
  final: number
  status: GradeStatus
  /** Na soma, os "vale" não dão 100. */
  worthWarning: boolean
  /** Todas as avaliações já têm nota. */
  allGraded: boolean
  recovery: RecoveryInfo
}

const round = (n: number) => Math.round(n * 100) / 100

/** Pontos de questões da avaliação (com extras, se houver). */
export function rawMax(a: Assessment): number {
  return a.maxScore !== undefined && a.maxScore > a.worth ? a.maxScore : a.worth
}

/** Nota que conta, limitada ao valor da avaliação. */
export function effectiveScore(a: Assessment): number | null {
  if (a.score === null) return null
  return Math.min(Math.max(a.score, 0), a.worth)
}

/** Fração (0 a 1) da avaliação que conta. */
export function ratio(a: Assessment): number {
  const s = effectiveScore(a)
  return a.worth > 0 && s !== null ? s / a.worth : 0
}

/** Quanto cada avaliação pesa na nota final de 100. */
function weights(assessments: Assessment[], mode: GradingMode): number[] {
  if (mode === 'average') {
    const n = assessments.filter((a) => a.worth > 0).length
    return assessments.map((a) => (n > 0 && a.worth > 0 ? 100 / n : 0))
  }
  return assessments.map((a) => a.worth)
}

function currentTotal(assessments: Assessment[], mode: GradingMode): number {
  const w = weights(assessments, mode)
  return assessments.reduce((s, a, i) => s + ratio(a) * w[i], 0)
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
  mode: GradingMode = 'sum',
): { total: number; replacedId?: string } | null {
  const recWorth = recovery.worth > 0 ? recovery.worth : 100
  const pct = Math.min(Math.max(recScore / recWorth, 0), 1)

  if (recovery.rule === 'replace-all') return { total: round(pct * 100) }

  let target: Assessment | undefined
  if (recovery.rule === 'replace-one') target = assessments.find((a) => a.id === recovery.targetId)
  else if (recovery.rule === 'replace-lowest') target = lowestAssessment(assessments)
  if (!target) return null

  const w = weights(assessments, mode)
  const i = assessments.indexOf(target)
  const total = currentTotal(assessments, mode) - ratio(target) * w[i] + pct * w[i]
  return { total: round(total), replacedId: target.id }
}

function recoveryInfo(assessments: Assessment[], recovery: Recovery | undefined, current: number, mode: GradingMode): RecoveryInfo {
  const none: RecoveryInfo = { applicable: false, needed: null, finalWithRecovery: null }
  if (!recovery || recovery.rule === 'none' || current >= PASS_MARK) return none

  const recWorth = recovery.worth > 0 ? recovery.worth : 100
  const best = totalWithRecovery(assessments, recovery, recWorth, mode)
  if (!best) return none

  const base = totalWithRecovery(assessments, recovery, 0, mode)!
  // total(x) = base + x * (best - base) / recWorth  ->  resolve total(x) = 60
  const slope = (best.total - base.total) / recWorth
  let needed: number | null = null
  if (best.total >= PASS_MARK && slope > 0) {
    needed = round(Math.max(0, (PASS_MARK - base.total) / slope))
  }

  let finalWithRecovery: number | null = null
  if (recovery.score !== null && recovery.score !== undefined) {
    const withRec = totalWithRecovery(assessments, recovery, recovery.score, mode)!
    finalWithRecovery = Math.max(current, withRec.total)
  }

  return { applicable: true, needed, finalWithRecovery, replacedId: best.replacedId }
}

/**
 * Menor fração f das questões (0 a 1) que, acertada em cada avaliação pendente,
 * soma `needed` pontos na nota final. Cada avaliação conta no máximo o seu valor.
 * null se nem acertando tudo dá.
 */
function neededFraction(pending: { weight: number; extra: number }[], needed: number): number | null {
  if (needed <= 0) return 0
  const gain = (f: number) => pending.reduce((s, p) => s + p.weight * Math.min(f * p.extra, 1), 0)
  if (gain(1) < needed - 1e-9) return null
  let lo = 0
  let hi = 1
  for (let k = 0; k < 60; k++) {
    const mid = (lo + hi) / 2
    if (gain(mid) >= needed) hi = mid
    else lo = mid
  }
  return hi
}

export function summarize(assessments: Assessment[], recovery?: Recovery, mode: GradingMode = 'sum'): GradeSummary {
  const w = weights(assessments, mode)
  let current = 0
  let atStake = 0
  let totalWorth = 0
  const pending: { weight: number; extra: number }[] = []
  assessments.forEach((a, i) => {
    totalWorth += a.worth
    if (a.score === null) {
      atStake += w[i]
      if (w[i] > 0) pending.push({ weight: w[i], extra: rawMax(a) / a.worth })
    } else current += ratio(a) * w[i]
  })
  current = round(current)
  atStake = round(atStake)
  totalWorth = round(totalWorth)

  const needed = round(Math.max(0, PASS_MARK - current))
  let neededPct: number | null = null
  if (atStake > 0) {
    const f = neededFraction(pending, needed)
    // Sem chance: mantém a porcentagem acima de 100 para mostrar o quanto falta.
    neededPct = f === null ? round((needed / atStake) * 100) : round(f * 100)
  }
  const allGraded = atStake === 0
  const rec = recoveryInfo(assessments, recovery, current, mode)
  const final = rec.finalWithRecovery ?? current

  let status: GradeStatus
  if (final >= PASS_MARK) status = 'approved'
  else if (current + atStake < PASS_MARK) status = allGraded && !rec.applicable ? 'failed' : 'no-chance'
  else if (neededPct !== null && neededPct > HIGH_RISK_PCT) status = 'high-risk'
  else status = 'in-progress'

  return {
    mode,
    current,
    atStake,
    totalWorth,
    needed,
    neededPct,
    pendingCount: pending.length,
    final,
    status,
    worthWarning: mode === 'sum' && assessments.length > 0 && totalWorth !== 100,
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
