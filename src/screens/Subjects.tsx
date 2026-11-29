import { useMemo, useState } from 'react'
import { BookOpen, Plus } from 'lucide-react'
import { SubjectCard } from '../components/blocks'
import { SubjectForm } from '../components/forms'
import { Button, EmptyState, Fab, PageHeader } from '../components/ui'
import { subjectViews, type SemesterData } from '../lib/data'

export function SubjectsScreen({ data }: { data: SemesterData }) {
  const views = useMemo(() => subjectViews(data), [data])
  const [adding, setAdding] = useState(false)
  const n = views.length
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={`${data.semester.name} · ${n} ${n === 1 ? 'disciplina' : 'disciplinas'}`}
        title="Disciplinas"
        right={
          <div className="hidden lg:block">
            <Button onClick={() => setAdding(true)}>
              <Plus className="size-4" /> Nova disciplina
            </Button>
          </div>
        }
      />
      {n === 0 ? (
        <EmptyState
          icon={<BookOpen className="size-6" />}
          title="Nenhuma disciplina"
          text="Cadastre as disciplinas do semestre para acompanhar notas e faltas."
          action={<Button onClick={() => setAdding(true)}>Adicionar disciplina</Button>}
        />
      ) : (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {views.map((v) => (
            <SubjectCard key={v.subject.id} v={v} />
          ))}
        </div>
      )}
      <div className="lg:hidden">
        <Fab label="Nova disciplina" onClick={() => setAdding(true)}>
          <Plus className="size-6" />
        </Fab>
      </div>
      {adding && <SubjectForm open onClose={() => setAdding(false)} semesterId={data.semester.id} usedColors={data.subjects.map((s) => s.color)} />}
    </div>
  )
}
