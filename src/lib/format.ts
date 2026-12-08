import type { Section, Slot, Method } from './types'

export const SECTIONS: Section[] = ['bg', 'folk']
export const sectionLabel: Record<Section, string> = { bg: 'Balli di gruppo', folk: 'Folk romagnolo' }
export const slotLabel: Record<Slot, string> = { mattina: 'Mattina', pomeriggio: 'Pomeriggio', sera: 'Sera' }
export const trainingTitle = (t: { slot: Slot; group_name?: string | null }) => slotLabel[t.slot] + (t.group_name ? ' · ' + t.group_name : '')
export const methodLabel: Record<Method, string> = { carta: 'Carta / Bancomat', contanti: 'Contanti' }

export function todayISO() {
  const d = new Date()
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
}
export function addDays(iso: string, n: number) {
  const d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10)
}
export function daysUntil(iso: string) {
  return Math.round((new Date(iso + 'T12:00:00').getTime() - new Date(todayISO() + 'T12:00:00').getTime()) / 86400000)
}
export function fmtDate(iso: string, opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' }) {
  return new Date(iso + 'T12:00:00').toLocaleDateString('it-IT', opts)
}
export function fmtDay(iso: string) {
  const s = new Date(iso + 'T12:00:00').toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' })
  return s.charAt(0).toUpperCase() + s.slice(1)
}
export const euro = (n: number) => n.toLocaleString('it-IT', { style: 'currency', currency: 'EUR', minimumFractionDigits: n % 1 ? 2 : 0 })
export function currentSeason(iso = todayISO()) {
  const y = +iso.slice(0, 4), m = +iso.slice(5, 7)
  const start = m >= 9 ? y : y - 1
  return `${start}/${String((start + 1) % 100).padStart(2, '0')}`
}
export function monthRange(ym: string) {
  const [y, m] = ym.split('-').map(Number)
  const end = new Date(y, m, 0).getDate()
  return { from: `${ym}-01`, to: `${ym}-${String(end).padStart(2, '0')}` }
}
export function monthLabel(ym: string) {
  const s = new Date(ym + '-15T12:00:00').toLocaleDateString('it-IT', { month: 'long', year: 'numeric' })
  return s.charAt(0).toUpperCase() + s.slice(1)
}
export function certStatus(cert: string | null): 'ok' | 'soon' | 'expired' | 'missing' {
  if (!cert) return 'missing'
  const d = daysUntil(cert)
  return d < 0 ? 'expired' : d <= 30 ? 'soon' : 'ok'
}
export function parseAmount(s: string) {
  const n = parseFloat(s.replace(',', '.'))
  return isNaN(n) ? NaN : Math.round(n * 100) / 100
}

export function nextSeasonLabel(label: string) {
  const y = parseInt(label.slice(0, 4)) + 1
  return `${y}/${String((y + 1) % 100).padStart(2, '0')}`
}
