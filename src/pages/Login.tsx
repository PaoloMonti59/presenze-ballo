import { useState, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'

export default function Login() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const [resetSent, setResetSent] = useState(false)
  async function submit(e: FormEvent) {
    e.preventDefault(); setErr(''); setBusy(true)
    const { error } = await supabase!.auth.signInWithPassword({ email: email.trim(), password })
    setBusy(false)
    if (error) setErr('Email o password non corretti')
  }
  async function reset() {
    if (!email.trim()) { setErr('Scrivi prima la tua email'); return }
    await supabase!.auth.resetPasswordForEmail(email.trim(), { redirectTo: window.location.origin + window.location.pathname })
    setResetSent(true); setErr('')
  }
  return (
    <div className="min-h-dvh flex items-center justify-center p-5 bg-gradient-to-br from-brand-soft via-page to-folk-soft">
      <form onSubmit={submit} className="card w-full max-w-sm p-6 space-y-4">
        <div className="text-center space-y-2 mb-2">
          <img src={import.meta.env.BASE_URL + "icon.svg"} alt="" className="w-16 h-16 mx-auto" />
          <h1 className="text-2xl font-extrabold">Presenze Scuola di Ballo</h1>
          <p className="text-muted">Accesso riservato</p>
        </div>
        <div>
          <label className="label" htmlFor="email">Email</label>
          <input id="email" className="input" type="email" autoComplete="username" inputMode="email" value={email} onChange={e => setEmail(e.target.value)} required />
        </div>
        <div>
          <label className="label" htmlFor="pw">Password</label>
          <input id="pw" className="input" type="password" autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} required />
        </div>
        {err && <p className="text-red-600 font-semibold">{err}</p>}
        {resetSent && <p className="text-emerald-700 font-semibold">Ti abbiamo mandato un'email per reimpostare la password.</p>}
        <button className="btn-primary w-full text-lg" disabled={busy}>{busy ? 'Accesso…' : 'Entra'}</button>
        <button type="button" onClick={reset} className="w-full text-center text-brand font-semibold py-2">Password dimenticata?</button>
      </form>
    </div>
  )
}
