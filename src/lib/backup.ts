// Backup completo dei dati: un file Excel (da leggere) e un file JSON (per il ripristino),
// caricati nella cartella Google Drive della scuola. Se Drive non è disponibile, i file vengono scaricati.
import { api } from '.'
import type { Attendance, Membership, Package, Season, Student, Training } from './types'
import { sectionLabel, slotLabel, methodLabel } from './format'

export const DRIVE_FOLDER_ID = '1rDDzSpuQWL8373ou4XgEMfFsjNzWZWNN'
export const DRIVE_FOLDER_URL = `https://drive.google.com/drive/folders/${DRIVE_FOLDER_ID}`
const CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined
export const driveEnabled = !!CLIENT_ID
const SCOPE = 'https://www.googleapis.com/auth/drive'

export interface BackupData {
  students: Student[]; memberships: Membership[]; packages: Package[]
  trainings: Training[]; attendances: Attendance[]; seasons: Season[]
}

/** Nome dei file: backup-10-12-2026-ore-14.35 (l'ora evita doppioni nello stesso giorno). */
export function backupName(d = new Date()) {
  const p = (n: number) => String(n).padStart(2, '0')
  return `backup-${p(d.getDate())}-${p(d.getMonth() + 1)}-${d.getFullYear()}-ore-${p(d.getHours())}.${p(d.getMinutes())}`
}

export function buildJson(data: BackupData): Blob {
  const body = { app: 'presenze-ballo', versione: 1, creato_il: new Date().toISOString(), tabelle: data }
  return new Blob([JSON.stringify(body, null, 1)], { type: 'application/json' })
}

export async function buildExcel(data: BackupData): Promise<Blob> {
  const XLSX = await import('xlsx')
  const wb = XLSX.utils.book_new()
  const day = (iso?: string | null) => iso ? new Date(iso.slice(0, 10) + 'T12:00:00') : ''
  const name = new Map(data.students.map(s => [s.id, s.name]))
  const tr = new Map(data.trainings.map(t => [t.id, t]))
  const met = (m?: string | null) => m ? methodLabel[m as keyof typeof methodLabel] ?? m : ''
  const sez = (s?: string | null) => s ? sectionLabel[s as keyof typeof sectionLabel] ?? s : ''
  const add = (title: string, head: string[], rows: unknown[][], widths: number[]) => {
    const ws = XLSX.utils.aoa_to_sheet([head, ...rows], { cellDates: true, dateNF: 'dd/mm/yyyy' })
    ws['!cols'] = widths.map(wch => ({ wch }))
    XLSX.utils.book_append_sheet(wb, ws, title)
  }
  const byName = <T,>(l: T[], id: (x: T) => string) => [...l].sort((a, b) => (name.get(id(a)) ?? '').localeCompare(name.get(id(b)) ?? ''))
  add('Corsisti', ['Cognome', 'Nome', 'Sezioni', 'Telefono', 'Nascita', 'Sesso', 'Scadenza certificato', 'Attivo', 'Note'],
    [...data.students].sort((a, b) => a.name.localeCompare(b.name)).map(s => [s.last_name ?? s.name, s.first_name ?? '', s.sections.map(sez).join(', '), s.phone ?? '', day(s.birth_date), s.gender ?? '', day(s.cert_expiry), s.active ? 'Sì' : 'No', s.notes ?? '']),
    [20, 16, 28, 14, 12, 6, 12, 7, 30])
  add('Tessere', ['Corsista', 'Stagione', 'Quota pagata', 'Importo €', 'Metodo', 'Data pagamento', 'Iscrizione', 'Privacy'],
    byName(data.memberships, m => m.student_id).map(m => [name.get(m.student_id) ?? '', m.season, m.quota_paid ? 'Sì' : 'No', m.quota_amount ?? '', met(m.quota_method), day(m.quota_date), m.iscrizione ? 'Sì' : 'No', m.privacy ? 'Sì' : 'No']),
    [28, 10, 12, 10, 16, 14, 10, 8])
  add('Pacchetti', ['Data acquisto', 'Corsista', 'Sezione', 'Ingressi', 'Prezzo €', 'Metodo', 'Note'],
    [...data.packages].sort((a, b) => a.purchased_on.localeCompare(b.purchased_on)).map(p => [day(p.purchased_on), name.get(p.student_id) ?? '', sez(p.section), p.size, Number(p.price), met(p.method), p.notes ?? '']),
    [12, 28, 16, 9, 10, 16, 30])
  add('Allenamenti', ['Data', 'Sezione', 'Turno', 'Gruppo', 'Presenti', 'Note'],
    [...data.trainings].sort((a, b) => a.date.localeCompare(b.date) || a.slot.localeCompare(b.slot)).map(t => [day(t.date), sez(t.section), slotLabel[t.slot] ?? t.slot, t.group_name ?? '', data.attendances.filter(a => a.training_id === t.id).length, t.notes ?? '']),
    [12, 16, 12, 20, 9, 30])
  add('Presenze', ['Data', 'Sezione', 'Turno', 'Corsista', 'Tipo', 'Importo €', 'Metodo', 'Pacchetto di'],
    data.attendances.map(a => ({ a, t: tr.get(a.training_id) })).sort((x, y) => (x.t?.date ?? '').localeCompare(y.t?.date ?? '') || (name.get(x.a.student_id) ?? '').localeCompare(name.get(y.a.student_id) ?? ''))
      .map(({ a, t }) => [day(t?.date), sez(t?.section), t ? slotLabel[t.slot] : '', name.get(a.student_id) ?? '', a.kind === 'singolo' ? 'Singolo' : 'Pacchetto', a.kind === 'singolo' ? Number(a.amount) : '', met(a.method), a.package_owner_id ? name.get(a.package_owner_id) ?? '' : '']),
    [12, 16, 12, 28, 11, 10, 16, 28])
  add('Stagioni', ['Stagione', 'Inizio'], data.seasons.map(s => [s.label, day(s.start_date)]), [12, 12])
  const out = XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer
  return new Blob([out], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
}

export function download(blob: Blob, filename: string) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob); a.download = filename
  document.body.appendChild(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(a.href), 5000)
}

