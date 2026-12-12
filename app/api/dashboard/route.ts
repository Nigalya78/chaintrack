export const dynamic = "force-dynamic"

import { NextResponse } from "next/server"
import { BASE_LENGTH, FINISH_LENGTHS, finishedInvType, lengthLabel, rateKey } from "@/lib/chain-lengths"
import { prisma } from "@/lib/prisma"
import { getAuthUserId } from "@/lib/mobile-auth"
import { ensureBusinessChainTypes } from "@/lib/chain-types"

export async function GET(request: Request) {
  try {
    const userId = await getAuthUserId(request)

    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const business = await prisma.business.findUnique({
      where: { userId },
    })

    if (!business) {
      return NextResponse.json({ error: "Business not found" }, { status: 404 })
    }

    const [
      chainTypes,
      totalPurchases,
      totalSales,
      totalLabourers,
      totalSuppliers,
      totalShops,
      inventoryRows,
      sales,
    ] = await Promise.all([
      ensureBusinessChainTypes(business.id),
      prisma.purchase.aggregate({
        where: { businessId: business.id },
        _sum: { totalCost: true },
      }),
      prisma.sale.aggregate({
        where: { businessId: business.id },
        _sum: { totalAmount: true },
      }),
      prisma.labourer.count({
        where: { businessId: business.id, active: true },
      }),
      prisma.supplier.count({
        where: { businessId: business.id },
      }),
      prisma.shop.count({
        where: { businessId: business.id },
      }),
      prisma.inventory.findMany({
        where: { businessId: business.id },
        select: { type: true, quantity: true },
      }),
      prisma.sale.findMany({
        where: { businessId: business.id },
        select: { totalAmount: true, saleDate: true },
      }),
    ])

    const invMap = new Map<string, number>()
    for (const row of inventoryRows) {
      invMap.set(row.type, Number(row.quantity) || 0)
    }

    const finishedStockByType = chainTypes
      .filter((ct) => ct.active)
      .flatMap((ct) =>
        FINISH_LENGTHS.map((len) => ({
          code: rateKey(ct.code, len),
          name: len === BASE_LENGTH ? ct.name : `${ct.name} ${lengthLabel(len)}`,
          chainsPerKg: ct.chainsPerKg,
          quantity: invMap.get(finishedInvType(ct.code, len)) ?? 0,
          length: len,
        }))
      )
      // Only show non-base lengths once they hold (or have held) stock
      .filter((item) => item.length === BASE_LENGTH || item.quantity !== 0)

    const stockOT = invMap.get("FINISHED_CHAIN_OT") ?? 0
    const stockMedium = invMap.get("FINISHED_CHAIN_MEDIUM") ?? 0

    const now = new Date()
    const monthlySales = Array.from({ length: 6 }, (_, i) => {
      const date = new Date(now.getFullYear(), now.getMonth() - i, 1)
      const month = date.toLocaleString("default", { month: "short" })
      const monthSales = sales
        .filter((s) => {
          const saleDate = new Date(s.saleDate)
          return (
            saleDate.getMonth() === date.getMonth() &&
            saleDate.getFullYear() === date.getFullYear()
          )
        })
        .reduce((sum, s) => sum + (Number(s.totalAmount) || 0), 0)
      return { month, amount: monthSales }
    }).reverse()

    const chainDistribution = finishedStockByType.map((item) => ({
      name: item.name,
      code: item.code,
      value: Math.max(0, item.quantity),
    }))

    const result = {
      businessName: business.name,
      setupCompleted: business.setupCompleted,
      totalPurchases: Number(totalPurchases._sum.totalCost ?? 0),
      totalSales: Number(totalSales._sum.totalAmount ?? 0),
      totalLabourers,
      totalSuppliers,
      totalShops,
      stockOT,
      stockMedium,
      finishedStockByType,
      chainTypes,
      monthlySales,
      chainDistribution,
    }

    return NextResponse.json(result)
  } catch (error) {
    console.error("Dashboard fetch error:", error)
    return NextResponse.json(
      { error: "Failed to fetch dashboard data" },
      { status: 500 }
    )
  }
}
