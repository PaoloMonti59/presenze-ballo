import type { Tx } from './types'
import { GROUPS, groupOf, totals, methodText } from './accounting'
import { fmtDate } from './format'

const eur = (n: number) => n.toLocaleString('it-IT', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €'

export async function exportExcel(list: Tx[], from: string, to: string) {
  const XLSX = await import('xlsx')
  const wb = XLSX.utils.book_new()
  const period = from === to ? fmtDate(from) : `${fmtDate(from)} - ${fmtDate(to)}`
  const tot = totals(list)
  const sum: (string | number)[][] = [['Estratto conto Scuola di Ballo'], ['Periodo', period], [], ['Voce', 'Movimenti', 'Contanti €', 'Carta/Bancomat €', 'Totale €']]
  for (const g of GROUPS) { const t = totals(list.filter(x => groupOf(x) === g.key)); sum.push([g.label, t.n, t.contanti, t.carta, t.totale]) }
  sum.push(['TOTALE GENERALE', tot.n, tot.contanti, tot.carta, tot.totale])
  const ws0 = XLSX.utils.aoa_to_sheet(sum); ws0['!cols'] = [{ wch: 30 }, { wch: 11 }, { wch: 13 }, { wch: 17 }, { wch: 12 }]
  XLSX.utils.book_append_sheet(wb, ws0, 'Riepilogo')
  const sheet = (rows: Tx[], withGroup: boolean) => {
    const head = ['Data', 'Tesserato', 'Descrizione', ...(withGroup ? ['Sezione'] : []), 'Metodo', 'Importo €']
    const data = rows.map(t => [new Date(t.date + 'T12:00:00'), t.student_name, t.detail, ...(withGroup ? [GROUPS.find(g => g.key === groupOf(t))!.label] : []), methodText(t.method), t.amount])
    const tt = totals(rows)
    const pad = withGroup ? ['', '', '', ''] : ['', '', '']
    const ws = XLSX.utils.aoa_to_sheet([head, ...data, [], [...pad, 'Contanti', tt.contanti], [...pad, 'Carta/Bancomat', tt.carta], [...pad, 'TOTALE', tt.totale]], { cellDates: true, dateNF: 'dd/mm/yyyy' })
    ws['!cols'] = [{ wch: 12 }, { wch: 26 }, { wch: 28 }, ...(withGroup ? [{ wch: 26 }] : []), { wch: 16 }, { wch: 12 }]
    return ws
  }
  for (const g of GROUPS) XLSX.utils.book_append_sheet(wb, sheet(list.filter(x => groupOf(x) === g.key), false), g.key === 'quota' ? 'Quote associative' : g.label)
  XLSX.utils.book_append_sheet(wb, sheet(list, true), 'Tutti i movimenti')
  XLSX.writeFile(wb, `estratto-conto_${from}_${to}.xlsx`)
}

export async function exportPdf(list: Tx[], from: string, to: string) {
  const { jsPDF } = await import('jspdf')
  const autoTable = (await import('jspdf-autotable')).default
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  const period = from === to ? fmtDate(from, { day: 'numeric', month: 'long', year: 'numeric' }) : `dal ${fmtDate(from, { day: 'numeric', month: 'long', year: 'numeric' })} al ${fmtDate(to, { day: 'numeric', month: 'long', year: 'numeric' })}`
  doc.setFontSize(18); doc.text('Estratto conto - Scuola di Ballo', 14, 18)
  doc.setFontSize(11); doc.setTextColor(90); doc.text(`Periodo: ${period}`, 14, 25)
  doc.text(`Generato il ${new Date().toLocaleDateString('it-IT')}`, 14, 31); doc.setTextColor(0)
  const tot = totals(list)
  autoTable(doc, {
    startY: 37, head: [['Voce', 'Movimenti', 'Contanti', 'Carta/Bancomat', 'Totale']],
    body: [...GROUPS.map(g => { const t = totals(list.filter(x => groupOf(x) === g.key)); return [g.label, String(t.n), eur(t.contanti), eur(t.carta), eur(t.totale)] })],
    foot: [['TOTALE GENERALE', String(tot.n), eur(tot.contanti), eur(tot.carta), eur(tot.totale)]],
    theme: 'grid', headStyles: { fillColor: [79, 125, 140] }, footStyles: { fillColor: [40, 48, 52], halign: 'right' },
    columnStyles: { 1: { halign: 'center' }, 2: { halign: 'right' }, 3: { halign: 'right' }, 4: { halign: 'right' } },
  })
  for (const g of GROUPS) {
    const rows = list.filter(x => groupOf(x) === g.key)
    const t = totals(rows)
    let y = (doc as any).lastAutoTable.finalY + 10
    if (y > 260) { doc.addPage(); y = 18 }
    doc.setFontSize(13); doc.text(g.label, 14, y)
    autoTable(doc, {
      startY: y + 3, head: [['Data', 'Tesserato', 'Descrizione', 'Metodo', 'Importo']],
      body: rows.length ? rows.map(r => [fmtDate(r.date, { day: '2-digit', month: '2-digit', year: 'numeric' }), r.student_name, r.detail, methodText(r.method), eur(r.amount)]) : [['', 'Nessun movimento', '', '', '']],
      foot: [['', '', '', 'Contanti', eur(t.contanti)], ['', '', '', 'Carta/Bancomat', eur(t.carta)], ['', '', '', 'Totale', eur(t.totale)]],
      theme: 'striped', headStyles: { fillColor: g.key === 'folk' ? [112, 142, 104] : g.key === 'bg' ? [79, 125, 140] : [176, 141, 87] },
      footStyles: { fillColor: [245, 245, 250], textColor: 20, halign: 'right' }, columnStyles: { 4: { halign: 'right' } },
    })
  }
  doc.save(`estratto-conto_${from}_${to}.pdf`)
}
