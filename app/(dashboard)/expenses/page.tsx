"use client"

import { useEffect, useState } from "react"
import { useSession } from "next-auth/react"
import { Card } from "@/components/ui/Card"
import { DataTable } from "@/components/ui/DataTable"
import { Button } from "@/components/ui/Button"
import { Input } from "@/components/ui/Input"
import { PageHeader } from "@/components/ui/PageHeader"
import { NumericInput } from "@/components/ui/NumericInput"
import { RowActions } from "@/components/ui/RowActions"
import { ConfirmDelete } from "@/components/ui/ConfirmDelete"
import { S } from "@/lib/form-styles"
import { Plus, X } from "lucide-react"
import { useWebLanguage } from "@/lib/i18n"

type Expense = { id: string; amount: number; note: string; expenseDate: string }
const today = () => new Date().toISOString().slice(0, 10)

export default function ExpensesPage() {
  const { data: session } = useSession()
  const { t } = useWebLanguage()
  const [rows, setRows] = useState<Expense[]>([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState("")
  const [editId, setEditId] = useState<string | null>(null)
  const [delRow, setDelRow] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [delError, setDelError] = useState("")
  const [from, setFrom] = useState("")
  const [to, setTo] = useState("")
  const [f, setF] = useState({ amount: "", note: "", expenseDate: today() })

  useEffect(() => { if (session?.user) load() }, [session, from, to])

  async function load() {
    const q = new URLSearchParams()
    if (from) q.set("from", from)
    if (to) q.set("to", to)
    const res = await fetch(`/api/expenses?${q}`)
    if (res.ok) setRows(await res.json())
    setLoading(false)
  }

  function resetForm() { setEditId(null); setF({ amount: "", note: "", expenseDate: today() }) }

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setError("")
    setSubmitting(true)
    try {
      const res = await fetch(editId ? `/api/expenses/${editId}` : "/api/expenses", {
        method: editId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amount: parseFloat(f.amount), note: f.note, expenseDate: f.expenseDate }),
      })
      const d = await res.json().catch(() => null)
      if (!res.ok) setError(d?.error || "Failed to save expense")
      else { setShowForm(false); resetForm(); await load() }
    } catch { setError("Failed to save expense") } finally { setSubmitting(false) }
  }

  function startEdit(x: Expense) {
    setError(""); setEditId(x.id)
    setF({ amount: String(x.amount), note: x.note, expenseDate: x.expenseDate })
    setShowForm(true)
    window.scrollTo({ top: 0, behavior: "smooth" })
  }

  async function doDelete() {
    if (!delRow) return
    setDeleting(true); setDelError("")
    const res = await fetch(`/api/expenses/${delRow}`, { method: "DELETE" })
    const d = await res.json().catch(() => null)
    if (!res.ok) setDelError(d?.error || "Failed to delete")
    else { setDelRow(null); await load() }
    setDeleting(false)
  }

  const total = rows.reduce((s, r) => s + r.amount, 0)

  if (loading) return <div className="p-6 text-sm text-[hsl(var(--foreground-muted))] animate-pulse">{t("loading")}</div>

  return (
    <div>
      <PageHeader title={t("expensesTitle")} subtitle={t("expensesSub")}
        action={<Button variant="gold" size="sm" onClick={() => { setError(""); if (showForm) resetForm(); setShowForm(!showForm) }}>
          {showForm ? <><X className="h-4 w-4" />{t("cancel")}</> : <><Plus className="h-4 w-4" />{t("add")}</>}
        </Button>} />

      {showForm && (
        <Card title={editId ? t("edit") : t("newExpense")} className="mb-4">
          <form onSubmit={submit} className="space-y-4">
            {error && <div className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-sm text-red-700">{error}</div>}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="block text-sm font-medium">{t("amountLabel")}<span className="text-destructive ml-0.5">*</span></label>
                <NumericInput step="0.01" required min={0.01} value={f.amount} onChange={v => setF(p => ({ ...p, amount: v }))} />
              </div>
              <div className="space-y-1.5">
                <label className="block text-sm font-medium">{t("dateLabel")}<span className="text-destructive ml-0.5">*</span></label>
                <input type="date" required value={f.expenseDate} onChange={e => setF(p => ({ ...p, expenseDate: e.target.value }))} className={S.date} />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <label className="block text-sm font-medium">{t("expenseNoteLabel")}<span className="text-destructive ml-0.5">*</span></label>
                <Input required value={f.note} onChange={e => setF(p => ({ ...p, note: e.target.value }))} placeholder={t("expenseNotePlaceholder")} />
              </div>
            </div>
            <Button type="submit" variant="gold" size="sm" disabled={submitting}>{submitting ? t("saving") : t("save")}</Button>
          </form>
        </Card>
      )}

      <Card title={t("expensesTitle")} subtitle={`${rows.length} ${t("recordsSuffix")} · ${t("expensesTotalLabel")}: ₹${total.toLocaleString("en-IN")}`}
        action={
          <div className="flex flex-wrap items-center gap-2 text-xs text-white">
            <input type="date" value={from} onChange={e => setFrom(e.target.value)} className={S.dateSm} aria-label={t("fromLabel")} />
            <span>–</span>
            <input type="date" value={to} onChange={e => setTo(e.target.value)} className={S.dateSm} aria-label={t("toLabel")} />
            {(from || to) && <Button variant="outline" size="sm" onClick={() => { setFrom(""); setTo("") }}>{t("clearBtn")}</Button>}
          </div>
        }>
        <DataTable
          columns={[t("colDate"), t("expenseNoteLabel"), t("amountLabel"), ""]}
          rows={rows.map(x => [x.expenseDate, x.note, `₹${x.amount.toLocaleString("en-IN")}`, <RowActions key={x.id} onEdit={() => startEdit(x)} onDelete={() => { setDelError(""); setDelRow(x.id) }} />])}
        />
      </Card>

      <ConfirmDelete open={delRow !== null} onClose={() => { setDelRow(null); setDelError("") }} onConfirm={doDelete} busy={deleting} error={delError} message={t("deleteExpenseMsg")} />
    </div>
  )
}
