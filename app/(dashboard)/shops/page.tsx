"use client"

import { useEffect, useState } from "react"
import { useSession } from "next-auth/react"
import { Card } from "@/components/ui/Card"
import { DataTable } from "@/components/ui/DataTable"
import { Button } from "@/components/ui/Button"
import { Input } from "@/components/ui/Input"
import { Dialog } from "@/components/ui/Dialog"
import { PageHeader } from "@/components/ui/PageHeader"
import { NumericInput } from "@/components/ui/NumericInput"
import { S } from "@/lib/form-styles"
import { Pencil, Trash2, Plus, X } from "lucide-react"
import { useWebLanguage } from "@/lib/i18n"
import { lengthSlots } from "@/lib/chain-lengths"

type ChainTypeItem = { id: string; code: string; name: string; chainsPerKg: number; active: boolean }
type Shop = { id: string; name: string; phone: string|null; area: string|null; rateOt: number|null; rateMedium: number|null; rates?: Record<string, number>; active: boolean }

function getRateStrings(cts: ChainTypeItem[], r?: Shop): Record<string, string> {
  const out: Record<string, string> = {}
  for (const s of lengthSlots(cts)) {
    const val = r?.rates?.[s.key] ?? (s.length !== 24 ? undefined : s.key === "OT" ? r?.rateOt : s.key === "MEDIUM" ? r?.rateMedium : undefined)
    out[s.key] = val != null ? String(val) : ""
  }
  return out
}

function toRatesPayload(raw: Record<string, string>): Record<string, number> {
  const out: Record<string, number> = {}
  for (const [k, v] of Object.entries(raw)) {
    if (v.trim() !== "") {
      const n = parseFloat(v)
      if (Number.isFinite(n) && n >= 0) out[k] = n
    }
  }
  return out
}

