import { useEffect, useId, useRef, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { ChevronRight, X } from 'lucide-react'

export function cx(...c: (string | false | null | undefined)[]): string {
  return c.filter(Boolean).join(' ')
}

export function Card({ children, className, onClick }: { children: ReactNode; className?: string; onClick?: () => void }) {
  const cls = cx('rounded-2xl border border-border bg-surface', onClick && 'cursor-pointer text-left transition hover:border-primary/40 active:scale-[0.99]', className)
  if (onClick) {
    return (
      <button type="button" onClick={onClick} className={cx(cls, 'block w-full')}>
        {children}
      </button>
    )
  }
  return <div className={cls}>{children}</div>
}

type BtnVariant = 'primary' | 'secondary' | 'ghost' | 'danger'

export function Button({
  variant = 'primary',
  className,
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: BtnVariant }) {
  const v: Record<BtnVariant, string> = {
    primary: 'bg-primary text-white hover:bg-primary-strong dark:text-[#0b0d14]',
    secondary: 'border border-border bg-surface text-ink hover:bg-surface-2',
    ghost: 'text-primary hover:bg-primary-soft',
    danger: 'border border-danger/30 bg-danger-soft text-danger hover:bg-danger/10',
  }
  return (
    <button
      type="button"
      className={cx(
        'inline-flex h-11 items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold transition disabled:opacity-50',
        v[variant],
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  )
}

export function PageHeader({ eyebrow, title, right }: { eyebrow: string; title: string; right?: ReactNode }) {
  return (
    <header className="flex items-end justify-between gap-4">
      <div className="min-w-0">
        <p className="text-xs font-semibold tracking-wide text-muted uppercase">{eyebrow}</p>
        <h1 className="truncate text-2xl font-bold tracking-tight">{title}</h1>
      </div>
      {right}
    </header>
  )
}

export function SectionTitle({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <div className="flex items-center justify-between">
      <h2 className="text-base font-semibold">{children}</h2>
      {right}
    </div>
  )
}

export function Dot({ color, size = 10 }: { color: string; size?: number }) {
  return <span className="inline-block shrink-0 rounded-full" style={{ background: color, width: size, height: size }} />
}

export type Tone = 'success' | 'warning' | 'danger' | 'neutral' | 'primary'

export function Chip({ tone = 'neutral', children }: { tone?: Tone; children: ReactNode }) {
  const t: Record<Tone, string> = {
    success: 'bg-success-soft text-success',
    warning: 'bg-warning-soft text-warning',
    danger: 'bg-danger-soft text-danger',
    neutral: 'bg-surface-2 text-muted',
    primary: 'bg-primary-soft text-primary',
  }
  return <span className={cx('inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap', t[tone])}>{children}</span>
}

/** Barra de 0 a 100 com marca nos 60 pontos. */
export function ProgressTo60({ value, color }: { value: number; color: string }) {
  const pct = Math.max(0, Math.min(100, value))
  return (
    <div className="relative h-1.5 w-full rounded-full bg-surface-2" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={value} aria-label="Pontos até 60">
      <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, background: color }} />
      <div className="absolute -top-1 h-3.5 w-0.5 rounded bg-ink/40" style={{ left: '60%' }} title="60 pontos" />
    </div>
  )
}

export function ListGroup({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cx('divide-y divide-border overflow-hidden rounded-2xl border border-border bg-surface', className)}>{children}</div>
}

export function ListRow({
  icon,
  title,
  subtitle,
  right,
  onClick,
  chevron = !!onClick,
}: {
  icon?: ReactNode
  title: ReactNode
  subtitle?: ReactNode
  right?: ReactNode
  onClick?: () => void
  chevron?: boolean
}) {
  const inner = (
    <>
      {icon && <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary">{icon}</span>}
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-medium">{title}</span>
        {subtitle && <span className="block text-xs text-muted">{subtitle}</span>}
      </span>
      {right}
      {chevron && <ChevronRight className="size-[18px] shrink-0 text-muted" />}
    </>
  )
  const cls = 'flex w-full items-center gap-3 px-4 py-3 text-left'
  return onClick ? (
    <button type="button" onClick={onClick} className={cx(cls, 'hover:bg-surface-2')}>
      {inner}
    </button>
  ) : (
    <div className={cls}>{inner}</div>
  )
}

export function Fab({ onClick, label, children }: { onClick: () => void; label: string; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className="fixed right-4 bottom-[calc(96px+env(safe-area-inset-bottom))] z-20 grid size-14 place-items-center rounded-2xl bg-primary text-white shadow-lg shadow-primary/30 transition hover:bg-primary-strong active:scale-95 lg:right-10 lg:bottom-10 dark:text-[#0b0d14]"
    >
      {children}
    </button>
  )
}

export function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T
  options: { value: T; label: string }[]
  onChange: (v: T) => void
  label: string
}) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex rounded-xl bg-surface-2 p-1">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={cx(
            'rounded-lg px-3 py-1 text-xs font-semibold transition',
            value === o.value ? 'bg-surface text-ink shadow-sm' : 'text-muted hover:text-ink',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

/** Folha inferior no celular, diálogo centralizado no computador. */
export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    ref.current?.querySelector<HTMLElement>('input, select, textarea, button:not([data-close])')?.focus()
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [open, onClose])
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center lg:items-center" role="dialog" aria-modal="true" aria-label={title}>
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div ref={ref} className="pb-safe relative max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-surface p-5 shadow-xl lg:rounded-3xl">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-bold">{title}</h2>
          <button type="button" data-close onClick={onClose} aria-label="Fechar" className="grid size-9 place-items-center rounded-full hover:bg-surface-2">
            <X className="size-5" />
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}

export function Field({ label, children, hint }: { label: string; children: (id: string) => ReactNode; hint?: string }) {
  const id = useId()
  return (
    <div className="space-y-1">
      <label htmlFor={id} className="block text-sm font-medium">
        {label}
      </label>
      {children(id)}
      {hint && <p className="text-xs text-muted">{hint}</p>}
    </div>
  )
}

export const inputCls =
  'h-11 w-full rounded-xl border border-border bg-surface px-3 text-ink outline-none placeholder:text-muted/70 focus:border-primary focus:ring-2 focus:ring-primary/20'

export function EmptyState({ icon, title, text, action }: { icon: ReactNode; title: string; text: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-border px-6 py-10 text-center">
      <span className="grid size-12 place-items-center rounded-2xl bg-primary-soft text-primary">{icon}</span>
      <div>
        <p className="font-semibold">{title}</p>
        <p className="mt-1 text-sm text-muted">{text}</p>
      </div>
      {action}
    </div>
  )
}

/** Converte texto de campo numérico ("7,5") em número; vazio vira null. */
export function parseNum(s: string): number | null {
  const t = s.trim().replace(',', '.')
  if (t === '') return null
  const n = Number(t)
  return Number.isFinite(n) ? n : null
}

export function numStr(n: number | null | undefined): string {
  return n === null || n === undefined ? '' : String(n).replace('.', ',')
}
