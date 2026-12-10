// Modalità demo: dati finti salvati nel browser (usata solo senza Supabase configurato)
import type { Api } from './api'
import { buildTx } from './supabase'
import type { Season, Student, Membership, Package, Training, Attendance } from './types'
import { todayISO, addDays, currentSeason } from './format'

interface Db { seasons?: Season[]; students: Student[]; memberships: Membership[]; packages: Package[]; trainings: Training[]; attendances: Attendance[] }
const KEY = 'demo-db-v1'
const uid = () => Math.random().toString(36).slice(2) + Date.now().toString(36)

function seed(): Db {
  const names = ['Rossi Maria', 'Bianchi Giulia', 'Verdi Anna', 'Neri Franca', 'Gallo Lucia', 'Conti Paola', 'Ricci Marco', 'Marino Elena', 'Greco Laura', 'Bruno Carla', 'Fontana Sara', 'Moretti Rita', 'Barbieri Ugo', 'Lombardi Ada', 'Galli Nadia']
  const t = todayISO()
  const students: Student[] = names.map((name, i) => ({ id: uid(), name, phone: '333-12345' + String(i).padStart(2, '0'), notes: null, sections: i < 11 ? ['bg'] : i < 13 ? ['bg', 'folk'] : ['folk'], active: true, cert_expiry: i === 2 ? addDays(t, -5) : i === 4 ? addDays(t, 12) : addDays(t, 200) }))
  const memberships: Membership[] = students.map((s, i) => ({ student_id: s.id, season: currentSeason(), quota_paid: i !== 6, quota_amount: i !== 6 ? 25 : null, quota_method: 'contanti', quota_date: addDays(t, -60), iscrizione: true, privacy: i !== 3 }))
  const packages: Package[] = []
  students.forEach((s, i) => { if (i % 4 !== 3) packages.push({ id: uid(), student_id: s.id, section: s.sections[0], size: i % 2 ? 10 : 5, price: i % 2 ? 100 : 55, method: i % 3 ? 'contanti' : 'carta', purchased_on: addDays(t, -20), notes: null }) })
  const trainings: Training[] = [
    { id: uid(), section: 'bg', date: addDays(t, -7), slot: 'sera', notes: null },
    { id: uid(), section: 'bg', date: addDays(t, -3), slot: 'mattina', notes: null },
    { id: uid(), section: 'bg', date: t, slot: 'mattina', notes: null },
    { id: uid(), section: 'folk', date: addDays(t, -2), slot: 'sera', notes: null },
  ]
  const attendances: Attendance[] = []
  students.slice(0, 9).forEach(s => attendances.push({ id: uid(), training_id: trainings[0].id, student_id: s.id, kind: 'pacchetto', amount: 0, method: null }))
  students.slice(0, 5).forEach(s => attendances.push({ id: uid(), training_id: trainings[1].id, student_id: s.id, kind: 'pacchetto', amount: 0, method: null }))
  attendances.push({ id: uid(), training_id: trainings[1].id, student_id: students[7].id, kind: 'singolo', amount: 12, method: 'contanti' })
  return { students, memberships, packages, trainings, attendances }
}
function load(): Db { try { const s = localStorage.getItem(KEY); if (s) return JSON.parse(s) } catch { /* */ } const d = seed(); save(d); return d }
function save(d: Db) { localStorage.setItem(KEY, JSON.stringify(d)) }
const wait = <T,>(v: T) => new Promise<T>(r => setTimeout(() => r(structuredClone(v)), 60))

