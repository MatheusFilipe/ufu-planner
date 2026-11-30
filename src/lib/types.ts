export type ID = string

export interface Base {
  id: ID
  updatedAt: number
}

export interface Semester extends Base {
  name: string
  start: string // AAAA-MM-DD
  end: string
  active: boolean
}

export type RecoveryRule = 'none' | 'replace-one' | 'replace-lowest' | 'replace-all'

export interface Recovery {
  rule: RecoveryRule
  /** Avaliação substituída (só para replace-one). */
  targetId?: ID
  /** Quanto vale a prova de recuperação (escala em que o professor corrige). */
  worth: number
  /** Quanto tirou na recuperação; null enquanto não saiu. */
  score: number | null
  date?: string
}

/** Como a nota final é calculada: soma dos pontos ou média simples das avaliações. */
export type GradingMode = 'sum' | 'average'

export interface Subject extends Base {
  semesterId: ID
  name: string
  code: string
  teacher: string
  hours: number // carga horária total em horas
  color: string
  recovery: Recovery
  /** Ausente em dados antigos = 'sum'. */
  gradingMode?: GradingMode
}

export type AssessmentType = 'prova' | 'trabalho' | 'lista' | 'seminario' | 'outro'

export interface Assessment extends Base {
  subjectId: ID
  name: string
  type: AssessmentType
  date?: string
  time?: string
  place?: string
  /** Na soma: quanto vale na nota final. Na média: nota máxima da avaliação (ex.: 10 ou 100). */
  worth: number
  /** Pontos de questões na prova quando há questões extras (maior que worth). A nota conta no máximo worth. */
  maxScore?: number
  /** O que tirou, de 0 a maxScore (ou worth); null enquanto não saiu. */
  score: number | null
}

export interface ClassSlot extends Base {
  subjectId: ID
  weekday: number // 0 = domingo ... 6 = sábado
  start: string // HH:MM
  end: string
  block: string
  room: string
  hours: number // horas por aula (padrão 2)
}

export interface Attendance extends Base {
  subjectId: ID
  date: string
  hours: number
  status: 'present' | 'absent'
  slotId?: ID
}

export interface CalendarEvent extends Base {
  semesterId: ID
  subjectId?: ID
  title: string
  date: string
  start?: string
  end?: string
  block?: string
  room?: string
  campus?: string
  notes?: string
}

export const ASSESSMENT_TYPES: Record<AssessmentType, string> = {
  prova: 'Prova',
  trabalho: 'Trabalho',
  lista: 'Lista',
  seminario: 'Seminário',
  outro: 'Outro',
}

export const GRADING_MODES: Record<GradingMode, string> = {
  sum: 'Soma dos pontos (até 100)',
  average: 'Média das avaliações',
}

export const RECOVERY_RULES: Record<RecoveryRule, string> = {
  none: 'Sem recuperação',
  'replace-one': 'Substitui uma avaliação escolhida',
  'replace-lowest': 'Substitui a menor nota',
  'replace-all': 'Substitui tudo (vira a nota final)',
}

export const SUBJECT_COLORS = [
  '#4F46E5', // índigo
  '#059669', // verde
  '#D97706', // âmbar
  '#E11D48', // rosa
  '#0284C7', // azul
  '#7C3AED', // violeta
  '#0D9488', // turquesa
  '#EA580C', // laranja
]
