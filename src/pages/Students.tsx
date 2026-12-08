import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useStore } from '../lib/store'
import { useSection } from '../components/Layout'
import { BalanceBadge, Empty, Segmented, Spinner, WarningIcon } from '../components/ui'
import { IPlus, ISearch, IX, IRight } from '../components/Icons'
import { downloadCsv } from '../lib/csv'

type F = 'tutti' | 'esauriti' | 'avvisi'
type Scope = 'tesserati' | 'sezione' | 'tutti'
export default function Students() {
  const section = useSection()
  const { students, loading, remaining, hasPackages, warnings, memberships, season } = useStore()
  const [params, setParams] = useSearchParams()
  const filter = (params.get('filtro') as F) || 'tutti'
  const [q, setQ] = useState('')
  const [scope, setScopeState] = useState<Scope>((localStorage.getItem('scope') as Scope) || 'sezione')
  const setScope = (v: Scope) => { localStorage.setItem('scope', v); setScopeState(v) }
  const base = useMemo(() => students.filter(s => scope === 'tutti' ? true : scope === 'tesserati' ? (s.sections.includes(section) && !!memberships.get(s.id)?.quota_paid) : (s.active && s.sections.includes(section))), [students, section, scope, memberships])
  const list = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean)
    return base.filter(s => words.every(w => s.name.toLowerCase().includes(w) || (s.phone ?? '').includes(w)))
      .filter(s => filter === 'tutti' || (filter === 'esauriti' ? (!hasPackages(s.id, section) || remaining(s.id, section) <= 0) : warnings(s).length > 0))
  }, [base, q, filter, section, hasPackages, remaining, warnings])

  function exportCsv() {
    downloadCsv(`corsisti-${section}.csv`, [
      ['Cognome', 'Nome', 'Sesso', 'Data di nascita', 'Telefono', 'Ingressi residui', 'Certificato scade', 'Tesserato', 'Quota €', 'Data quota', 'Note'],
      ...list.map(s => { const m = memberships.get(s.id); return [s.last_name ?? s.name, s.first_name ?? '', s.gender ?? '', s.birth_date ?? '', s.phone, hasPackages(s.id, section) ? remaining(s.id, section) : 'nessun pacchetto', s.cert_expiry, m?.quota_paid ? 'sì' : 'no', m?.quota_paid ? m.quota_amount : null, m?.quota_date, s.notes] }),
    ])
  }
  if (loading) return <Spinner />
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-extrabold">{scope === 'tesserati' ? 'Tesserati' : scope === 'tutti' ? 'Tutti i contatti' : 'Corsisti'} <span className="text-muted font-semibold text-lg">({base.length})</span></h1>
        <Link to={`/${section}/corsisti/nuovo`} className="btn-primary"><IPlus /> Nuovo</Link>
      </div>
      <div className="sticky top-[68px] z-20 bg-page pt-1 pb-2 space-y-2 -mx-4 px-4">
        <div className="relative">
          <ISearch className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <input className="input pl-11 pr-11" placeholder="Cerca per nome o telefono…" value={q} onChange={e => setQ(e.target.value)} type="search" aria-label="Cerca" />
          {q && <button className="absolute right-2 top-1/2 -translate-y-1/2 p-2 text-muted" onClick={() => setQ('')} aria-label="Cancella ricerca"><IX width={20} /></button>}
        </div>
        <select className="input font-semibold" value={scope} onChange={e => setScope(e.target.value as Scope)} aria-label="Quali contatti mostrare">
          <option value="sezione">Mostra: corsisti attivi</option>
          <option value="tesserati">Mostra: solo tesserati {season}</option>
          <option value="tutti">Mostra: tutti i contatti</option>
        </select>
        <Segmented value={filter} onChange={v => setParams(v === 'tutti' ? {} : { filtro: v })} options={[{ value: 'tutti', label: 'Tutti' }, { value: 'esauriti', label: 'Senza ingressi' }, { value: 'avvisi', label: 'Avvisi' }]} />
      </div>
      <ul className="space-y-2">
        {list.map(s => (
          <li key={s.id}>
            <Link to={`/${section}/corsisti/${s.id}`} className="card flex items-center gap-3 p-3 sm:p-4">
              <div className="flex-1 min-w-0">
                <div className="font-bold flex items-center gap-1.5"><span className="truncate">{s.name}</span><WarningIcon student={s} /></div>
                {filter === 'avvisi' ? <div className="text-sm text-amber-700 font-semibold">{warnings(s).join(' · ')}</div>
                  : <div className="text-sm text-muted flex items-center gap-2 flex-wrap">{memberships.get(s.id)?.quota_paid && <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-600 text-white">TESSERATO</span>}{s.phone}</div>}
              </div>
              <BalanceBadge studentId={s.id} section={section} />
              <IRight className="text-muted shrink-0" />
            </Link>
          </li>
        ))}
      </ul>
      {list.length === 0 && <Empty>Nessun corsista {q ? 'trovato' : 'in questo elenco'}.</Empty>}
      <div className="flex flex-col sm:flex-row gap-2 pt-2">
        <button className="btn-ghost flex-1" onClick={exportCsv}>Esporta elenco (Excel)</button>
      </div>
    </div>
  )
}
