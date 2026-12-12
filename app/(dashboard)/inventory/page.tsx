"use client"

import { useEffect, useState } from "react"
import { useSession } from "next-auth/react"
import Link from "next/link"
import { Button } from "@/components/ui/Button"
import { PageHeader } from "@/components/ui/PageHeader"
import { Package, Layers, Sparkles } from "lucide-react"
import { useWebLanguage } from "@/lib/i18n"
import { kanniToChains } from "@/lib/utils"
import { BASE_LENGTH, FINISH_LENGTHS, finishedInvType, lengthLabel } from "@/lib/chain-lengths"

type ChainTypeItem = { id: string; code: string; name: string; chainsPerKg: number; active: boolean }
type InventoryItem = { type: string; quantity: number | string; unit: string }

export default function InventoryPage() {
  const { data: session } = useSession()
  const { t } = useWebLanguage()
  const [chainTypes, setChainTypes] = useState<ChainTypeItem[]>([])
  const [inventory, setInventory] = useState<InventoryItem[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => { if (session?.user) loadAll() }, [session])

  async function loadAll() {
    const [ctRes, invRes] = await Promise.all([
      fetch("/api/chain-types"),
      fetch("/api/inventory"),
    ])
    if (ctRes.ok) setChainTypes(await ctRes.json())
    if (invRes.ok) setInventory(await invRes.json())
    setLoading(false)
  }

  if (loading) return <div className="p-6 text-sm text-[hsl(var(--foreground-muted))] animate-pulse">{t("loading")}</div>

  const invMap = new Map(inventory.map(i => [i.type, Number(i.quantity) || 0]))

  return (
    <div>
      <PageHeader
        title={t("inventoryTitle")}
        subtitle={t("inventorySubtitle")}
        action={
          <Link href="/chain-types">
            <Button variant="outline" size="sm">
              <Layers className="h-3.5 w-3.5" />
              {t("navChainTypes")}
            </Button>
          </Link>
        }
      />

      <div className="space-y-4">
        {chainTypes.map(ct => {
          const kanniQty = invMap.get(`KANNI_${ct.code}`) ?? 0
          const chainQty = invMap.get(`CHAIN_${ct.code}`) ?? 0
          const finQty = invMap.get(finishedInvType(ct.code, BASE_LENGTH)) ?? 0
          const otherLengths = FINISH_LENGTHS.filter(l => l !== BASE_LENGTH).map(l => ({ l, q: invMap.get(finishedInvType(ct.code, l)) ?? 0 }))
          const kanniSplit = kanniToChains(kanniQty, ct.chainsPerKg)

          return (
            <div key={ct.id} className="space-y-2">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-foreground">
                  {ct.name}{" "}
                  <span className="text-xs font-normal text-[hsl(var(--foreground-muted))]">
                    ({ct.chainsPerKg} {t("chains")}/{t("kg")})
                  </span>
                </h2>
                {!ct.active && (
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-muted text-[hsl(var(--foreground-muted))]">
                    {t("inactive")}
                  </span>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-4">
                <div className="bg-white rounded-xl border border-border shadow-sm p-3 sm:p-4">
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <div>
                      <p className="text-[9px] sm:text-[10px] font-semibold uppercase tracking-wider text-[hsl(var(--foreground-muted))]">
                        {t("rawMaterialKanni")}
                      </p>
                      <p className="text-xs sm:text-sm font-semibold text-foreground mt-0.5">
                        {t("kanniKg").split(" ")[0]} — {ct.name}
                      </p>
                    </div>
                    <div className="p-1.5 sm:p-2 rounded-lg bg-amber-50 text-amber-600"><Layers className="h-4 w-4" /></div>
                  </div>
                  <p className="text-lg sm:text-2xl font-bold text-foreground leading-none">
                    {kanniSplit.chains.toLocaleString()}
                    <span className="text-xs font-normal text-[hsl(var(--foreground-muted))] ml-1">{t("chains")}</span>
                  </p>
                  <p className="text-[9px] sm:text-xs text-[hsl(var(--foreground-muted))] mt-1">
                    {kanniSplit.grams > 0 ? `+ ${kanniSplit.grams} g extra · ` : ""}{kanniQty.toFixed(3)} {t("kg")}
                  </p>
                </div>

                <div className="bg-white rounded-xl border border-border shadow-sm p-3 sm:p-4">
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <div>
                      <p className="text-[9px] sm:text-[10px] font-semibold uppercase tracking-wider text-[hsl(var(--foreground-muted))]">
                        {t("unfinishedChains")}
                      </p>
                      <p className="text-xs sm:text-sm font-semibold text-foreground mt-0.5">{ct.name}</p>
                    </div>
                    <div className="p-1.5 sm:p-2 rounded-lg bg-blue-50 text-blue-500"><Package className="h-4 w-4" /></div>
                  </div>
                  <p className="text-lg sm:text-2xl font-bold text-foreground leading-none">
                    {chainQty.toLocaleString()}
                    <span className="text-xs font-normal text-[hsl(var(--foreground-muted))] ml-1">{t("pcs")}</span>
                  </p>
                </div>

                <div className="bg-white rounded-xl border border-border shadow-sm p-3 sm:p-4">
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <div>
                      <p className="text-[9px] sm:text-[10px] font-semibold uppercase tracking-wider text-[hsl(var(--foreground-muted))]">
                        {t("finishedLabel")}
                      </p>
                      <p className="text-xs sm:text-sm font-semibold text-foreground mt-0.5">
                        {t("finishedChains")} — {ct.name}
                      </p>
                    </div>
                    <div className="p-1.5 sm:p-2 rounded-lg bg-emerald-50 text-emerald-600"><Sparkles className="h-4 w-4" /></div>
                  </div>
                  <p className="text-lg sm:text-2xl font-bold text-foreground leading-none">
                    {finQty.toLocaleString()}
                    <span className="text-xs font-normal text-[hsl(var(--foreground-muted))] ml-1">{t("pcs")} · {lengthLabel(BASE_LENGTH)}</span>
                  </p>
                  {otherLengths.map(o => (
                    <p key={o.l} className="text-sm sm:text-base font-bold text-foreground leading-none mt-2">
                      {o.q.toLocaleString()}
                      <span className="text-xs font-normal text-[hsl(var(--foreground-muted))] ml-1">{t("pcs")} · {lengthLabel(o.l)}</span>
                    </p>
                  ))}
                </div>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
