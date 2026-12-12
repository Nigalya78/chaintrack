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
import { FINISH_LENGTHS, lengthLabel, rateKey } from "@/lib/chain-lengths"

type ChainTypeItem = { id: string; code: string; name: string; chainsPerKg: number; active: boolean }
type Shop = { id: string; name: string; rateOt: number | string | null; rateMedium: number | string | null; rates?: Record<string, number> }
type Sale = { id: string; shopId: string; shopName: string; chainType: string; chainCount: number; length?: number; pricePerChain: number | string; totalAmount: number | string; saleDate: string }

function getRate(s: Shop | undefined, code: string): number | null {
  if (!s) return null
  if (s.rates && s.rates[code] !== undefined) return Number(s.rates[code])
  if (code === "OT" && s.rateOt != null) return Number(s.rateOt)
  if (code === "MEDIUM" && s.rateMedium != null) return Number(s.rateMedium)
  return null
}

export default function SalesPage() {
  const { data: session } = useSession()
  const { t } = useWebLanguage()
  const [chainTypes, setChainTypes] = useState<ChainTypeItem[]>([])
  const [shops, setShops] = useState<Shop[]>([])
  const [sales, setSales] = useState<Sale[]>([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState("")
  const [editId, setEditId] = useState<string | null>(null)
  const [delRow, setDelRow] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [delError, setDelError] = useState("")
  const [f, setF] = useState({ shopId: "", chainType: "OT", length: 24, chainCount: "", pricePerChain: "", saleDate: new Date().toISOString().slice(0, 10) })

  const activeTypes = chainTypes.filter(c => c.active)
  const typeNameMap = new Map(chainTypes.map(c => [c.code, c.name]))
  const totalPrev = f.chainCount && f.pricePerChain ? (parseFloat(f.chainCount) * parseFloat(f.pricePerChain)).toFixed(2) : null

  useEffect(() => { if (session?.user) load() }, [session])

  async function load() {
    const [ct, sh, sa] = await Promise.all([fetch("/api/chain-types"), fetch("/api/shops"), fetch("/api/sales")])
    if (ct.ok) {
      const cts: ChainTypeItem[] = await ct.json()
      setChainTypes(cts)
      const first = cts.find(c => c.active)?.code || cts[0]?.code
      if (first) setF(prev => cts.some(c => c.code === prev.chainType) ? prev : { ...prev, chainType: first })
    }
    if (sh.ok) setShops(await sh.json())
    if (sa.ok) setSales(await sa.json())
    setLoading(false)
  }

  function handleShopOrTypeChange(shopId: string, chainType: string, length: number = f.length) {
    const s = shops.find(item => item.id === shopId)
    const rate = getRate(s, rateKey(chainType, length))
    setF(p => ({ ...p, shopId, chainType, length, pricePerChain: rate != null ? String(rate) : p.pricePerChain }))
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setError("")
    setSubmitting(true)
    try {
      const res = await fetch(editId ? `/api/sales/${editId}` : "/api/sales", {
        method: editId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          shopId: f.shopId,
          chainType: f.chainType,
          length: f.length,
          chainCount: parseInt(f.chainCount),
          pricePerChain: parseFloat(f.pricePerChain),
          saleDate: f.saleDate,
        }),
      })
      const d = await res.json().catch(() => null)
      if (!res.ok) {
        setError(d?.error || "Failed to save sale")
      } else {
        setShowForm(false)
        setEditId(null)
        setF(prev => ({ shopId: "", chainType: prev.chainType, length: prev.length, chainCount: "", pricePerChain: "", saleDate: new Date().toISOString().slice(0, 10) }))
        await load()
      }
    } catch {
      setError("Failed to save sale")
    } finally {
      setSubmitting(false)
    }
  }

  function startEdit(sale: Sale) {
    setError("")
    setEditId(sale.id)
    setF({ shopId: sale.shopId, chainType: sale.chainType, length: sale.length ?? 24, chainCount: String(sale.chainCount), pricePerChain: String(Number(sale.pricePerChain)), saleDate: sale.saleDate })
    setShowForm(true)
    window.scrollTo({ top: 0, behavior: "smooth" })
  }

  async function doDelete() {
    if (!delRow) return
    setDeleting(true); setDelError("")
    const res = await fetch(`/api/sales/${delRow}`, { method: "DELETE" })
    const d = await res.json().catch(() => null)
    if (!res.ok) setDelError(d?.error || "Failed to delete")
    else { setDelRow(null); await load() }
    setDeleting(false)
  }

  if (loading) return <div className="p-6 text-sm text-[hsl(var(--foreground-muted))] animate-pulse">{t("loading")}</div>

  return (
    <div>
      <PageHeader title={t("salesTitle")} subtitle={t("salesSub")}
        action={<Button variant="gold" size="sm" onClick={() => { setError(""); if (showForm) { setEditId(null); setF(prev => ({ shopId: "", chainType: prev.chainType, length: 24, chainCount: "", pricePerChain: "", saleDate: new Date().toISOString().slice(0, 10) })) } setShowForm(!showForm) }}>
          {showForm ? <><X className="h-4 w-4"/>{t("cancel")}</> : <><Plus className="h-4 w-4"/>{t("add")}</>}
        </Button>} />

      {showForm && (
        <Card title={editId ? t("edit") : t("newSale")} className="mb-4">
          <form onSubmit={submit} className="space-y-4">
            {error && <div className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-sm text-red-700">{error}</div>}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="block text-sm font-medium">{t("shopLabel")}<span className="text-destructive ml-0.5">*</span></label>
                <select required value={f.shopId} onChange={e => handleShopOrTypeChange(e.target.value, f.chainType)} className={S.select}>
                  <option value="">{t("selectShop")}</option>
                  {shops.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="block text-sm font-medium">{t("chainTypeLabel")}</label>
                <select value={f.chainType} onChange={e => handleShopOrTypeChange(f.shopId, e.target.value)} className={S.select}>
                  {activeTypes.map(ct => <option key={ct.id} value={ct.code}>{ct.name}</option>)}
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="block text-sm font-medium">{t("finishedLengthLabel")}</label>
                <select value={f.length} onChange={e => handleShopOrTypeChange(f.shopId, f.chainType, parseInt(e.target.value))} className={S.select}>
                  {FINISH_LENGTHS.map(l => <option key={l} value={l}>{lengthLabel(l)}</option>)}
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="block text-sm font-medium">{t("chainsSoldLabel")}<span className="text-destructive ml-0.5">*</span></label>
                <NumericInput allowDecimal={false} required min={1} value={f.chainCount} onChange={v => setF(p => ({ ...p, chainCount: v }))} />
              </div>
              <div className="space-y-1.5">
                <label className="block text-sm font-medium">{t("ratePerChainLabel")}<span className="text-destructive ml-0.5">*</span></label>
                <NumericInput step="0.01" required min={0} value={f.pricePerChain} onChange={v => setF(p => ({ ...p, pricePerChain: v }))} />
              </div>
              <div className="space-y-1.5">
                <label className="block text-sm font-medium">{t("dateLabel")}<span className="text-destructive ml-0.5">*</span></label>
                <input type="date" required value={f.saleDate} onChange={e => setF(p => ({ ...p, saleDate: e.target.value }))} className={S.date} />
              </div>
            </div>
            {totalPrev && <div className={S.infoBanner}><span className="font-semibold">{t("totalLabel")}: ₹{totalPrev}</span><span className="opacity-70 ml-2 text-xs">({f.chainCount} × ₹{f.pricePerChain})</span></div>}
            <Button type="submit" variant="gold" size="sm" disabled={submitting}>{submitting ? t("saving") : t("saveSale")}</Button>
          </form>
        </Card>
      )}

      <Card title={t("historyTitle")} subtitle={`${sales.length} ${t("recordsSuffix")}`}>
        <DataTable
          columns={[t("colDate"), t("shopLabel"), t("colType"), t("finishedLengthLabel"), t("chains"), t("ratePerChainLabel"), t("totalLabel"), ""]}
          rows={sales.map(s => [s.saleDate, s.shopName, typeNameMap.get(s.chainType) || s.chainType, lengthLabel(s.length ?? 24), s.chainCount, s.pricePerChain != null ? `₹${Number(s.pricePerChain).toFixed(2)}` : "-", s.totalAmount != null ? `₹${Number(s.totalAmount).toLocaleString()}` : "-", <RowActions key={s.id} onEdit={() => startEdit(s)} onDelete={() => { setDelError(""); setDelRow(s.id) }} />])}
        />
      </Card>

      <ConfirmDelete open={delRow !== null} onClose={() => { setDelRow(null); setDelError("") }} onConfirm={doDelete} busy={deleting} error={delError} />
    </div>
  )
}
