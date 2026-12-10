import { useEffect, useState } from 'react'
import { ISave, ICheck, IAlert, IDownload } from './Icons'
import { Sheet } from './ui'
import { runBackup, loadGoogle, driveEnabled, DRIVE_FOLDER_URL, type Step } from '../lib/backup'

const STEPS: { key: Step; label: string }[] = [
  { key: 'login', label: 'Accesso a Google' },
  { key: 'dati', label: 'Preparo i file Excel e JSON' },
  { key: 'carico', label: 'Salvo nella cartella di Google Drive' },
]

export default function BackupButton() {
  const [open, setOpen] = useState(false)
  const [step, setStep] = useState<Step | null>(null)
  const [info, setInfo] = useState('')
  const [name, setName] = useState('')
  useEffect(() => { if (driveEnabled) loadGoogle().catch(() => {}) }, [])
  const busy = !!step && !['fatto', 'scaricato', 'errore'].includes(step)

  const start = () => {
    if (busy) return
    setOpen(true); setStep(null); setInfo(''); setName('')
    runBackup((s, i) => { setStep(s); if (i !== undefined) setInfo(i) })
      .then(r => setName(r.name))
      .catch(e => { setStep('errore'); setInfo((e as Error).message) })
  }
  const order = STEPS.filter(s => driveEnabled || s.key === 'dati').map(s => s.key)
  const idx = step ? order.indexOf(step) : -1
  const finished = step === 'fatto' || step === 'scaricato' || step === 'errore'

  return (
    <>
      <button onClick={start} disabled={busy} className="p-3 rounded-xl bg-black/5 disabled:opacity-50" aria-label="Backup" title="Fai un backup dei dati"><ISave /></button>
      <Sheet open={open} onClose={() => !busy && setOpen(false)} title="Backup dei dati">
        {!finished && (
          <ul className="space-y-3 mb-2">
            {order.map((k, i) => {
              const st = STEPS.find(s => s.key === k)!
              const state = idx > i ? 'done' : idx === i ? 'now' : 'todo'
              return (
                <li key={k} className={`flex items-center gap-3 font-semibold ${state === 'todo' ? 'text-muted' : ''}`}>
                  <span className="w-7 h-7 shrink-0 flex items-center justify-center">
                    {state === 'done' ? <ICheck className="text-green-600" /> : state === 'now' ? <span className="w-6 h-6 border-[3px] border-brand/30 border-t-brand rounded-full animate-spin" /> : <span className="w-3 h-3 rounded-full bg-black/15" />}
                  </span>
                  {st.label}
                </li>
              )
            })}
          </ul>
        )}
        {step === 'fatto' && (
          <div className="space-y-4">
            <div className="flex items-start gap-3 p-4 rounded-2xl bg-green-600/10 text-green-800 dark:text-green-300">
              <ICheck className="shrink-0 mt-0.5" width={28} height={28} />
              <div><p className="text-lg font-extrabold">Backup salvato su Google Drive</p><p className="font-semibold opacity-80">I backup precedenti restano nella cartella.</p></div>
            </div>
            <Files name={name} />
            <a href={DRIVE_FOLDER_URL} target="_blank" rel="noreferrer" className="btn-primary w-full">Apri la cartella dei backup</a>
          </div>
        )}
        {step === 'scaricato' && (
          <div className="space-y-4">
            <div className="flex items-start gap-3 p-4 rounded-2xl warn-tile border-2">
              <IDownload className="shrink-0 mt-0.5" width={28} height={28} />
              <div><p className="text-lg font-extrabold">File scaricati su questo dispositivo</p>
                <p className="font-semibold opacity-90">{info ? `Non sono riuscito a salvarli su Google Drive (${info}). ` : ''}Trovi i file nella cartella Download: puoi trascinarli tu nella cartella dei backup.</p></div>
            </div>
            <Files name={name} />
            {driveEnabled && <button className="btn-primary w-full" onClick={start}>Riprova con Google Drive</button>}
          </div>
        )}
        {step === 'errore' && (
          <div className="space-y-4">
            <div className="flex items-start gap-3 p-4 rounded-2xl bg-red-600/10 text-red-700 dark:text-red-300">
              <IAlert className="shrink-0 mt-0.5" width={28} height={28} />
              <div><p className="text-lg font-extrabold">Backup non riuscito</p><p className="font-semibold">{info}</p></div>
            </div>
            <button className="btn-primary w-full" onClick={start}>Riprova</button>
          </div>
        )}
      </Sheet>
    </>
  )
}

function Files({ name }: { name: string }) {
  if (!name) return null
  return (
    <ul className="rounded-2xl bg-black/5 divide-y divide-black/5 text-[15px]">
      <li className="p-3"><span className="font-bold break-all">{name}.xlsx</span><span className="block text-muted text-sm font-semibold">Excel da consultare: corsisti, tessere, pacchetti, allenamenti, presenze</span></li>
      <li className="p-3"><span className="font-bold break-all">{name}.json</span><span className="block text-muted text-sm font-semibold">Copia completa per ripristinare i dati se qualcosa va storto</span></li>
    </ul>
  )
}
