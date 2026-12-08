import { useEffect, useState, useCallback } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { api } from '../lib'
import { useSection } from '../components/Layout'
import type { Slot, Training } from '../lib/types'
import { addDays, fmtDay, monthLabel, monthRange, slotLabel, todayISO, sectionLabel } from '../lib/format'
import { IBack, IPlus, IRight } from '../components/Icons'
import { Sheet, Segmented, Spinner, Empty, toast } from '../components/ui'

export default function Trainings() {
  const section = useSection()
  const nav = useNavigate()
  const [params, setParams] = useSearchParams()
  const [list, setList] = useState<Training[] | null>(null)
  const [counts, setCounts] = useState<Record<string, number>>({})
  const [open, setOpen] = useState(params.get('nuovo') === '1')
  const [date, setDate] = useState(todayISO())
  const [group, setGroup] = useState('')
  const [slot, setSlot] = useState<Slot>(section === 'folk' ? 'sera' : new Date().getHours() < 14 ? 'mattina' : 'sera')
  const [notes, setNotes] = useState('')
  const [ym, setYm] = useState(todayISO().slice(0, 7))
  const [past, setPast] = useState<Training[] | null>(null)
  const [openWeek, setOpenWeek] = useState<string | null>(null)

  const load = useCallback(async () => {
    setList(null)
    const t0 = todayISO()
    const tw = await api.trainingsWithAttendances(section, t0, '2999-12-31')
    setList(tw)
    setCounts(c => ({ ...c, ...Object.fromEntries(tw.map(t => [t.id, t.attendances.length])) }))
  }, [section])
  useEffect(() => { load() }, [load])

  useEffect(() => {
    setPast(null)
    const { from, to } = monthRange(ym)
    const t0 = todayISO()
    api.trainingsWithAttendances(section, from, to < t0 ? to : addDays(t0, -1)).then(tw => {
      const sorted = [...tw].sort((a, b) => b.date.localeCompare(a.date) || a.slot.localeCompare(b.slot))
      setPast(from >= t0 ? [] : sorted)
      setCounts(c => ({ ...c, ...Object.fromEntries(tw.map(t => [t.id, t.attendances.length])) }))
      setOpenWeek(sorted.length ? weekStart(sorted[0].date) : null)
    })
  }, [section, ym])

  async function create() {
    const g = group.trim()
    const existing = [...(list ?? []), ...(past ?? [])].find(t => t.date === date && t.slot === slot && (t.group_name ?? '').toLowerCase() === g.toLowerCase())
    if (existing) { nav(`/${section}/allenamenti/${existing.id}`); return }
    try {
      const t = await api.saveTraining({ section, date, slot, group_name: g || null, notes: notes.trim() || null })
      setOpen(false); setNotes(''); setGroup('')
      nav(`/${section}/allenamenti/${t.id}`)
    } catch (e) { toast('Errore: ' + (e as Error).message, true) }
  }
  const today = todayISO()
  const todays = list?.filter(t => t.date === today) ?? []
  const future = list?.filter(t => t.date > today) ?? []
  const weeks: { start: string; days: [string, Training[]][]; n: number }[] = []
  for (const t of past ?? []) {
    const ws = weekStart(t.date)
    let w = weeks.find(x => x.start === ws)
    if (!w) { w = { start: ws, days: [], n: 0 }; weeks.push(w) }
    const d = w.days.find(x => x[0] === t.date)
    if (d) d[1].push(t); else w.days.push([t.date, [t]])
    w.n++
  }

  const Row = ({ t, big }: { t: Training; big?: boolean }) => (
    <Link to={`/${section}/allenamenti/${t.id}`} className={`card flex items-center gap-3 px-4 ${big ? 'py-5 border-2 border-brand' : 'py-3'}`}>
      <div className="flex-1 min-w-0">
        <div className={`font-bold ${big ? 'text-xl' : ''}`}>{slotLabel[t.slot]}</div>
        {t.group_name && <div className="text-brand font-semibold truncate">{t.group_name}</div>}
        {t.notes && <div className="text-muted text-sm truncate">{t.notes}</div>}
      </div>
      <span className="chip bg-brand-soft text-brand">{counts[t.id] ?? 0} presenti</span>
      <IRight className="text-muted" />
    </Link>
  )

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-extrabold">Allenamenti</h1>
        <button className="btn-primary" onClick={() => setOpen(true)}><IPlus /> Nuovo</button>
      </div>
      {list === null ? <Spinner /> : (
        <>
          <section className="space-y-2">
            <h2 className="font-bold text-muted uppercase text-sm tracking-wide">Oggi · {fmtDay(today)}</h2>
            {todays.length ? todays.map(t => <Row key={t.id} t={t} big />) : (
              <button onClick={() => { setDate(today); setOpen(true) }} className="card w-full p-5 text-left border-2 border-dashed border-brand/40 text-brand font-bold flex items-center gap-2"><IPlus /> Crea l'allenamento di oggi</button>
            )}
          </section>
          {future.length > 0 && (
            <section className="space-y-2">
              <h2 className="font-bold text-muted uppercase text-sm tracking-wide">In programma</h2>
              {future.map(t => <div key={t.id}><div className="text-sm font-semibold text-muted mb-1">{fmtDay(t.date)}</div><Row t={t} /></div>)}
            </section>
          )}
          <section className="space-y-4">
            <h2 className="font-bold text-muted uppercase text-sm tracking-wide">Precedenti</h2>
            <div className="card flex items-center justify-between p-1.5">
              <button className="p-3 rounded-xl hover:bg-black/5" onClick={() => setYm(shiftMonth(ym, -1))} aria-label="Mese precedente"><IBack /></button>
              <div className="text-lg font-bold">{monthLabel(ym)}</div>
              <button className="p-3 rounded-xl hover:bg-black/5 disabled:opacity-30" disabled={ym >= today.slice(0, 7)} onClick={() => setYm(shiftMonth(ym, 1))} aria-label="Mese successivo"><IRight /></button>
            </div>
            {past === null ? <Spinner /> : weeks.length === 0 ? <Empty>Nessun allenamento in questo mese.</Empty> : weeks.map(w => {
              const isOpen = openWeek === w.start
              return (
                <div key={w.start} className="card overflow-hidden">
                  <button className="w-full flex items-center gap-3 px-4 py-3 text-left" onClick={() => setOpenWeek(isOpen ? null : w.start)} aria-expanded={isOpen}>
                    <span className="flex-1 min-w-0"><span className="block text-xs font-semibold text-muted uppercase">Settimana</span><span className="font-bold">{weekLabel(w.start)}</span></span>
                    <span className="chip bg-brand-soft text-brand">{w.n} {w.n === 1 ? 'allen.' : 'allen.'}</span>
                    <IRight className={`text-muted transition ${isOpen ? 'rotate-90' : ''}`} />
                  </button>
                  {isOpen && (
                    <div className="px-3 pb-3 space-y-3 bg-black/[.02] pt-2">
                      {w.days.map(([d, ts]) => (
                        <div key={d} className="space-y-2">
                          <div className="font-semibold px-1">{fmtDay(d)}</div>
                          {ts.map(t => <Row key={t.id} t={t} />)}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )
            })}
          </section>
        </>
      )}
      <Sheet open={open} onClose={() => { setOpen(false); if (params.get('nuovo')) setParams({}) }} title={`Nuovo allenamento · ${sectionLabel[section]}`}>
        <div className="space-y-4">
          <div>
            <label className="label" htmlFor="tdate">Data</label>
            <input id="tdate" type="date" className="input" value={date} onChange={e => setDate(e.target.value)} />
          </div>
          <div>
            <span className="label">Fascia</span>
            <Segmented value={slot} onChange={setSlot} options={[{ value: 'mattina', label: 'Mattina' }, { value: 'pomeriggio', label: 'Pomeriggio' }, { value: 'sera', label: 'Sera' }]} />
          </div>
          <div>
            <label className="label" htmlFor="tgroup">Nome del gruppo (facoltativo)</label>
            <input id="tgroup" className="input" value={group} onChange={e => setGroup(e.target.value)} placeholder="es. Principianti, Avanzati" />
            <p className="text-sm text-muted mt-1">Serve se fai due lezioni nella stessa fascia: dai un nome diverso a ognuna.</p>
          </div>
          <div>
            <label className="label" htmlFor="tnotes">Note (facoltative)</label>
            <input id="tnotes" className="input" value={notes} onChange={e => setNotes(e.target.value)} placeholder="es. lezione con Antonella" />
          </div>
          <button className="btn-primary w-full text-lg" onClick={create} disabled={!date}>Crea e segna presenze</button>
        </div>
      </Sheet>
    </div>
  )
}

function weekStart(iso: string) {
  const d = new Date(iso + 'T12:00:00')
  const dow = (d.getDay() + 6) % 7
  return addDays(iso, -dow)
}
function weekLabel(start: string) {
  const end = addDays(start, 6)
  const a = new Date(start + 'T12:00:00'), b = new Date(end + 'T12:00:00')
  const m = (x: Date) => x.toLocaleDateString('it-IT', { month: 'short' })
  return a.getMonth() === b.getMonth() ? `${a.getDate()}–${b.getDate()} ${m(b)}` : `${a.getDate()} ${m(a)} – ${b.getDate()} ${m(b)}`
}
function shiftMonth(ym: string, n: number) {
  const [y, m] = ym.split('-').map(Number)
  const d = new Date(y, m - 1 + n, 1)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}
