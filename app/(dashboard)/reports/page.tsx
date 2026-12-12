"use client"

import { useEffect, useState } from "react"
import { useSession } from "next-auth/react"
import { Card } from "@/components/ui/Card"
import { DataTable } from "@/components/ui/DataTable"
import { PageHeader } from "@/components/ui/PageHeader"
import { useWebLanguage } from "@/lib/i18n"
import { S } from "@/lib/form-styles"

const FROM_KEY = "chaintrack_report_from"
const DEFAULT_FROM = "2026-12-01"

type Row = {
  year: number; month: number; revenue: number; purchaseAmount: number
  labourAmount: number; finishingAmount: number; expenseAmount: number; profit: number
}
type Report = { totalRevenue: number; totalExpenses: number; monthlyBreakdown: Row[] }

const inr = (n: number) => `₹${n.toLocaleString("en-IN", { maximumFractionDigits: 0 })}`
const monthName = (y: number, m: number) => new Date(Date.UTC(y, m - 1, 1)).toLocaleString("default", { month: "short", year: "numeric", timeZone: "UTC" })

export default function ReportsPage() {
  const { data: session } = useSession()
  const { t } = useWebLanguage()
  const [data, setData] = useState<Report | null>(null)
  const [from, setFrom] = useState(DEFAULT_FROM)

  useEffect(() => {
    const saved = localStorage.getItem(FROM_KEY)
    if (saved !== null) setFrom(saved)
  }, [])

  function changeFrom(v: string) {
    setFrom(v)
    localStorage.setItem(FROM_KEY, v)
  }

  useEffect(() => {
    if (!session?.user) return
    if (from !== "" && !/^\d{4}-\d{2}-\d{2}$/.test(from)) return
    const q = from ? `?from=${from}` : ""
    fetch(`/api/monthly-revenue${q}`).then(r => (r.ok ? r.json() : null)).then(setData)
  }, [session, from])

  if (!data) return <div className="p-6 text-sm text-[hsl(var(--foreground-muted))] animate-pulse">{t("loading")}</div>

  const rows = data.monthlyBreakdown
  const sum = (k: keyof Row) => rows.reduce((s, r) => s + (r[k] as number), 0)
  const profitCell = (n: number) => <span className={n < 0 ? "text-red-600 font-semibold" : "text-emerald-700 font-semibold"}>{inr(n)}</span>

  return (
    <div>
      <PageHeader title={t("reportsTitle")} subtitle={t("reportsSub")} />
      <Card
        title={t("fromLabel")}
        action={<input type="date" className={S.dateSm} value={from} onChange={e => changeFrom(e.target.value)} />}
      >
        <DataTable
          columns={[t("monthCol"), t("salesCol"), t("kanniCol"), t("labourCostCol"), t("finishingCostCol"), t("expensesCol"), t("profitCol")]}
          rows={[
            ...rows.map(r => [monthName(r.year, r.month), inr(r.revenue), inr(r.purchaseAmount), inr(r.labourAmount), inr(r.finishingAmount), inr(r.expenseAmount ?? 0), profitCell(r.profit)]),
            ...(rows.length > 1
              ? [[<strong key="t">{t("allTotalLabel")}</strong>, <strong key="a">{inr(sum("revenue"))}</strong>, <strong key="b">{inr(sum("purchaseAmount"))}</strong>, <strong key="c">{inr(sum("labourAmount"))}</strong>, <strong key="d">{inr(sum("finishingAmount"))}</strong>, <strong key="e">{inr(sum("expenseAmount"))}</strong>, profitCell(sum("profit"))]]
              : []),
          ]}
        />
      </Card>
    </div>
  )
}
