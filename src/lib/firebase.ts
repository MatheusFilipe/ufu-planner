import { initializeApp, type FirebaseOptions } from 'firebase/app'
import {
  connectAuthEmulator,
  createUserWithEmailAndPassword,
  getAuth,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
  type Auth,
  type User,
} from 'firebase/auth'
import {
  clearIndexedDbPersistence,
  collection,
  connectFirestoreEmulator,
  deleteDoc,
  doc,
  initializeFirestore,
  onSnapshot,
  persistentLocalCache,
  persistentMultipleTabManager,
  setDoc,
  terminate,
  waitForPendingWrites,
  type Firestore,
} from 'firebase/firestore'
import { firebaseConfig } from './firebase-config'
import type { Remote, RemoteChange } from './sync'

export type { User }

let auth: Auth | null = null
let fs: Firestore | null = null

// Para testar no computador sem projeto real: VITE_FIREBASE_EMULATOR=1 npm run dev
// com os emuladores do Firebase rodando (firebase emulators:start).
const emulator = Boolean(import.meta.env.VITE_FIREBASE_EMULATOR)
const config: FirebaseOptions | null = emulator ? { apiKey: 'demo-key', projectId: 'demo-ufu-planner', authDomain: 'localhost' } : firebaseConfig

/** true quando o app está ligado a um projeto Firebase (login obrigatório). */
export const cloudEnabled = config !== null

function services(): { auth: Auth; fs: Firestore } {
  if (!config) throw new Error('Firebase não configurado')
  if (!auth || !fs) {
    const app = initializeApp(config)
    auth = getAuth(app)
    fs = initializeFirestore(app, {
      ignoreUndefinedProperties: true,
      // Guarda uma cópia no aparelho: funciona offline e envia quando a internet volta.
      localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
    })
    if (emulator) {
      connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true })
      connectFirestoreEmulator(fs, '127.0.0.1', 8080)
    }
  }
  return { auth, fs }
}

export function watchUser(cb: (user: User | null) => void): () => void {
  return onAuthStateChanged(services().auth, cb)
}

/** Dados de cada conta ficam em users/{uid}/{tabela}/{id}. */
export function firestoreRemote(uid: string): Remote {
  const { fs } = services()
  return {
    put: (table, id, data) => setDoc(doc(fs, 'users', uid, table, id), data),
    delete: (table, id) => deleteDoc(doc(fs, 'users', uid, table, id)),
    subscribe: (table, onChanges, onError) =>
      onSnapshot(
        collection(fs, 'users', uid, table),
        (snap) => {
          const changes: RemoteChange[] = snap
            .docChanges()
            // Alterações feitas por este aparelho já estão no banco local.
            .filter((c) => c.type === 'removed' || !c.doc.metadata.hasPendingWrites)
            .map((c) => (c.type === 'removed' ? { id: c.doc.id } : { id: c.doc.id, data: c.doc.data() }))
          onChanges(changes)
        },
        onError,
      ),
  }
}

export async function signIn(email: string, password: string): Promise<void> {
  await signInWithEmailAndPassword(services().auth, email.trim(), password)
}

export async function signUp(name: string, email: string, password: string): Promise<User> {
  const cred = await createUserWithEmailAndPassword(services().auth, email.trim(), password)
  if (name.trim()) await updateProfile(cred.user, { displayName: name.trim() })
  return cred.user
}

export async function resetPassword(email: string): Promise<void> {
  await sendPasswordResetEmail(services().auth, email.trim())
}

export async function setDisplayName(name: string): Promise<void> {
  const user = services().auth.currentUser
  if (user) await updateProfile(user, { displayName: name })
}

export class SignOutError extends Error {}

/**
 * Sai da conta e apaga a cópia local dos dados dela neste aparelho
 * (importante em aparelho compartilhado). Antes, garante que tudo já foi
 * enviado para a nuvem.
 */
export async function signOutAndForget(deleteLocal: () => Promise<void>): Promise<void> {
  const { auth, fs } = services()
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new SignOutError('Conecte-se à internet para sair. Assim nada do que você mudou se perde.')
  }
  const sent = await Promise.race([
    waitForPendingWrites(fs).then(() => true),
    new Promise<boolean>((r) => setTimeout(() => r(false), 10000)),
  ])
  if (!sent) throw new SignOutError('Ainda há alterações sendo enviadas. Verifique a internet e tente de novo.')
  await deleteLocal()
  await terminate(fs)
  await clearIndexedDbPersistence(fs).catch((e) => console.warn('Não foi possível limpar o cache do Firestore', e))
  await signOut(auth)
}

/** Mensagens de erro do Firebase em português. */
export function authErrorMessage(e: unknown): string {
  const code = (e as { code?: string })?.code ?? ''
  switch (code) {
    case 'auth/invalid-email':
      return 'E-mail inválido.'
    case 'auth/missing-password':
      return 'Digite a senha.'
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'E-mail ou senha incorretos.'
    case 'auth/email-already-in-use':
      return 'Já existe uma conta com este e-mail. Tente entrar.'
    case 'auth/weak-password':
      return 'A senha precisa ter pelo menos 6 caracteres.'
    case 'auth/too-many-requests':
      return 'Muitas tentativas. Espere um pouco e tente de novo.'
    case 'auth/network-request-failed':
      return 'Sem conexão com a internet.'
    case 'auth/operation-not-allowed':
      return 'Login por e-mail e senha não está ativado no Firebase.'
    default:
      return 'Não foi possível concluir. Tente de novo.'
  }
}
