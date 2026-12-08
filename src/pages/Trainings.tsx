import { useEffect, useState, useCallback } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { api } from '../lib'
import { useSection } from '../components/Layout'
import type { Slot, Training } from '../lib/types'
import { fmtDay, slotLabel, todayISO, sectionLabel } from '../lib/format'
import { IPlus, IRight } from '../components/Icons'
import { Sheet, Segmented, Spinner, Empty, toast } from '../components/ui'

export default function Trainings() {
  const section = useSection()
  const nav = useNavigate()
  const [params, setParams] = useSearchParams()
  const [list, setList] = useState<Training[] | null>(null)
  const [counts, setCounts] = useState<Record<string, number>>({})
  const [open, setOpen] = useState(params.get('nuovo') === '1')
  const [date, setDate] = useState(todayISO())
  const [slot, setSlot] = useState<Slot>(section === 'folk' ? 'sera' : new Date().getHours() < 14 ? 'mattina' : 'sera')
  const [notes, setNotes] = useState('')
  const [showAll, setShowAll] = useState(false)

  const load = useCallback(async () => {
    setList(null)
    const from = new Date(); from.setMonth(from.getMonth() - (showAll ? 24 : 2))
    const l = await api.listTrainings(section, from.toISOString().slice(0, 10))
    setList(l)
    const tw = await api.trainingsWithAttendances(section, from.toISOString().slice(0, 10), '2999-12-31')
    setCounts(Object.fromEntries(tw.map(t => [t.id, t.attendances.length])))
  }, [section, showAll])
  useEffect(() => { load() }, [load])

  async function create() {
    const existing = list?.find(t => t.date === date && t.slot === slot)
    if (existing) { nav(`/${section}/allenamenti/${existing.id}`); return }
    try {
      const t = await api.saveTraining({ section, date, slot, notes: notes.trim() || null })
      setOpen(false); setNotes('')
      nav(`/${section}/allenamenti/${t.id}`)
    } catch (e) { toast('Errore: ' + (e as Error).message, true) }
  }
  const today = todayISO()
  const todays = list?.filter(t => t.date === today) ?? []
  const future = list?.filter(t => t.date > today).reverse() ?? []
  const past = list?.filter(t => t.date < today) ?? []
  const groups: [string, Training[]][] = []
  for (const t of past) { const g = groups.find(x => x[0] === t.date); if (g) g[1].push(t); else groups.push([t.date, [t]]) }

  const Row = ({ t, big }: { t: Training; big?: boolean }) => (
    <Link to={`/${section}/allenamenti/${t.id}`} className={`card flex items-center gap-3 px-4 ${big ? 'py-5 border-2 border-brand' : 'py-3'}`}>
      <div className="flex-1 min-w-0">
        <div className={`font-bold ${big ? 'text-xl' : ''}`}>{slotLabel[t.slot]}{big && ' · oggi'}</div>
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
            {groups.length === 0 && <Empty>Nessun allenamento registrato.</Empty>}
            {groups.map(([d, ts]) => (
              <div key={d} className="space-y-2">
                <div className="font-semibold">{fmtDay(d)}</div>
                {ts.map(t => <Row key={t.id} t={t} />)}
              </div>
            ))}
            {!showAll && <button className="btn-ghost w-full" onClick={() => setShowAll(true)}>Mostra anche i più vecchi</button>}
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
            <label className="label" htmlFor="tnotes">Note (facoltative)</label>
            <input id="tnotes" className="input" value={notes} onChange={e => setNotes(e.target.value)} placeholder="es. lezione con Antonella" />
          </div>
          <button className="btn-primary w-full text-lg" onClick={create} disabled={!date}>Crea e segna presenze</button>
        </div>
      </Sheet>
    </div>
  )
}
