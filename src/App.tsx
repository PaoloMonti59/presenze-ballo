import { useEffect, useState } from 'react'
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom'
import type { Session } from '@supabase/supabase-js'
import { supabase, isDemo } from './lib/supabase'
import { StoreProvider } from './lib/store'
import Layout from './components/Layout'
import { Spinner, Toaster } from './components/ui'
import Login from './pages/Login'
import Home from './pages/Home'
import Trainings from './pages/Trainings'
import TrainingDetail from './pages/TrainingDetail'
import Students from './pages/Students'
import StudentDetail from './pages/StudentDetail'
import Summary from './pages/Summary'
import Settings from './pages/Settings'
import Accounting from './pages/Accounting'

export default function App() {
  const [session, setSession] = useState<Session | null | undefined>(isDemo ? ({} as Session) : undefined)
  useEffect(() => {
    if (!supabase) return
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [])
  if (session === undefined) return <Spinner />
  return (
    <HashRouter>
      <Toaster />
      {!session ? (
        <Routes><Route path="*" element={<Login />} /></Routes>
      ) : (
        <StoreProvider>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/contabilita" element={<Accounting />} />
            <Route element={<Layout />}>
              <Route path="/:section/allenamenti" element={<Trainings />} />
              <Route path="/:section/allenamenti/:id" element={<TrainingDetail />} />
              <Route path="/:section/corsisti" element={<Students />} />
              <Route path="/:section/corsisti/:id" element={<StudentDetail />} />
              <Route path="/:section/riepilogo" element={<Summary />} />
              <Route path="/impostazioni" element={<Settings />} />
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </StoreProvider>
      )}
    </HashRouter>
  )
}
