export const dynamic = "force-dynamic"

import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { getAuthUserId } from "@/lib/mobile-auth"
import { dateRangeFilter } from "@/lib/api-helpers"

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

    // Optional ?from=YYYY-MM-DD&to=YYYY-MM-DD: only count activity in this range (e.g. report starts 1 Dec).
    const range = dateRangeFilter(request)
    const [sales, labourTxs, purchases, finishingTxs, expenses] = await Promise.all([
      prisma.sale.findMany({
        where: { businessId: business.id, ...(range ? { saleDate: range } : {}) },
        select: { totalAmount: true, saleDate: true },
      }),
      prisma.labourTransaction.findMany({
        where: { businessId: business.id, ...(range ? { transactionDate: range } : {}) },
        select: { amountGiven: true, transactionDate: true },
      }),
      prisma.purchase.findMany({
        where: { businessId: business.id, ...(range ? { purchaseDate: range } : {}) },
        select: { totalCost: true, purchaseDate: true },
      }),
      prisma.finishingTransaction.findMany({
        where: { businessId: business.id, ...(range ? { transactionDate: range } : {}) },
        select: { ratePerPiece: true, finishedChainsReceived: true, transactionDate: true },
      }),
      prisma.expense.findMany({
        where: { businessId: business.id, ...(range ? { expenseDate: range } : {}) },
        select: { amount: true, expenseDate: true },
      }),
    ])

    type MonthBucket = {
      year: number
      month: number
      revenue: number
      labourAmount: number
      purchaseAmount: number
      finishingAmount: number
      expenseAmount: number
      profit: number
    }

    const buckets = new Map<string, MonthBucket>()
    const getBucket = (d: Date) => {
      const year = d.getUTCFullYear()
      const month = d.getUTCMonth() + 1
      const key = `${year}-${month}`
      let b = buckets.get(key)
      if (!b) {
        b = { year, month, revenue: 0, labourAmount: 0, purchaseAmount: 0, finishingAmount: 0, expenseAmount: 0, profit: 0 }
        buckets.set(key, b)
      }
      return b
    }

    let totalRevenue = 0
    let currentMonthRevenue = 0
    const now = new Date()
    const curYear = now.getUTCFullYear()
    const curMonth = now.getUTCMonth() + 1

    for (const s of sales) {
      const amt = Number(s.totalAmount) || 0
      totalRevenue += amt
      const b = getBucket(s.saleDate)
      b.revenue += amt
      if (b.year === curYear && b.month === curMonth) {
        currentMonthRevenue += amt
      }
    }

    for (const l of labourTxs) {
      const b = getBucket(l.transactionDate)
      b.labourAmount += Number(l.amountGiven ?? 0) || 0
    }

    for (const p of purchases) {
      const b = getBucket(p.purchaseDate)
      b.purchaseAmount += Number(p.totalCost) || 0
    }

    for (const f of finishingTxs) {
      const b = getBucket(f.transactionDate)
      const rate = Number(f.ratePerPiece ?? 0) || 0
      b.finishingAmount += rate * f.finishedChainsReceived
    }

    let totalExpenses = 0
    for (const e of expenses) {
      const amt = Number(e.amount) || 0
      totalExpenses += amt
      getBucket(e.expenseDate).expenseAmount += amt
    }

    const monthlyBreakdown = Array.from(buckets.values())
      .map((b) => ({
        ...b,
        revenue: Number(b.revenue.toFixed(2)),
        labourAmount: Number(b.labourAmount.toFixed(2)),
        purchaseAmount: Number(b.purchaseAmount.toFixed(2)),
        finishingAmount: Number(b.finishingAmount.toFixed(2)),
        expenseAmount: Number(b.expenseAmount.toFixed(2)),
        profit: Number((b.revenue - (b.labourAmount + b.purchaseAmount + b.finishingAmount + b.expenseAmount)).toFixed(2)),
      }))
      .sort((a, b) => (b.year !== a.year ? b.year - a.year : b.month - a.month))

    return NextResponse.json({
      totalRevenue: Number(totalRevenue.toFixed(2)),
      currentMonthRevenue: Number(currentMonthRevenue.toFixed(2)),
      totalExpenses: Number(totalExpenses.toFixed(2)),
      monthlyBreakdown,
    })
  } catch (error) {
    console.error("Monthly revenue error:", error)
    return NextResponse.json({ error: "Failed to load monthly revenue" }, { status: 500 })
  }
}
