import { useSyncExternalStore } from 'react'

const KEY = 'ufu-name'
const listeners = new Set<() => void>()

export function getUserName(): string {
  try {
    return localStorage.getItem(KEY) ?? ''
  } catch {
    return ''
  }
}

export function setUserName(name: string): void {
  try {
    localStorage.setItem(KEY, name)
  } catch {
    /* ignora */
  }
  listeners.forEach((l) => l())
}

export function useUserName(): string {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb)
      return () => listeners.delete(cb)
    },
    getUserName,
    () => '',
  )
}
