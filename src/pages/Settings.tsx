import { useEffect, useState } from 'react'
import { supabase, isDemo } from '../lib/supabase'
import { toast } from '../components/ui'
import { useStore } from '../lib/store'

export default function Settings() {
  const { season } = useStore()
  const [email, setEmail] = useState('')
  const [pw, setPw] = useState('')
  const [pw2, setPw2] = useState('')
  useEffect(() => { supabase?.auth.getUser().then(({ data }) => setEmail(data.user?.email ?? '')) }, [])
  async function change() {
    if (pw.length < 8) { toast('La password deve avere almeno 8 caratteri', true); return }
    if (pw !== pw2) { toast('Le due password non coincidono', true); return }
    const { error } = await supabase!.auth.updateUser({ password: pw })
    if (error) toast('Errore: ' + error.message, true); else { toast('Password cambiata'); setPw(''); setPw2('') }
  }
  return (
    <div className="space-y-5 max-w-lg">
      <h1 className="text-2xl font-extrabold">Account</h1>
      <section className="card p-4 space-y-1">
        <p className="text-muted text-sm font-semibold">Accesso come</p>
        <p className="font-bold text-lg break-all">{isDemo ? 'Modalità prova' : email}</p>
        <p className="text-muted">Stagione corrente: {season}</p>
      </section>
      {!isDemo && (
        <section className="card p-4 space-y-3">
          <h2 className="text-lg font-bold">Cambia password</h2>
          <input className="input" type="password" autoComplete="new-password" placeholder="Nuova password" value={pw} onChange={e => setPw(e.target.value)} aria-label="Nuova password" />
          <input className="input" type="password" autoComplete="new-password" placeholder="Ripeti la nuova password" value={pw2} onChange={e => setPw2(e.target.value)} aria-label="Ripeti password" />
          <button className="btn-primary w-full" onClick={change}>Salva nuova password</button>
        </section>
      )}
      {!isDemo && <button className="btn-ghost w-full text-red-600" onClick={() => supabase!.auth.signOut()}>Esci</button>}
    </div>
  )
}
