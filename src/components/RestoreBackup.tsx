import { useRef, useState } from 'react'
import { supabase } from '../lib/supabase'
import { api } from '../lib'
import { useStore } from '../lib/store'
import { readBackupFile, safetyCopy, DRIVE_FOLDER_URL, type ParsedBackup } from '../lib/backup'
import type { BackupData } from '../lib/backup'
import { Sheet, toast } from './ui'
import { ICheck } from './Icons'

const ROWS: { key: keyof BackupData; label: string }[] = [
  { key: 'students', label: 'Corsisti' },
  { key: 'memberships', label: 'Tessere' },
  { key: 'packages', label: 'Pacchetti' },
  { key: 'trainings', label: 'Allenamenti' },
  { key: 'attendances', label: 'Presenze' },
]

export default function RestoreBackup() {
  const { refresh } = useStore()
  const input = useRef<HTMLInputElement>(null)
  const [bk, setBk] = useState<ParsedBackup | null>(null)
  const [now, setNow] = useState<BackupData | null>(null)
  const [pw, setPw] = useState('')
  const [err, setErr] = useState('')
  const [work, setWork] = useState('')
  const [done, setDone] = useState(false)

  const close = () => { if (work) return; setBk(null); setNow(null); setPw(''); setErr(''); setDone(false) }
  async function pick(f?: File) {
    if (!f) return
    try { const b = await readBackupFile(f); setBk(b); setNow(await api.dumpAll()) }
    catch (e) { toast('Errore: ' + (e as Error).message, true) }
    finally { if (input.current) input.current.value = '' }
  }
  async function restore() {
    if (!bk) return
    setErr('')
    setWork('Verifico la password…')
    try {
      if (supabase) {
        const { data } = await supabase.auth.getUser()
        const { error } = await supabase.auth.signInWithPassword({ email: data.user?.email ?? '', password: pw })
        if (error) { setErr('Password non corretta'); return }
      }
      setWork('Salvo una copia dei dati di adesso…')
      await safetyCopy()
      await api.restoreAll(bk.data, m => setWork(`Ripristino: ${m}…`))
      await refresh()
      setDone(true)
    } catch (e) {
      setErr('Ripristino interrotto: ' + (e as Error).message + '. Nessun dato è stato cancellato: puoi riprovare.')
    } finally { setWork('') }
  }
  const when = bk?.createdAt ? new Date(bk.createdAt).toLocaleString('it-IT', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : ''

  return (
    <section className="card p-4 space-y-3">
      <h2 className="text-lg font-bold">Ripristina da backup</h2>
      <p className="text-muted">Se qualcosa va storto, puoi riportare l'app com'era al momento di un backup. Scarica dalla <a className="text-brand font-semibold underline" href={DRIVE_FOLDER_URL} target="_blank" rel="noreferrer">cartella dei backup</a> il file <b>.json</b> che ti serve e sceglilo qui.</p>
      <input ref={input} type="file" accept=".json,application/json" className="hidden" onChange={e => pick(e.target.files?.[0])} />
      <button className="btn-ghost w-full" onClick={() => input.current?.click()}>Scegli il file di backup (.json)</button>
      <Sheet open={!!bk} onClose={close} title={done ? 'Ripristino completato' : 'Ripristinare questo backup?'}>
        {done ? (
          <div className="space-y-4">
            <div className="flex items-start gap-3 p-4 rounded-2xl bg-green-600/10 text-green-800 dark:text-green-300">
              <ICheck className="shrink-0 mt-0.5" width={28} height={28} />
              <p className="font-semibold">I dati ora sono quelli del backup del {when}. Una copia dei dati di prima è stata scaricata sul dispositivo.</p>
            </div>
            <button className="btn-primary w-full" onClick={close}>Chiudi</button>
          </div>
        ) : (
          <div className="space-y-4">
            <p className="font-semibold first-letter:uppercase">Backup del {when || 'data sconosciuta'}</p>
            <table className="w-full text-[15px]">
              <thead><tr className="text-muted text-sm"><th className="text-left font-semibold py-1">&nbsp;</th><th className="text-right font-semibold">Adesso</th><th className="text-right font-semibold">Nel backup</th></tr></thead>
              <tbody>
                {ROWS.map(r => (
                  <tr key={r.key} className="border-t border-black/5">
                    <td className="py-1.5 font-semibold">{r.label}</td>
                    <td className="text-right">{now ? now[r.key].length : '…'}</td>
                    <td className="text-right font-bold">{bk?.data[r.key].length}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="p-3 rounded-xl bg-red-50 text-red-800 font-semibold">Tutti i dati attuali verranno sostituiti con quelli del backup: quello che hai inserito dopo il backup andrà perso. Prima di iniziare scarico sul dispositivo una copia dei dati di adesso.</p>
            <div>
              <label className="label" htmlFor="restorepw">Per confermare, scrivi la password con cui accedi all'app</label>
              <input id="restorepw" type="password" autoComplete="current-password" className="input" value={pw} onChange={e => { setPw(e.target.value); setErr('') }} />
              {err && <p className="mt-2 text-red-600 font-semibold">{err}</p>}
            </div>
            {work && <p className="flex items-center gap-2 font-semibold"><span className="w-5 h-5 border-[3px] border-brand/30 border-t-brand rounded-full animate-spin" />{work}</p>}
            <div className="grid grid-cols-2 gap-3">
              <button className="btn-ghost" disabled={!!work} onClick={close}>Annulla</button>
              <button className="btn-danger" disabled={(!pw && !!supabase) || !!work || !now} onClick={restore}>Ripristina</button>
            </div>
          </div>
        )}
      </Sheet>
    </section>
  )
}
