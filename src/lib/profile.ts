import { useSyncExternalStore } from 'react'

const LEGACY_KEY = 'ufu-name'
let key = LEGACY_KEY
const listeners = new Set<() => void>()
const notify = () => listeners.forEach((l) => l())

/** Cada conta tem o seu nome salvo; sem conta, usa a chave antiga. */
export function setProfileScope(uid: string | null): void {
  key = uid ? `${LEGACY_KEY}:${uid}` : LEGACY_KEY
  notify()
}

function read(k: string): string {
  try {
    return localStorage.getItem(k) ?? ''
  } catch {
    return ''
  }
}

export function getUserName(): string {
  return read(key)
}

/** Nome salvo antes das contas existirem (para levar junto na migração). */
export function getLegacyUserName(): string {
  return read(LEGACY_KEY)
}

export function setUserName(name: string): void {
  try {
    localStorage.setItem(key, name)
  } catch {
    /* ignora */
  }
  notify()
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
