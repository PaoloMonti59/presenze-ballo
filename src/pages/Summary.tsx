import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../lib'
import { useSection } from '../components/Layout'
import type { Membership, PackageWithStudent, TrainingWithAtt } from '../lib/types'
import { euro, fmtDate, monthLabel, monthRange, sectionLabel, trainingTitle, todayISO } from '../lib/format'
import { Spinner } from '../components/ui'
import { IBack, IRight, IDownload } from '../components/Icons'
import { downloadCsv } from '../lib/csv'

function shift(ym: string, n: number) { const [y, m] = ym.split('-').map(Number); const d = new Date(y, m - 1 + n, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}` }

export default function Summary() {
  const section = useSection()
  const [ym, setYm] = useState(todayISO().slice(0, 7))
  const [data, setData] = useState<{ t: TrainingWithAtt[]; p: PackageWithStudent[]; q: (Membership & { student_name: string })[] } | null>(null)
  useEffect(() => {
    setData(null)
    const { from, to } = monthRange(ym)
    Promise.all([api.trainingsWithAttendances(section, from, to), api.packagesInRange(section, from, to), api.membershipsPaidInRange(from, to)]).then(([t, p, q]) => setData({ t, p, q }))
  }, [section, ym])

  const s = useMemo(() => {
    if (!data) return null
    const rows = data.t.map(t => {
      const a = t.attendances
      const sum = (m: string) => a.filter(x => x.kind === 'singolo' && x.method === m).reduce((v, x) => v + Number(x.amount), 0)
      return { t, n: a.length, pk: a.filter(x => x.kind === 'pacchetto').length, sg: a.filter(x => x.kind === 'singolo').length, carta: sum('carta'), contanti: sum('contanti') }
    })
    const tot = (f: (r: typeof rows[0]) => number, slot?: string) => rows.filter(r => !slot || r.t.slot === slot).reduce((v, r) => v + f(r), 0)
    const pkSum = (m: string) => data.p.filter(p => p.method === m).reduce((v, p) => v + Number(p.price), 0)
    const qSum = (m: string) => data.q.filter(p => (p.quota_method ?? 'contanti') === m).reduce((v, p) => v + Number(p.quota_amount ?? 0), 0)
    const r = {
      rows, mattina: tot(r => r.n, 'mattina'), pomeriggio: tot(r => r.n, 'pomeriggio'), sera: tot(r => r.n, 'sera'), presenze: tot(r => r.n),
      pk: tot(r => r.pk), sg: tot(r => r.sg), sgCarta: tot(r => r.carta), sgContanti: tot(r => r.contanti),
      pkCarta: pkSum('carta'), pkContanti: pkSum('contanti'), qCarta: qSum('carta'), qContanti: qSum('contanti'),
    }
    return { ...r, carta: r.sgCarta + r.pkCarta, contanti: r.sgContanti + r.pkContanti }
  }, [data])

  function exportCsv() {
    if (!s || !data) return
    const rows: (string | number | null)[][] = [[`Riepilogo ${sectionLabel[section]} - ${monthLabel(ym)}`], [],
      ['Data', 'Fascia', 'Presenti', 'Da pacchetto', 'Singoli', 'Singoli carta €', 'Singoli contanti €'],
      ...s.rows.map(r => [r.t.date, trainingTitle(r.t), r.n, r.pk, r.sg, r.carta, r.contanti]),
      ['TOTALE', '', s.presenze, s.pk, s.sg, s.sgCarta, s.sgContanti], [],
      ['Pacchetti venduti'], ['Data', 'Corsista', 'Ingressi', 'Prezzo €', 'Pagamento'],
      ...data.p.map(p => [p.purchased_on, p.student_name, p.size, Number(p.price), p.method]), [],
      ['Incassi', 'Carta €', 'Contanti €', 'Totale €'],
      ['Ingressi singoli', s.sgCarta, s.sgContanti, s.sgCarta + s.sgContanti],
      ['Pacchetti', s.pkCarta, s.pkContanti, s.pkCarta + s.pkContanti],
      ['TOTALE', s.carta, s.contanti, s.carta + s.contanti], [],
      ['Quote associative del mese (tutte le sezioni)', s.qCarta, s.qContanti, s.qCarta + s.qContanti],
    ]
    downloadCsv(`riepilogo-${section}-${ym}.csv`, rows)
  }

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-extrabold">Riepilogo</h1>
      <div className="card flex items-center justify-between p-2">
        <button className="p-3 rounded-xl hover:bg-black/5" onClick={() => setYm(shift(ym, -1))} aria-label="Mese precedente"><IBack /></button>
        <div className="text-lg font-bold">{monthLabel(ym)}</div>
        <button className="p-3 rounded-xl hover:bg-black/5" onClick={() => setYm(shift(ym, 1))} aria-label="Mese successivo"><IRight /></button>
      </div>
      {!s ? <Spinner /> : (
        <>
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
            <Box label="Presenze totali" value={String(s.presenze)} strong />
            {section === 'bg' && <Box label="Mattina" value={String(s.mattina)} />}
            {s.pomeriggio > 0 && <Box label="Pomeriggio" value={String(s.pomeriggio)} />}
            <Box label="Sera" value={String(s.sera)} />
            <Box label="Da pacchetto" value={String(s.pk)} />
            <Box label="Ingressi singoli" value={String(s.sg)} />
          </div>

          <section className="card p-4">
            <h2 className="text-lg font-bold mb-3">Incassi {sectionLabel[section]}</h2>
            <div className="grid grid-cols-[1fr_auto_auto] gap-x-4 gap-y-2 items-center">
              <span className="text-sm font-semibold text-muted"></span><span className="text-sm font-semibold text-muted text-right">Carta</span><span className="text-sm font-semibold text-muted text-right">Contanti</span>
              <span>Ingressi singoli</span><span className="text-right font-semibold">{euro(s.sgCarta)}</span><span className="text-right font-semibold">{euro(s.sgContanti)}</span>
              <span>Pacchetti ({data!.p.length})</span><span className="text-right font-semibold">{euro(s.pkCarta)}</span><span className="text-right font-semibold">{euro(s.pkContanti)}</span>
              <span className="font-bold border-t pt-2">Totale</span><span className="text-right font-bold border-t pt-2">{euro(s.carta)}</span><span className="text-right font-bold border-t pt-2">{euro(s.contanti)}</span>
            </div>
            <div className="mt-3 rounded-xl bg-brand text-white p-3 flex justify-between items-center"><span className="font-semibold">Totale incassato</span><span className="text-2xl font-extrabold">{euro(s.carta + s.contanti)}</span></div>
            {(s.qCarta + s.qContanti) > 0 && <p className="text-sm text-muted mt-3">Quote associative incassate nel mese (tutte le sezioni): {euro(s.qCarta + s.qContanti)} ({euro(s.qCarta)} carta, {euro(s.qContanti)} contanti)</p>}
          </section>

          <section className="card p-4">
            <h2 className="text-lg font-bold mb-2">Allenamenti del mese</h2>
            {s.rows.length === 0 ? <p className="text-muted">Nessun allenamento in questo mese.</p> : (
              <ul className="divide-y divide-black/5">
                {s.rows.map(r => (
                  <li key={r.t.id}>
                    <Link to={`/${section}/allenamenti/${r.t.id}`} className="py-3 flex items-center gap-3">
                      <div className="flex-1 min-w-0">
                        <div className="font-semibold">{fmtDate(r.t.date, { weekday: 'short', day: 'numeric', month: 'short' })} · {trainingTitle(r.t)}</div>
                        <div className="text-sm text-muted">{r.pk} pacchetto · {r.sg} singoli{r.carta + r.contanti > 0 ? ` · ${euro(r.carta + r.contanti)}` : ''}</div>
                      </div>
                      <span className="chip bg-brand-soft text-brand">{r.n}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {data!.p.length > 0 && (
            <section className="card p-4">
              <h2 className="text-lg font-bold mb-2">Pacchetti venduti</h2>
              <ul className="divide-y divide-black/5">
                {data!.p.map(p => (
                  <li key={p.id} className="py-2 flex justify-between gap-3">
                    <span><span className="font-semibold">{p.student_name}</span> <span className="text-muted">· {p.size} ingr. · {fmtDate(p.purchased_on, { day: 'numeric', month: 'short' })}</span></span>
                    <span className="font-semibold whitespace-nowrap">{euro(Number(p.price))} <span className="text-muted font-normal text-sm">{p.method}</span></span>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <button className="btn-ghost w-full" onClick={exportCsv}><IDownload width={20} /> Scarica riepilogo (Excel)</button>
        </>
      )}
    </div>
  )
}

function Box({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return <div className={`card p-3 min-w-0 ${strong ? 'bg-brand text-white border-0' : ''}`}><div className="text-2xl font-extrabold">{value}</div><div className={`text-xs sm:text-sm font-semibold leading-tight ${strong ? 'opacity-90' : 'text-muted'}`}>{label}</div></div>
}
