import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { api } from '.'
import type { Balance, Membership, Season, Section, Student } from './types'
import { currentSeason, certStatus, todayISO } from './format'

interface Store {
  students: Student[]
  memberships: Map<string, Membership>
  balances: Map<string, Balance>
  loading: boolean
  season: string
  seasons: Season[]
  seasonStart: string | null
  upcoming: Season | null
  refresh: () => Promise<void>
  remaining: (studentId: string, section: Section) => number
  hasPackages: (studentId: string, section: Section) => boolean
  warnings: (s: Student) => string[]
}
const Ctx = createContext<Store | null>(null)

export function StoreProvider({ children }: { children: ReactNode }) {
  const [seasons, setSeasons] = useState<Season[]>([])
  const [students, setStudents] = useState<Student[]>([])
  const [memberships, setMemberships] = useState(new Map<string, Membership>())
  const [balances, setBalances] = useState(new Map<string, Balance>())
  const [loading, setLoading] = useState(true)
  const today = todayISO()
  const started = seasons.filter(x => x.start_date <= today)
  const cur = started.length ? started[started.length - 1] : null
  const season = cur?.label ?? currentSeason()
  const upcoming = seasons.find(x => x.start_date > today) ?? null
  const refresh = useCallback(async () => {
    const ss = await api.listSeasons()
    const st = ss.filter(x => x.start_date <= todayISO())
    const sea = st.length ? st[st.length - 1].label : currentSeason()
    setSeasons(ss)
    const [s, m, b] = await Promise.all([api.listStudents(), api.listMemberships(sea), api.listBalances()])
    setStudents(s)
    setMemberships(new Map(m.map(x => [x.student_id, x])))
    setBalances(new Map(b.map(x => [x.student_id + ':' + x.section, x])))
    setLoading(false)
  }, [])
  useEffect(() => { refresh().catch(e => { console.error(e); setLoading(false) }) }, [refresh])
  const value = useMemo<Store>(() => ({
    students, memberships, balances, loading, season, seasons, seasonStart: cur?.start_date ?? null, upcoming, refresh,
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
  }), [students, memberships, balances, loading, season, seasons, cur, upcoming, refresh])
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}
export const useStore = () => useContext(Ctx)!
