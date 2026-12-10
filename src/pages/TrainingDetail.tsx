import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { api } from '../lib'
import { useStore } from '../lib/store'
import { useSection } from '../components/Layout'
import type { Attendance, Method, Student, Training } from '../lib/types'
import { euro, fmtDay, parseAmount, trainingTitle } from '../lib/format'
import { BalanceBadge, Confirm, Segmented, Sheet, Spinner, WarningIcon, toast } from '../components/ui'
import { IBack, ICheck, IPackage, ISearch, ITrash, IX, IEuro, IUsers } from '../components/Icons'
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
  const [borrow, setBorrow] = useState<Student | null>(null)
  const [del, setDel] = useState(false)
  const [info, setInfo] = useState<Student | null>(null)
  const [undoBar, setUndoBar] = useState<{ s: Student; text: string; key: number } | null>(null)
  const undoTimer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const pending = useRef(new Map<string, Promise<unknown>>())
  const searchRef = useRef<HTMLInputElement>(null)

  const load = useCallback(async () => {
    const [t, a] = await Promise.all([api.getTraining(id!), api.listAttendances(id!)])
    setTraining(t); setAtt(new Map(a.map(x => [x.student_id, x])))
  }, [id])
  useEffect(() => { load() }, [load])

  const list = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean)
    // chi ha il cognome che INIZIA con quello che scrivi va in cima
    const starts = (s: Student) => words.length > 0 && s.name.toLowerCase().startsWith(words[0]) ? 0 : 1
    return students
      .filter(s => s.sections.includes(section) || att.has(s.id))
      .filter(s => words.every(w => s.name.toLowerCase().includes(w)))
      .filter(s => filter === 'tutti' || (filter === 'presenti') === att.has(s.id))
      .sort((a, b) => Number(!memberships.get(a.id)?.quota_paid) - Number(!memberships.get(b.id)?.quota_paid) || starts(a) - starts(b))
  }, [students, section, q, filter, att, memberships])

  const totals = useMemo(() => {
    const v = [...att.values()]
    const sum = (m: Method) => v.filter(a => a.kind === 'singolo' && a.method === m).reduce((x, a) => x + Number(a.amount), 0)
    return { n: v.length, pk: v.filter(a => a.kind === 'pacchetto').length, sg: v.filter(a => a.kind === 'singolo').length, carta: sum('carta'), contanti: sum('contanti') }
  }, [att])

  // Dopo ogni segnatura: svuota la ricerca e rimetti il cursore lì, pronto per il prossimo
  function nextPerson() {
    if (q) { setQ(''); searchRef.current?.focus() }
  }

  // Segna subito (senza aspettare internet), poi salva in sottofondo
  function mark(s: Student, data: Omit<Attendance, 'id' | 'training_id' | 'student_id'>) {
    const prev = att.get(s.id)
    setAtt(m => new Map(m).set(s.id, { id: 'tmp', training_id: id!, student_id: s.id, ...data }))
    showUndo(s, data.kind === 'pacchetto' ? (data.package_owner_id ? `scalato 1 ingresso dal pacchetto di ${nameOf(data.package_owner_id)}` : 'scalato 1 ingresso') : `singolo ${euro(data.amount)} ${data.method === 'carta' ? 'carta' : 'contanti'}`)
    nextPerson()
    const p = api.setAttendance({ training_id: id!, student_id: s.id, ...data })
      .then(() => Promise.all([load(), refresh()]))
      .catch(e => {
        setAtt(m => { const n = new Map(m); if (prev) n.set(s.id, prev); else n.delete(s.id); return n })
        setUndoBar(null)
        toast(`Non salvato (${s.name}): ${(e as Error).message}`, true)
      })
    pending.current.set(s.id, p)
  }
  async function unmark(s: Student, quiet = false) {
    setUndoBar(null)
    setAtt(m => { const n = new Map(m); n.delete(s.id); return n })
    try {
      await pending.current.get(s.id)
      await api.deleteAttendance(id!, s.id)
      await Promise.all([load(), refresh()])
      if (!quiet) toast('Presenza annullata')
    } catch (e) { toast('Errore: ' + (e as Error).message, true); load() }
  }
  function showUndo(s: Student, text: string) {
    clearTimeout(undoTimer.current)
    setUndoBar({ s, text, key: Date.now() })
    undoTimer.current = setTimeout(() => setUndoBar(null), 6000)
  }
  function tap(s: Student) {
    if (att.has(s.id)) { setInfo(s); return }
    const empty = !hasPackages(s.id, section) || remaining(s.id, section) <= 0
    if (empty) setSingle(s)
    else mark(s, { kind: 'pacchetto', amount: 0, method: null })
  }

  function nameOf(sid?: string | null) { return students.find(x => x.id === sid)?.name ?? 'altro corsista' }
  function pkgLabel(a: Attendance) { return a.package_owner_id && a.package_owner_id !== a.student_id ? `Dal pacchetto di ${nameOf(a.package_owner_id)}` : 'Scalato dal pacchetto' }

  if (training === undefined) return <Spinner />
  if (training === null) return <div className="text-center py-10"><p>Allenamento non trovato.</p><Link className="text-brand font-bold" to={`/${section}/allenamenti`}>Torna agli allenamenti</Link></div>

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <button onClick={() => nav(`/${section}/allenamenti`)} className="p-2 -ml-2 rounded-xl hover:bg-black/5" aria-label="Indietro"><IBack /></button>
        <div className="flex-1 min-w-0">
          <h1 className="text-lg sm:text-2xl font-extrabold leading-tight">{trainingTitle(training)} · {fmtDay(training.date)}</h1>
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
          <input ref={searchRef} className="input pl-11 pr-11 text-lg" placeholder="Scrivi il cognome…" autoComplete="off" autoCorrect="off" autoCapitalize="none" spellCheck={false} value={q} onChange={e => setQ(e.target.value)} type="text" enterKeyHint="go"
            onKeyDown={e => { if (e.key !== 'Enter') return; const ok = list.filter(s => !att.has(s.id) && memberships.get(s.id)?.quota_paid); if (ok.length === 1) { e.preventDefault(); tap(ok[0]) } }} aria-label="Cerca corsista" />
          {q && <button className="absolute right-2 top-1/2 -translate-y-1/2 p-2 text-muted" onClick={() => setQ('')} aria-label="Cancella ricerca"><IX width={20} /></button>}
        </div>
        <Segmented value={filter} onChange={setFilter} options={[{ value: 'tutti', label: 'Tutti' }, { value: 'mancanti', label: 'Da segnare' }, { value: 'presenti', label: `Presenti (${totals.n})` }]} />
      </div>

      <p className="text-sm text-muted -mt-2"><b>Tocca il nome</b> = presente, scala 1 ingresso · <b>€ Singolo</b> = paga l'ingresso singolo</p>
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
          return (
            <li key={s.id} className={`card flex items-stretch overflow-hidden transition ${a ? 'ring-2 ring-emerald-500 bg-emerald-50/70' : ''}`}>
              <button onClick={() => tap(s)} className="flex-1 min-w-0 flex items-center gap-3 px-3 py-2.5 text-left active:bg-black/5 select-none">
                <span className={`shrink-0 w-8 h-8 rounded-full flex items-center justify-center ${a ? 'bg-emerald-600 text-white' : 'border-2 border-black/20'}`}>{a && <ICheck width={20} />}</span>
                <span className="flex-1 min-w-0">
                  <span className="flex items-center gap-1.5 font-bold text-[17px] leading-snug"><span className="truncate">{s.name}</span><WarningIcon student={s} /></span>
                  {!a && <span className="block mt-1 [&>.chip]:px-2 [&>.chip]:py-0.5 [&>.chip]:text-[12px]"><BalanceBadge studentId={s.id} section={section} /></span>}
                  {a && <span className="block text-sm font-semibold text-emerald-800">{a.kind === 'pacchetto' ? pkgLabel(a) : `Singolo ${euro(Number(a.amount))} ${a.method === 'carta' ? 'carta' : 'contanti'}`}</span>}
                </span>
              </button>
              {!a && <button onClick={() => setSingle(s)} className="shrink-0 w-[60px] flex flex-col items-center justify-center gap-0.5 border-l border-black/5 text-muted active:bg-black/5" aria-label={`Ingresso singolo ${s.name}`}><IEuro width={22} /><span className="text-[11px] font-bold leading-none">Singolo</span></button>}
            </li>
          )
        })}
      </ul>
      {list.length === 0 && <p className="text-center text-muted py-6">Nessun corsista trovato.</p>}

      <SingleSheet student={single} section={section}
        empty={!!single && (!hasPackages(single.id, section) || remaining(single.id, section) <= 0)}
        onClose={() => setSingle(null)}
        onSave={(amount, method) => { const s = single!; setSingle(null); mark(s, { kind: 'singolo', amount, method }) }}
        onPackage={() => { const s = single!; setSingle(null); setPkg(s) }}
        onBorrow={() => { const s = single!; setSingle(null); setBorrow(s) }} />
      <BorrowSheet student={borrow} owners={borrow ? students.filter(o => o.id !== borrow.id && remaining(o.id, section) > 0).map(o => ({ s: o, left: remaining(o.id, section) })) : []}
        onClose={() => setBorrow(null)}
        onPick={o => { const s = borrow!; setBorrow(null); mark(s, { kind: 'pacchetto', amount: 0, method: null, package_owner_id: o.id }) }} />
      <Sheet open={!!pkg} onClose={() => setPkg(null)} title={pkg ? `Nuovo pacchetto · ${pkg.name}` : ''}>
        {pkg && <>
          <p className="mb-4 p-3 rounded-xl bg-red-50 text-red-700 font-semibold">Dopo aver salvato il pacchetto verrà scalato subito il primo ingresso.</p>
          <PackageForm studentId={pkg.id} section={section} onDone={async () => { const s = pkg; setPkg(null); await refresh(); mark(s, { kind: 'pacchetto', amount: 0, method: null }) }} />
        </>}
      </Sheet>
      <Sheet open={!!info} onClose={() => setInfo(null)} title={info?.name ?? ''}>
        {info && <div className="space-y-3">
          <p className="font-semibold text-emerald-800 flex items-center gap-2"><ICheck />{att.get(info.id)?.kind === 'pacchetto' ? `Presente · ${att.get(info.id)!.package_owner_id ? 'dal pacchetto di ' + nameOf(att.get(info.id)!.package_owner_id) : 'scalato dal pacchetto'}` : 'Presente · ingresso singolo'}</p>
          <Link to={`/${section}/corsisti/${info.id}`} className="btn-ghost w-full">Apri la scheda</Link>
          <button className="btn-danger w-full" onClick={() => { const s = info; setInfo(null); unmark(s) }}>Togli presenza{att.get(info.id)?.kind === 'pacchetto' ? (att.get(info.id)?.package_owner_id ? ` (l'ingresso torna a ${nameOf(att.get(info.id)!.package_owner_id)})` : " (l'ingresso torna nel pacchetto)") : ''}</button>
        </div>}
      </Sheet>
      {undoBar && (
        <div key={undoBar.key} className="fixed inset-x-3 bottom-[84px] lg:bottom-6 z-40 mx-auto max-w-md rounded-2xl bg-ink text-white shadow-xl overflow-hidden">
          <div className="flex items-center gap-3 pl-4 pr-2 py-2">
            <ICheck className="shrink-0 text-emerald-400" />
            <span className="flex-1 min-w-0 text-[15px] leading-tight"><b className="block truncate">{undoBar.s.name}</b>{undoBar.text}</span>
            <button className="shrink-0 min-h-[44px] px-4 rounded-xl font-extrabold text-amber-300 active:bg-white/10" onClick={() => unmark(undoBar.s, true).then(() => toast(`${undoBar.s.name}: annullato`))}>ANNULLA</button>
          </div>
          <div className="h-1 bg-amber-300 origin-left animate-[shrink_6s_linear_forwards]" />
        </div>
      )}
      <Confirm open={del} onClose={() => setDel(false)} title="Eliminare l'allenamento?" text={`Verranno cancellate anche le ${totals.n} presenze registrate e gli ingressi torneranno nei pacchetti.`}
        onConfirm={async () => { await api.deleteTraining(id!); await refresh(); toast('Allenamento eliminato'); nav(`/${section}/allenamenti`) }} />
    </div>
  )
}

