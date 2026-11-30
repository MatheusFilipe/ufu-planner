import { useEffect, useState, type ReactNode } from 'react'
import { db, userDbName, useDatabase } from '../lib/db'
import { firestoreRemote, signOutAndForget, watchUser, type User } from '../lib/firebase'
import { legacySummary, type LegacySummary } from '../lib/migrate'
import { getUserName, setProfileScope, setUserName } from '../lib/profile'
import { SessionContext } from '../lib/session'
import { attachSync } from '../lib/sync'
import { LoginScreen } from '../screens/Login'
import { MigrateScreen } from '../screens/Migrate'

type State =
  | { status: 'loading' }
  | { status: 'signed-out' }
  | { status: 'migrate'; user: User; summary: LegacySummary }
  | { status: 'ready'; user: User }

let detachSync: (() => void) | null = null

/** Pede login e prepara o banco da conta antes de mostrar o app. */
export function AuthGate({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State>({ status: 'loading' })

  useEffect(() => {
    let current = 0
    const unwatch = watchUser(async (user) => {
      const run = ++current
      detachSync?.()
      detachSync = null
      if (!user) {
        setProfileScope(null)
        setState({ status: 'signed-out' })
        return
      }
      setState({ status: 'loading' })
      const userDb = useDatabase(userDbName(user.uid))
      setProfileScope(user.uid)
      if (!getUserName() && user.displayName) setUserName(user.displayName)
      const sync = attachSync(userDb, firestoreRemote(user.uid))
      detachSync = sync.detach
      await sync.ready
      const summary = await legacySummary().catch(() => null)
      if (run !== current) return
      setState(summary ? { status: 'migrate', user, summary } : { status: 'ready', user })
    })
    return () => {
      unwatch()
      detachSync?.()
      detachSync = null
    }
  }, [])

  if (state.status === 'loading') return <div className="min-h-dvh" />
  if (state.status === 'signed-out') return <LoginScreen />
  if (state.status === 'migrate') {
    return <MigrateScreen user={state.user} summary={state.summary} onDone={() => setState({ status: 'ready', user: state.user })} />
  }

  const signOut = async () => {
    await signOutAndForget(async () => {
      detachSync?.()
      detachSync = null
      await db.delete()
    })
    window.location.reload()
  }

  return (
    <SessionContext.Provider value={{ user: state.user, signOut }}>
      <div key={state.user.uid} className="contents">
        {children}
      </div>
    </SessionContext.Provider>
  )
}
