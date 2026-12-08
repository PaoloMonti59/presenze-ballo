import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { api } from '../lib'
import { useStore } from '../lib/store'
import { useSection } from '../components/Layout'
import type { Attendance, Method, Student, Training } from '../lib/types'
import { euro, fmtDay, parseAmount, trainingTitle } from '../lib/format'
import { BalanceBadge, Confirm, Segmented, Sheet, Spinner, WarningIcon, toast } from '../components/ui'
import { IBack, ICheck, IPackage, ISearch, ITrash, IX, IEuro } from '../components/Icons'
import PackageForm from '../components/PackageForm'

type Filter = 'tutti' | 'presenti' | 'mancanti'

export default function TrainingDetail() {
  const section = useSection()
  const { id } = useParams()
  const nav = useNavigate()
  const { students, remaining, hasPackages, refresh, memberships } = useStore()
  const [training, setTraining] = useState<Training | null | undefined>()
  const [att, setAtt] = useState<Map<string, Attendance>>(new Map())
  const [q, setQ] = useState('')
  const [filter, setFilter] = useState<Filter>('tutti')
  const [single, setSingle] = useState<Student | null>(null)
  const [pkg, setPkg] = useState<Student | null>(null)
  const [undo, setUndo] = useState<Student | null>(null)
  const [del, setDel] = useState(false)
  const [busy, setBusy] = useState<string | null>(null)

  const load = useCallback(async () => {
    const [t, a] = await Promise.all([api.getTraining(id!), api.listAttendances(id!)])
    setTraining(t); setAtt(new Map(a.map(x => [x.student_id, x])))
  }, [id])
  useEffect(() => { load() }, [load])

  const list = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean)
    return students
      .filter(s => s.sections.includes(section) || att.has(s.id))
      .filter(s => words.every(w => s.name.toLowerCase().includes(w)))
      .filter(s => filter === 'tutti' || (filter === 'presenti') === att.has(s.id))
      .sort((a, b) => Number(!memberships.get(a.id)?.quota_paid) - Number(!memberships.get(b.id)?.quota_paid))
  }, [students, section, q, filter, att, memberships])

  const totals = useMemo(() => {
    const v = [...att.values()]
    const sum = (m: Method) => v.filter(a => a.kind === 'singolo' && a.method === m).reduce((x, a) => x + Number(a.amount), 0)
    return { n: v.length, pk: v.filter(a => a.kind === 'pacchetto').length, sg: v.filter(a => a.kind === 'singolo').length, carta: sum('carta'), contanti: sum('contanti') }
  }, [att])

  async function mark(s: Student, data: Omit<Attendance, 'id' | 'training_id' | 'student_id'>) {
    setBusy(s.id)
    try {
      await api.setAttendance({ training_id: id!, student_id: s.id, ...data })
      await Promise.all([load(), refresh()])
      toast(data.kind === 'pacchetto' ? `${s.name}: scalato 1 ingresso` : `${s.name}: ingresso singolo ${euro(data.amount)}`)
    } catch (e) { toast('Errore: ' + (e as Error).message, true) } finally { setBusy(null) }
  }
  async function unmark(s: Student) {
    setBusy(s.id)
    try { await api.deleteAttendance(id!, s.id); await Promise.all([load(), refresh()]); toast('Presenza annullata') }
    catch (e) { toast('Errore: ' + (e as Error).message, true) } finally { setBusy(null) }
  }

  if (training === undefined) return <Spinner />
  if (training === null) return <div className="text-center py-10"><p>Allenamento non trovato.</p><Link className="text-brand font-bold" to={`/${section}/allenamenti`}>Torna agli allenamenti</Link></div>

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <button onClick={() => nav(`/${section}/allenamenti`)} className="p-2 -ml-2 rounded-xl hover:bg-black/5" aria-label="Indietro"><IBack /></button>
        <div className="flex-1 min-w-0">
          <h1 className="text-xl sm:text-2xl font-extrabold leading-tight">{trainingTitle(training)} · {fmtDay(training.date)}</h1>
          {training.notes && <p className="text-muted truncate">{training.notes}</p>}
        </div>
        <button onClick={() => setDel(true)} className="p-2 rounded-xl text-red-600 hover:bg-red-50" aria-label="Elimina allenamento"><ITrash /></button>
      </div>

      <div className="grid grid-cols-3 sm:grid-cols-5 gap-2 text-center">
        <Stat label="Presenti" value={String(totals.n)} strong />
        <Stat label="Da pacchetto" value={String(totals.pk)} />
        <Stat label="Singoli" value={String(totals.sg)} />
        <Stat label="Carta" value={euro(totals.carta)} className="hidden sm:block" />
        <Stat label="Contanti" value={euro(totals.contanti)} className="hidden sm:block" />
      </div>
      {(totals.carta > 0 || totals.contanti > 0) && <p className="sm:hidden text-center text-muted font-semibold -mt-2">Incasso singoli: {euro(totals.carta)} carta · {euro(totals.contanti)} contanti</p>}

      <div className="sticky top-[68px] z-20 bg-page pt-1 pb-2 space-y-2 -mx-4 px-4">
        <div className="relative">
          <ISearch className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <input className="input pl-11 pr-11" placeholder="Cerca corsista…" value={q} onChange={e => setQ(e.target.value)} type="search" aria-label="Cerca corsista" />
          {q && <button className="absolute right-2 top-1/2 -translate-y-1/2 p-2 text-muted" onClick={() => setQ('')} aria-label="Cancella ricerca"><IX width={20} /></button>}
        </div>
        <Segmented value={filter} onChange={setFilter} options={[{ value: 'tutti', label: 'Tutti' }, { value: 'mancanti', label: 'Da segnare' }, { value: 'presenti', label: `Presenti (${totals.n})` }]} />
      </div>

      <ul className="space-y-2">
        {list.map((s, i) => {
          const a = att.get(s.id)
          const paid = !!memberships.get(s.id)?.quota_paid
          const firstUnpaid = !paid && (i === 0 || !!memberships.get(list[i - 1].id)?.quota_paid)
          if (!paid && !a) return (
            <li key={s.id}>
              {firstUnpaid && <h3 className="font-bold text-muted uppercase text-sm tracking-wide mt-6 mb-2">Non tesserati</h3>}
              <div className="card p-3 sm:p-4 bg-black/[.03] opacity-90">
                <Link to={`/${section}/corsisti/${s.id}`} className="font-bold text-[17px] text-muted">{s.name}</Link>
                <p className="mt-2 flex items-start gap-2 text-red-700 font-semibold">
                  <IX className="shrink-0 mt-0.5" width={20} />
                  <span>Non può essere selezionato: non ha ancora pagato la tessera associativa. <Link to={`/${section}/corsisti/${s.id}`} className="underline">Apri la scheda</Link></span>
                </p>
              </div>
            </li>
          )
          const r = remaining(s.id, section)
          const empty = !hasPackages(s.id, section) || r <= 0
          return (
            <li key={s.id} className={`card p-3 sm:p-4 ${a ? 'ring-2 ring-emerald-500 bg-emerald-50/60' : empty ? 'ring-2 ring-red-300' : ''}`}>
              <div className="flex items-start gap-2">
                <Link to={`/${section}/corsisti/${s.id}`} className="flex-1 min-w-0 font-bold text-[17px] leading-snug flex items-center gap-1.5">
                  <span className="truncate">{s.name}</span><WarningIcon student={s} />
                </Link>
                <BalanceBadge studentId={s.id} section={section} />
              </div>
              {a ? (
                <div className="mt-3 flex items-center gap-2">
                  <span className="flex-1 flex items-center gap-2 font-semibold text-emerald-800">
                    <ICheck className="shrink-0" />
                    {a.kind === 'pacchetto' ? 'Scalato dal pacchetto' : `Singolo ${euro(Number(a.amount))} · ${a.method === 'carta' ? 'carta' : 'contanti'}`}
                  </span>
                  <button className="btn-ghost min-h-[44px] px-3" disabled={busy === s.id} onClick={() => setUndo(s)}>Annulla</button>
                </div>
              ) : (
                <div className="mt-3 grid grid-cols-2 gap-2">
                  {empty ? (
                    <button className="btn bg-red-600 text-white hover:bg-red-700" disabled={busy === s.id} onClick={() => setPkg(s)}><IPackage width={20} className="hidden sm:block" /> Nuovo pacchetto</button>
                  ) : (
                    <button className="btn-primary" disabled={busy === s.id} onClick={() => mark(s, { kind: 'pacchetto', amount: 0, method: null })}><IPackage width={20} className="hidden sm:block" /> Scala pacchetto</button>
                  )}
                  <button className="btn-ghost" disabled={busy === s.id} onClick={() => setSingle(s)}><IEuro width={20} className="hidden sm:block" /> Ingresso singolo</button>
                </div>
              )}
            </li>
          )
        })}
      </ul>
      {list.length === 0 && <p className="text-center text-muted py-6">Nessun corsista trovato.</p>}

      <SingleSheet student={single} onClose={() => setSingle(null)} onSave={(amount, method) => { const s = single!; setSingle(null); mark(s, { kind: 'singolo', amount, method }) }} section={section} />
      <Sheet open={!!pkg} onClose={() => setPkg(null)} title={pkg ? `Nuovo pacchetto · ${pkg.name}` : ''}>
        {pkg && <>
          <p className="mb-4 p-3 rounded-xl bg-red-50 text-red-700 font-semibold">Ingressi esauriti: aggiungi un pacchetto, poi verrà scalato subito il primo ingresso.</p>
          <PackageForm studentId={pkg.id} section={section} onDone={async () => { const s = pkg; setPkg(null); await refresh(); mark(s, { kind: 'pacchetto', amount: 0, method: null }) }} />
        </>}
      </Sheet>
      <Confirm open={!!undo} onClose={() => setUndo(null)} title="Annullare la presenza?" confirmLabel="Annulla presenza"
        text={undo ? `${undo.name} verrà tolto da questo allenamento.${att.get(undo.id)?.kind === 'pacchetto' ? " L'ingresso torna nel pacchetto." : ''}` : ''}
        onConfirm={() => undo && unmark(undo)} />
      <Confirm open={del} onClose={() => setDel(false)} title="Eliminare l'allenamento?" text={`Verranno cancellate anche le ${totals.n} presenze registrate e gli ingressi torneranno nei pacchetti.`}
        onConfirm={async () => { await api.deleteTraining(id!); await refresh(); toast('Allenamento eliminato'); nav(`/${section}/allenamenti`) }} />
    </div>
  )
}

