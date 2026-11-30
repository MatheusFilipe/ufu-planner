import type { FirebaseOptions } from 'firebase/app'

/**
 * Configuração do projeto Firebase (plano grátis Spark).
 *
 * Esses valores não são segredo: eles identificam o projeto e vão para o
 * navegador de qualquer forma. Quem protege os dados são as regras em
 * `firestore.rules` (cada conta só lê e grava os próprios dados).
 *
 * Com `null`, o app funciona sem login, com os dados só no aparelho.
 */
export const firebaseConfig: FirebaseOptions | null = {
  apiKey: 'AIzaSyCeh6l4pIdq46f9F2yJQTNA-knzv6pxdF4',
  authDomain: 'ufu-planner.firebaseapp.com',
  projectId: 'ufu-planner',
  storageBucket: 'ufu-planner.firebasestorage.app',
  messagingSenderId: '45010063190',
  appId: '1:45010063190:web:477cc80d19980c56e310f7',
}
