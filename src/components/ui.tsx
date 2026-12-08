import { useEffect, type ReactNode } from 'react'
import { IX, IAlert } from './Icons'
import { useStore } from '../lib/store'
import type { Section, Student } from '../lib/types'
import { certStatus, daysUntil } from '../lib/format'

export function BalanceBadge({ studentId, section, size = 'md' }: { studentId: string; section: Section; size?: 'md' | 'lg' }) {
  const { remaining, hasPackages } = useStore()
  const r = remaining(studentId, section)
  const cls = size === 'lg' ? 'text-base px-4 py-1.5' : ''
  if (!hasPackages(studentId, section)) return <span className={`chip bg-red-100 text-red-700 ring-1 ring-red-300 ${cls}`}>NESSUN PACCHETTO</span>
  if (r <= 0) return <span className={`chip bg-red-600 text-white ${cls}`}>ESAURITO{r < 0 ? ` (${r})` : ''}</span>
  if (r <= 2) return <span className={`chip bg-amber-400 text-amber-950 ${cls}`}>{r} {r === 1 ? 'ingresso' : 'ingressi'}</span>
  return <span className={`chip bg-emerald-100 text-emerald-800 ring-1 ring-emerald-300 ${cls}`}>{r} ingressi</span>
}

export function MedCross({ color, size = 20 }: { color: string; size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden className="shrink-0"><path d="M9 2h6v7h7v6h-7v7H9v-7H2V9h7z" fill={color} /></svg>
}

export function WarningIcon({ student }: { student: Student }) {
  const { memberships } = useStore()
  const c = certStatus(student.cert_expiry)
  const other: string[] = []
  if (c === 'missing') other.push('Certificato mancante')
  if (!memberships.get(student.id)?.quota_paid) other.push('Non tesserato')
  return (
    <span className="inline-flex items-center gap-1.5 shrink-0">
      {c === 'expired' && <span title="Certificato medico scaduto" aria-label="Certificato medico scaduto" className="inline-flex"><MedCross color="#dc2626" /></span>}
      {c === 'soon' && <span title="Certificato medico in scadenza" aria-label={`Certificato in scadenza tra ${daysUntil(student.cert_expiry!)} giorni`} className="inline-flex items-center gap-0.5 text-[13px] font-bold text-amber-600 whitespace-nowrap"><MedCross color="#f59e0b" />{daysUntil(student.cert_expiry!)} gg</span>}
      {other.length > 0 && <span title={other.join(' · ')} aria-label={other.join(' · ')} className="text-amber-600 inline-flex"><IAlert width={18} height={18} /></span>}
    </span>
  )
}

export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  useEffect(() => {
    if (!open) return
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', k)
    document.body.style.overflow = 'hidden'
    return () => { window.removeEventListener('keydown', k); document.body.style.overflow = '' }
  }, [open, onClose])
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center" role="dialog" aria-modal="true" aria-label={title}>
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div className="relative w-full sm:max-w-lg bg-surface rounded-t-3xl sm:rounded-3xl max-h-[92dvh] overflow-y-auto safe-bottom shadow-xl">
        <div className="sticky top-0 bg-surface flex items-center justify-between px-5 pt-4 pb-2 z-10">
          <h2 className="text-xl font-bold">{title}</h2>
          <button className="p-2 -mr-2 rounded-full hover:bg-black/5" onClick={onClose} aria-label="Chiudi"><IX /></button>
        </div>
        <div className="px-5 pb-6">{children}</div>
      </div>
    </div>
  )
}

export function Confirm({ open, title, text, confirmLabel = 'Elimina', onConfirm, onClose }: { open: boolean; title: string; text: string; confirmLabel?: string; onConfirm: () => void; onClose: () => void }) {
  return (
    <Sheet open={open} onClose={onClose} title={title}>
      <p className="text-muted mb-5">{text}</p>
      <div className="grid grid-cols-2 gap-3">
        <button className="btn-ghost" onClick={onClose}>Annulla</button>
        <button className="btn-danger" onClick={() => { onConfirm(); onClose() }}>{confirmLabel}</button>
      </div>
    </Sheet>
  )
}

export function Segmented<T extends string>({ value, onChange, options }: { value: T | ''; onChange: (v: T) => void; options: { value: T; label: ReactNode }[] }) {
  return (
    <div className="grid gap-1 p-1 bg-black/5 rounded-xl" style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0,1fr))` }}>
      {options.map(o => (
        <button key={o.value} type="button" onClick={() => onChange(o.value)}
          className={`min-h-[44px] rounded-lg font-semibold transition ${value === o.value ? 'bg-white shadow text-ink' : 'text-muted'}`}>{o.label}</button>
      ))}
    </div>
  )
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="text-center text-muted py-12 px-4">{children}</div>
}

export function Spinner() {
  return <div className="flex justify-center py-16"><div className="w-8 h-8 border-4 border-brand/30 border-t-brand rounded-full animate-spin" /></div>
}

let toastFn: ((m: string, err?: boolean) => void) | null = null
export function toast(m: string, err = false) { toastFn?.(m, err) }
import { useState } from 'react'
export function Toaster() {
  const [t, setT] = useState<{ m: string; err: boolean } | null>(null)
  useEffect(() => { toastFn = (m, err = false) => { setT({ m, err }); setTimeout(() => setT(null), 2000) }; return () => { toastFn = null } }, [])
  if (!t) return null
  return <div className={`fixed left-1/2 -translate-x-1/2 top-3 z-[60] px-4 py-2.5 rounded-xl shadow-lg font-semibold text-white text-[15px] max-w-[90vw] text-center ${t.err ? 'bg-red-600' : 'bg-ink'}`}>{t.m}</div>
}