function Stat({ label, value, strong, className = '' }: { label: string; value: string; strong?: boolean; className?: string }) {
  return (
    <div className={`card py-2 px-1 ${strong ? 'bg-brand text-white border-0' : ''} ${className}`}>
      <div className="text-xl font-extrabold">{value}</div>
      <div className={`text-xs font-semibold ${strong ? 'opacity-90' : 'text-muted'}`}>{label}</div>
    </div>
  )
}

function SingleSheet({ student, onClose, onSave, section }: { student: Student | null; onClose: () => void; onSave: (amount: number, method: Method) => void; section: string }) {
  const [amount, setAmount] = useState('')
  const [method, setMethod] = useState<Method>('contanti')
  useEffect(() => { if (student) { setAmount(localStorage.getItem('lastSingle:' + section) ?? ''); setMethod('contanti') } }, [student, section])
  const n = parseAmount(amount)
  return (
    <Sheet open={!!student} onClose={onClose} title={student ? `Ingresso singolo · ${student.name}` : ''}>
      <div className="space-y-4">
        <div><label className="label" htmlFor="samount">Importo (€)</label>
          <input id="samount" autoFocus className="input text-2xl font-bold" inputMode="decimal" placeholder="0" value={amount} onChange={e => setAmount(e.target.value)} /></div>
        <div><span className="label">Pagamento</span>
          <Segmented value={method} onChange={setMethod} options={[{ value: 'contanti', label: 'Contanti' }, { value: 'carta', label: 'Carta / Bancomat' }]} /></div>
        <button className="btn-primary w-full text-lg" disabled={isNaN(n) || n < 0}
          onClick={() => { localStorage.setItem('lastSingle:' + section, amount); onSave(n, method) }}>Conferma ingresso</button>
      </div>
    </Sheet>
  )
}
