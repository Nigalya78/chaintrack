"use client"

import { useEffect, useState } from "react"
import { Card } from "@/components/ui/Card"
import { DataTable } from "@/components/ui/DataTable"
import { Button } from "@/components/ui/Button"
import { S } from "@/lib/form-styles"
import { useWebLanguage } from "@/lib/i18n"

type ChainTypeItem = { id: string; code: string; name: string; active: boolean }
type Person = { id: string; name: string; type: "LABOUR" | "FINISHING" | "SUPPLIER"; byType: Record<string, Record<string, number>> }

const n = (v: number | undefined) => (v ?? 0).toLocaleString("en-IN")

// Totals per person and per chain type (OT / Medium shown separately), for all time or a date range.
export function PeopleTotals({ kind, chainTypes }: Readonly<{ kind: "labourers" | "vendors"; chainTypes: ChainTypeItem[] }>) {
  const { t } = useWebLanguage()
  const [from, setFrom] = useState("")
  const [to, setTo] = useState("")
  const [people, setPeople] = useState<Person[]>([])

  useEffect(() => {
    const q = new URLSearchParams({ kind })
    if (from) q.set("from", from)
    if (to) q.set("to", to)
    fetch(`/api/people-summary?${q}`).then(r => (r.ok ? r.json() : [])).then(setPeople)
  }, [kind, from, to])

  const types = chainTypes.filter(c => c.active)

  // Stacked lines keep the table narrow enough for phone screens.
  function cell(p: Person, code: string) {
    const x = p.byType[code] ?? {}
    if (p.type === "SUPPLIER") return <span className="whitespace-nowrap">{(x.kg ?? 0).toFixed(3)} {t("kg")}</span>
    const split = p.type === "FINISHING" && ((x.received24 ?? 0) > 0 || (x.received30 ?? 0) > 0)
    return (
      <div className="text-xs leading-snug whitespace-nowrap">
        <div>{t("givenCol")}: <b>{n(x.given)}</b></div>
        <div>{t("receivedCol")}: <b>{n(x.received)}</b></div>
        {split && <div className="text-[hsl(var(--foreground-muted))]">24&quot;: {n(x.received24)} · 30&quot;: {n(x.received30)}</div>}
      </div>
    )
  }

  return (
    <Card
      title={t("totalsByPerson")}
      className="mb-4"
      action={
        <div className="flex flex-wrap items-center gap-2 text-xs text-white">
          <input type="date" value={from} onChange={e => setFrom(e.target.value)} className={S.dateSm} aria-label={t("fromLabel")} />
          <span>–</span>
          <input type="date" value={to} onChange={e => setTo(e.target.value)} className={S.dateSm} aria-label={t("toLabel")} />
          {(from || to) && <Button variant="outline" size="sm" onClick={() => { setFrom(""); setTo("") }}>{t("clearBtn")}</Button>}
        </div>
      }
    >
      <DataTable
        columns={[t("nameLabel"), ...types.map(c => c.name)]}
        rows={people.map(p => [p.name, ...types.map(c => cell(p, c.code))])}
      />
    </Card>
  )
}
