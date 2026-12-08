import { useState } from 'react'
import { api } from '../lib'
import type { Method, Section } from '../lib/types'
import { parseAmount, sectionLabel, todayISO } from '../lib/format'
import { Segmented, toast } from './ui'

export default function PackageForm({ studentId, section, sections, onDone }: { studentId: string; section: Section; sections?: Section[]; onDone: () => void }) {
  const [sec, setSec] = useState<Section>(section)
  const [size, setSize] = useState<'5' | '10' | 'altro'>('10')
  const [custom, setCustom] = useState('')
  const [price, setPrice] = useState('')
  const [method, setMethod] = useState<Method>('contanti')
  const [date, setDate] = useState(todayISO())
  const [busy, setBusy] = useState(false)
  const n = size === 'altro' ? parseInt(custom) : +size
  const p = parseAmount(price)
  async function save() {
    if (!n || n < 1) { toast('Indica il numero di ingressi', true); return }
    if (isNaN(p) || p < 0) { toast('Inserisci il prezzo', true); return }
    setBusy(true)
    try {
      await api.addPackage({ student_id: studentId, section: sec, size: n, price: p, method, purchased_on: date, notes: null })
      toast(`Pacchetto da ${n} ingressi aggiunto`)
      onDone()
    } catch (e) { toast('Errore: ' + (e as Error).message, true) } finally { setBusy(false) }
  }
  return (
    <div className="space-y-4">
      {sections && sections.length > 1 && (
        <div><span className="label">Sezione</span>
          <Segmented value={sec} onChange={setSec} options={sections.map(s => ({ value: s, label: sectionLabel[s] }))} /></div>
      )}
      <div><span className="label">Ingressi</span>
        <Segmented value={size} onChange={setSize} options={[{ value: '5', label: '5 ingressi' }, { value: '10', label: '10 ingressi' }, { value: 'altro', label: 'Altro' }]} />
        {size === 'altro' && <input className="input mt-2" inputMode="numeric" placeholder="Numero di ingressi" value={custom} onChange={e => setCustom(e.target.value.replace(/\D/g, ''))} />}
      </div>
      <div><label className="label" htmlFor="pprice">Prezzo pagato (€)</label>
        <input id="pprice" className="input text-xl font-bold" inputMode="decimal" placeholder="0" value={price} onChange={e => setPrice(e.target.value)} /></div>
      <div><span className="label">Pagamento</span>
        <Segmented value={method} onChange={setMethod} options={[{ value: 'contanti', label: 'Contanti' }, { value: 'carta', label: 'Carta / Bancomat' }]} /></div>
      <div><label className="label" htmlFor="pdate">Data acquisto</label>
        <input id="pdate" type="date" className="input" value={date} onChange={e => setDate(e.target.value)} /></div>
      <button className="btn-primary w-full text-lg" onClick={save} disabled={busy}>Salva pacchetto</button>
    </div>
  )
}
