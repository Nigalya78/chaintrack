"use client"

import { useEffect, useState } from "react"
import { useSession } from "next-auth/react"
import { Card } from "@/components/ui/Card"
import { DataTable } from "@/components/ui/DataTable"
import { Button } from "@/components/ui/Button"
import { Input } from "@/components/ui/Input"
import { PageHeader } from "@/components/ui/PageHeader"
import { NumericInput } from "@/components/ui/NumericInput"
import { S } from "@/lib/form-styles"
import { Plus, X } from "lucide-react"
import { useWebLanguage } from "@/lib/i18n"
import { RowActions } from "@/components/ui/RowActions"
import { ConfirmDelete } from "@/components/ui/ConfirmDelete"

type ChainTypeItem = { id: string; code: string; name: string; chainsPerKg: number; active: boolean }
type Labourer = { id: string; name: string; rateOt: number | string | null; rateMedium: number | string | null; rates?: Record<string, number> }
type LabourTx = { id: string; labourerId: string; notes?: string | null; labourerName: string; chainType: string; chainsGiven: number; chainsReceived: number; ratePerPiece: number | string | null; amountGiven: number | string | null; transactionDate: string }

function getRate(l: Labourer | undefined, code: string): number | null {
  if (!l) return null
  if (l.rates && l.rates[code] !== undefined) return Number(l.rates[code])
  if (code === "OT" && l.rateOt != null) return Number(l.rateOt)
  if (code === "MEDIUM" && l.rateMedium != null) return Number(l.rateMedium)
  return null
}

