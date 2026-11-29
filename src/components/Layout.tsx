import { NavLink, Outlet } from 'react-router-dom'
import { BookOpen, CalendarDays, Download, Home, LayoutGrid, Settings } from 'lucide-react'
import { cx } from './ui'
import { useBackupActions } from './backupActions'

export const TABS = [
  { to: '/', label: 'Início', icon: Home },
  { to: '/disciplinas', label: 'Disciplinas', icon: BookOpen },
  { to: '/grade', label: 'Grade', icon: LayoutGrid },
  { to: '/agenda', label: 'Agenda', icon: CalendarDays },
  { to: '/ajustes', label: 'Ajustes', icon: Settings },
]

export function Layout({ semesterName }: { semesterName?: string }) {
  const { exportNow, lastLabel } = useBackupActions()
  return (
    <div className="min-h-dvh lg:flex">
      {/* Barra lateral (computador) */}
      <aside className="sticky top-0 hidden h-dvh w-[248px] shrink-0 flex-col border-r border-border bg-surface p-4 lg:flex">
        <div className="mb-6 flex items-center gap-3 px-2 pt-2">
          <span className="grid size-8 place-items-center rounded-lg bg-primary font-bold text-white dark:text-[#0b0d14]">U</span>
          <div>
            <p className="font-bold leading-tight">UFU Planner</p>
            <p className="text-xs text-muted">{semesterName ? `Semestre ${semesterName}` : 'Sem semestre'}</p>
          </div>
        </div>
        <nav className="flex flex-col gap-1" aria-label="Principal">
          {TABS.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              className={({ isActive }) =>
                cx(
                  'flex h-10 items-center gap-3 rounded-xl px-3 text-sm font-medium transition',
                  isActive ? 'bg-primary-soft text-primary' : 'text-muted hover:bg-surface-2 hover:text-ink',
                )
              }
            >
              <Icon className="size-5" />
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="flex-1" />
        <button type="button" onClick={exportNow} className="flex items-center gap-3 rounded-xl border border-border p-3 text-left hover:bg-surface-2">
          <Download className="size-[18px] text-primary" />
          <span>
            <span className="block text-xs font-semibold">Exportar backup</span>
            <span className="block text-xs text-muted">{lastLabel ? `Último: ${lastLabel}` : 'Nenhum backup ainda'}</span>
          </span>
        </button>
      </aside>

      <main className="mx-auto w-full max-w-[1192px] px-4 pt-[max(16px,env(safe-area-inset-top))] pb-[calc(104px+env(safe-area-inset-bottom))] lg:px-12 lg:pt-10 lg:pb-12">
        <Outlet />
      </main>

      {/* Barra de abas (celular) */}
      <nav aria-label="Principal" className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-border bg-surface/95 backdrop-blur lg:hidden">
        <div className="mx-auto flex max-w-lg">
          {TABS.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              className={({ isActive }) =>
                cx('flex flex-1 flex-col items-center gap-1 pt-2.5 pb-2 text-[11px] font-medium', isActive ? 'text-primary' : 'text-muted')
              }
            >
              {({ isActive }) => (
                <>
                  <span className={cx('grid h-7 w-14 place-items-center rounded-full transition', isActive && 'bg-primary-soft')}>
                    <Icon className="size-5" />
                  </span>
                  {label}
                </>
              )}
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  )
}
