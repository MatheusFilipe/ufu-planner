import { useState } from 'react'
import { CalendarPlus, Clock, MapPin } from 'lucide-react'
import type { AgendaItem } from '../lib/data'
import { relativeDay } from '../lib/dates'
import { buildIcs, googleCalendarUrl, type IcsItem } from '../lib/ics'
import { downloadFile } from '../lib/download'
import { Button, Chip, Sheet } from './ui'

const KIND_LABEL: Record<AgendaItem['kind'], string> = {
  assessment: 'Avaliação',
  event: 'Evento',
  recovery: 'Recuperação',
}

export function toIcsItem(i: AgendaItem): IcsItem {
  return {
    uid: i.key,
    title: i.title,
    date: i.date,
    start: i.start,
    end: i.end,
    location: i.location,
    description: [i.subtitle, i.event?.notes].filter(Boolean).join('\n'),
  }
}

function fileSlug(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .toLowerCase()
}

export function SendToCalendar({ item, open, onClose }: { item: AgendaItem; open: boolean; onClose: () => void }) {
  const ics = toIcsItem(item)
  const download = () => {
    downloadFile(`${fileSlug(item.title) || 'evento'}.ics`, buildIcs([ics]), 'text/calendar')
    onClose()
  }
  return (
    <Sheet open={open} onClose={onClose} title="Enviar para a agenda">
      <p className="mb-1 font-semibold">{item.title}</p>
      <p className="mb-4 text-sm text-muted">
        {relativeDay(item.date)}
        {item.start && ` · ${item.start}${item.end ? `–${item.end}` : ''}`}
        {item.location && ` · ${item.location}`}
      </p>
      <div className="space-y-2">
        <a
          href={googleCalendarUrl(ics)}
          target="_blank"
          rel="noopener noreferrer"
          onClick={onClose}
          className="flex h-11 w-full items-center justify-center rounded-xl bg-primary text-sm font-semibold text-white hover:bg-primary-strong dark:text-[#0b0d14]"
        >
          Abrir no Google Agenda
        </a>
        <Button variant="secondary" className="w-full" onClick={download}>
          Baixar arquivo .ics (calendário do celular)
        </Button>
      </div>
      <p className="mt-3 text-xs text-muted">O arquivo .ics já vem com aviso {item.start ? '1 dia' : '12 h'} antes.</p>
    </Sheet>
  )
}

export function AgendaRow({ item, onOpen, compact }: { item: AgendaItem; onOpen?: () => void; compact?: boolean }) {
  const [sending, setSending] = useState(false)
  return (
    <div className="flex items-stretch gap-3 rounded-2xl border border-border bg-surface p-3 pl-0">
      <span className="w-1 shrink-0 rounded-r-full" style={{ background: item.color }} />
      <button type="button" onClick={onOpen} disabled={!onOpen} className="min-w-0 flex-1 text-left">
        <div className="flex items-center gap-2">
          <span className="truncate text-[15px] font-semibold">{item.title}</span>
          {!compact && item.kind !== 'event' && <Chip tone={item.kind === 'recovery' ? 'warning' : 'primary'}>{KIND_LABEL[item.kind]}</Chip>}
        </div>
        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted">
          <span className="inline-flex items-center gap-1">
            <Clock className="size-3.5" />
            {relativeDay(item.date)}
            {item.start && ` · ${item.start}${item.end ? `–${item.end}` : ''}`}
          </span>
          {item.location && (
            <span className="inline-flex items-center gap-1">
              <MapPin className="size-3.5" />
              {item.location}
            </span>
          )}
        </div>
        <p className="mt-0.5 text-xs text-muted">{item.subtitle}</p>
      </button>
      <button
        type="button"
        onClick={() => setSending(true)}
        aria-label={`Enviar "${item.title}" para a agenda`}
        title="Enviar para a agenda"
        className="grid size-10 shrink-0 place-items-center self-center rounded-xl text-primary hover:bg-primary-soft"
      >
        <CalendarPlus className="size-5" />
      </button>
      {sending && <SendToCalendar item={item} open onClose={() => setSending(false)} />}
    </div>
  )
}