function Stat({ label, value, strong, className = '' }: { label: string; value: string; strong?: boolean; className?: string }) {
  return (
    <div className={`card py-1 px-1 ${strong ? 'bg-brand text-white border-0' : ''} ${className}`}>
      <div className="text-lg font-extrabold leading-tight">{value}</div>
      <div className={`text-xs font-semibold ${strong ? 'opacity-90' : 'text-muted'}`}>{label}</div>
    </div>
  )
}

function SingleSheet({ student, empty, onClose, onSave, onPackage, onBorrow, section }: { student: Student | null; empty: boolean; onClose: () => void; onSave: (amount: number, method: Method) => void; onPackage: () => void; onBorrow: () => void; section: string }) {
  const [amount, setAmount] = useState('')
  useEffect(() => { if (student) setAmount(localStorage.getItem('lastSingle:' + section) ?? '') }, [student, section])
  const n = parseAmount(amount)
  const pay = (m: Method) => { localStorage.setItem('lastSingle:' + section, amount); onSave(n, m) }
  return (
    <Sheet open={!!student} onClose={onClose} title={student ? student.name : ''}>
      <div className="space-y-4">
        {empty && <p className="p-3 rounded-xl bg-red-50 text-red-700 font-semibold">Non ha ingressi nel pacchetto. Fai pagare l'ingresso singolo oppure aggiungi un nuovo pacchetto.</p>}
        <div><label className="label" htmlFor="samount">Ingresso singolo · importo (€)</label>
          <input id="samount" className="input text-2xl font-bold" inputMode="decimal" placeholder="0" value={amount} onChange={e => setAmount(e.target.value)} /></div>
        <div className="grid grid-cols-2 gap-2">
          <button className="btn-primary text-lg" disabled={isNaN(n) || n < 0 || amount === ''} onClick={() => pay('contanti')}>Contanti</button>
          <button className="btn-primary text-lg" disabled={isNaN(n) || n < 0 || amount === ''} onClick={() => pay('carta')}>Carta / Bancomat</button>
        </div>
        <button className="btn-primary text-lg w-full" onClick={onBorrow}><IUsers width={20} /> Usa il pacchetto di un altro</button>
        <button className="btn-ghost w-full" onClick={onPackage}><IPackage width={20} /> Nuovo pacchetto</button>
      </div>
    </Sheet>
  )
}

function BorrowSheet({ student, owners, onClose, onPick }: { student: Student | null; owners: { s: Student; left: number }[]; onClose: () => void; onPick: (o: Student) => void }) {
  const [q, setQ] = useState('')
  useEffect(() => { if (student) setQ('') }, [student])
  const words = q.toLowerCase().split(/\s+/).filter(Boolean)
  const list = owners.filter(o => words.every(w => o.s.name.toLowerCase().includes(w)))
    .sort((a, b) => Number(words.length > 0 && !b.s.name.toLowerCase().startsWith(words[0])) - Number(words.length > 0 && !a.s.name.toLowerCase().startsWith(words[0])) || a.s.name.localeCompare(b.s.name))
  return (
    <Sheet open={!!student} onClose={onClose} title={student ? `Ingresso per ${student.name}` : ''}>
      <div className="space-y-3">
        <p className="text-muted font-semibold">Da quale pacchetto scalo l'ingresso? Si vedono solo i corsisti che hanno ancora ingressi.</p>
        <div className="relative">
          <ISearch className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <input className="input pl-11 pr-11 text-lg" placeholder="Scrivi il cognome…" autoComplete="off" autoCorrect="off" autoCapitalize="none" spellCheck={false} value={q} onChange={e => setQ(e.target.value)} type="text" aria-label="Cerca il proprietario del pacchetto" />
          {q && <button className="absolute right-2 top-1/2 -translate-y-1/2 p-2 text-muted" onClick={() => setQ('')} aria-label="Cancella ricerca"><IX width={20} /></button>}
        </div>
        <ul className="space-y-2 max-h-[50vh] overflow-y-auto -mx-1 px-1">
          {list.map(o => (
            <li key={o.s.id}>
              <button onClick={() => onPick(o.s)} className="card w-full flex items-center gap-3 px-3 py-3 text-left active:bg-black/5">
                <IPackage className="shrink-0 text-brand" width={22} />
                <span className="flex-1 min-w-0 font-bold text-[17px] truncate">{o.s.name}</span>
                <span className="chip bg-brand-soft text-brand shrink-0">{o.left} {o.left === 1 ? 'ingresso' : 'ingressi'}</span>
              </button>
            </li>
          ))}
        </ul>
        {list.length === 0 && <p className="text-center text-muted py-4">{owners.length === 0 ? 'Nessun corsista ha ingressi disponibili in questa sezione.' : 'Nessun corsista trovato.'}</p>}
      </div>
    </Sheet>
  )
}
