import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useStore } from '../lib/store'
import { api, isDemo } from '../lib'
import { sectionLabel, todayISO, fmtDay, slotLabel } from '../lib/format'
import type { Section, Training } from '../lib/types'
import { ICalendar, IUsers, IAlert, IRight, ISettings } from '../components/Icons'
import { Spinner } from '../components/ui'

export default function Home() {
  const { students, loading, remaining, hasPackages, warnings, memberships } = useStore()
  const [today, setToday] = useState<Record<Section, Training[]>>({ bg: [], folk: [] })
  useEffect(() => {
    const t = todayISO()
    Promise.all([api.listTrainings('bg', t, t), api.listTrainings('folk', t, t)]).then(([bg, folk]) => setToday({ bg, folk }))
  }, [])
  if (loading) return <Spinner />
  const stats = (s: Section) => {
    const list = students.filter(x => x.sections.includes(s) && !!memberships.get(x.id)?.quota_paid)
    return { n: list.length, out: list.filter(x => !hasPackages(x.id, s) || remaining(x.id, s) <= 0).length, warn: list.filter(x => warnings(x).length).length }
  }
  return (
    <div className="min-h-dvh">
      {isDemo && <div className="bg-amber-300 text-amber-950 text-center text-sm font-semibold py-1">Modalità prova: i dati restano solo su questo dispositivo</div>}
      <div className="max-w-3xl mx-auto px-4 py-6 space-y-5">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-muted font-semibold">{fmtDay(todayISO())}</p>
            <h1 className="text-3xl font-extrabold">Scuola di Ballo</h1>
          </div>
          <Link to="/impostazioni" className="p-3 rounded-xl bg-black/5" aria-label="Account"><ISettings /></Link>
        </div>
        {(['bg', 'folk'] as Section[]).map(s => {
          const st = stats(s)
          return (
            <div key={s} data-section={s} className="card overflow-hidden">
              <Link to={`/${s}/allenamenti`} onClick={() => localStorage.setItem('section', s)} className="block bg-brand text-white p-5">
                <div className="flex items-center justify-between">
                  <h2 className="text-2xl font-extrabold">{sectionLabel[s]}</h2>
                  <IRight width={28} height={28} />
                </div>
                <p className="opacity-90 mt-1">{st.n} tesserati</p>
              </Link>
              <div className="p-4 space-y-3">
                {today[s].length > 0 ? today[s].map(t => (
                  <Link key={t.id} to={`/${s}/allenamenti/${t.id}`} className="flex items-center gap-3 p-3 rounded-xl bg-brand-soft text-brand font-bold">
                    <ICalendar className="shrink-0" /> <span>Oggi · {slotLabel[t.slot]}</span> <span className="ml-auto whitespace-nowrap">Presenze</span><IRight className="shrink-0" />
                  </Link>
                )) : (
                  <Link to={`/${s}/allenamenti?nuovo=1`} className="flex items-center gap-3 p-3 rounded-xl bg-black/5 font-semibold"><ICalendar className="shrink-0" /> Nessun allenamento oggi<span className="ml-auto text-brand whitespace-nowrap">Crea</span><IRight className="shrink-0" /></Link>
                )}
                <div className="grid grid-cols-2 gap-3">
                  <Link to={`/${s}/corsisti?filtro=esauriti`} onClick={() => localStorage.setItem('scope', 'tesserati')} className="rounded-xl p-3 bg-red-50 text-red-700">
                    <div className="text-2xl font-extrabold">{st.out}</div><div className="text-sm font-semibold">tesserati senza ingressi</div>
                  </Link>
                  <Link to={`/${s}/corsisti?filtro=avvisi`} onClick={() => localStorage.setItem('scope', 'tesserati')} className="rounded-xl p-3 bg-amber-50 text-amber-800">
                    <div className="text-2xl font-extrabold flex items-center gap-1"><IAlert width={20} />{st.warn}</div><div className="text-sm font-semibold">tesserati con avvisi</div>
                  </Link>
                </div>
                <Link to={`/${s}/corsisti`} className="flex items-center gap-2 text-muted font-semibold px-1"><IUsers width={20} /> Gestisci corsisti</Link>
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

function IEuroBig() {
  return <span className="w-12 h-12 rounded-xl bg-white/15 flex items-center justify-center text-2xl font-extrabold">€</span>
}