export function demoApi(): Api {
  const db = load()
  const commit = () => save(db)
  const tr = (id: string) => db.trainings.find(t => t.id === id)!
  const sname = (id: string) => db.students.find(s => s.id === id)?.name ?? ''
  return {
    listStudents: () => wait([...db.students].sort((a, b) => a.name.localeCompare(b.name))),
    getStudent: id => wait(db.students.find(s => s.id === id) ?? null),
    saveStudent: async s => {
      let cur = s.id ? db.students.find(x => x.id === s.id) : undefined
      if (cur) Object.assign(cur, s)
      else { cur = { id: uid(), phone: null, notes: null, sections: [], active: true, cert_expiry: null, ...s } as Student; db.students.push(cur) }
      commit(); return wait(cur)
    },
    deleteStudent: async id => {
      db.students = db.students.filter(s => s.id !== id); db.packages = db.packages.filter(p => p.student_id !== id)
      db.attendances = db.attendances.filter(a => a.student_id !== id); db.memberships = db.memberships.filter(m => m.student_id !== id); commit(); await wait(0)
    },
    listMemberships: season => wait(db.memberships.filter(m => m.season === season)),
    saveMembership: async m => { db.memberships = db.memberships.filter(x => !(x.student_id === m.student_id && x.season === m.season)); db.memberships.push(m); commit(); await wait(0) },
    listBalances: () => wait(db.students.flatMap(s => (['bg', 'folk'] as const).map(section => ({
      student_id: s.id, section,
      bought: db.packages.filter(p => p.student_id === s.id && p.section === section).reduce((a, p) => a + p.size, 0),
      used: db.attendances.filter(a => (a.package_owner_id || a.student_id) === s.id && a.kind === 'pacchetto' && tr(a.training_id)?.section === section).length,
    })))),
    listPackages: sid => wait(db.packages.filter(p => p.student_id === sid).sort((a, b) => b.purchased_on.localeCompare(a.purchased_on))),
    addPackage: async p => { db.packages.push({ ...p, id: uid() }); commit(); await wait(0) },
    deletePackage: async id => { db.packages = db.packages.filter(p => p.id !== id); commit(); await wait(0) },
    listTrainings: (section, from, to) => wait(db.trainings.filter(t => t.section === section && (!from || t.date >= from) && (!to || t.date <= to)).sort((a, b) => b.date.localeCompare(a.date) || a.slot.localeCompare(b.slot))),
    getTraining: id => wait(db.trainings.find(t => t.id === id) ?? null),
    saveTraining: async t => {
      let cur = t.id ? db.trainings.find(x => x.id === t.id) : undefined
      if (cur) Object.assign(cur, t); else { cur = { ...t, id: uid() } as Training; db.trainings.push(cur) }
      commit(); return wait(cur)
    },
    deleteTraining: async id => { db.trainings = db.trainings.filter(t => t.id !== id); db.attendances = db.attendances.filter(a => a.training_id !== id); commit(); await wait(0) },
    listAttendances: tid => wait(db.attendances.filter(a => a.training_id === tid)),
    setAttendance: async a => { db.attendances = db.attendances.filter(x => !(x.training_id === a.training_id && x.student_id === a.student_id)); db.attendances.push({ ...a, id: uid() }); commit(); await wait(0) },
    deleteAttendance: async (tid, sid) => { db.attendances = db.attendances.filter(x => !(x.training_id === tid && x.student_id === sid)); commit(); await wait(0) },
    studentHistory: sid => wait(db.attendances.filter(a => a.student_id === sid || a.package_owner_id === sid).map(a => ({ ...a, training: tr(a.training_id) })).sort((a, b) => b.training.date.localeCompare(a.training.date))),
    trainingsWithAttendances: (section, from, to) => wait(db.trainings.filter(t => t.section === section && t.date >= from && t.date <= to).sort((a, b) => a.date.localeCompare(b.date) || a.slot.localeCompare(b.slot)).map(t => ({ ...t, attendances: db.attendances.filter(a => a.training_id === t.id) }))),
    packagesInRange: (section, from, to) => wait(db.packages.filter(p => p.section === section && p.purchased_on >= from && p.purchased_on <= to).map(p => ({ ...p, student_name: sname(p.student_id) }))),
    transactionsInRange: (from, to) => wait(buildTx(
      db.attendances.filter(a => a.kind === 'singolo').map(a => ({ ...a, training: tr(a.training_id), student: { name: sname(a.student_id) } })).filter(a => a.training && a.training.date >= from && a.training.date <= to),
      db.packages.filter(p => p.purchased_on >= from && p.purchased_on <= to).map(p => ({ ...p, student: { name: sname(p.student_id) } })),
      db.memberships.filter(m => m.quota_paid && m.quota_date && m.quota_date >= from && m.quota_date <= to).map(m => ({ ...m, student: { name: sname(m.student_id) } })),
    )),
    listSeasons: () => wait(db.seasons ?? []),
    addSeason: async s => { db.seasons = [...(db.seasons ?? []), s].sort((a, b) => a.start_date.localeCompare(b.start_date)); commit(); await wait(0) },
    deleteSeason: async label => { db.seasons = (db.seasons ?? []).filter(x => x.label !== label); commit(); await wait(0) },
    studentMemberships: sid => wait(db.memberships.filter(m => m.student_id === sid)),
    dumpAll: () => wait({ students: db.students, memberships: db.memberships, packages: db.packages, trainings: db.trainings, attendances: db.attendances, seasons: db.seasons ?? [] }),
    restoreAll: async d => { Object.assign(db, structuredClone(d)); commit(); await wait(0) },
    membershipsPaidInRange: (from, to) => wait(db.memberships.filter(m => m.quota_paid && m.quota_date && m.quota_date >= from && m.quota_date <= to).map(m => ({ ...m, student_name: sname(m.student_id) }))),
  }
}
