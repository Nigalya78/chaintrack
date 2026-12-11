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

type ChainTypeItem = {
  id: string
  code: string
  name: string
  chainsPerKg: number
  active: boolean
}

export default function ChainTypesPage() {
  const { data: session } = useSession()
  const [rows, setRows] = useState<ChainTypeItem[]>([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [name, setName] = useState("")
  const [chainsPerKg, setChainsPerKg] = useState("24")
  const [edit, setEdit] = useState<ChainTypeItem | null>(null)
  const [eName, setEName] = useState("")
  const [ePerKg, setEPerKg] = useState("")
  const [eActive, setEActive] = useState(true)
  const [saving, setSaving] = useState(false)
  const [del, setDel] = useState<ChainTypeItem | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState("")

  useEffect(() => {
    if (session?.user) load()
  }, [session])

  async function load() {
    const res = await fetch("/api/chain-types")
    if (res.ok) setRows(await res.json())
    setLoading(false)
  }

  async function create(e: React.FormEvent) {
    e.preventDefault()
    setError("")
    const res = await fetch("/api/chain-types", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, chainsPerKg: parseInt(chainsPerKg) }),
    })
    const d = await res.json().catch(() => null)
    if (!res.ok) setError(d?.error || "Failed to create chain type")
    else {
      setShowForm(false)
      setName("")
      setChainsPerKg("24")
      load()
    }
  }

  function openEdit(r: ChainTypeItem) {
    setError("")
    setEdit(r)
    setEName(r.name)
    setEPerKg(String(r.chainsPerKg))
    setEActive(r.active)
  }

  async function update(e: React.FormEvent) {
    e.preventDefault()
    if (!edit) return
    setError("")
    setSaving(true)
    const res = await fetch(`/api/chain-types/${edit.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: eName, chainsPerKg: parseInt(ePerKg), active: eActive }),
    })
    const d = await res.json().catch(() => null)
    if (!res.ok) setError(d?.error || "Failed to update chain type")
    else {
      setEdit(null)
      load()
    }
    setSaving(false)
  }

  async function doDelete() {
    if (!del) return
    setError("")
    setDeleting(true)
    const res = await fetch(`/api/chain-types/${del.id}`, { method: "DELETE" })
    const d = await res.json().catch(() => null)
    if (!res.ok) setError(d?.error || "Failed to delete chain type")
    else {
      setDel(null)
      load()
    }
    setDeleting(false)
  }

  if (loading) return <div className="p-6 text-sm text-[hsl(var(--foreground-muted))] animate-pulse">Loading…</div>

  return (
    <div>
      <PageHeader
        title="Chain Types"
        subtitle="Configure chain varieties and chains per kg"
        action={
          <Button variant="gold" size="sm" onClick={() => { setError(""); setShowForm(!showForm) }}>
            {showForm ? <><X className="h-4 w-4" />Cancel</> : <><Plus className="h-4 w-4" />Add</>}
          </Button>
        }
      />

      {showForm && (
        <Card title="New Chain Type" className="mb-4">
          <form onSubmit={create} className="space-y-4">
            {error && <div className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-sm text-red-700">{error}</div>}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="block text-sm font-medium">Name<span className="text-destructive ml-0.5">*</span></label>
                <Input required value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. OT, Medium" />
              </div>
              <div className="space-y-1.5">
                <label className="block text-sm font-medium">Chains per Kg<span className="text-destructive ml-0.5">*</span></label>
                <NumericInput allowDecimal={false} required min={1} value={chainsPerKg} onChange={setChainsPerKg} placeholder="e.g. 50" />
              </div>
            </div>
            <Button type="submit" variant="gold" size="sm">Save Chain Type</Button>
          </form>
        </Card>
      )}

      <Card title="Configured Chain Types" subtitle={`${rows.length} type${rows.length !== 1 ? "s" : ""}`}>
        <DataTable
          columns={["Name", "Code", "Chains / Kg", "Status", ""]}
          rows={rows.map((r) => [
            r.name,
            r.code,
            `${r.chainsPerKg} / kg`,
            <span
              key={r.id}
              className={`inline-flex text-[10px] font-medium px-1.5 py-0.5 rounded-full ${
                r.active ? "bg-emerald-50 text-emerald-700" : "bg-muted text-[hsl(var(--foreground-muted))]"
              }`}
            >
              {r.active ? "Active" : "Inactive"}
            </span>,
            <div key={r.id + "a"} className="flex items-center gap-1">
              <button onClick={() => openEdit(r)} className={S.iconBtn} title="Edit">
                <Pencil className="h-3.5 w-3.5" />
              </button>
              <button onClick={() => { setError(""); setDel(r) }} className={S.iconBtnDanger} title="Delete">
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>,
          ])}
        />
      </Card>

      <Dialog open={edit !== null} onClose={() => setEdit(null)} title={`Edit ${edit?.name || "Chain Type"}`}>
        <form onSubmit={update} className="space-y-3">
          {error && <div className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-sm text-red-700">{error}</div>}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="block text-sm font-medium">Name<span className="text-destructive ml-0.5">*</span></label>
              <Input required value={eName} onChange={(e) => setEName(e.target.value)} placeholder="e.g. OT, Medium" />
            </div>
            <div className="space-y-1.5">
              <label className="block text-sm font-medium">Chains per Kg<span className="text-destructive ml-0.5">*</span></label>
              <NumericInput allowDecimal={false} required min={1} value={ePerKg} onChange={setEPerKg} />
            </div>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={eActive} onChange={(e) => setEActive(e.target.checked)} />
            Active in transaction &amp; rate forms
          </label>
          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" variant="outline" size="sm" onClick={() => setEdit(null)}>Cancel</Button>
            <Button type="submit" variant="gold" size="sm" disabled={saving}>{saving ? "Saving…" : "Save"}</Button>
          </div>
        </form>
      </Dialog>

      <Dialog open={del !== null} onClose={() => setDel(null)} title="Delete Chain Type" description="Unused chain types can be deleted.">
        {error && <div className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-sm text-red-700 mb-3">{error}</div>}
        <p className="text-sm text-[hsl(var(--foreground-muted))] mb-4">
          Delete <span className="font-semibold text-foreground">{del?.name}</span>?
        </p>
        <div className="flex justify-end gap-2">
          <Button variant="outline" size="sm" onClick={() => setDel(null)}>Cancel</Button>
          <Button variant="danger" size="sm" onClick={doDelete} disabled={deleting}>{deleting ? "Deleting…" : "Delete"}</Button>
        </div>
      </Dialog>
    </div>
  )
}
