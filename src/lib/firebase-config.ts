import type { FirebaseOptions } from 'firebase/app'

/**
 * Configuração do projeto Firebase (plano grátis Spark).
 *
 * Esses valores não são segredo: eles identificam o projeto e vão para o
 * navegador de qualquer forma. Quem protege os dados são as regras em
 * `firestore.rules` (cada conta só lê e grava os próprios dados).
 *
 * Enquanto for `null`, o app funciona como antes: sem login, com os dados
 * só neste aparelho.
 */
export const firebaseConfig: FirebaseOptions | null = null
