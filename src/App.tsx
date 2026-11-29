import { Route, Routes } from 'react-router-dom'
import { Layout } from './components/Layout'
import { useSemesterData } from './lib/data'
import { useTheme } from './lib/theme'
import { Welcome } from './screens/Welcome'
import { HomeScreen } from './screens/Home'
import { SubjectsScreen } from './screens/Subjects'
import { SubjectDetailScreen } from './screens/SubjectDetail'
import { ScheduleScreen } from './screens/Schedule'
import { AgendaScreen } from './screens/Agenda'
import { SettingsScreen } from './screens/Settings'

export default function App() {
  const data = useSemesterData()
  const [theme, setTheme] = useTheme()

  if (data === undefined) return <div className="min-h-dvh" />
  if (data === null) return <Welcome />

  return (
    <Routes>
      <Route element={<Layout semesterName={data.semester.name} />}>
        <Route index element={<HomeScreen data={data} />} />
        <Route path="disciplinas" element={<SubjectsScreen data={data} />} />
        <Route path="disciplinas/:id" element={<SubjectDetailScreen data={data} />} />
        <Route path="grade" element={<ScheduleScreen data={data} />} />
        <Route path="agenda" element={<AgendaScreen data={data} />} />
        <Route path="ajustes" element={<SettingsScreen data={data} theme={theme} setTheme={setTheme} />} />
        <Route path="*" element={<HomeScreen data={data} />} />
      </Route>
    </Routes>
  )
}
