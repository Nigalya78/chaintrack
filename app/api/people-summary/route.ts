export const dynamic = "force-dynamic"

import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { dateRangeFilter, requireBusiness } from "@/lib/api-helpers"

type Totals = Record<string, Record<string, number>>

function add(map: Map<string, Totals>, id: string, code: string, field: string, value: number) {
  const person = map.get(id) ?? {}
  const byType = person[code] ?? {}
  byType[field] = (byType[field] ?? 0) + value
  person[code] = byType
  map.set(id, person)
}

// GET /api/people-summary?kind=labourers|vendors|shops[&from=YYYY-MM-DD][&to=YYYY-MM-DD]
// Per person and per chain type: chains given / received (and kg for suppliers) in the date range.
export async function GET(request: Request) {
  try {
    const r = await requireBusiness(request)
    if ("error" in r) return r.error
    const { business } = r

    const kind = new URL(request.url).searchParams.get("kind")
    const range = dateRangeFilter(request)
    const totals = new Map<string, Totals>()

    if (kind === "labourers") {
      const [people, txs] = await Promise.all([
        prisma.labourer.findMany({ where: { businessId: business.id }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
        prisma.labourTransaction.findMany({
          where: { businessId: business.id, ...(range ? { transactionDate: range } : {}) },
          select: { labourerId: true, chainType: true, chainsGiven: true, chainsReceived: true, amountGiven: true },
        }),
      ])
      for (const t of txs) {
        add(totals, t.labourerId, t.chainType, "given", t.chainsGiven)
        add(totals, t.labourerId, t.chainType, "received", t.chainsReceived)
        add(totals, t.labourerId, t.chainType, "amount", Number(t.amountGiven ?? 0))
      }
      return NextResponse.json(people.map((p) => ({ id: p.id, name: p.name, type: "LABOUR", byType: totals.get(p.id) ?? {} })))
    }

    if (kind === "vendors") {
      const [finishing, suppliers, ftx, ptx] = await Promise.all([
        prisma.finishingVendor.findMany({ where: { businessId: business.id }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
        prisma.supplier.findMany({ where: { businessId: business.id }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
        prisma.finishingTransaction.findMany({
          where: { businessId: business.id, ...(range ? { transactionDate: range } : {}) },
          select: { vendorId: true, chainType: true, chainsGiven: true, finishedChainsReceived: true, finishedLength: true, ratePerPiece: true },
        }),
        prisma.purchase.findMany({
          where: { businessId: business.id, ...(range ? { purchaseDate: range } : {}) },
          select: { supplierId: true, chainType: true, kilograms: true, totalCost: true },
        }),
      ])
      for (const t of ftx) {
        add(totals, t.vendorId, t.chainType, "given", t.chainsGiven)
        add(totals, t.vendorId, t.chainType, "received", t.finishedChainsReceived)
        add(totals, t.vendorId, t.chainType, `received${t.finishedLength}`, t.finishedChainsReceived)
        add(totals, t.vendorId, t.chainType, "amount", Number(t.ratePerPiece ?? 0) * t.finishedChainsReceived)
      }
      for (const p of ptx) {
        add(totals, p.supplierId, p.chainType, "kg", Number(p.kilograms))
        add(totals, p.supplierId, p.chainType, "amount", Number(p.totalCost))
      }
      return NextResponse.json([
        ...finishing.map((p) => ({ id: p.id, name: p.name, type: "FINISHING", byType: totals.get(p.id) ?? {} })),
        ...suppliers.map((p) => ({ id: p.id, name: p.name, type: "SUPPLIER", byType: totals.get(p.id) ?? {} })),
      ])
    }

    if (kind === "shops") {
      const [shops, sales] = await Promise.all([
        prisma.shop.findMany({ where: { businessId: business.id }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
        prisma.sale.findMany({
          where: { businessId: business.id, ...(range ? { saleDate: range } : {}) },
          select: { shopId: true, chainType: true, chainCount: true, length: true, totalAmount: true },
        }),
      ])
      for (const s of sales) {
        add(totals, s.shopId, s.chainType, "sold", s.chainCount)
        add(totals, s.shopId, s.chainType, `sold${s.length}`, s.chainCount)
        add(totals, s.shopId, s.chainType, "amount", Number(s.totalAmount))
      }
      return NextResponse.json(shops.map((p) => ({ id: p.id, name: p.name, type: "SHOP", byType: totals.get(p.id) ?? {} })))
    }

    return NextResponse.json({ error: "kind must be labourers, vendors or shops" }, { status: 400 })
  } catch (error) {
    console.error("People summary error:", error)
    return NextResponse.json({ error: "Failed to load totals" }, { status: 500 })
  }
}
