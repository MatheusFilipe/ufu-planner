import { useCallback, useState } from 'react'
import { backupFileName, exportBackup, getLastBackup, setLastBackup } from '../lib/backup'
import { downloadFile } from '../lib/download'

function label(iso: string | null): string | null {
  if (!iso) return null
  const d = new Date(iso)
  const p = (n: number) => String(n).padStart(2, '0')
  return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()}, ${p(d.getHours())}:${p(d.getMinutes())}`
}

export function useBackupActions() {
  const [last, setLast] = useState(getLastBackup)
  const exportNow = useCallback(async () => {
    const b = await exportBackup()
    downloadFile(backupFileName(), JSON.stringify(b, null, 2), 'application/json')
    setLastBackup(b.exportedAt)
    setLast(b.exportedAt)
  }, [])
  return { exportNow, lastLabel: label(last) }
}
