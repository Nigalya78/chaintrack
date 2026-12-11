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
import { Plus, X, TrendingUp, TrendingDown } from "lucide-react"

type ChainTypeItem = { id: string; code: string; name: string; chainsPerKg: number; active: boolean }
type Adjustment = { id: string; type: string; quantity: number | string; reason: string; adjustmentDate: string }

export default function AdjustmentsPage() {
  const { data: session } = useSession()
  const [chainTypes, setChainTypes] = useState<ChainTypeItem[]>([])
  const [adjustments, setAdjustments] = useState<Adjustment[]>([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState("")
  const [f, setF] = useState({ inventoryType: "CHAIN_OT", quantity: "", adjustmentType: "ADD" as "ADD"|"REMOVE", reason: "", adjustmentDate: new Date().toISOString().slice(0, 10) })

  const options = chainTypes.flatMap(ct => [
    { value: `KANNI_${ct.code}`, label: `Kanni — ${ct.name} (kg)` },
    { value: `CHAIN_${ct.code}`, label: `Unfinished Chains — ${ct.name}` },
    { value: `FINISHED_CHAIN_${ct.code}`, label: `Finished Chains — ${ct.name}` },
  ])
  const labelMap = new Map(options.map(o => [o.value, o.label]))
  const isKanni = f.inventoryType.startsWith("KANNI_")

  useEffect(() => { if (session?.user) load() }, [session])

  async function load() {
    const [ct, adj] = await Promise.all([fetch("/api/chain-types"), fetch("/api/adjustments")])
    if (ct.ok) {
      const cts: ChainTypeItem[] = await ct.json()
      setChainTypes(cts)
      const first = cts[0]?.code
      if (first) {
        setF(prev => cts.some(c => prev.inventoryType.endsWith(`_${c.code}`)) ? prev : { ...prev, inventoryType: `CHAIN_${first}` })
      }
    }
    if (adj.ok) setAdjustments(await adj.json())
    setLoading(false)
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setError("")
    setSubmitting(true)
    try {
      const qty = isKanni ? parseFloat(f.quantity) : parseInt(f.quantity)
      const res = await fetch("/api/adjustments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...f, quantity: qty }),
      })
      const d = await res.json().catch(() => null)
      if (!res.ok) {
        setError(d?.error || "Failed to save adjustment")
      } else {
        setShowForm(false)
        setF(prev => ({ inventoryType: prev.inventoryType, quantity: "", adjustmentType: "ADD", reason: "", adjustmentDate: new Date().toISOString().slice(0, 10) }))
        await load()
      }
    } catch {
      setError("Failed to save adjustment")
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) return <div className="p-6 text-sm text-[hsl(var(--foreground-muted))] animate-pulse">Loading…</div>

  return (
    <div>
      <PageHeader title="Adjustments" subtitle="Manual stock corrections"
        action={<Button variant="gold" size="sm" onClick={() => { setError(""); setShowForm(!showForm) }}>
          {showForm ? <><X className="h-4 w-4"/>Cancel</> : <><Plus className="h-4 w-4"/>Add</>}
        </Button>} />

      {showForm && (
        <Card title="New Adjustment" className="mb-4">
          <form onSubmit={submit} className="space-y-4">
            {error && <div className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-sm text-red-700">{error}</div>}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="block text-sm font-medium">Inventory Item</label>
                <select value={f.inventoryType} onChange={e => setF(p => ({ ...p, inventoryType: e.target.value, quantity: "" }))} className={S.select}>
                  {options.map(opt => (
                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="block text-sm font-medium">Type</label>
                <select value={f.adjustmentType} onChange={e => setF(p => ({ ...p, adjustmentType: e.target.value as "ADD"|"REMOVE" }))} className={S.select}>
                  <option value="ADD">Add Stock</option>
                  <option value="REMOVE">Remove Stock</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="block text-sm font-medium">Quantity ({isKanni ? "kg" : "chains"})<span className="text-destructive ml-0.5">*</span></label>
                <NumericInput
                  allowDecimal={isKanni}
                  step={isKanni ? "0.001" : undefined}
                  required
                  min={isKanni ? 0.001 : 1}
                  value={f.quantity}
                  onChange={v => setF(p => ({ ...p, quantity: v }))}
                  placeholder={isKanni ? "Kilograms (e.g. 1.500)" : "Number of chains"}
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-sm font-medium">Date<span className="text-destructive ml-0.5">*</span></label>
                <input type="date" required value={f.adjustmentDate} onChange={e => setF(p => ({ ...p, adjustmentDate: e.target.value }))} className={S.date} />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <label className="block text-sm font-medium">Reason<span className="text-destructive ml-0.5">*</span></label>
                <Input required value={f.reason} onChange={e => setF(p => ({ ...p, reason: e.target.value }))} placeholder="e.g. Damaged stock, count correction" />
              </div>
            </div>
            <Button type="submit" variant="gold" size="sm" disabled={submitting}>{submitting ? "Saving…" : "Save"}</Button>
          </form>
        </Card>
      )}

      <Card title="History" subtitle={`${adjustments.length} records`}>
        <DataTable
          columns={["Date", "Type", "Action", "Qty", "Reason"]}
          rows={adjustments.map(a => {
            const qty = Math.abs(Number(a.quantity))
            const unitLabel = a.type.startsWith("KANNI_") ? `${qty.toFixed(3)} kg` : `${qty} pcs`
            return [
              a.adjustmentDate,
              labelMap.get(a.type) ?? a.type.replace(/_/g, " "),
              <span key={a.id} className={`inline-flex items-center gap-1 text-[10px] font-medium px-1.5 py-0.5 rounded-full ${Number(a.quantity) >= 0 ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"}`}>
                {Number(a.quantity) >= 0 ? <TrendingUp className="h-2.5 w-2.5" /> : <TrendingDown className="h-2.5 w-2.5" />}
                {Number(a.quantity) >= 0 ? "Added" : "Removed"}
              </span>,
              unitLabel,
              a.reason,
            ]
          })}
        />
      </Card>
    </div>
  )
}
