import { createContext, useContext } from 'react'
import type { User } from './firebase'

export interface Session {
  user: User
  /** Sai da conta e apaga a cópia local dos dados dela. */
  signOut: () => Promise<void>
}

/** null = modo sem nuvem (sem login). */
export const SessionContext = createContext<Session | null>(null)

export function useSession(): Session | null {
  return useContext(SessionContext)
}
