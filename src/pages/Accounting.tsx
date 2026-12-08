import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../lib'
import type { Tx } from '../lib/types'
import { addDays, euro, fmtDate, fmtDay, monthRange, todayISO, currentSeason } from '../lib/format'
import { GROUPS, groupOf, methodText, totals, type Totals } from '../lib/accounting'
import { exportExcel, exportPdf } from '../lib/export'
import { Segmented, Spinner, toast } from '../components/ui'
import { IBack, IRight, IDownload } from '../components/Icons'
import { useStore } from '../lib/store'

type Mode = 'giorno' | 'periodo'
const colors: Record<string, string> = { bg: 'bg-[rgb(79_125_140)]', folk: 'bg-[rgb(112_142_104)]', quota: 'bg-[rgb(176_141_87)]' }

export default function Accounting() {
  const { seasonStart } = useStore()
  const t0 = todayISO()
  const [mode, setMode] = useState<Mode>('giorno')
  const [day, setDay] = useState(t0)
  const [from, setFrom] = useState(monthRange(t0.slice(0, 7)).from)
  const [to, setTo] = useState(t0)
  const [list, setList] = useState<Tx[] | null>(null)
  const [busy, setBusy] = useState<'' | 'pdf' | 'xlsx'>('')
  const f = mode === 'giorno' ? day : from
  const t = mode === 'giorno' ? day : to
  const valid = !!f && !!t && f <= t

  useEffect(() => {
    if (!valid) return
    setList(null)
    api.transactionsInRange(f, t).then(setList).catch(e => { toast('Errore: ' + e.message, true); setList([]) })
  }, [f, t, valid])

  const byGroup = useMemo(() => GROUPS.map(g => ({ ...g, rows: (list ?? []).filter(x => groupOf(x) === g.key) })), [list])
  const tot = totals(list ?? [])
  const quick = (a: string, b: string) => { setMode('periodo'); setFrom(a); setTo(b) }
  const prevMonth = (() => { const d = new Date(t0 + 'T12:00:00'); d.setDate(1); d.setMonth(d.getMonth() - 1); return monthRange(d.toISOString().slice(0, 7)) })()
  const seasonFrom = seasonStart ?? `${currentSeason().slice(0, 4)}-09-01`

  async function doExport(kind: 'pdf' | 'xlsx') {
    if (!list) return
    setBusy(kind)
    try { kind === 'pdf' ? await exportPdf(list, f, t) : await exportExcel(list, f, t) }
    catch (e) { toast('Errore: ' + (e as Error).message, true) } finally { setBusy('') }
  }

  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-30 bg-surface/95 backdrop-blur border-b border-black/5">
        <div className="max-w-5xl mx-auto px-4 py-3 flex items-center gap-2">
          <Link to="/" className="p-2 -ml-2 rounded-xl hover:bg-black/5" aria-label="Indietro"><IBack /></Link>
          <h1 className="text-2xl font-extrabold">Contabilità</h1>
        </div>
      </header>
      <main className="max-w-5xl mx-auto px-4 py-4 space-y-4 pb-16">
        <section className="card p-4 space-y-3">
          <Segmented value={mode} onChange={setMode} options={[{ value: 'giorno', label: 'Un giorno' }, { value: 'periodo', label: 'Periodo' }]} />
          {mode === 'giorno' ? (
            <div className="flex items-center gap-2">
              <button className="btn-ghost px-3" onClick={() => setDay(addDays(day, -1))} aria-label="Giorno precedente"><IBack /></button>
              <input type="date" className="input text-center font-semibold" value={day} onChange={e => setDay(e.target.value)} aria-label="Giorno" />
              <button className="btn-ghost px-3" onClick={() => setDay(addDays(day, 1))} aria-label="Giorno successivo"><IRight /></button>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              <div><label className="label" htmlFor="afrom">Dal</label><input id="afrom" type="date" className="input" value={from} onChange={e => setFrom(e.target.value)} /></div>
              <div><label className="label" htmlFor="ato">Al</label><input id="ato" type="date" className="input" value={to} onChange={e => setTo(e.target.value)} /></div>
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            <button className="chip bg-black/5 py-2" onClick={() => { setMode('giorno'); setDay(t0) }}>Oggi</button>
            <button className="chip bg-black/5 py-2" onClick={() => quick(monthRange(t0.slice(0, 7)).from, t0)}>Questo mese</button>
            <button className="chip bg-black/5 py-2" onClick={() => quick(prevMonth.from, prevMonth.to)}>Mese scorso</button>
            <button className="chip bg-black/5 py-2" onClick={() => quick(seasonFrom, t0)}>Stagione</button>
          </div>
          {!valid && <p className="text-red-600 font-semibold">La data di inizio deve venire prima di quella di fine.</p>}
          {valid && <p className="text-muted font-semibold">{f === t ? fmtDay(f) : `Dal ${fmtDate(f)} al ${fmtDate(t)}`}</p>}
        </section>

        {valid && list === null && <Spinner />}
        {valid && list && (<>
          <div className="grid sm:grid-cols-3 gap-3">
            {byGroup.map(g => <Box key={g.key} title={g.label} t={totals(g.rows)} color={colors[g.key]} />)}
          </div>
          <section className="card p-4 bg-ink text-white border-0">
            <div className="flex justify-between items-baseline"><h2 className="text-lg font-bold">Totale generale</h2><span className="text-sm opacity-80">{tot.n} movimenti</span></div>
            <div className="grid grid-cols-3 gap-2 mt-3 text-center">
              <div><div className="text-sm opacity-80">Contanti</div><div className="text-xl font-extrabold">{euro(tot.contanti)}</div></div>
              <div><div className="text-sm opacity-80">Carta</div><div className="text-xl font-extrabold">{euro(tot.carta)}</div></div>
              <div><div className="text-sm opacity-80">Totale</div><div className="text-2xl font-extrabold">{euro(tot.totale)}</div></div>
            </div>
          </section>
          <div className="grid grid-cols-2 gap-3">
            <button className="btn-primary" disabled={!!busy} onClick={() => doExport('pdf')}><IDownload width={20} /> {busy === 'pdf' ? 'Creo…' : 'Scarica PDF'}</button>
            <button className="btn bg-emerald-600 text-white hover:bg-emerald-700" disabled={!!busy} onClick={() => doExport('xlsx')}><IDownload width={20} /> {busy === 'xlsx' ? 'Creo…' : 'Scarica Excel'}</button>
          </div>
          {byGroup.map(g => {
            const gt = totals(g.rows)
            return (
              <section key={g.key} className="card overflow-hidden">
                <div className={`${colors[g.key]} text-white px-4 py-3 flex justify-between items-center`}><h2 className="font-bold text-lg">{g.label}</h2><span className="font-extrabold">{euro(gt.totale)}</span></div>
                {g.rows.length === 0 ? <p className="p-4 text-muted">Nessun movimento.</p> : (
                  <ul className="divide-y divide-black/5 px-4">
                    {g.rows.map(r => (
                      <li key={r.id} className="py-3 flex items-center gap-3">
                        <div className="flex-1 min-w-0">
                          <div className="font-semibold truncate">{r.student_name}</div>
                          <div className="text-sm text-muted">{fmtDate(r.date, { day: 'numeric', month: 'short' })} · {r.detail}</div>
                        </div>
                        <div className="text-right">
                          <div className="font-bold">{euro(r.amount)}</div>
                          <div className={`text-xs font-bold ${r.method === 'carta' ? 'text-sky-700' : 'text-emerald-700'}`}>{methodText(r.method)}</div>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
                <div className="bg-black/[.03] px-4 py-2 text-sm font-semibold flex flex-wrap justify-end gap-x-4">
                  <span>Contanti {euro(gt.contanti)}</span><span>Carta {euro(gt.carta)}</span><span>Totale {euro(gt.totale)}</span>
                </div>
              </section>
            )
          })}
        </>)}
      </main>
    </div>
  )
}

function Box({ title, t, color }: { title: string; t: Totals; color: string }) {
  return (
    <div className="card overflow-hidden">
      <div className={`${color} text-white px-4 py-2 font-bold`}>{title}</div>
      <div className="p-4 space-y-1">
        <div className="flex justify-between"><span className="text-muted">Contanti</span><b>{euro(t.contanti)}</b></div>
        <div className="flex justify-between"><span className="text-muted">Carta/Bancomat</span><b>{euro(t.carta)}</b></div>
        <div className="flex justify-between border-t pt-1 mt-1"><span className="font-bold">Totale</span><b className="text-lg">{euro(t.totale)}</b></div>
      </div>
    </div>
  )
}