export default function ShopsPage() {
  const { data: session } = useSession()
  const { t } = useWebLanguage()
  const [chainTypes, setChainTypes] = useState<ChainTypeItem[]>([])
  const [rows, setRows] = useState<Shop[]>([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [fd, setFd] = useState({ name: "", phone: "", area: "", rates: {} as Record<string, string> })
  const [edit, setEdit] = useState<Shop|null>(null)
  const [ef, setEf] = useState({ name: "", phone: "", area: "", rates: {} as Record<string, string> })
  const [saving, setSaving] = useState(false)
  const [del, setDel] = useState<Shop|null>(null)
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState("")

  useEffect(() => { if (session?.user) load() }, [session])

  async function load() {
    const [ct, res] = await Promise.all([fetch("/api/chain-types"), fetch("/api/shops")])
    if (ct.ok) setChainTypes(await ct.json())
    if (res.ok) setRows(await res.json())
    setLoading(false)
  }

  async function create(e: React.FormEvent) {
    e.preventDefault()
    setError("")
    const res = await fetch("/api/shops", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: fd.name, phone: fd.phone, area: fd.area, rates: toRatesPayload(fd.rates) }),
    })
    const d = await res.json().catch(() => null)
    if (!res.ok) setError(d?.error || "Failed to save shop")
    else { setShowForm(false); setFd({ name: "", phone: "", area: "", rates: {} }); load() }
  }

  function openEdit(r: Shop) {
    setError("")
    setEdit(r)
    setEf({ name: r.name, phone: r.phone ?? "", area: r.area ?? "", rates: getRateStrings(chainTypes, r) })
  }

  async function update(e: React.FormEvent) {
    e.preventDefault()
    if (!edit) return
    setError("")
    setSaving(true)
    const res = await fetch(`/api/shops/${edit.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: ef.name, phone: ef.phone, area: ef.area, rates: toRatesPayload(ef.rates) }),
    })
    const d = await res.json().catch(() => null)
    if (!res.ok) setError(d?.error || "Failed to update shop")
    else { setEdit(null); load() }
    setSaving(false)
  }

  async function doDelete() {
    if (!del) return
    setError("")
    setDeleting(true)
    const res = await fetch(`/api/shops/${del.id}`, { method: "DELETE" })
    const d = await res.json().catch(() => null)
    if (!res.ok) setError(d?.error || "Failed to delete shop")
    else { setDel(null); load() }
    setDeleting(false)
  }

  if (loading) return <div className="p-6 text-sm text-[hsl(var(--foreground-muted))] animate-pulse">{t("loading")}</div>

  const activeTypes = chainTypes.filter(c => c.active)

  return (
    <div>
      <PageHeader title={t("navShops")} subtitle={`${rows.length} ${t("recordsSuffix")}`}
        action={<Button variant="gold" size="sm" onClick={() => { setError(""); setShowForm(!showForm) }}>
          {showForm ? <><X className="h-4 w-4"/>{t("cancel")}</> : <><Plus className="h-4 w-4"/>{t("add")}</>}
        </Button>} />

      {showForm && (
        <Card title={`${t("add")} — ${t("shopLabel")}`} className="mb-4">
          <form onSubmit={create} className="space-y-4">
            {error && <div className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-sm text-red-700">{error}</div>}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5"><label className="block text-sm font-medium">{t("nameLabel")}<span className="text-destructive ml-0.5">*</span></label><Input required value={fd.name} onChange={e => setFd(p => ({ ...p, name: e.target.value }))} placeholder={t("nameLabel")} /></div>
              <div className="space-y-1.5"><label className="block text-sm font-medium">{t("phoneLabel")}</label><Input type="tel" value={fd.phone} onChange={e => setFd(p => ({ ...p, phone: e.target.value }))} placeholder={t("optional")} /></div>
              <div className="space-y-1.5"><label className="block text-sm font-medium">{t("areaLabel")}</label><Input value={fd.area} onChange={e => setFd(p => ({ ...p, area: e.target.value }))} placeholder={t("optional")} /></div>
              {lengthSlots(activeTypes).map(s => (
                <div key={s.key} className="space-y-1.5">
                  <label className="block text-sm font-medium">{s.label} {t("rateSuffix")}</label>
                  <NumericInput step="0.01" min={0} value={fd.rates[s.key] ?? ""} onChange={v => setFd(p => ({ ...p, rates: { ...p.rates, [s.key]: v } }))} placeholder={t("optional")} />
                </div>
              ))}
            </div>
            <Button type="submit" variant="gold" size="sm">{t("save")}</Button>
          </form>
        </Card>
      )}

      <Card title={t("navShops")}>
        <DataTable
          columns={[t("nameLabel"), t("phoneLabel"), t("areaLabel"), t("rateSuffix"), t("statusLabel"), ""]}
          rows={rows.map(r => {
            const rateSummary = lengthSlots(chainTypes)
              .map(sl => {
                const v = r.rates?.[sl.key] ?? (sl.length !== 24 ? undefined : sl.key === "OT" ? r.rateOt : sl.key === "MEDIUM" ? r.rateMedium : undefined)
                return v != null ? `${sl.label}: ₹${v}` : null
              })
              .filter(Boolean)
              .join(" · ") || "-"
            return [
              r.name, r.phone||"-", r.area||"-",
              rateSummary,
              <span key={r.id} className={`inline-flex text-[10px] font-medium px-1.5 py-0.5 rounded-full ${r.active ? "bg-emerald-50 text-emerald-700" : "bg-muted text-[hsl(var(--foreground-muted))]"}`}>{r.active ? t("active") : t("inactive")}</span>,
              <div key={r.id+"a"} className="flex items-center gap-1">
                <button onClick={() => openEdit(r)} className={S.iconBtn} title={t("edit")}><Pencil className="h-3.5 w-3.5"/></button>
                <button onClick={() => { setError(""); setDel(r) }} className={S.iconBtnDanger} title={t("delete")}><Trash2 className="h-3.5 w-3.5"/></button>
              </div>,
            ]
          })}
        />
      </Card>

      <Dialog open={edit !== null} onClose={() => setEdit(null)} title={`${t("edit")} — ${t("shopLabel")}`}>
        <form onSubmit={update} className="space-y-3">
          {error && <div className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-sm text-red-700">{error}</div>}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5"><label className="block text-sm font-medium">{t("nameLabel")}<span className="text-destructive ml-0.5">*</span></label><Input required value={ef.name} onChange={e => setEf(p => ({ ...p, name: e.target.value }))} /></div>
            <div className="space-y-1.5"><label className="block text-sm font-medium">{t("phoneLabel")}</label><Input type="tel" value={ef.phone} onChange={e => setEf(p => ({ ...p, phone: e.target.value }))} /></div>
            <div className="space-y-1.5"><label className="block text-sm font-medium">{t("areaLabel")}</label><Input value={ef.area} onChange={e => setEf(p => ({ ...p, area: e.target.value }))} /></div>
            {lengthSlots(activeTypes).map(s => (
              <div key={s.key} className="space-y-1.5">
                <label className="block text-sm font-medium">{s.label} {t("rateSuffix")}</label>
                <NumericInput step="0.01" min={0} value={ef.rates[s.key] ?? ""} onChange={v => setEf(p => ({ ...p, rates: { ...p.rates, [s.key]: v } }))} />
              </div>
            ))}
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" variant="outline" size="sm" onClick={() => setEdit(null)}>{t("cancel")}</Button>
            <Button type="submit" variant="gold" size="sm" disabled={saving}>{saving ? t("saving") : t("saveChanges")}</Button>
          </div>
        </form>
      </Dialog>

      <Dialog open={del !== null} onClose={() => setDel(null)} title={t("delete")} description={t("cannotUndo")}>
        {error && <div className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-sm text-red-700 mb-3">{error}</div>}
        <p className="text-sm text-[hsl(var(--foreground-muted))] mb-4">{t("delete")} <span className="font-semibold text-foreground">{del?.name}</span>?</p>
        <div className="flex justify-end gap-2">
          <Button variant="outline" size="sm" onClick={() => setDel(null)}>{t("cancel")}</Button>
          <Button variant="danger" size="sm" onClick={doDelete} disabled={deleting}>{deleting ? t("deleting") : t("delete")}</Button>
        </div>
      </Dialog>
    </div>
  )
}
