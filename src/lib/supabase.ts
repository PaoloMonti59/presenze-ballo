import { createClient } from '@supabase/supabase-js'
import type { Api } from './api'
import type { Student, Training, Tx } from './types'
import type { BackupData } from './backup'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined
export const isDemo = !url || !key || import.meta.env.VITE_DEMO === '1'
export const supabase = isDemo ? null : createClient(url!, key!, { auth: { persistSession: true, autoRefreshToken: true } })

function ok<T>(r: { data: T; error: { message: string } | null }): T {
  if (r.error) throw new Error(r.error.message)
  return r.data
}
async function all<T>(build: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>): Promise<T[]> {
  const out: T[] = []
  for (let i = 0; ; i += 1000) {
    const r = await build(i, i + 999)
    const rows = ok(r) ?? []
    out.push(...rows)
    if (rows.length < 1000) return out
  }
}

export function supabaseApi(): Api {
  const sb = supabase!
  const base: Omit<Api, 'dumpAll' | 'restoreAll' | 'membershipsPaidInRange'> = {
    listStudents: () => all((a, b) => sb.from('students').select('*').order('name').range(a, b)),
    getStudent: async id => ok(await sb.from('students').select('*').eq('id', id).maybeSingle()),
    saveStudent: async s => ok(await sb.from('students').upsert(s).select().single()) as Student,
    deleteStudent: async id => { ok(await sb.from('students').delete().eq('id', id)) },
    listMemberships: season => all((a, b) => sb.from('memberships').select('*').eq('season', season).range(a, b)),
    saveMembership: async m => { ok(await sb.from('memberships').upsert(m)) },
    listBalances: () => all((a, b) => sb.from('student_balances').select('*').range(a, b)),
    listPackages: async sid => ok(await sb.from('packages').select('*').eq('student_id', sid).order('purchased_on', { ascending: false })) ?? [],
    addPackage: async p => { ok(await sb.from('packages').insert(p)) },
    deletePackage: async id => { ok(await sb.from('packages').delete().eq('id', id)) },
    listTrainings: (section, from, to) => all((a, b) => {
      let q = sb.from('trainings').select('*').eq('section', section)
      if (from) q = q.gte('date', from)
      if (to) q = q.lte('date', to)
      return q.order('date', { ascending: false }).order('slot').range(a, b)
    }),
    getTraining: async id => ok(await sb.from('trainings').select('*').eq('id', id).maybeSingle()),
    saveTraining: async t => {
      const { group_name, ...rest } = t
      const r = await sb.from('trainings').upsert(group_name ? t : rest).select().single()
      if (r.error && /group_name/.test(r.error.message)) throw new Error('per usare il nome del gruppo esegui prima il file 8-nome-gruppo.sql in Supabase')
      return ok(r) as Training
    },
    deleteTraining: async id => { ok(await sb.from('trainings').delete().eq('id', id)) },
    listAttendances: tid => all((a, b) => sb.from('attendances').select('*').eq('training_id', tid).range(a, b)),
    setAttendance: async a => {
      const { package_owner_id, ...rest } = a
      const r = await sb.from('attendances').upsert(package_owner_id ? a : rest, { onConflict: 'training_id,student_id' })
      if (r.error && /package_owner_id/.test(r.error.message)) throw new Error('per usare il pacchetto di un altro esegui prima il file 9-pacchetto-di-un-altro.sql in Supabase')
      ok(r)
    },
    deleteAttendance: async (tid, sid) => { ok(await sb.from('attendances').delete().eq('training_id', tid).eq('student_id', sid)) },
    studentHistory: async sid => {
      let rows: any[]
      try { rows = await all((a, b) => sb.from('attendances').select('*, training:trainings(*)').or(`student_id.eq.${sid},package_owner_id.eq.${sid}`).range(a, b)) }
      catch { rows = await all((a, b) => sb.from('attendances').select('*, training:trainings(*)').eq('student_id', sid).range(a, b)) }
      return (rows as any[]).sort((x, y) => y.training.date.localeCompare(x.training.date))
    },
    trainingsWithAttendances: (section, from, to) => all((a, b) => sb.from('trainings').select('*, attendances(*)').eq('section', section).gte('date', from).lte('date', to).order('date').order('slot').range(a, b)) as any,
    packagesInRange: async (section, from, to) => {
      const rows = await all((a, b) => sb.from('packages').select('*, student:students(name)').eq('section', section).gte('purchased_on', from).lte('purchased_on', to).order('purchased_on').range(a, b))
      return (rows as any[]).map(r => ({ ...r, student_name: r.student?.name ?? '' }))
    },
    transactionsInRange: async (from, to) => {
      const [singles, pkgs, quotas] = await Promise.all([
        all((a, b) => sb.from('attendances').select('*, training:trainings!inner(date,section,slot), student:students(name)').eq('kind', 'singolo').gte('training.date', from).lte('training.date', to).range(a, b)),
        all((a, b) => sb.from('packages').select('*, student:students(name)').gte('purchased_on', from).lte('purchased_on', to).range(a, b)),
        all((a, b) => sb.from('memberships').select('*, student:students(name)').eq('quota_paid', true).gte('quota_date', from).lte('quota_date', to).range(a, b)),
      ])
      return buildTx(singles as any[], pkgs as any[], quotas as any[])
    },
    listSeasons: async () => {
      const r = await sb.from('seasons').select('*').order('start_date')
      if (r.error) return []
      return r.data ?? []
    },
    addSeason: async s => { ok(await sb.from('seasons').insert(s)) },
    deleteSeason: async label => { ok(await sb.from('seasons').delete().eq('label', label)) },
    studentMemberships: async sid => ok(await sb.from('memberships').select('*').eq('student_id', sid)) ?? [],
  }
  async function this_dump(): Promise<BackupData> {
      const t = (name: string, order: string, order2?: string) => all((a, b) => { let q = sb.from(name).select('*').order(order); if (order2) q = q.order(order2); return q.range(a, b) }) as Promise<any[]>
      const [students, memberships, packages, trainings, attendances, seasons] = await Promise.all([
        t('students', 'id'), t('memberships', 'student_id', 'season'), t('packages', 'id'), t('trainings', 'id'), t('attendances', 'id'),
        t('seasons', 'label').catch(() => []),
      ])
      return { students, memberships, packages, trainings, attendances, seasons }
  }
  return {
    ...base,
    dumpAll: this_dump,
    restoreAll: async (d, say = () => {}) => {
      // 1) riscrive i dati del backup (aggiunge quelli mancanti, corregge quelli cambiati)
      // 2) poi elimina quello che nel backup non c'era. Se si interrompe a metà non si perde nulla.
      const cur = await this_dump()
      const up = async (table: string, rows: any[], onConflict = 'id') => {
        for (let i = 0; i < rows.length; i += 500) ok(await sb.from(table).upsert(rows.slice(i, i + 500), { onConflict }))
      }
      const del = async (table: string, ids: string[]) => {
        for (let i = 0; i < ids.length; i += 100) ok(await sb.from(table).delete().in('id', ids.slice(i, i + 100)))
      }
      const extra = <T extends { id: string }>(now: T[], keep: T[]) => { const k = new Set(keep.map(x => x.id)); return now.filter(x => !k.has(x.id)).map(x => x.id) }
      say('Corsisti'); await up('students', d.students)
      say('Stagioni'); if (d.seasons.length) await up('seasons', d.seasons, 'label')
      say('Tessere'); await up('memberships', d.memberships, 'student_id,season')
      say('Pacchetti'); await up('packages', d.packages)
      say('Allenamenti'); await up('trainings', d.trainings)
      say('Presenze')
      const keepAtt = new Set(d.attendances.map(a => a.training_id + a.student_id))
      const attIds = new Set(d.attendances.map(a => a.id))
      await del('attendances', cur.attendances.filter(a => !attIds.has(a.id) && keepAtt.has(a.training_id + a.student_id)).map(a => a.id))
      await up('attendances', d.attendances)
      say('Pulizia')
      await del('attendances', extra(cur.attendances, d.attendances))
      await del('packages', extra(cur.packages, d.packages))
      await del('trainings', extra(cur.trainings, d.trainings))
      const km = new Set(d.memberships.map(m => m.student_id + '|' + m.season))
      for (const m of cur.memberships) if (!km.has(m.student_id + '|' + m.season)) ok(await sb.from('memberships').delete().eq('student_id', m.student_id).eq('season', m.season))
      const ks = new Set(d.seasons.map(x => x.label))
      if (d.seasons.length) for (const x of cur.seasons) if (!ks.has(x.label)) ok(await sb.from('seasons').delete().eq('label', x.label))
      await del('students', extra(cur.students, d.students))
    },
    membershipsPaidInRange: async (from, to) => {
      const rows = await all((a, b) => sb.from('memberships').select('*, student:students(name)').eq('quota_paid', true).gte('quota_date', from).lte('quota_date', to).range(a, b))
      return (rows as any[]).map(r => ({ ...r, student_name: r.student?.name ?? '' }))
    },
  }
}

export function buildTx(singles: any[], pkgs: any[], quotas: any[]): Tx[] {
  const slot: Record<string, string> = { mattina: 'mattina', pomeriggio: 'pomeriggio', sera: 'sera' }
  const out: Tx[] = [
    ...singles.map(a => ({ id: 'a' + a.id, date: a.training.date, student_name: a.student?.name ?? '', kind: 'singolo' as const, section: a.training.section, method: a.method, amount: Number(a.amount), detail: `Ingresso singolo (${slot[a.training.slot] ?? ''})` })),
    ...pkgs.map(p => ({ id: 'p' + p.id, date: p.purchased_on, student_name: p.student?.name ?? '', kind: 'pacchetto' as const, section: p.section, method: p.method, amount: Number(p.price), detail: `Pacchetto ${p.size} ingressi` })),
    ...quotas.map(m => ({ id: 'q' + m.student_id + m.season, date: m.quota_date, student_name: m.student?.name ?? '', kind: 'quota' as const, section: null, method: m.quota_method ?? 'contanti', amount: Number(m.quota_amount ?? 0), detail: `Quota associativa ${m.season}` })),
  ]
  return out.sort((a, b) => a.date.localeCompare(b.date) || a.student_name.localeCompare(b.student_name))
}
