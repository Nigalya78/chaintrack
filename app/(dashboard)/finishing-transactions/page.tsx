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
type Vendor = { id: string; name: string; rateOt: number | string | null; rateMedium: number | string | null; rates?: Record<string, number> }
type FinishingTx = { id: string; vendorName: string; chainType: string; chainsGiven: number; finishedChainsReceived: number; ratePerPiece: number | string | null; transactionDate: string }

function getRate(v: Vendor | undefined, code: string): number | null {
  if (!v) return null
  if (v.rates && v.rates[code] !== undefined) return Number(v.rates[code])
  if (code === "OT" && v.rateOt != null) return Number(v.rateOt)
  if (code === "MEDIUM" && v.rateMedium != null) return Number(v.rateMedium)
  return null
}

export default function FinishingTransactionsPage() {
  const { data: session } = useSession()
  const [chainTypes, setChainTypes] = useState<ChainTypeItem[]>([])
  const [vendors, setVendors] = useState<Vendor[]>([])
  const [txs, setTxs] = useState<FinishingTx[]>([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState("")
  const [f, setF] = useState({ vendorId: "", chainType: "OT", chainsGiven: "0", finishedChainsReceived: "0", ratePerPiece: "", transactionDate: new Date().toISOString().slice(0, 10), notes: "" })

  const activeTypes = chainTypes.filter(c => c.active)
  const typeNameMap = new Map(chainTypes.map(c => [c.code, c.name]))
  const sel = vendors.find(v => v.id === f.vendorId)
  const defaultRate = getRate(sel, f.chainType)

  useEffect(() => { if (session?.user) load() }, [session])

  async function load() {
    const [ct, v, t] = await Promise.all([fetch("/api/chain-types"), fetch("/api/finishing-vendors"), fetch("/api/finishing-transactions")])
    if (ct.ok) {
      const cts: ChainTypeItem[] = await ct.json()
      setChainTypes(cts)
      const first = cts.find(c => c.active)?.code || cts[0]?.code
      if (first) setF(prev => cts.some(c => c.code === prev.chainType) ? prev : { ...prev, chainType: first })
    }
    if (v.ok) setVendors(await v.json())
    if (t.ok) setTxs(await t.json())
    setLoading(false)
  }

  function handleVendorOrTypeChange(vendorId: string, chainType: string) {
    const v = vendors.find(item => item.id === vendorId)
    const rate = getRate(v, chainType)
    setF(p => ({ ...p, vendorId, chainType, ratePerPiece: rate != null ? String(rate) : "" }))
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setError("")
    setSubmitting(true)
    try {
      const res = await fetch("/api/finishing-transactions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          vendorId: f.vendorId,
          chainType: f.chainType,
          chainsGiven: parseInt(f.chainsGiven) || 0,
          finishedChainsReceived: parseInt(f.finishedChainsReceived) || 0,
          ratePerPiece: f.ratePerPiece !== "" ? parseFloat(f.ratePerPiece) : null,
          transactionDate: f.transactionDate,
          notes: f.notes || null,
        }),
      })
      const d = await res.json().catch(() => null)
      if (!res.ok) {
        setError(d?.error || "Failed to save finishing transaction")
      } else {
        setShowForm(false)
        setF(prev => ({ vendorId: "", chainType: prev.chainType, chainsGiven: "0", finishedChainsReceived: "0", ratePerPiece: "", transactionDate: new Date().toISOString().slice(0, 10), notes: "" }))
        await load()
      }
    } catch {
      setError("Failed to save finishing transaction")
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) return <div className="p-6 text-sm text-[hsl(var(--foreground-muted))] animate-pulse">Loading…</div>

  return (
    <div>
      <PageHeader title="Finishing" subtitle="Chains sent to and received from finishing vendors"
        action={<Button variant="gold" size="sm" onClick={() => { setError(""); setShowForm(!showForm) }}>
          {showForm ? <><X className="h-4 w-4"/>Cancel</> : <><Plus className="h-4 w-4"/>Add</>}
        </Button>} />

      {showForm && (
        <Card title="New Finishing Transaction" className="mb-4">
          <form onSubmit={submit} className="space-y-4">
            {error && <div className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-sm text-red-700">{error}</div>}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="block text-sm font-medium">Vendor<span className="text-destructive ml-0.5">*</span></label>
                <select required value={f.vendorId} onChange={e => handleVendorOrTypeChange(e.target.value, f.chainType)} className={S.select}>
                  <option value="">Select vendor</option>
                  {vendors.map(v => <option key={v.id} value={v.id}>{v.name}</option>)}
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="block text-sm font-medium">Chain Type</label>
                <select value={f.chainType} onChange={e => handleVendorOrTypeChange(f.vendorId, e.target.value)} className={S.select}>
                  {activeTypes.map(ct => <option key={ct.id} value={ct.code}>{ct.name}</option>)}
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="block text-sm font-medium">Given<span className="text-destructive ml-0.5">*</span></label>
                <NumericInput allowDecimal={false} required min={0} value={f.chainsGiven} onChange={v => setF(p => ({ ...p, chainsGiven: v }))} placeholder="Chains sent" />
              </div>
              <div className="space-y-1.5">
                <label className="block text-sm font-medium">Finished Received<span className="text-destructive ml-0.5">*</span></label>
                <NumericInput allowDecimal={false} required min={0} value={f.finishedChainsReceived} onChange={v => setF(p => ({ ...p, finishedChainsReceived: v }))} placeholder="Chains back" />
              </div>
              <div className="space-y-1.5">
                <label className="block text-sm font-medium">Rate/Chain (₹)</label>
                <NumericInput step="0.01" min={0} value={f.ratePerPiece} onChange={v => setF(p => ({ ...p, ratePerPiece: v }))} placeholder={defaultRate != null ? String(defaultRate) : "Optional"} />
              </div>
              <div className="space-y-1.5">
                <label className="block text-sm font-medium">Date<span className="text-destructive ml-0.5">*</span></label>
                <input type="date" required value={f.transactionDate} onChange={e => setF(p => ({ ...p, transactionDate: e.target.value }))} className={S.date} />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <label className="block text-sm font-medium">Notes</label>
                <Input value={f.notes} onChange={e => setF(p => ({ ...p, notes: e.target.value }))} placeholder="Optional" />
              </div>
            </div>
            <Button type="submit" variant="gold" size="sm" disabled={submitting}>{submitting ? "Saving…" : "Save"}</Button>
          </form>
        </Card>
      )}

      <Card title="Transaction History" subtitle={`${txs.length} records`}>
        <DataTable
          columns={["Date", "Vendor", "Type", "Given", "Recv", "Rate"]}
          rows={txs.map(t => [t.transactionDate, t.vendorName, typeNameMap.get(t.chainType) || t.chainType, t.chainsGiven, t.finishedChainsReceived, t.ratePerPiece != null ? `₹${Number(t.ratePerPiece).toFixed(2)}` : "-"])}
        />
      </Card>
    </div>
  )
}
