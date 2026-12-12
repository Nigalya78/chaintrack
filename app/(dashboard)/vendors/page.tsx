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
import { Select } from "@/components/ui/Select"
import { S } from "@/lib/form-styles"
import { Pencil, Trash2, Plus, X } from "lucide-react"
import { useWebLanguage } from "@/lib/i18n"
import { PeopleTotals } from "@/components/PeopleTotals"
import { lengthSlots } from "@/lib/chain-lengths"

type ChainTypeItem = { id: string; code: string; name: string; chainsPerKg: number; active: boolean }
type Vendor = { id: string; name: string; phone: string|null; area: string|null; type: "SUPPLIER"|"FINISHING"; rateOt: number|null; rateMedium: number|null; rates?: Record<string, number> }

function getRateStrings(cts: ChainTypeItem[], r?: Vendor): Record<string, string> {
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

// A finishing vendor must have a finishing rate (24") for at least one chain type.
function hasBaseRate(cts: ChainTypeItem[], raw: Record<string, string>): boolean {
  return cts.filter(c => c.active).some(c => {
    const n = parseFloat(raw[c.code] ?? "")
    return Number.isFinite(n) && n >= 0
  })
}

export default function VendorsPage() {
  const { data: session } = useSession()
  const { t } = useWebLanguage()
  const [chainTypes, setChainTypes] = useState<ChainTypeItem[]>([])
  const [rows, setRows] = useState<Vendor[]>([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [fd, setFd] = useState({ name: "", phone: "", area: "", type: "SUPPLIER" as "SUPPLIER"|"FINISHING", rates: {} as Record<string, string> })
  const [edit, setEdit] = useState<Vendor|null>(null)
  const [ef, setEf] = useState({ name: "", phone: "", area: "", type: "SUPPLIER" as "SUPPLIER"|"FINISHING", rates: {} as Record<string, string> })
  const [saving, setSaving] = useState(false)
  const [del, setDel] = useState<Vendor|null>(null)
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState("")

  useEffect(() => { if (session?.user) load() }, [session])

  async function load() {
    const [ct, res] = await Promise.all([fetch("/api/chain-types"), fetch("/api/vendors")])
    if (ct.ok) setChainTypes(await ct.json())
    if (res.ok) setRows(await res.json())
    setLoading(false)
  }

  async function create(e: React.FormEvent) {
    e.preventDefault()
    setError("")
    if (fd.type === "FINISHING" && !hasBaseRate(chainTypes, fd.rates)) {
      setError(t("finishingRateRequired"))
      return
    }
    const res = await fetch("/api/vendors", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: fd.name, phone: fd.phone, area: fd.area, type: fd.type, rates: toRatesPayload(fd.rates) }),
    })
    const d = await res.json().catch(() => null)
    if (!res.ok) setError(d?.error || "Failed to save vendor")
    else { setShowForm(false); setFd({ name: "", phone: "", area: "", type: "SUPPLIER", rates: {} }); load() }
  }

  function openEdit(r: Vendor) {
    setError("")
    setEdit(r)
    setEf({ name: r.name, phone: r.phone ?? "", area: r.area ?? "", type: r.type, rates: getRateStrings(chainTypes, r) })
  }

  async function update(e: React.FormEvent) {
    e.preventDefault()
    if (!edit) return
    setError("")
    if (edit.type === "FINISHING" && !hasBaseRate(chainTypes, ef.rates)) {
      setError(t("finishingRateRequired"))
      return
    }
    setSaving(true)
    const res = await fetch(`/api/vendors/${edit.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: edit.type, name: ef.name, phone: ef.phone, area: ef.area, rates: toRatesPayload(ef.rates) }),
    })
    const d = await res.json().catch(() => null)
    if (!res.ok) setError(d?.error || "Failed to update vendor")
    else { setEdit(null); load() }
    setSaving(false)
  }

  async function doDelete() {
    if (!del) return
    setError("")
    setDeleting(true)
    const res = await fetch(`/api/vendors/${del.id}?type=${del.type}`, { method: "DELETE" })
    const d = await res.json().catch(() => null)
    if (!res.ok) setError(d?.error || "Failed to delete vendor")
    else { setDel(null); load() }
    setDeleting(false)
  }

  if (loading) return <div className="p-6 text-sm text-[hsl(var(--foreground-muted))] animate-pulse">{t("loading")}</div>

  const activeTypes = chainTypes.filter(c => c.active)

  return (
    <div>
      <PageHeader title={t("navVendors")} subtitle={`${rows.length} ${t("recordsSuffix")}`}
        action={<Button variant="gold" size="sm" onClick={() => { setError(""); setShowForm(!showForm) }}>
          {showForm ? <><X className="h-4 w-4"/>{t("cancel")}</> : <><Plus className="h-4 w-4"/>{t("add")}</>}
        </Button>} />

      {showForm && (
        <Card title={`${t("add")} — ${t("navVendors")}`} className="mb-4">
          <form onSubmit={create} className="space-y-4">
            {error && <div className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-sm text-red-700">{error}</div>}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="block text-sm font-medium">{t("typeLabel")}</label>
                <Select value={fd.type} onChange={e => setFd(p => ({ ...p, type: e.target.value as "SUPPLIER"|"FINISHING" }))}>
                  <option value="SUPPLIER">{t("supplierLabel")}</option>
                  <option value="FINISHING">{t("finishingVendorLabel")}</option>
                </Select>
              </div>
              <div className="space-y-1.5"><label className="block text-sm font-medium">{t("nameLabel")}<span className="text-destructive ml-0.5">*</span></label><Input required value={fd.name} onChange={e => setFd(p => ({ ...p, name: e.target.value }))} placeholder={t("nameLabel")} /></div>
              <div className="space-y-1.5"><label className="block text-sm font-medium">{t("phoneLabel")}</label><Input type="tel" value={fd.phone} onChange={e => setFd(p => ({ ...p, phone: e.target.value }))} placeholder={t("optional")} /></div>
              <div className="space-y-1.5"><label className="block text-sm font-medium">{t("areaLabel")}</label><Input value={fd.area} onChange={e => setFd(p => ({ ...p, area: e.target.value }))} placeholder={t("optional")} /></div>
              {fd.type === "FINISHING" && lengthSlots(activeTypes).map(s => (
                <div key={s.key} className="space-y-1.5">
                  <label className="block text-sm font-medium">{s.label} {t("rateSuffix")}</label>
                  <NumericInput step="0.01" min={0} value={fd.rates[s.key] ?? ""} onChange={v => setFd(p => ({ ...p, rates: { ...p.rates, [s.key]: v } }))} />
                </div>
              ))}
            </div>
            <Button type="submit" variant="gold" size="sm">{t("save")}</Button>
          </form>
        </Card>
      )}

      <PeopleTotals kind="vendors" chainTypes={chainTypes} />

      <Card title={t("navVendors")}>
        <DataTable
          columns={[t("typeLabel"), t("nameLabel"), t("phoneLabel"), t("rateSuffix"), ""]}
          rows={rows.map(r => {
            const rateSummary = r.type === "FINISHING"
              ? lengthSlots(chainTypes)
                  .map(sl => {
                    const v = r.rates?.[sl.key] ?? (sl.length !== 24 ? undefined : sl.key === "OT" ? r.rateOt : sl.key === "MEDIUM" ? r.rateMedium : undefined)
                    return v != null ? `${sl.label}: ₹${v}` : null
                  })
                  .filter(Boolean)
                  .join(" · ") || "-"
              : "-"
            return [
              <span key={r.id} className={`inline-flex text-[10px] font-medium px-1.5 py-0.5 rounded-full ${r.type === "FINISHING" ? "bg-violet-50 text-violet-700" : "bg-blue-50 text-blue-700"}`}>{r.type === "FINISHING" ? t("navFinishing") : t("supplierLabel")}</span>,
              r.name, r.phone || "-",
              rateSummary,
              <div key={r.id+"a"} className="flex items-center gap-1">
                <button onClick={() => openEdit(r)} className={S.iconBtn} title={t("edit")}><Pencil className="h-3.5 w-3.5"/></button>
                <button onClick={() => { setError(""); setDel(r) }} className={S.iconBtnDanger} title={t("delete")}><Trash2 className="h-3.5 w-3.5"/></button>
              </div>,
            ]
          })}
        />
      </Card>

      <Dialog open={edit !== null} onClose={() => setEdit(null)} title={`${t("edit")} — ${edit?.type === "FINISHING" ? t("finishingVendorLabel") : t("supplierLabel")}`}>
        <form onSubmit={update} className="space-y-3">
          {error && <div className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-sm text-red-700">{error}</div>}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5"><label className="block text-sm font-medium">{t("nameLabel")}<span className="text-destructive ml-0.5">*</span></label><Input required value={ef.name} onChange={e => setEf(p => ({ ...p, name: e.target.value }))} /></div>
            <div className="space-y-1.5"><label className="block text-sm font-medium">{t("phoneLabel")}</label><Input type="tel" value={ef.phone} onChange={e => setEf(p => ({ ...p, phone: e.target.value }))} /></div>
            <div className="space-y-1.5"><label className="block text-sm font-medium">{t("areaLabel")}</label><Input value={ef.area} onChange={e => setEf(p => ({ ...p, area: e.target.value }))} /></div>
            {edit?.type === "FINISHING" && lengthSlots(activeTypes).map(s => (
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
