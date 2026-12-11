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

type ChainTypeItem = { id: string; code: string; name: string; chainsPerKg: number; active: boolean }
type Labourer = { id: string; name: string; rateOt: number | string | null; rateMedium: number | string | null; rates?: Record<string, number> }
type LabourTx = { id: string; labourerName: string; chainType: string; chainsGiven: number; chainsReceived: number; ratePerPiece: number | string | null; amountGiven: number | string | null; transactionDate: string }

function getRate(l: Labourer | undefined, code: string): number | null {
  if (!l) return null
  if (l.rates && l.rates[code] !== undefined) return Number(l.rates[code])
  if (code === "OT" && l.rateOt != null) return Number(l.rateOt)
  if (code === "MEDIUM" && l.rateMedium != null) return Number(l.rateMedium)
  return null
}

export default function LabourTransactionsPage() {
  const { data: session } = useSession()
  const [chainTypes, setChainTypes] = useState<ChainTypeItem[]>([])
  const [labourers, setLabourers] = useState<Labourer[]>([])
  const [txs, setTxs] = useState<LabourTx[]>([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState("")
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
      const res = await fetch("/api/labour-transactions", {
        method: "POST",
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
        setF(prev => ({ labourerId: "", chainType: prev.chainType, chainsGiven: "0", chainsReceived: "0", transactionDate: new Date().toISOString().slice(0, 10), notes: "" }))
        await load()
      }
    } catch {
      setError("Failed to save labour transaction")
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) return <div className="p-6 text-sm text-[hsl(var(--foreground-muted))] animate-pulse">Loading…</div>

  return (
    <div>
      <PageHeader title="Labour" subtitle="Chains given to and received from labourers"
        action={<Button variant="gold" size="sm" onClick={() => { setError(""); setShowForm(!showForm) }}>
          {showForm ? <><X className="h-4 w-4"/>Cancel</> : <><Plus className="h-4 w-4"/>Add</>}
        </Button>} />

      {showForm && (
        <Card title="New Labour Transaction" className="mb-4">
          <form onSubmit={submit} className="space-y-4">
            {error && <div className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-sm text-red-700">{error}</div>}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="block text-sm font-medium">Labourer<span className="text-destructive ml-0.5">*</span></label>
                <select required value={f.labourerId} onChange={e => setF(p => ({ ...p, labourerId: e.target.value }))} className={S.select}>
                  <option value="">Select labourer</option>
                  {labourers.map(l => <option key={l.id} value={l.id}>{l.name}</option>)}
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="block text-sm font-medium">Chain Type</label>
                <select value={f.chainType} onChange={e => setF(p => ({ ...p, chainType: e.target.value }))} className={S.select}>
                  {activeTypes.map(ct => <option key={ct.id} value={ct.code}>{ct.name}</option>)}
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="block text-sm font-medium">Given<span className="text-destructive ml-0.5">*</span></label>
                <NumericInput allowDecimal={false} required min={0} value={f.chainsGiven} onChange={v => setF(p => ({ ...p, chainsGiven: v }))} placeholder="Chains sent" />
              </div>
              <div className="space-y-1.5">
                <label className="block text-sm font-medium">Received<span className="text-destructive ml-0.5">*</span></label>
                <NumericInput allowDecimal={false} required min={0} value={f.chainsReceived} onChange={v => setF(p => ({ ...p, chainsReceived: v }))} placeholder="Chains back" />
              </div>
              <div className="space-y-1.5">
                <label className="block text-sm font-medium">Date<span className="text-destructive ml-0.5">*</span></label>
                <input type="date" required value={f.transactionDate} onChange={e => setF(p => ({ ...p, transactionDate: e.target.value }))} className={S.date} />
              </div>
              <div className="space-y-1.5">
                <label className="block text-sm font-medium">Notes</label>
                <Input value={f.notes} onChange={e => setF(p => ({ ...p, notes: e.target.value }))} placeholder="Optional" />
              </div>
            </div>
            {numRate != null && (
              <div className={S.infoBanner + " space-y-0.5"}>
                <p className="text-xs"><span className="font-semibold">Rate:</span> ₹{numRate}/{typeNameMap.get(f.chainType) || f.chainType} chain</p>
                {amtPrev && <p className="text-xs"><span className="font-semibold">Amount:</span> ₹{amtPrev}</p>}
              </div>
            )}
            <Button type="submit" variant="gold" size="sm" disabled={submitting}>{submitting ? "Saving…" : "Save"}</Button>
          </form>
        </Card>
      )}

      <Card title="Transaction History" subtitle={`${txs.length} records`}>
        <DataTable
          columns={["Date", "Labourer", "Type", "Given", "Recv", "Amt"]}
          rows={txs.map(t => [t.transactionDate, t.labourerName, typeNameMap.get(t.chainType) || t.chainType, t.chainsGiven, t.chainsReceived, t.amountGiven != null ? `₹${Number(t.amountGiven).toLocaleString()}` : "-"])}
        />
      </Card>
    </div>
  )
}
