import { useEffect, useState } from 'react'
import { supabase, isDemo } from '../lib/supabase'
import { toast } from '../components/ui'
import { useStore } from '../lib/store'
import { api } from '../lib'
import { Confirm, Segmented, Sheet } from '../components/ui'
import RestoreBackup from '../components/RestoreBackup'
import { getTheme, setTheme, type Theme } from '../lib/theme'
import { fmtDate, nextSeasonLabel, todayISO } from '../lib/format'

export default function Settings() {
  const { season, seasonStart, upcoming, refresh, memberships } = useStore()
  const [newDate, setNewDate] = useState('')
  const [ask, setAsk] = useState(false)
  const [cancel, setCancel] = useState(false)
  const [checkPw, setCheckPw] = useState('')
  const [pwErr, setPwErr] = useState('')
  const [checking, setChecking] = useState(false)
  async function confirmReset() {
    setChecking(true)
    try {
      if (supabase) {
        const { error } = await supabase.auth.signInWithPassword({ email, password: checkPw })
        if (error) { setPwErr('Password non corretta'); return }
      }
      setAsk(false); setCheckPw('')
      await startSeason()
    } finally { setChecking(false) }
  }
  const next = nextSeasonLabel(upcoming?.label ?? season)
  const nTess = [...memberships.values()].filter(m => m.quota_paid).length
  async function startSeason() {
    try { await api.addSeason({ label: next, start_date: newDate }); await refresh(); setNewDate(''); toast(newDate <= todayISO() ? `Stagione ${next} iniziata: tessere azzerate` : `Stagione ${next} programmata dal ${fmtDate(newDate)}`) }
    catch (e) { toast('Errore: ' + (e as Error).message, true) }
  }
  const [theme, setThemeState] = useState<Theme>(getTheme())
  const [email, setEmail] = useState('')
  const [pw, setPw] = useState('')
  const [pw2, setPw2] = useState('')
  useEffect(() => { supabase?.auth.getUser().then(({ data }) => setEmail(data.user?.email ?? '')) }, [])
  async function change() {
    if (pw.length < 8) { toast('La password deve avere almeno 8 caratteri', true); return }
    if (pw !== pw2) { toast('Le due password non coincidono', true); return }
    const { error } = await supabase!.auth.updateUser({ password: pw })
    if (error) toast('Errore: ' + error.message, true); else { toast('Password cambiata'); setPw(''); setPw2('') }
  }
  return (
    <div className="space-y-5 max-w-lg">
      <h1 className="text-2xl font-extrabold">Account</h1>
      <section className="card p-4 space-y-1">
        <p className="text-muted text-sm font-semibold">Accesso come</p>
        <p className="font-bold text-lg break-all">{isDemo ? 'Modalità prova' : email}</p>
      </section>
      <section className="card p-4 space-y-3">
        <h2 className="text-lg font-bold">Aspetto</h2>
        <Segmented value={theme} onChange={(t: Theme) => { setThemeState(t); setTheme(t) }} options={[{ value: 'light', label: 'Chiaro' }, { value: 'dark', label: 'Scuro' }, { value: 'auto', label: 'Automatico' }]} />
        <p className="text-sm text-muted">"Automatico" segue l'impostazione del telefono o del tablet.</p>
      </section>
      <section className="card p-4 space-y-3">
        <h2 className="text-lg font-bold">Stagione sportiva</h2>
        <p>Stagione in corso: <b>{season}</b>{seasonStart && <> (dal {fmtDate(seasonStart)})</>} · {nTess} tesserati</p>
        {upcoming ? (
          <div className="rounded-xl bg-amber-50 p-3 space-y-2">
            <p className="font-semibold text-amber-900">La stagione {upcoming.label} inizierà il {fmtDate(upcoming.start_date)}: da quel giorno tutte le tessere risulteranno da rinnovare.</p>
            <button className="btn-ghost w-full" onClick={() => setCancel(true)}>Annulla questa programmazione</button>
          </div>
        ) : (
          <>
            <p className="rounded-xl bg-black/5 p-3 font-semibold">Nessun azzeramento delle tessere in programma.</p>
            <p className="text-muted">Quando la stagione è finita, scegli la data di inizio della nuova: da quel giorno tutti risulteranno <b>non tesserati</b> e andrà rispuntata la quota associativa. Lo storico delle quote pagate resta salvato.</p>
            <div><label className="label" htmlFor="sdate">Inizio stagione {next}</label>
              <input id="sdate" type="date" className="input" min={seasonStart ?? undefined} value={newDate} onChange={e => setNewDate(e.target.value)} />
              {!newDate && <p className="text-sm text-muted mt-1">Scegli la data: finché non premi "Azzera le tessere" e confermi, non cambia nulla.</p>}</div>
            <button className="btn-danger w-full" disabled={!newDate || (!!seasonStart && newDate <= seasonStart)} onClick={() => setAsk(true)}>Azzera le tessere</button>
          </>
        )}
      </section>
      <Sheet open={ask} onClose={() => { setAsk(false); setCheckPw(''); setPwErr('') }} title={`Iniziare la stagione ${next}?`}>
        <div className="space-y-4">
          <p className="p-3 rounded-xl bg-red-50 text-red-800 font-semibold">Dal {newDate ? fmtDate(newDate) : ''} tutte le {nTess} tessere attuali verranno azzerate e i corsisti non potranno entrare agli allenamenti finché non pagano di nuovo la quota. Pacchetti, presenze e storico restano invariati.</p>
          <div>
            <label className="label" htmlFor="checkpw">Per confermare, scrivi la password con cui accedi all'app</label>
            <input id="checkpw" type="password" autoComplete="current-password" className="input" value={checkPw} onChange={e => { setCheckPw(e.target.value); setPwErr('') }} />
            {pwErr && <p className="mt-2 text-red-600 font-semibold">{pwErr}</p>}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <button className="btn-ghost" onClick={() => { setAsk(false); setCheckPw(''); setPwErr('') }}>Annulla</button>
            <button className="btn-danger" disabled={!checkPw || checking} onClick={confirmReset}>{checking ? 'Verifico…' : 'Azzera le tessere'}</button>
          </div>
        </div>
      </Sheet>
      <Confirm open={cancel} onClose={() => setCancel(false)} title="Annullare la nuova stagione?" confirmLabel="Annulla programmazione"
        text="La stagione in corso continua e le tessere restano valide."
        onConfirm={async () => { await api.deleteSeason(upcoming!.label); await refresh(); toast('Programmazione annullata') }} />
      <RestoreBackup />
      {!isDemo && (
        <section className="card p-4 space-y-3">
          <h2 className="text-lg font-bold">Cambia password</h2>
          <input className="input" type="password" autoComplete="new-password" placeholder="Nuova password" value={pw} onChange={e => setPw(e.target.value)} aria-label="Nuova password" />
          <input className="input" type="password" autoComplete="new-password" placeholder="Ripeti la nuova password" value={pw2} onChange={e => setPw2(e.target.value)} aria-label="Ripeti password" />
          <button className="btn-primary w-full" onClick={change}>Salva nuova password</button>
        </section>
      )}
      {!isDemo && <button className="btn-ghost w-full text-red-600" onClick={() => supabase!.auth.signOut()}>Esci</button>}
    </div>
  )
}
