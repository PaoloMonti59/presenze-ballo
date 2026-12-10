import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { api } from '../lib'
import { useStore } from '../lib/store'
import { useSection } from '../components/Layout'
import type { AttendanceWithTraining, Membership, Method, Package, Section, Student } from '../lib/types'
import { SECTIONS, certStatus, daysUntil, euro, fmtDate, parseAmount, sectionLabel, trainingTitle, todayISO } from '../lib/format'
import { BalanceBadge, MedCross, Confirm, Segmented, Sheet, Spinner, toast } from '../components/ui'
import { IBack, IPhone, IPlus, ITrash, IAlert } from '../components/Icons'
import PackageForm from '../components/PackageForm'

export default function StudentDetail() {
  const section = useSection()
  const { id } = useParams()
  const isNew = id === 'nuovo'
  const nav = useNavigate()
  const { refresh, memberships, season, remaining, hasPackages, students } = useStore()
  const nameOf = (sid?: string | null) => students.find(x => x.id === sid)?.name ?? 'altro corsista'
  const [student, setStudent] = useState<Student | null | undefined>(isNew ? null : undefined)
  const [packages, setPackages] = useState<Package[]>([])
  const [history, setHistory] = useState<AttendanceWithTraining[]>([])
  const ownCount = history.filter(h => h.student_id === id).length
  const [allMemberships, setAllMemberships] = useState<Membership[]>([])
  const [pkgOpen, setPkgOpen] = useState(false)
  const [delPkg, setDelPkg] = useState<Package | null>(null)
  const [delStudent, setDelStudent] = useState(false)
  const [showAllHist, setShowAllHist] = useState(false)

  const load = useCallback(async () => {
    if (isNew) return
    const [s, p, h, ms] = await Promise.all([api.getStudent(id!), api.listPackages(id!), api.studentHistory(id!), api.studentMemberships(id!)])
    setStudent(s); setPackages(p); setHistory(h); setAllMemberships(ms)
  }, [id, isNew])
  useEffect(() => { load() }, [load])

  if (student === undefined) return <Spinner />
  if (!isNew && student === null) return <p className="text-center py-10">Corsista non trovato.</p>

  const back = () => nav(-1)
  const studentSections = student?.sections.length ? student.sections : [section]
  return (
    <div className="space-y-5 max-w-2xl mx-auto">
      <div className="flex items-center gap-2">
        <button onClick={back} className="p-2 -ml-2 rounded-xl hover:bg-black/5" aria-label="Indietro"><IBack /></button>
        <div className="flex-1 min-w-0">
          <h1 className="text-2xl font-extrabold leading-tight">{isNew ? 'Nuovo corsista' : student!.name}</h1>
          {student && <div className="flex flex-wrap gap-1.5 mt-1">
            {memberships.get(student.id)?.quota_paid ? <span className="chip bg-emerald-600 text-white">TESSERATO</span> : <span className="chip bg-red-100 text-red-700">NON TESSERATO</span>}
            {certStatus(student.cert_expiry) === 'expired' && <span className="chip bg-red-600 text-white"><MedCross color="#fff" size={14} />CERTIFICATO SCADUTO</span>}
            {certStatus(student.cert_expiry) === 'soon' && <span className="chip bg-amber-400 text-amber-950"><MedCross color="#78350f" size={14} />SCADE TRA {daysUntil(student.cert_expiry!)} GIORNI</span>}
          </div>}
        </div>
        {student?.phone && <a href={waLink(student.phone)} target="_blank" rel="noopener noreferrer" className="btn px-3 bg-[#25D366] text-white hover:bg-[#1da851]" aria-label="Scrivi su WhatsApp">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8s-.4-.1-.6.1-.6.8-.8 1-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.3-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6a2.7 2.7 0 0 0 1.8-1.2 2.2 2.2 0 0 0 .1-1.2c0-.1-.2-.2-.4-.3z"/></svg>
        </a>}
        {student?.phone && <a href={`tel:${student.phone.replace(/[^\d+]/g, '')}`} className="btn-ghost px-3" aria-label="Chiama"><IPhone width={20} /></a>}
      </div>

      {student && (
        <section className="card p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold">Pacchetti</h2>
            <button className="btn-primary min-h-[44px]" onClick={() => setPkgOpen(true)}><IPlus width={20} /> Aggiungi</button>
          </div>
          <div className="grid sm:grid-cols-2 gap-2">
            {studentSections.map(s => (
              <div key={s} data-section={s} className="rounded-xl bg-brand-soft p-3 flex items-center justify-between gap-2">
                <span className="font-semibold text-brand">{sectionLabel[s]}</span>
                <BalanceBadge studentId={student.id} section={s} size="lg" />
              </div>
            ))}
          </div>
          {studentSections.some(s => !hasPackages(student.id, s) || remaining(student.id, s) <= 0) && (
            <p className="text-red-700 font-semibold flex items-center gap-2"><IAlert width={20} /> Ingressi finiti: proponi un nuovo pacchetto.</p>
          )}
          {packages.length > 0 && (
            <ul className="divide-y divide-black/5">
              {packages.map(p => (
                <li key={p.id} className="py-2 flex items-center gap-3">
                  <div className="flex-1">
                    <div className="font-semibold">{p.size} ingressi · {euro(Number(p.price))} <span className="text-muted font-normal">({p.method === 'carta' ? 'carta' : 'contanti'})</span></div>
                    <div className="text-sm text-muted">{fmtDate(p.purchased_on)}{studentSections.length > 1 || p.section !== section ? ` · ${sectionLabel[p.section]}` : ''}</div>
                  </div>
                  <button className="p-2 text-red-600 rounded-xl hover:bg-red-50" onClick={() => setDelPkg(p)} aria-label="Elimina pacchetto"><ITrash width={20} /></button>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      <InfoForm key={student?.id ?? 'new'} student={student} defaultSection={section} onSaved={async s => { await refresh(); if (isNew) nav(`/${section}/corsisti/${s.id}`, { replace: true }); else setStudent(s) }} />

      {student && <SeasonForm key={student.id + season} studentId={student.id} season={season} current={memberships.get(student.id)} certExpiry={student.cert_expiry}
        onSaved={async () => { await refresh(); setAllMemberships(await api.studentMemberships(student.id)) }} onCert={async cert => { const s = await api.saveStudent({ ...student, cert_expiry: cert }); setStudent(s); await refresh() }} />}

      {student && <Payments packages={packages} history={history} memberships={allMemberships} />}

      {student && (
        <section className="card p-4">
          <h2 className="text-lg font-bold mb-2">Storico presenze <span className="text-muted font-semibold">({ownCount})</span></h2>
          {history.length === 0 ? <p className="text-muted">Nessuna presenza registrata.</p> : (
            <ul className="divide-y divide-black/5">
              {(showAllHist ? history : history.slice(0, 15)).map(h => (
                <li key={h.id}>
                  <Link to={`/${h.training.section}/allenamenti/${h.training_id}`} className="py-2 flex items-center gap-3">
                    <div className="flex-1">
                      <div className="font-semibold">{fmtDate(h.training.date)} · {trainingTitle(h.training)}</div>
                      <div className="text-sm text-muted">{sectionLabel[h.training.section]}</div>
                    </div>
                    {h.student_id !== id
                      ? <span className="chip bg-amber-100 text-amber-900 text-right max-w-[50%] whitespace-normal">Usato da {nameOf(h.student_id)}</span>
                      : <span className={`chip ${h.kind === 'pacchetto' ? 'bg-brand-soft text-brand' : 'bg-black/5'}`}>
                      {h.kind !== 'pacchetto' ? `${euro(Number(h.amount))} ${h.method === 'carta' ? 'carta' : 'contanti'}` : h.package_owner_id && h.package_owner_id !== id ? `Pacchetto di ${nameOf(h.package_owner_id)}` : 'Pacchetto'}
                    </span>}
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {!showAllHist && history.length > 15 && <button className="btn-ghost w-full mt-2" onClick={() => setShowAllHist(true)}>Mostra tutto</button>}
        </section>
      )}

      {student && <button className="btn w-full text-red-600 bg-red-50 hover:bg-red-100" onClick={() => setDelStudent(true)}><ITrash width={20} /> Elimina corsista</button>}

      {student && <Sheet open={pkgOpen} onClose={() => setPkgOpen(false)} title="Nuovo pacchetto">
        <PackageForm studentId={student.id} section={studentSections.includes(section) ? section : studentSections[0]} sections={studentSections} onDone={async () => { setPkgOpen(false); await Promise.all([load(), refresh()]) }} />
      </Sheet>}
      <Confirm open={!!delPkg} onClose={() => setDelPkg(null)} title="Eliminare il pacchetto?" text="Usalo solo se il pacchetto è stato inserito per errore. Gli ingressi già usati resteranno nello storico."
        onConfirm={async () => { await api.deletePackage(delPkg!.id); await Promise.all([load(), refresh()]); toast('Pacchetto eliminato') }} />
      <Confirm open={delStudent} onClose={() => setDelStudent(false)} title="Eliminare il corsista?"
        text={`Verranno cancellati ${student?.name ?? ''}, i suoi pacchetti e tutte le sue presenze. Se ha solo smesso di venire, meglio togliere la spunta "Attivo".`}
        onConfirm={async () => { await api.deleteStudent(student!.id); await refresh(); toast('Corsista eliminato'); nav(`/${section}/corsisti`, { replace: true }) }} />
    </div>
  )
}

function InfoForm({ student, defaultSection, onSaved }: { student: Student | null; defaultSection: Section; onSaved: (s: Student) => void }) {
  const split = (n: string) => { const i = n.indexOf(' '); return i < 0 ? [n, ''] : [n.slice(0, i), n.slice(i + 1)] }
  const [lastName, setLastName] = useState(student ? (student.last_name ?? split(student.name)[0]) : '')
  const [firstName, setFirstName] = useState(student ? (student.first_name ?? split(student.name)[1]) : '')
  const clean = (v: string) => v.replace(/\./g, ' ').replace(/\s+/g, ' ').trim()
  const name = `${clean(lastName)} ${clean(firstName)}`.trim()
  const [phone, setPhone] = useState(student?.phone ?? '')
  const [birth, setBirth] = useState(student?.birth_date ?? '')
  const [gender, setGender] = useState<'M' | 'F' | ''>(student?.gender ?? '')
  const [sections, setSections] = useState<Section[]>(student?.sections ?? [defaultSection])
  const active = student?.active ?? true
  const [notes, setNotes] = useState(student?.notes ?? '')
  const [busy, setBusy] = useState(false)
  const dirty = !student || name !== student.name || clean(lastName) !== (student.last_name ?? '') || clean(firstName) !== (student.first_name ?? '') || phone !== (student.phone ?? '') || birth !== (student.birth_date ?? '') || gender !== (student.gender ?? '') || notes !== (student.notes ?? '') || active !== student.active || sections.join() !== student.sections.join()
  async function save() {
    if (!clean(lastName) || !clean(firstName)) { toast('Scrivi cognome e nome', true); return }
    setBusy(true)
    try {
      const s = await api.saveStudent({ ...(student ?? {}), name, last_name: clean(lastName), first_name: clean(firstName), phone: phone.replace(/[^0-9+]/g, '') || null, birth_date: birth || null, gender: gender || null, notes: notes.trim() || null, sections: SECTIONS.filter(x => sections.includes(x)), active })
      toast(student ? 'Dati salvati' : 'Corsista aggiunto'); onSaved(s)
    } catch (e) { toast('Errore: ' + (e as Error).message, true) } finally { setBusy(false) }
  }
  return (
    <section className="card p-4 space-y-4">
      <h2 className="text-lg font-bold">Dati personali</h2>
      <div className="grid sm:grid-cols-2 gap-3">
        <div><label className="label" htmlFor="slast">Cognome</label>
          <input id="slast" className="input" value={lastName} onChange={e => setLastName(e.target.value)} autoCapitalize="words" autoFocus={!student} /></div>
        <div><label className="label" htmlFor="sfirst">Nome</label>
          <input id="sfirst" className="input" value={firstName} onChange={e => setFirstName(e.target.value)} autoCapitalize="words" /></div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div><label className="label" htmlFor="sbirth">Data di nascita</label>
          <input id="sbirth" type="date" className="input" value={birth} onChange={e => setBirth(e.target.value)} />
          {birth && <p className="text-sm text-muted mt-1">{age(birth)} anni</p>}</div>
        <div><span className="label">Sesso</span>
          <Segmented value={gender} onChange={setGender} options={[{ value: 'F', label: 'F' }, { value: 'M', label: 'M' }]} /></div>
      </div>
      <div><label className="label" htmlFor="sphone">Telefono</label>
        <input id="sphone" className="input" type="tel" inputMode="tel" value={phone} onChange={e => setPhone(e.target.value)} /></div>
      <div>
        <span className="label">Sezioni</span>
        <div className="grid grid-cols-2 gap-2">
          {SECTIONS.map(s => (
            <label key={s} className={`flex items-center gap-3 rounded-xl border-2 px-3 min-h-[52px] font-semibold cursor-pointer ${sections.includes(s) ? 'border-brand bg-brand-soft' : 'border-black/10'}`}>
              <input type="checkbox" className="w-5 h-5 accent-[rgb(var(--brand))]" checked={sections.includes(s)} onChange={e => setSections(e.target.checked ? [...sections, s] : sections.filter(x => x !== s))} />
              {sectionLabel[s]}
            </label>
          ))}
        </div>
      </div>
      <div><label className="label" htmlFor="snotes">Note</label>
        <textarea id="snotes" className="input py-3 min-h-[80px]" value={notes} onChange={e => setNotes(e.target.value)} /></div>
      <button className="btn-primary w-full" onClick={save} disabled={busy || !dirty}>{student ? 'Salva modifiche' : 'Aggiungi corsista'}</button>
    </section>
  )
}

function SeasonForm({ studentId, season, current, certExpiry, onSaved, onCert }: { studentId: string; season: string; current?: Membership; certExpiry: string | null; onSaved: () => Promise<void>; onCert: (c: string | null) => Promise<void> }) {
  const [m, setM] = useState<Membership>(current ?? { student_id: studentId, season, quota_paid: false, quota_amount: 25, quota_method: 'contanti', quota_date: null, iscrizione: false, privacy: false })
  const [amount, setAmount] = useState(String(m.quota_amount ?? ''))
  const [cert, setCert] = useState(certExpiry ?? '')
  const [busy, setBusy] = useState(false)
  async function save() {
    setBusy(true)
    try {
      const a = parseAmount(amount)
      await api.saveMembership({ ...m, quota_amount: isNaN(a) ? null : a, quota_date: m.quota_paid ? (m.quota_date ?? todayISO()) : null })
      if ((cert || null) !== certExpiry) await onCert(cert || null)
      await onSaved(); toast('Dati stagione salvati')
    } catch (e) { toast('Errore: ' + (e as Error).message, true) } finally { setBusy(false) }
  }
  const cs = certStatus(cert || null)
  return (
    <section className="card p-4 space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-lg font-bold">Stagione {season}</h2>
        {m.quota_paid ? <span className="chip bg-emerald-600 text-white">TESSERATO</span> : <span className="chip bg-red-100 text-red-700 ring-1 ring-red-300">NON TESSERATO</span>}
      </div>
      <label className={`flex items-center gap-3 rounded-xl border-2 px-3 min-h-[56px] font-semibold cursor-pointer ${m.quota_paid ? 'border-emerald-500 bg-emerald-50' : 'border-black/10'}`}>
        <input type="checkbox" className="w-6 h-6" checked={m.quota_paid} onChange={e => setM({ ...m, quota_paid: e.target.checked })} />
        Quota associativa pagata (tessera)
      </label>
      {m.quota_paid && (
        <div className="grid grid-cols-2 gap-3">
          <div><label className="label" htmlFor="qamount">Quota associativa (€)</label>
            <input id="qamount" className="input" inputMode="decimal" value={amount} onChange={e => setAmount(e.target.value)} /></div>
          <div><label className="label" htmlFor="qdate">Data pagamento</label>
            <input id="qdate" type="date" className="input" value={m.quota_date ?? todayISO()} onChange={e => setM({ ...m, quota_date: e.target.value })} /></div>
          <div className="col-span-2"><span className="label">Pagata con</span><Segmented value={(m.quota_method ?? 'contanti') as Method} onChange={v => setM({ ...m, quota_method: v })} options={[{ value: 'contanti', label: 'Contanti' }, { value: 'carta', label: 'Carta / Bancomat' }]} /></div>
        </div>
      )}
      <div>
        <label className="label" htmlFor="cert">Certificato medico: scadenza</label>
        <input id="cert" type="date" className="input" value={cert} onChange={e => setCert(e.target.value)} />
        {cs === 'expired' && <p className="mt-2 p-3 rounded-xl bg-red-600 text-white font-bold">CERTIFICATO SCADUTO da {-daysUntil(cert)} giorni</p>}
        {cs === 'soon' && <p className="mt-2 p-3 rounded-xl bg-amber-400 text-amber-950 font-bold">Attenzione: il certificato scade tra {daysUntil(cert)} giorni</p>}
        {cs === 'ok' && <p className="mt-2 font-semibold text-emerald-700">Certificato valido</p>}
        {cs === 'missing' && <p className="mt-2 font-semibold text-amber-700">Data di scadenza non inserita</p>}
      </div>
      <button className="btn-primary w-full" onClick={save} disabled={busy}>Salva dati stagione</button>
    </section>
  )
}

function Payments({ packages, history, memberships }: { packages: Package[]; history: AttendanceWithTraining[]; memberships: Membership[] }) {
  const [all, setAll] = useState(false)
  type Row = { key: string; date: string; label: string; detail: string; amount: number; method: string | null }
  const rows: Row[] = [
    ...packages.map(p => ({ key: 'p' + p.id, date: p.purchased_on, label: `Pacchetto ${p.size} ingressi`, detail: sectionLabel[p.section], amount: Number(p.price), method: p.method })),
    ...history.filter(h => h.kind === 'singolo').map(h => ({ key: 'a' + h.id, date: h.training.date, label: 'Ingresso singolo', detail: `${sectionLabel[h.training.section]} · ${trainingTitle(h.training)}`, amount: Number(h.amount), method: h.method })),
    ...memberships.filter(m => m.quota_paid).map(m => ({ key: 'q' + m.season, date: m.quota_date ?? '', label: `Quota associativa ${m.season}`, detail: 'Tessera', amount: Number(m.quota_amount ?? 0), method: m.quota_method })),
  ].sort((a, b) => b.date.localeCompare(a.date))
  const total = rows.reduce((v, r) => v + r.amount, 0)
  return (
    <section className="card p-4">
      <div className="flex items-baseline justify-between gap-2 mb-2">
        <h2 className="text-lg font-bold">Storico pagamenti <span className="text-muted font-semibold">({rows.length})</span></h2>
        <span className="font-bold">{euro(total)}</span>
      </div>
      {rows.length === 0 ? <p className="text-muted">Nessun pagamento registrato.</p> : (
        <ul className="divide-y divide-black/5">
          {(all ? rows : rows.slice(0, 15)).map(r => (
            <li key={r.key} className="py-2 flex items-center gap-3">
              <div className="flex-1 min-w-0">
                <div className="font-semibold">{r.label}</div>
                <div className="text-sm text-muted">{r.date ? fmtDate(r.date) : 'data non indicata'} · {r.detail}</div>
              </div>
              <div className="text-right">
                <div className="font-bold">{euro(r.amount)}</div>
                <div className="text-sm text-muted">{r.method === 'carta' ? 'Carta/Bancomat' : r.method === 'contanti' ? 'Contanti' : ''}</div>
              </div>
            </li>
          ))}
        </ul>
      )}
      {!all && rows.length > 15 && <button className="btn-ghost w-full mt-2" onClick={() => setAll(true)}>Mostra tutto</button>}
    </section>
  )
}

function waLink(phone: string) {
  let n = phone.replace(/[^\d+]/g, '')
  if (n.startsWith('+')) n = n.slice(1)
  else if (n.startsWith('00')) n = n.slice(2)
  else if (!n.startsWith('39') || n.length <= 10) n = '39' + n
  return `https://wa.me/${n}`
}

function age(iso: string) {
  const b = new Date(iso + 'T12:00:00'), n = new Date()
  let a = n.getFullYear() - b.getFullYear()
  if (n.getMonth() < b.getMonth() || (n.getMonth() === b.getMonth() && n.getDate() < b.getDate())) a--
  return a
}
