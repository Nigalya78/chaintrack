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
import { Plus, X, TrendingUp, TrendingDown, Edit2 } from "lucide-react"
import { useWebLanguage } from "@/lib/i18n"
import { FINISH_LENGTHS, finishedInvType, lengthLabel } from "@/lib/chain-lengths"

type ChainTypeItem = { id: string; code: string; name: string; chainsPerKg: number; active: boolean }
type Adjustment = { id: string; type: string; quantity: number | string; reason: string; adjustmentDate: string }
type TypeBalance = { kanniKg: string; chains: string; finishedChains: string }

export default function AdjustmentsPage() {
  const { data: session } = useSession()
  const { t } = useWebLanguage()
  const [chainTypes, setChainTypes] = useState<ChainTypeItem[]>([])
  const [adjustments, setAdjustments] = useState<Adjustment[]>([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [showOB, setShowOB] = useState(false)
  const [obEf, setObEf] = useState<Record<string, TypeBalance>>({})
  const [obSaving, setObSaving] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState("")
  const [f, setF] = useState({
    inventoryType: "CHAIN_OT",
    quantity: "",
    adjustmentType: "ADD" as "ADD" | "REMOVE",
    reason: "",
    adjustmentDate: new Date().toISOString().slice(0, 10),
  })

  const options = chainTypes.flatMap(ct => [
    { value: `KANNI_${ct.code}`, label: `${t("kanniKg")} — ${ct.name}` },
    { value: `CHAIN_${ct.code}`, label: `${t("unfinishedChains")} — ${ct.name}` },
    ...FINISH_LENGTHS.map(l => ({ value: finishedInvType(ct.code, l), label: `${t("finishedChains")} — ${ct.name} ${lengthLabel(l)}` })),
  ])
  const labelMap = new Map(options.map(o => [o.value, o.label]))
  const isKanni = f.inventoryType.startsWith("KANNI_")

  useEffect(() => { if (session?.user) load() }, [session])

  async function load() {
    const [ct, adj, obRes] = await Promise.all([
      fetch("/api/chain-types"),
      fetch("/api/adjustments"),
      fetch("/api/opening-balance"),
    ])
    let cts: ChainTypeItem[] = []
    if (ct.ok) {
      cts = await ct.json()
      setChainTypes(cts)
      const first = cts[0]?.code
      if (first) {
        setF(prev =>
          cts.some(c => prev.inventoryType.endsWith(`_${c.code}`))
            ? prev
            : { ...prev, inventoryType: `CHAIN_${first}` }
        )
      }
    }
    if (adj.ok) setAdjustments(await adj.json())
    if (obRes.ok) {
      const ob = await obRes.json()
      const next: Record<string, TypeBalance> = {}
      for (const item of cts) {
        const entry = ob.balances?.[item.code]
        next[item.code] = {
          kanniKg: String(entry?.kanniKg ?? (item.code === "OT" ? ob.kanniOtKg : item.code === "MEDIUM" ? ob.kanniMediumKg : 0)),
          chains: String(entry?.chains ?? (item.code === "OT" ? ob.otChains : item.code === "MEDIUM" ? ob.mediumChains : 0)),
          finishedChains: String(
            entry?.finishedChains ??
              (item.code === "OT" ? ob.finishingOtChains : item.code === "MEDIUM" ? ob.finishingMediumChains : 0)
          ),
        }
      }
      setObEf(next)
    }
    setLoading(false)
  }

  async function saveOB(e: React.FormEvent) {
    e.preventDefault()
    setObSaving(true)
    setError("")
    try {
      const balances: Record<string, { kanniKg: number; chains: number; finishedChains: number }> = {}
      for (const ct of chainTypes) {
        const entry = obEf[ct.code]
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
        setShowOB(false)
        await load()
      }
    } catch {
      setError("Failed to update opening balance")
    } finally {
      setObSaving(false)
    }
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
        setF(prev => ({
          inventoryType: prev.inventoryType,
          quantity: "",
          adjustmentType: "ADD",
          reason: "",
          adjustmentDate: new Date().toISOString().slice(0, 10),
        }))
        await load()
      }
    } catch {
      setError("Failed to save adjustment")
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) return <div className="p-6 text-sm text-[hsl(var(--foreground-muted))] animate-pulse">{t("loading")}</div>

  return (
    <div>
      <PageHeader
        title={t("adjustmentsTitle")}
        subtitle={t("adjustmentsSubtitle")}
        action={
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setError("")
                setShowOB(!showOB)
                setShowForm(false)
              }}
            >
              {showOB ? <><X className="h-3.5 w-3.5" />{t("cancel")}</> : <><Edit2 className="h-3.5 w-3.5" />{t("editOpening")}</>}
            </Button>
            <Button
              variant="gold"
              size="sm"
              onClick={() => {
                setError("")
                setShowForm(!showForm)
                setShowOB(false)
              }}
            >
              {showForm ? <><X className="h-4 w-4" />{t("cancel")}</> : <><Plus className="h-4 w-4" />{t("add")}</>}
            </Button>
          </div>
        }
      />

      {showOB && (
        <Card title={t("editOpeningTitle")} subtitle={t("editOpeningSub")} className="mb-4">
          <form onSubmit={saveOB} className="space-y-4">
            {error && <div className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-sm text-red-700">{error}</div>}
            {chainTypes.map(ct => {
              const entry = obEf[ct.code] || { kanniKg: "0", chains: "0", finishedChains: "0" }
              return (
                <div key={ct.id} className="space-y-2 pb-3 border-b border-border/50 last:border-0">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#C9922A]">
                    {ct.name} ({ct.chainsPerKg}/{t("kg")})
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="space-y-1">
                      <label className="block text-xs font-medium">{t("kanniKg")}</label>
                      <NumericInput
                        step="0.001"
                        min={0}
                        value={entry.kanniKg}
                        onChange={v => setObEf(p => ({ ...p, [ct.code]: { ...entry, kanniKg: v } }))}
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="block text-xs font-medium">{t("unfinishedChains")}</label>
                      <NumericInput
                        allowDecimal={false}
                        min={0}
                        value={entry.chains}
                        onChange={v => setObEf(p => ({ ...p, [ct.code]: { ...entry, chains: v } }))}
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="block text-xs font-medium">{t("finishedChains")}</label>
                      <NumericInput
                        allowDecimal={false}
                        min={0}
                        value={entry.finishedChains}
                        onChange={v => setObEf(p => ({ ...p, [ct.code]: { ...entry, finishedChains: v } }))}
                      />
                    </div>
                  </div>
                </div>
              )
            })}
            <div className="flex gap-2">
              <Button type="submit" variant="gold" size="sm" disabled={obSaving}>
                {obSaving ? t("saving") : t("saveOpening")}
              </Button>
              <Button type="button" variant="outline" size="sm" onClick={() => setShowOB(false)}>
                {t("cancel")}
              </Button>
            </div>
          </form>
        </Card>
      )}

      {showForm && (
        <Card title={t("newAdjustment")} className="mb-4">
          <form onSubmit={submit} className="space-y-4">
            {error && <div className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-sm text-red-700">{error}</div>}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="block text-sm font-medium">{t("inventoryItem")}</label>
                <select
                  value={f.inventoryType}
                  onChange={e => setF(p => ({ ...p, inventoryType: e.target.value, quantity: "" }))}
                  className={S.select}
                >
                  {options.map(opt => (
                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="block text-sm font-medium">{t("typeLabel")}</label>
                <select
                  value={f.adjustmentType}
                  onChange={e => setF(p => ({ ...p, adjustmentType: e.target.value as "ADD" | "REMOVE" }))}
                  className={S.select}
                >
                  <option value="ADD">{t("addStock")}</option>
                  <option value="REMOVE">{t("removeStock")}</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="block text-sm font-medium">
                  {t("quantityLabel")} ({isKanni ? t("kg") : t("chains")})<span className="text-destructive ml-0.5">*</span>
                </label>
                <NumericInput
                  allowDecimal={isKanni}
                  step={isKanni ? "0.001" : undefined}
                  required
                  min={isKanni ? 0.001 : 1}
                  value={f.quantity}
                  onChange={v => setF(p => ({ ...p, quantity: v }))}
                  placeholder={isKanni ? "e.g. 1.500" : "e.g. 25"}
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-sm font-medium">
                  {t("dateLabel")}<span className="text-destructive ml-0.5">*</span>
                </label>
                <input
                  type="date"
                  required
                  value={f.adjustmentDate}
                  onChange={e => setF(p => ({ ...p, adjustmentDate: e.target.value }))}
                  className={S.date}
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <label className="block text-sm font-medium">
                  {t("reasonLabel")}<span className="text-destructive ml-0.5">*</span>
                </label>
                <Input
                  required
                  value={f.reason}
                  onChange={e => setF(p => ({ ...p, reason: e.target.value }))}
                  placeholder={t("reasonPlaceholder")}
                />
              </div>
            </div>
            <Button type="submit" variant="gold" size="sm" disabled={submitting}>
              {submitting ? t("saving") : t("save")}
            </Button>
          </form>
        </Card>
      )}

      <Card title={t("historyTitle")} subtitle={`${adjustments.length} ${t("recordsSuffix")}`}>
        <DataTable
          columns={[t("colDate"), t("colType"), t("colAction"), t("colQty"), t("colReason")]}
          rows={adjustments.map(a => {
            const qty = Math.abs(Number(a.quantity))
            const unitLabel = a.type.startsWith("KANNI_") ? `${qty.toFixed(3)} ${t("kg")}` : `${qty} ${t("pcs")}`
            return [
              a.adjustmentDate,
              labelMap.get(a.type) ?? a.type.replace(/_/g, " "),
              <span
                key={a.id}
                className={`inline-flex items-center gap-1 text-[10px] font-medium px-1.5 py-0.5 rounded-full ${
                  Number(a.quantity) >= 0 ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"
                }`}
              >
                {Number(a.quantity) >= 0 ? <TrendingUp className="h-2.5 w-2.5" /> : <TrendingDown className="h-2.5 w-2.5" />}
                {Number(a.quantity) >= 0 ? t("badgeAdded") : t("badgeRemoved")}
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