export default function LabourTransactionsPage() {
  const { data: session } = useSession()
  const { t } = useWebLanguage()
  const [chainTypes, setChainTypes] = useState<ChainTypeItem[]>([])
  const [labourers, setLabourers] = useState<Labourer[]>([])
  const [txs, setTxs] = useState<LabourTx[]>([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState("")
  const [editId, setEditId] = useState<string | null>(null)
  const [delRow, setDelRow] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [delError, setDelError] = useState("")
  const [f, setF] = useState({ labourerId: "", chainType: "OT", chainsGiven: "0", chainsReceived: "0", transactionDate: new Date().toISOString().slice(0, 10), notes: "" })

  const activeTypes = chainTypes.filter(c => c.active)
  const typeNameMap = new Map(chainTypes.map(c => [c.code, c.name]))
  const sel = labourers.find(l => l.id === f.labourerId)
  const numRate = getRate(sel, f.chainType)
  const amtPrev = numRate != null && f.chainsReceived ? (numRate * (parseInt(f.chainsReceived) || 0)).toFixed(2) : null

  useEffect(() => { if (session?.user) load() }, [session])

  async function load() {
    const [ct, l, t] = await Promise.all([fetch("/api/chain-types"), fetch("/api/labourers"), fetch("/api/labour-transactions")])
    if (ct.ok) {
      const cts: ChainTypeItem[] = await ct.json()
      setChainTypes(cts)
      const first = cts.find(c => c.active)?.code || cts[0]?.code
      if (first) setF(prev => cts.some(c => c.code === prev.chainType) ? prev : { ...prev, chainType: first })
    }
    if (l.ok) setLabourers(await l.json())
    if (t.ok) setTxs(await t.json())
    setLoading(false)
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setError("")
    setSubmitting(true)
    try {
      const res = await fetch(editId ? `/api/labour-transactions/${editId}` : "/api/labour-transactions", {
        method: editId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          labourerId: f.labourerId,
          chainType: f.chainType,
          chainsGiven: parseInt(f.chainsGiven) || 0,
          chainsReceived: parseInt(f.chainsReceived) || 0,
          transactionDate: f.transactionDate,
          notes: f.notes || null,
        }),
      })
      const d = await res.json().catch(() => null)
      if (!res.ok) {
        setError(d?.error || "Failed to save labour transaction")
      } else {
        setShowForm(false)
        setEditId(null)
        setF(prev => ({ labourerId: "", chainType: prev.chainType, chainsGiven: "0", chainsReceived: "0", transactionDate: new Date().toISOString().slice(0, 10), notes: "" }))
        await load()
      }
    } catch {
      setError("Failed to save labour transaction")
    } finally {
      setSubmitting(false)
    }
  }

  function startEdit(tx: LabourTx) {
    setError("")
    setEditId(tx.id)
    setF({ labourerId: tx.labourerId, chainType: tx.chainType, chainsGiven: String(tx.chainsGiven), chainsReceived: String(tx.chainsReceived), transactionDate: tx.transactionDate, notes: tx.notes ?? "" })
    setShowForm(true)
    window.scrollTo({ top: 0, behavior: "smooth" })
  }

  async function doDelete() {
    if (!delRow) return
    setDeleting(true); setDelError("")
    const res = await fetch(`/api/labour-transactions/${delRow}`, { method: "DELETE" })
    const d = await res.json().catch(() => null)
    if (!res.ok) setDelError(d?.error || "Failed to delete")
    else { setDelRow(null); await load() }
    setDeleting(false)
  }

  if (loading) return <div className="p-6 text-sm text-[hsl(var(--foreground-muted))] animate-pulse">{t("loading")}</div>

  return (
    <div>
      <PageHeader title={t("labourTxTitle")} subtitle={t("labourTxSub")}
        action={<Button variant="gold" size="sm" onClick={() => { setError(""); if (showForm) { setEditId(null); setF(prev => ({ labourerId: "", chainType: prev.chainType, chainsGiven: "0", chainsReceived: "0", transactionDate: new Date().toISOString().slice(0, 10), notes: "" })) } setShowForm(!showForm) }}>
          {showForm ? <><X className="h-4 w-4"/>{t("cancel")}</> : <><Plus className="h-4 w-4"/>{t("add")}</>}
        </Button>} />

      {showForm && (
        <Card title={editId ? t("edit") : t("newLabourTx")} className="mb-4">
          <form onSubmit={submit} className="space-y-4">
            {error && <div className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-sm text-red-700">{error}</div>}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="block text-sm font-medium">{t("labourerLabel")}<span className="text-destructive ml-0.5">*</span></label>
                <select required value={f.labourerId} onChange={e => setF(p => ({ ...p, labourerId: e.target.value }))} className={S.select}>
                  <option value="">{t("selectLabourer")}</option>
                  {labourers.map(l => <option key={l.id} value={l.id}>{l.name}</option>)}
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="block text-sm font-medium">{t("chainTypeLabel")}</label>
                <select value={f.chainType} onChange={e => setF(p => ({ ...p, chainType: e.target.value }))} className={S.select}>
                  {activeTypes.map(ct => <option key={ct.id} value={ct.code}>{ct.name}</option>)}
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="block text-sm font-medium">{t("chainsGivenLabel")}<span className="text-destructive ml-0.5">*</span></label>
                <NumericInput allowDecimal={false} required min={0} value={f.chainsGiven} onChange={v => setF(p => ({ ...p, chainsGiven: v }))} />
              </div>
              <div className="space-y-1.5">
                <label className="block text-sm font-medium">{t("chainsReceivedLabel")}<span className="text-destructive ml-0.5">*</span></label>
                <NumericInput allowDecimal={false} required min={0} value={f.chainsReceived} onChange={v => setF(p => ({ ...p, chainsReceived: v }))} />
              </div>
              <div className="space-y-1.5">
                <label className="block text-sm font-medium">{t("dateLabel")}<span className="text-destructive ml-0.5">*</span></label>
                <input type="date" required value={f.transactionDate} onChange={e => setF(p => ({ ...p, transactionDate: e.target.value }))} className={S.date} />
              </div>
              <div className="space-y-1.5">
                <label className="block text-sm font-medium">{t("notesLabel")}</label>
                <Input value={f.notes} onChange={e => setF(p => ({ ...p, notes: e.target.value }))} placeholder={t("optional")} />
              </div>
            </div>
            {numRate != null && (
              <div className={S.infoBanner + " space-y-0.5"}>
                <p className="text-xs">₹{numRate} / {typeNameMap.get(f.chainType) || f.chainType}</p>
                {amtPrev && <p className="text-xs font-semibold">{t("totalLabel")}: ₹{amtPrev}</p>}
              </div>
            )}
            <Button type="submit" variant="gold" size="sm" disabled={submitting}>{submitting ? t("saving") : t("saveTx")}</Button>
          </form>
        </Card>
      )}

      <Card title={t("historyTitle")} subtitle={`${txs.length} ${t("recordsSuffix")}`}>
        <DataTable
          columns={[t("colDate"), t("labourerLabel"), t("colType"), t("chainsGivenLabel"), t("chainsReceivedLabel"), t("totalLabel"), ""]}
          rows={txs.map(tx => [tx.transactionDate, tx.labourerName, typeNameMap.get(tx.chainType) || tx.chainType, tx.chainsGiven, tx.chainsReceived, tx.amountGiven != null ? `₹${Number(tx.amountGiven).toLocaleString()}` : "-", <RowActions key={tx.id} onEdit={() => startEdit(tx)} onDelete={() => { setDelError(""); setDelRow(tx.id) }} />])}
        />
      </Card>

      <ConfirmDelete open={delRow !== null} onClose={() => { setDelRow(null); setDelError("") }} onConfirm={doDelete} busy={deleting} error={delError} />
    </div>
  )
}
