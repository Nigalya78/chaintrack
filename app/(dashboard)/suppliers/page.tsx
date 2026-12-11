"use client"

import { useEffect, useState } from "react"
import { useSession } from "next-auth/react"
import { Card } from "@/components/ui/Card"
import { DataTable } from "@/components/ui/DataTable"
import { Button } from "@/components/ui/Button"
import { Input } from "@/components/ui/Input"
import { Dialog } from "@/components/ui/Dialog"
import { PageHeader } from "@/components/ui/PageHeader"
import { S } from "@/lib/form-styles"
import { Pencil, Trash2, Plus, X } from "lucide-react"

type Supplier = { id: string; name: string; phone: string; area: string|null }
type FD = { name: string; phone: string; area: string }
const empty: FD = { name: "", phone: "", area: "" }

export default function SuppliersPage() {
  const { data: session } = useSession()
  const [rows, setRows] = useState<Supplier[]>([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [fd, setFd] = useState<FD>(empty)
  const [edit, setEdit] = useState<Supplier|null>(null)
  const [ef, setEf] = useState<FD>(empty)
  const [saving, setSaving] = useState(false)
  const [del, setDel] = useState<Supplier|null>(null)
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState("")

  useEffect(() => { if (session?.user) load() }, [session])

  async function load() {
    const res = await fetch("/api/suppliers")
    if (res.ok) setRows(await res.json())
    setLoading(false)
  }

  async function create(e: React.FormEvent) {
    e.preventDefault()
    setError("")
    const res = await fetch("/api/suppliers", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(fd) })
    const d = await res.json().catch(() => null)
    if (!res.ok) setError(d?.error || "Failed to save supplier")
    else { setShowForm(false); setFd(empty); load() }
  }

  function openEdit(r: Supplier) { setError(""); setEdit(r); setEf({ name: r.name, phone: r.phone ?? "", area: r.area ?? "" }) }

  async function update(e: React.FormEvent) {
    e.preventDefault()
    if (!edit) return
    setError("")
    setSaving(true)
    const res = await fetch(`/api/suppliers/${edit.id}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(ef) })
    const d = await res.json().catch(() => null)
    if (!res.ok) setError(d?.error || "Failed to update supplier")
    else { setEdit(null); load() }
    setSaving(false)
  }

  async function doDelete() {
    if (!del) return
    setError("")
    setDeleting(true)
    const res = await fetch(`/api/suppliers/${del.id}`, { method: "DELETE" })
    const d = await res.json().catch(() => null)
    if (!res.ok) setError(d?.error || "Failed to delete supplier")
    else { setDel(null); load() }
    setDeleting(false)
  }

  if (loading) return <div className="p-6 text-sm text-[hsl(var(--foreground-muted))] animate-pulse">Loading…</div>

  return (
    <div>
      <PageHeader title="Suppliers" subtitle="Raw material suppliers"
        action={<Button variant="gold" size="sm" onClick={() => { setError(""); setShowForm(!showForm) }}>
          {showForm ? <><X className="h-4 w-4"/>Cancel</> : <><Plus className="h-4 w-4"/>Add</>}
        </Button>} />

      {showForm && (
        <Card title="New Supplier" className="mb-4">
          <form onSubmit={create} className="space-y-4">
            {error && <div className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-sm text-red-700">{error}</div>}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5"><label className="block text-sm font-medium">Name<span className="text-destructive ml-0.5">*</span></label><Input required value={fd.name} onChange={e => setFd(p => ({ ...p, name: e.target.value }))} placeholder="Supplier name" /></div>
              <div className="space-y-1.5"><label className="block text-sm font-medium">Phone<span className="text-destructive ml-0.5">*</span></label><Input type="tel" required value={fd.phone} onChange={e => setFd(p => ({ ...p, phone: e.target.value }))} placeholder="Phone number" /></div>
              <div className="space-y-1.5 sm:col-span-2"><label className="block text-sm font-medium">Area</label><Input value={fd.area} onChange={e => setFd(p => ({ ...p, area: e.target.value }))} placeholder="City / area (optional)" /></div>
            </div>
            <Button type="submit" variant="gold" size="sm">Save Supplier</Button>
          </form>
        </Card>
      )}

      <Card title="All Suppliers">
        <DataTable
          columns={["Name", "Phone", "Area", ""]}
          rows={rows.map(r => [
            r.name,
            r.phone || "-",
            r.area || "-",
            <div key={r.id+"a"} className="flex items-center gap-1">
              <button onClick={() => openEdit(r)} className={S.iconBtn} title="Edit"><Pencil className="h-3.5 w-3.5"/></button>
              <button onClick={() => { setError(""); setDel(r) }} className={S.iconBtnDanger} title="Delete"><Trash2 className="h-3.5 w-3.5"/></button>
            </div>,
          ])}
        />
      </Card>

      <Dialog open={edit !== null} onClose={() => setEdit(null)} title="Edit Supplier">
        <form onSubmit={update} className="space-y-3">
          {error && <div className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-sm text-red-700">{error}</div>}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5"><label className="block text-sm font-medium">Name<span className="text-destructive ml-0.5">*</span></label><Input required value={ef.name} onChange={e => setEf(p => ({ ...p, name: e.target.value }))} /></div>
            <div className="space-y-1.5"><label className="block text-sm font-medium">Phone<span className="text-destructive ml-0.5">*</span></label><Input type="tel" required value={ef.phone} onChange={e => setEf(p => ({ ...p, phone: e.target.value }))} /></div>
            <div className="space-y-1.5 sm:col-span-2"><label className="block text-sm font-medium">Area</label><Input value={ef.area} onChange={e => setEf(p => ({ ...p, area: e.target.value }))} /></div>
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" variant="outline" size="sm" onClick={() => setEdit(null)}>Cancel</Button>
            <Button type="submit" variant="gold" size="sm" disabled={saving}>{saving ? "Saving…" : "Save"}</Button>
          </div>
        </form>
      </Dialog>

      <Dialog open={del !== null} onClose={() => setDel(null)} title="Delete Supplier" description="This cannot be undone.">
        {error && <div className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-sm text-red-700 mb-3">{error}</div>}
        <p className="text-sm text-[hsl(var(--foreground-muted))] mb-4">Delete <span className="font-semibold text-foreground">{del?.name}</span>?</p>
        <div className="flex justify-end gap-2">
          <Button variant="outline" size="sm" onClick={() => setDel(null)}>Cancel</Button>
          <Button variant="danger" size="sm" onClick={doDelete} disabled={deleting}>{deleting ? "Deleting…" : "Delete"}</Button>
        </div>
      </Dialog>
    </div>
  )
}
