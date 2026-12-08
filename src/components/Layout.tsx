import { NavLink, Outlet, useNavigate, useParams, useLocation } from 'react-router-dom'
import { ICalendar, IUsers, IChart, ISettings, IHome } from './Icons'
import type { Section } from '../lib/types'
import { sectionLabel } from '../lib/format'
import { isDemo } from '../lib'

export function useSection(): Section {
  const { section } = useParams()
  const s = (section === 'folk' || section === 'bg') ? section : (localStorage.getItem('section') as Section) || 'bg'
  if (section) localStorage.setItem('section', s)
  return s
}

export default function Layout() {
  const section = useSection()
  const nav = useNavigate()
  const loc = useLocation()
  const switchTo = (s: Section) => {
    const m = loc.pathname.match(/^\/(bg|folk)\/(allenamenti|corsisti|riepilogo)/)
    localStorage.setItem('section', s)
    nav(m ? `/${s}/${m[2]}` : `/${s}/allenamenti`)
  }
  const items = [
    { to: `/${section}/allenamenti`, label: 'Allenamenti', icon: ICalendar },
    { to: `/${section}/corsisti`, label: 'Corsisti', icon: IUsers },
    { to: `/${section}/riepilogo`, label: 'Riepilogo', icon: IChart },
    { to: '/impostazioni', label: 'Account', icon: ISettings },
  ]
  return (
    <div data-section={section} className="min-h-dvh flex flex-col">
      {isDemo && <div className="bg-amber-300 text-amber-950 text-center text-sm font-semibold py-1">Modalità prova: i dati restano solo su questo dispositivo</div>}
      <header className="sticky top-0 z-30 bg-surface/95 backdrop-blur border-b border-black/5">
        <div className="max-w-5xl mx-auto px-4 py-2 flex items-center gap-3">
          <NavLink to="/" className="p-2 -ml-2 rounded-xl text-brand hover:bg-brand-soft" aria-label="Home"><IHome /></NavLink>
          <div className="flex-1 grid grid-cols-2 gap-1 p-1 bg-black/5 rounded-xl max-w-md">
            {(['bg', 'folk'] as Section[]).map(s => (
              <button key={s} onClick={() => switchTo(s)}
                className={`min-h-[44px] rounded-lg font-bold text-[15px] leading-tight px-2 transition ${section === s ? (s === 'bg' ? 'bg-[rgb(79_125_140)] text-white shadow' : 'bg-[rgb(112_142_104)] text-white shadow') : 'text-muted'}`}>
                {sectionLabel[s]}
              </button>
            ))}
          </div>
          <nav className="hidden lg:flex gap-1 ml-auto">
            {items.map(i => (
              <NavLink key={i.to} to={i.to} className={({ isActive }) => `flex items-center gap-2 px-3 min-h-[44px] rounded-xl font-semibold ${isActive ? 'bg-brand-soft text-brand' : 'text-muted hover:bg-black/5'}`}>
                <i.icon width={20} height={20} />{i.label}
              </NavLink>
            ))}
          </nav>
        </div>
      </header>
      <main className="flex-1 w-full max-w-5xl mx-auto px-4 pt-4 pb-28 lg:pb-10">
        <Outlet />
      </main>
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-surface border-t border-black/10 safe-bottom">
        <div className="grid grid-cols-4">
          {items.map(i => (
            <NavLink key={i.to} to={i.to} className={({ isActive }) => `flex flex-col items-center gap-0.5 py-2 text-[13px] font-semibold ${isActive ? 'text-brand' : 'text-muted'}`}>
              <i.icon width={26} height={26} />{i.label}
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  )
}
