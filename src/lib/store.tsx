import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { api } from '.'
import type { Balance, Membership, Section, Student } from './types'
import { currentSeason, certStatus } from './format'

interface Store {
  students: Student[]
  memberships: Map<string, Membership>
  balances: Map<string, Balance>
  loading: boolean
  season: string
  refresh: () => Promise<void>
  remaining: (studentId: string, section: Section) => number
  hasPackages: (studentId: string, section: Section) => boolean
  warnings: (s: Student) => string[]
}
const Ctx = createContext<Store | null>(null)

export function StoreProvider({ children }: { children: ReactNode }) {
  const season = currentSeason()
  const [students, setStudents] = useState<Student[]>([])
  const [memberships, setMemberships] = useState(new Map<string, Membership>())
  const [balances, setBalances] = useState(new Map<string, Balance>())
  const [loading, setLoading] = useState(true)
  const refresh = useCallback(async () => {
    const [s, m, b] = await Promise.all([api.listStudents(), api.listMemberships(season), api.listBalances()])
    setStudents(s)
    setMemberships(new Map(m.map(x => [x.student_id, x])))
    setBalances(new Map(b.map(x => [x.student_id + ':' + x.section, x])))
    setLoading(false)
  }, [season])
  useEffect(() => { refresh().catch(e => { console.error(e); setLoading(false) }) }, [refresh])
  const value = useMemo<Store>(() => ({
    students, memberships, balances, loading, season, refresh,
    remaining: (id, sec) => { const b = balances.get(id + ':' + sec); return b ? b.bought - b.used : 0 },
    hasPackages: (id, sec) => (balances.get(id + ':' + sec)?.bought ?? 0) > 0,
    warnings: s => {
      const w: string[] = []
      const c = certStatus(s.cert_expiry)
      if (c === 'expired') w.push('Certificato scaduto')
      else if (c === 'soon') w.push('Certificato in scadenza')
      else if (c === 'missing') w.push('Certificato mancante')
      const m = memberships.get(s.id)
      if (!m?.quota_paid) w.push('Non tesserato (quota non pagata)')
      return w
    },
  }), [students, memberships, balances, loading, season, refresh])
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}
export const useStore = () => useContext(Ctx)!
