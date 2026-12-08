import type { Tx } from './types'
export const GROUPS = [
  { key: 'bg', label: 'Balli di gruppo' },
  { key: 'folk', label: 'Folk romagnolo' },
  { key: 'quota', label: 'Quote associative (tessere)' },
] as const
export type GroupKey = typeof GROUPS[number]['key']
export const groupOf = (t: Tx): GroupKey => t.kind === 'quota' ? 'quota' : (t.section as 'bg' | 'folk')
export interface Totals { contanti: number; carta: number; totale: number; n: number }
export function totals(list: Tx[]): Totals {
  const r2 = (n: number) => Math.round(n * 100) / 100
  const contanti = r2(list.filter(t => t.method !== 'carta').reduce((v, t) => v + t.amount, 0))
  const carta = r2(list.filter(t => t.method === 'carta').reduce((v, t) => v + t.amount, 0))
  return { contanti, carta, totale: r2(contanti + carta), n: list.length }
}
export const methodText = (m: string | null) => m === 'carta' ? 'Carta/Bancomat' : 'Contanti'
