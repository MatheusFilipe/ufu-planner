import { useState } from 'react'
import { GraduationCap } from 'lucide-react'
import { Button } from '../components/ui'
import { SemesterForm } from '../components/forms'
import { loadSampleData } from '../lib/sample'

export function Welcome() {
  const [creating, setCreating] = useState(false)
  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-6 p-6">
      <span className="grid size-14 place-items-center rounded-2xl bg-primary text-white dark:text-[#0b0d14]">
        <GraduationCap className="size-7" />
      </span>
      <div>
        <h1 className="text-3xl font-bold tracking-tight">UFU Planner</h1>
        <p className="mt-2 text-muted">
          Notas, faltas, grade horária e agenda do semestre num lugar só. Tudo fica salvo neste aparelho e funciona sem internet.
        </p>
      </div>
      <div className="space-y-2">
        <Button className="w-full" onClick={() => setCreating(true)}>
          Criar meu semestre
        </Button>
        <Button variant="secondary" className="w-full" onClick={() => loadSampleData()}>
          Ver com dados de exemplo
        </Button>
      </div>
      <p className="text-xs text-muted">Já usa em outro aparelho? Crie um semestre e importe o backup em Ajustes.</p>
      {creating && <SemesterForm open onClose={() => setCreating(false)} />}
    </div>
  )
}
