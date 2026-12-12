"use client"

import { useEffect, useState } from "react"
import { useSession } from "next-auth/react"
import { Card } from "@/components/ui/Card"
import { DataTable } from "@/components/ui/DataTable"
import { Button } from "@/components/ui/Button"
import { PageHeader } from "@/components/ui/PageHeader"
import { NumericInput } from "@/components/ui/NumericInput"
import { S } from "@/lib/form-styles"
import { Plus, X } from "lucide-react"
import { useWebLanguage } from "@/lib/i18n"
import { RowActions } from "@/components/ui/RowActions"
import { ConfirmDelete } from "@/components/ui/ConfirmDelete"

type ChainTypeItem = { id: string; code: string; name: string; chainsPerKg: number; active: boolean }
type Supplier = { id: string; name: string }
type Purchase = { id: string; supplierId: string; supplierName: string; chainType: string; kilograms: number | string; packetCount: number; pricePerKg: number | string; totalCost: number | string; purchaseDate: string }

export default function PurchasesPage() {
  const { data: session } = useSession()
  const { t } = useWebLanguage()
  const [chainTypes, setChainTypes] = useState<ChainTypeItem[]>([])
  const [suppliers, setSuppliers] = useState<Supplier[]>([])
  const [purchases, setPurchases] = useState<Purchase[]>([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState("")
  const [editId, setEditId] = useState<string | null>(null)
  const [delRow, setDelRow] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [delError, setDelError] = useState("")
  const [f, setF] = useState({ supplierId: "", chainType: "OT", kilograms: "", pricePerKg: "", purchaseDate: new Date().toISOString().slice(0, 10) })

  const activeTypes = chainTypes.filter(c => c.active)
  const typeNameMap = new Map(chainTypes.map(c => [c.code, c.name]))
  const selectedType = chainTypes.find(c => c.code === f.chainType)
  const chainsPerKg = selectedType?.chainsPerKg ?? 24
  const autoPackets = f.kilograms ? Math.round(parseFloat(f.kilograms) * chainsPerKg) : 0
  const totalPrev = f.kilograms && f.pricePerKg ? (parseFloat(f.kilograms) * parseFloat(f.pricePerKg)).toFixed(2) : null

  useEffect(() => { if (session?.user) load() }, [session])

  async function load() {
    const [ct, s, p] = await Promise.all([fetch("/api/chain-types"), fetch("/api/suppliers"), fetch("/api/purchases")])
    if (ct.ok) {
      const cts: ChainTypeItem[] = await ct.json()
      setChainTypes(cts)
      const first = cts.find(c => c.active)?.code || cts[0]?.code
      if (first) setF(prev => cts.some(c => c.code === prev.chainType) ? prev : { ...prev, chainType: first })
    }
    if (s.ok) setSuppliers(await s.json())
    if (p.ok) setPurchases(await p.json())
    setLoading(false)
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setError("")
    setSubmitting(true)
    try {
      const res = await fetch(editId ? `/api/purchases/${editId}` : "/api/purchases", {
        method: editId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          supplierId: f.supplierId,
          chainType: f.chainType,
          kilograms: parseFloat(f.kilograms),
          pricePerKg: parseFloat(f.pricePerKg),
          purchaseDate: f.purchaseDate,
        }),
      })
      const d = await res.json().catch(() => null)
      if (!res.ok) {
        setError(d?.error || "Failed to save purchase")
      } else {
        setShowForm(false)
        setEditId(null)
        setF(prev => ({ supplierId: "", chainType: prev.chainType, kilograms: "", pricePerKg: "", purchaseDate: new Date().toISOString().slice(0, 10) }))
        await load()
      }
    } catch {
      setError("Failed to save purchase")
    } finally {
      setSubmitting(false)
    }
  }

  function startEdit(p: Purchase) {
    setError("")
    setEditId(p.id)
    setF({ supplierId: p.supplierId, chainType: p.chainType, kilograms: String(Number(p.kilograms)), pricePerKg: String(Number(p.pricePerKg)), purchaseDate: p.purchaseDate })
    setShowForm(true)
    window.scrollTo({ top: 0, behavior: "smooth" })
  }

  async function doDelete() {
    if (!delRow) return
    setDeleting(true); setDelError("")
    const res = await fetch(`/api/purchases/${delRow}`, { method: "DELETE" })
    const d = await res.json().catch(() => null)
    if (!res.ok) setDelError(d?.error || "Failed to delete")
    else { setDelRow(null); await load() }
    setDeleting(false)
  }

  if (loading) return <div className="p-6 text-sm text-[hsl(var(--foreground-muted))] animate-pulse">{t("loading")}</div>

  return (
    <div>
      <PageHeader title={t("purchasesTitle")} subtitle={t("purchasesSub")}
        action={<Button variant="gold" size="sm" onClick={() => { setError(""); if (showForm) { setEditId(null); setF(prev => ({ supplierId: "", chainType: prev.chainType, kilograms: "", pricePerKg: "", purchaseDate: new Date().toISOString().slice(0, 10) })) } setShowForm(!showForm) }}>
          {showForm ? <><X className="h-4 w-4"/>{t("cancel")}</> : <><Plus className="h-4 w-4"/>{t("add")}</>}
        </Button>} />

      {showForm && (
        <Card title={editId ? t("edit") : t("newPurchase")} className="mb-4">
          <form onSubmit={submit} className="space-y-4">
            {error && <div className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-sm text-red-700">{error}</div>}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="block text-sm font-medium">{t("supplierLabel")}<span className="text-destructive ml-0.5">*</span></label>
                <select required value={f.supplierId} onChange={e => setF(p => ({ ...p, supplierId: e.target.value }))} className={S.select}>
                  <option value="">{t("selectSupplier")}</option>
                  {suppliers.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="block text-sm font-medium">{t("chainTypeLabel")}</label>
                <select value={f.chainType} onChange={e => setF(p => ({ ...p, chainType: e.target.value }))} className={S.select}>
                  {activeTypes.map(ct => (
                    <option key={ct.id} value={ct.code}>{ct.name} ({ct.chainsPerKg}/{t("kg")})</option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="block text-sm font-medium">{t("kilogramsLabel")}<span className="text-destructive ml-0.5">*</span></label>
                <NumericInput step="0.001" required min={0.001} value={f.kilograms} onChange={v => setF(p => ({ ...p, kilograms: v }))} placeholder="e.g. 2.500" />
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs sm:text-sm font-medium text-[hsl(var(--foreground-muted))]">{t("chains")} ({chainsPerKg}/{t("kg")})</label>
                <div className="px-3.5 py-2.5 rounded-lg border border-border/50 bg-muted/40 text-sm">
                  {autoPackets > 0 ? <><span className="font-semibold text-foreground">{autoPackets.toLocaleString()}</span><span className="text-[hsl(var(--foreground-muted))] ml-1 text-xs">= {f.kilograms}{t("kg")} × {chainsPerKg}</span></> : <span className="text-[hsl(var(--foreground-muted))]">—</span>}
                </div>
              </div>
              <div className="space-y-1.5">
                <label className="block text-sm font-medium">{t("pricePerKgLabel")}<span className="text-destructive ml-0.5">*</span></label>
                <NumericInput step="0.01" required min={0} value={f.pricePerKg} onChange={v => setF(p => ({ ...p, pricePerKg: v }))} placeholder="e.g. 5500" />
              </div>
              <div className="space-y-1.5">
                <label className="block text-sm font-medium">{t("dateLabel")}<span className="text-destructive ml-0.5">*</span></label>
                <input type="date" required value={f.purchaseDate} onChange={e => setF(p => ({ ...p, purchaseDate: e.target.value }))} className={S.date} />
              </div>
            </div>
            {totalPrev && <div className={S.infoBanner}><span className="font-semibold">{t("totalLabel")}: ₹{totalPrev}</span><span className="opacity-70 ml-2 text-xs">({f.kilograms}{t("kg")} × ₹{f.pricePerKg})</span></div>}
            <Button type="submit" variant="gold" size="sm" disabled={submitting}>{submitting ? t("saving") : t("save")}</Button>
          </form>
        </Card>
      )}

      <Card title={t("purchaseHistory")} subtitle={`${purchases.length} ${t("recordsSuffix")}`}>
        <DataTable
          columns={[t("colDate"), t("supplierLabel"), t("colType"), t("kg"), t("chains"), t("totalLabel"), ""]}
          rows={purchases.map(p => [p.purchaseDate, p.supplierName, typeNameMap.get(p.chainType) || p.chainType, Number(p.kilograms).toFixed(3), p.packetCount.toLocaleString(), `₹${Number(p.totalCost).toLocaleString()}`, <RowActions key={p.id} onEdit={() => startEdit(p)} onDelete={() => { setDelError(""); setDelRow(p.id) }} />])}
        />
      </Card>

      <ConfirmDelete open={delRow !== null} onClose={() => { setDelRow(null); setDelError("") }} onConfirm={doDelete} busy={deleting} error={delError} />
    </div>
  )
}