// ---------- Google Drive (accesso con l'account Google, tramite Google Identity Services) ----------
declare global { interface Window { google?: any } }
let gisLoading: Promise<void> | null = null
export function loadGoogle(): Promise<void> {
  if (window.google?.accounts?.oauth2) return Promise.resolve()
  gisLoading ??= new Promise((ok, ko) => {
    const s = document.createElement('script')
    s.src = 'https://accounts.google.com/gsi/client'; s.async = true
    s.onload = () => ok(); s.onerror = () => { gisLoading = null; ko(new Error('Google non raggiungibile: controlla la connessione')) }
    document.head.appendChild(s)
  })
  return gisLoading
}

let cached: { token: string; until: number } | null = null
/** Chiede il permesso a Google (la prima volta compare la finestra di accesso). */
export function getDriveToken(): Promise<string> {
  if (cached && cached.until > Date.now()) return Promise.resolve(cached.token)
  return new Promise((ok, ko) => {
    if (!window.google?.accounts?.oauth2) return ko(new Error('Google non ancora pronto, riprova tra un attimo'))
    const client = window.google.accounts.oauth2.initTokenClient({
      client_id: CLIENT_ID, scope: SCOPE,
      callback: (r: any) => {
        if (r.error || !r.access_token) return ko(new Error('accesso a Google non riuscito'))
        cached = { token: r.access_token, until: Date.now() + (Number(r.expires_in || 3600) - 120) * 1000 }
        ok(r.access_token)
      },
      error_callback: (e: any) => ko(new Error(e?.type === 'popup_closed' ? 'finestra di Google chiusa prima di finire' : e?.type === 'popup_failed_to_open' ? 'il browser ha bloccato la finestra di Google' : 'accesso a Google non riuscito')),
    })
    client.requestAccessToken({ prompt: '' })
  })
}

export async function uploadToDrive(token: string, blob: Blob, filename: string) {
  const meta = { name: filename, parents: [DRIVE_FOLDER_ID] }
  const form = new FormData()
  form.append('metadata', new Blob([JSON.stringify(meta)], { type: 'application/json' }))
  form.append('file', blob)
  const r = await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&supportsAllDrives=true&fields=id', {
    method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: form,
  })
  if (!r.ok) {
    if (r.status === 401) cached = null
    if (r.status === 404 || r.status === 403) throw new Error("l'account Google scelto non può scrivere nella cartella dei backup: accedi con l'account proprietario della cartella")
    throw new Error(`Google Drive ha risposto con errore ${r.status}`)
  }
}

export type Step = 'login' | 'dati' | 'carico' | 'fatto' | 'scaricato' | 'errore'

/** Esegue il backup completo. Va chiamato direttamente dal tocco del bottone (serve per la finestra di Google). */
export async function runBackup(onStep: (s: Step, info?: string) => void): Promise<{ name: string; where: 'drive' | 'download' }> {
  const name = backupName()
  let token: string | null = null
  let driveError = ''
  if (driveEnabled) {
    onStep('login')
    try { await loadGoogle(); token = await getDriveToken() } catch (e) { driveError = (e as Error).message }
  }
  onStep('dati')
  const data = await api.dumpAll()
  const [xlsx, json] = [await buildExcel(data), buildJson(data)]
  if (token) {
    onStep('carico')
    try {
      await uploadToDrive(token, xlsx, name + '.xlsx')
      await uploadToDrive(token, json, name + '.json')
      onStep('fatto', name)
      return { name, where: 'drive' }
    } catch (e) { driveError = (e as Error).message }
  }
  download(xlsx, name + '.xlsx')
  download(json, name + '.json')
  onStep('scaricato', driveError || (driveEnabled ? '' : 'Google Drive non ancora collegato'))
  return { name, where: 'download' }
}

// ---------- Ripristino ----------
export interface ParsedBackup { createdAt: string; data: BackupData }
export async function readBackupFile(file: File): Promise<ParsedBackup> {
  let j: any
  try { j = JSON.parse(await file.text()) } catch { throw new Error('il file non è un backup valido (scegli il file .json, non l\'Excel)') }
  const t = j?.tabelle
  if (j?.app !== 'presenze-ballo' || !t || !Array.isArray(t.students) || !Array.isArray(t.attendances)) throw new Error('questo file non è un backup dell\'app presenze')
  const arr = (x: unknown) => Array.isArray(x) ? x : []
  return {
    createdAt: String(j.creato_il ?? ''),
    data: { students: t.students, memberships: arr(t.memberships), packages: arr(t.packages), trainings: arr(t.trainings), attendances: t.attendances, seasons: arr(t.seasons) },
  }
}

/** Copia di sicurezza dei dati attuali, scaricata sul dispositivo prima di ripristinare. */
export async function safetyCopy() {
  const data = await api.dumpAll()
  download(buildJson(data), backupName().replace('backup-', 'prima-del-ripristino-') + '.json')
}
