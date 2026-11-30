import { useState } from 'react'
import { GraduationCap } from 'lucide-react'
import { Button, Field, inputCls, Segmented } from '../components/ui'
import { authErrorMessage, resetPassword, signIn, signUp } from '../lib/firebase'

type Mode = 'signin' | 'signup'

export function LoginScreen() {
  const [mode, setMode] = useState<Mode>('signin')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setMsg(null)
    setBusy(true)
    try {
      if (mode === 'signin') await signIn(email, password)
      else await signUp(name, email, password)
    } catch (err) {
      setMsg({ tone: 'error', text: authErrorMessage(err) })
    } finally {
      setBusy(false)
    }
  }

  const forgot = async () => {
    setMsg(null)
    if (!email.trim()) {
      setMsg({ tone: 'error', text: 'Digite seu e-mail acima e toque de novo em "Esqueci a senha".' })
      return
    }
    try {
      await resetPassword(email)
      setMsg({ tone: 'ok', text: 'Enviamos um link para trocar a senha. Confira seu e-mail (e o spam).' })
    } catch (err) {
      setMsg({ tone: 'error', text: authErrorMessage(err) })
    }
  }

  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-6 p-6">
      <span className="grid size-14 place-items-center rounded-2xl bg-primary text-white dark:text-[#0b0d14]">
        <GraduationCap className="size-7" />
      </span>
      <div>
        <h1 className="text-3xl font-bold tracking-tight">UFU Planner</h1>
        <p className="mt-2 text-muted">Entre na sua conta para ver o seu planner em qualquer aparelho. Funciona sem internet depois do primeiro acesso.</p>
      </div>

      <Segmented
        label="Entrar ou criar conta"
        value={mode}
        onChange={(m) => {
          setMode(m)
          setMsg(null)
        }}
        options={[
          { value: 'signin', label: 'Entrar' },
          { value: 'signup', label: 'Criar conta' },
        ]}
      />

      <form className="space-y-4" onSubmit={submit}>
        {mode === 'signup' && (
          <Field label="Seu nome">
            {(id) => <input id={id} className={inputCls} value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" placeholder="Matheus" />}
          </Field>
        )}
        <Field label="E-mail">
          {(id) => (
            <input id={id} type="email" required className={inputCls} value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" inputMode="email" />
          )}
        </Field>
        <Field label="Senha" hint={mode === 'signup' ? 'Pelo menos 6 caracteres' : undefined}>
          {(id) => (
            <input
              id={id}
              type="password"
              required
              minLength={6}
              className={inputCls}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
            />
          )}
        </Field>
        {msg && (
          <p role="status" className={msg.tone === 'ok' ? 'rounded-xl bg-success-soft px-3 py-2 text-sm text-success' : 'rounded-xl bg-danger-soft px-3 py-2 text-sm text-danger'}>
            {msg.text}
          </p>
        )}
        <Button type="submit" className="w-full" disabled={busy}>
          {busy ? 'Aguarde…' : mode === 'signin' ? 'Entrar' : 'Criar conta'}
        </Button>
        {mode === 'signin' && (
          <button type="button" onClick={forgot} className="w-full text-center text-sm font-medium text-primary">
            Esqueci a senha
          </button>
        )}
      </form>
    </div>
  )
}
