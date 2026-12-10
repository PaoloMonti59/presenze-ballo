import { useEffect, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useStore } from '../lib/store'
import { api, isDemo } from '../lib'
import { sectionLabel, todayISO, fmtDay, slotLabel, addDays } from '../lib/format'
import type { Section, Training } from '../lib/types'
import { ICalendar, IUsers, IAlert, IRight, ISettings, IPlay, IBadge, IDone } from '../components/Icons'
import { Spinner } from '../components/ui'
import BackupButton from '../components/BackupButton'

const SECTIONS: Section[] = ['bg', 'folk']

export default function Home() {
  const { students, loading, warnings, memberships, season, seasonStart } = useStore()
  const [today, setToday] = useState<Record<Section, Training[]>>({ bg: [], folk: [] })
  const [done, setDone] = useState<Record<Section, number | null>>({ bg: null, folk: null })
  const from = seasonStart ?? `${season.slice(0, 4)}-09-01`
  useEffect(() => {
    const t = todayISO()
    const next = (l: Training[]) => l.filter(x => x.date >= t).sort((a, b) => a.date.localeCompare(b.date) || a.slot.localeCompare(b.slot))
    Promise.all(SECTIONS.map(s => api.listTrainings(s, from, '2999-12-31'))).then(([bg, folk]) => {
      setToday({ bg: next(bg), folk: next(folk) })
      setDone({ bg: bg.filter(x => x.date <= t).length, folk: folk.filter(x => x.date <= t).length })
    })
  }, [from])
  if (loading) return <Spinner />
  const stats = (s: Section) => {
    const list = students.filter(x => x.sections.includes(s) && !!memberships.get(x.id)?.quota_paid)
    return { n: list.length, warn: list.filter(x => warnings(x).length).length }
  }
  const tess = () => localStorage.setItem('scope', 'tesserati')
  return (
    <div className="min-h-dvh">
      {isDemo && <div className="bg-amber-300 text-amber-950 text-center text-sm font-semibold py-1">Modalità prova: i dati restano solo su questo dispositivo</div>}
      <div className="max-w-3xl mx-auto px-4 py-6 space-y-5">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-muted font-semibold first-letter:uppercase">{fmtDay(todayISO())}</p>
            <h1 className="text-3xl font-extrabold">Gestione tesserati</h1>
          </div>
          <div className="flex items-center gap-2">
            <BackupButton />
            <Link to="/impostazioni" className="p-3 rounded-xl bg-black/5" aria-label="Account"><ISettings /></Link>
          </div>
        </div>
        {SECTIONS.map(s => {
          const st = stats(s)
          const go = () => localStorage.setItem('section', s)
          return (
            <div key={s} data-section={s} className="card overflow-hidden">
              <div className="bg-brand text-white px-5 py-4">
                <h2 className="text-2xl font-extrabold">{sectionLabel[s]}</h2>
              </div>
              <div className="p-4 space-y-4">
                <div className="grid grid-cols-6 sm:grid-cols-5 gap-2.5">
                  <Tile to={`/${s}/corsisti`} onClick={go} icon={<IUsers width={26} height={26} />} label="Gestione corsisti" className="col-span-2 sm:col-span-1" />
                  <Tile to={`/${s}/corsisti`} onClick={() => { go(); tess() }} icon={<IBadge />} value={st.n} label="Tesserati" className="col-span-2 sm:col-span-1" />
                  <Tile to={`/${s}/corsisti?filtro=avvisi`} onClick={() => { go(); tess() }} icon={<IAlert />} value={st.warn} label="Avvisi" tone="warn" className="col-span-2 sm:col-span-1" />
                  <Tile to={`/${s}/allenamenti`} onClick={go} icon={<IDone />} value={done[s] ?? '…'} label="Allenamenti svolti" className="col-span-3 sm:col-span-1" />
                  <Tile to={`/${s}/allenamenti?nuovo=1`} onClick={go} icon={<IPlay width={26} height={26} />} label="Avvia allenamento" tone="main" className="col-span-3 sm:col-span-1" />
                </div>
                <div className="space-y-2">
                  {today[s].length > 0 && <p className="text-sm font-bold text-muted uppercase tracking-wide px-1">Prossimi allenamenti</p>}
                  {today[s].length > 0 ? today[s].slice(0, 3).map(t => (
                    <Link key={t.id} to={`/${s}/allenamenti/${t.id}`} onClick={go} className="flex items-center gap-2.5 p-3 rounded-xl border-2 border-brand/25 bg-brand-soft text-brand font-bold">
                      <ICalendar className="shrink-0" />
                      <span className="min-w-0">
                        <span className="block truncate">{dayName(t.date)} · {slotLabel[t.slot]}</span>
                        {t.group_name && <span className="block truncate text-sm font-semibold opacity-80">{t.group_name}</span>}
                      </span>
                      <span className="ml-auto whitespace-nowrap hidden sm:inline">Presenze</span><IRight className="shrink-0 ml-auto sm:ml-0" />
                    </Link>
                  )) : (
                    <div className="flex items-center gap-3 p-3 rounded-xl bg-black/5 font-semibold text-muted"><ICalendar className="shrink-0" /> Nessun allenamento in programma</div>
                  )}
                  {today[s].length > 3 && <Link to={`/${s}/allenamenti`} onClick={go} className="flex items-center justify-end gap-1 px-1 text-sm font-bold text-brand">Altri {today[s].length - 3} in Allenamenti <IRight width={18} height={18} /></Link>}
                </div>
              </div>
            </div>
          )
        })}
        <Link to="/contabilita" className="card flex items-center gap-4 p-5 bg-ink text-white border-0">
          <IEuroBig />
          <div className="flex-1"><h2 className="text-2xl font-extrabold">Contabilità</h2><p className="opacity-80">Estratto conto, incassi contanti e carta</p></div>
          <IRight width={28} height={28} />
        </Link>
      </div>
    </div>
  )
}

function Tile({ to, onClick, icon, value, label, tone, className = '' }: { to: string; onClick?: () => void; icon: ReactNode; value?: number | string; label: string; tone?: 'warn' | 'main'; className?: string }) {
  const c = tone === 'main' ? 'bg-brand text-white' : tone === 'warn' && Number(value) > 0 ? 'warn-tile border-2' : 'bg-brand-soft text-brand border-2 border-brand/15'
  return (
    <Link to={to} onClick={onClick} className={`rounded-2xl p-3 min-h-[96px] flex flex-col justify-between gap-1 active:scale-[0.98] transition ${c} ${className}`}>
      <div className="flex items-center gap-1.5">
        <span className="shrink-0">{icon}</span>
        {value !== undefined && <span className="text-2xl font-extrabold leading-none">{value}</span>}
      </div>
      <span className="text-sm font-bold leading-tight">{label}</span>
    </Link>
  )
}

function dayName(iso: string) {
  const t = todayISO()
  if (iso === t) return 'Oggi'
  if (iso === addDays(t, 1)) return 'Domani'
  const d = new Date(iso + 'T12:00:00').toLocaleDateString('it-IT', { weekday: 'short', day: 'numeric', month: 'short' })
  return d.charAt(0).toUpperCase() + d.slice(1)
}

function IEuroBig() {
  return <span className="w-12 h-12 rounded-xl bg-white/15 flex items-center justify-center text-2xl font-extrabold">€</span>
}
