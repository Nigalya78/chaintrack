"use client"

import { useEffect, useState } from "react"
import { useSession } from "next-auth/react"
import Link from "next/link"
import { Card } from "@/components/ui/Card"
import { Button } from "@/components/ui/Button"
import { PageHeader } from "@/components/ui/PageHeader"
import { NumericInput } from "@/components/ui/NumericInput"
import { Package, Layers, Sparkles, Edit2 } from "lucide-react"

type ChainTypeItem = { id: string; code: string; name: string; chainsPerKg: number; active: boolean }
type InventoryItem = { type: string; quantity: number | string; unit: string }
type TypeBalance = { kanniKg: string; chains: string; finishedChains: string }

export default function InventoryPage() {
  const { data: session } = useSession()
  const [chainTypes, setChainTypes] = useState<ChainTypeItem[]>([])
  const [inventory, setInventory] = useState<InventoryItem[]>([])
  const [loading, setLoading] = useState(true)
  const [showEdit, setShowEdit] = useState(false)
  const [ef, setEf] = useState<Record<string, TypeBalance>>({})
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")

  useEffect(() => { if (session?.user) loadAll() }, [session])

  async function loadAll() {
    const [ctRes, invRes, obRes] = await Promise.all([
      fetch("/api/chain-types"),
      fetch("/api/inventory"),
      fetch("/api/opening-balance"),
    ])
    const cts: ChainTypeItem[] = ctRes.ok ? await ctRes.json() : []
    setChainTypes(cts)
    if (invRes.ok) setInventory(await invRes.json())
    if (obRes.ok) {
      const ob = await obRes.json()
      const next: Record<string, TypeBalance> = {}
      for (const ct of cts) {
        const entry = ob.balances?.[ct.code]
        next[ct.code] = {
          kanniKg: String(entry?.kanniKg ?? (ct.code === "OT" ? ob.kanniOtKg : ct.code === "MEDIUM" ? ob.kanniMediumKg : 0)),
          chains: String(entry?.chains ?? (ct.code === "OT" ? ob.otChains : ct.code === "MEDIUM" ? ob.mediumChains : 0)),
          finishedChains: String(
            entry?.finishedChains ??
              (ct.code === "OT" ? ob.finishingOtChains : ct.code === "MEDIUM" ? ob.finishingMediumChains : 0)
          ),
        }
      }
      setEf(next)
    }
    setLoading(false)
  }

  async function saveOB(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    setError("")
    try {
      const balances: Record<string, { kanniKg: number; chains: number; finishedChains: number }> = {}
      for (const ct of chainTypes) {
        const entry = ef[ct.code]
        balances[ct.code] = {
          kanniKg: parseFloat(entry?.kanniKg || "0") || 0,
          chains: parseInt(entry?.chains || "0") || 0,
          finishedChains: parseInt(entry?.finishedChains || "0") || 0,
        }
      }
      const res = await fetch("/api/opening-balance", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ balances }),
      })
      const d = await res.json().catch(() => null)
      if (!res.ok) {
        setError(d?.error || "Failed to update opening balance")
      } else {
        setShowEdit(false)
        await loadAll()
      }
    } catch {
      setError("Failed to update opening balance")
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <div className="p-6 text-sm text-[hsl(var(--foreground-muted))] animate-pulse">Loading…</div>

  const invMap = new Map(inventory.map(i => [i.type, Number(i.quantity) || 0]))

  return (
    <div>
      <PageHeader title="Inventory" subtitle="Live stock levels"
        action={
          <div className="flex items-center gap-2">
            <Link href="/chain-types">
              <Button variant="outline" size="sm"><Layers className="h-3.5 w-3.5" />Chain Types</Button>
            </Link>
            <Button variant="outline" size="sm" onClick={() => { setError(""); setShowEdit(!showEdit) }}>
              <Edit2 className="h-3.5 w-3.5" />{showEdit ? "Cancel" : "Edit Opening"}
            </Button>
          </div>
        }
      />

      {showEdit && (
        <Card title="Edit Opening Balance" className="mb-4">
          <form onSubmit={saveOB} className="space-y-4">
            {error && <div className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-sm text-red-700">{error}</div>}
            {chainTypes.map(ct => {
              const entry = ef[ct.code] || { kanniKg: "0", chains: "0", finishedChains: "0" }
              return (
                <div key={ct.id} className="space-y-2 pb-3 border-b border-border/50 last:border-0">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#C9922A]">{ct.name} ({ct.chainsPerKg}/kg)</p>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="space-y-1"><label className="block text-xs font-medium">Kanni (kg)</label><NumericInput step="0.001" min={0} value={entry.kanniKg} onChange={v => setEf(p => ({ ...p, [ct.code]: { ...entry, kanniKg: v } }))} /></div>
                    <div className="space-y-1"><label className="block text-xs font-medium">Unfinished Chains</label><NumericInput allowDecimal={false} min={0} value={entry.chains} onChange={v => setEf(p => ({ ...p, [ct.code]: { ...entry, chains: v } }))} /></div>
                    <div className="space-y-1"><label className="block text-xs font-medium">Finished Chains</label><NumericInput allowDecimal={false} min={0} value={entry.finishedChains} onChange={v => setEf(p => ({ ...p, [ct.code]: { ...entry, finishedChains: v } }))} /></div>
                  </div>
                </div>
              )
            })}
            <div className="flex gap-2">
              <Button type="submit" variant="gold" size="sm" disabled={saving}>{saving ? "Saving…" : "Save"}</Button>
              <Button type="button" variant="outline" size="sm" onClick={() => setShowEdit(false)}>Cancel</Button>
            </div>
          </form>
        </Card>
      )}

      <div className="space-y-4">
        {chainTypes.map(ct => {
          const kanniQty = invMap.get(`KANNI_${ct.code}`) ?? 0
          const chainQty = invMap.get(`CHAIN_${ct.code}`) ?? 0
          const finQty = invMap.get(`FINISHED_CHAIN_${ct.code}`) ?? 0
          const approxChains = Math.floor(kanniQty * ct.chainsPerKg)

          return (
            <div key={ct.id} className="space-y-2">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-foreground">{ct.name} <span className="text-xs font-normal text-[hsl(var(--foreground-muted))]">({ct.chainsPerKg} chains/kg)</span></h2>
                {!ct.active && <span className="text-[10px] px-2 py-0.5 rounded-full bg-muted text-[hsl(var(--foreground-muted))]">Inactive</span>}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-4">
                <div className="bg-white rounded-xl border border-border shadow-sm p-3 sm:p-4">
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <div>
                      <p className="text-[9px] sm:text-[10px] font-semibold uppercase tracking-wider text-[hsl(var(--foreground-muted))]">Raw material</p>
                      <p className="text-xs sm:text-sm font-semibold text-foreground mt-0.5">Kanni — {ct.name}</p>
                    </div>
                    <div className="p-1.5 sm:p-2 rounded-lg bg-amber-50 text-amber-600"><Layers className="h-4 w-4" /></div>
                  </div>
                  <p className="text-lg sm:text-2xl font-bold text-foreground leading-none">{kanniQty.toFixed(3)}<span className="text-xs font-normal text-[hsl(var(--foreground-muted))] ml-1">kg</span></p>
                  <p className="text-[9px] sm:text-xs text-[hsl(var(--foreground-muted))] mt-1">≈ {approxChains.toLocaleString()} chains</p>
                </div>

                <div className="bg-white rounded-xl border border-border shadow-sm p-3 sm:p-4">
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <div>
                      <p className="text-[9px] sm:text-[10px] font-semibold uppercase tracking-wider text-[hsl(var(--foreground-muted))]">Unfinished</p>
                      <p className="text-xs sm:text-sm font-semibold text-foreground mt-0.5">Chains — {ct.name}</p>
                    </div>
                    <div className="p-1.5 sm:p-2 rounded-lg bg-blue-50 text-blue-500"><Package className="h-4 w-4" /></div>
                  </div>
                  <p className="text-lg sm:text-2xl font-bold text-foreground leading-none">{chainQty.toLocaleString()}<span className="text-xs font-normal text-[hsl(var(--foreground-muted))] ml-1">pcs</span></p>
                </div>

                <div className="bg-white rounded-xl border border-border shadow-sm p-3 sm:p-4">
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <div>
                      <p className="text-[9px] sm:text-[10px] font-semibold uppercase tracking-wider text-[hsl(var(--foreground-muted))]">Ready</p>
                      <p className="text-xs sm:text-sm font-semibold text-foreground mt-0.5">Finished — {ct.name}</p>
                    </div>
                    <div className="p-1.5 sm:p-2 rounded-lg bg-emerald-50 text-emerald-600"><Sparkles className="h-4 w-4" /></div>
                  </div>
                  <p className="text-lg sm:text-2xl font-bold text-foreground leading-none">{finQty.toLocaleString()}<span className="text-xs font-normal text-[hsl(var(--foreground-muted))] ml-1">pcs</span></p>
                </div>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
