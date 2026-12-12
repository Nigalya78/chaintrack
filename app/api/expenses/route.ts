export const dynamic = "force-dynamic"

import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { dateRangeFilter, parseDate, requireBusiness } from "@/lib/api-helpers"

export async function GET(request: Request) {
  try {
    const r = await requireBusiness(request)
    if ("error" in r) return r.error
    const rows = await prisma.expense.findMany({
      where: { businessId: r.business.id, ...(dateRangeFilter(request) ? { expenseDate: dateRangeFilter(request) } : {}) },
      orderBy: [{ expenseDate: "desc" }, { createdAt: "desc" }, { id: "desc" }],
    })
    return NextResponse.json(
      rows.map((e) => ({ id: e.id, amount: Number(e.amount), note: e.note, expenseDate: e.expenseDate.toISOString().slice(0, 10) }))
    )
  } catch (error) {
    console.error("Expenses fetch error:", error)
    return NextResponse.json({ error: "Failed to fetch expenses" }, { status: 500 })
  }
}

export async function POST(request: Request) {
  try {
    const r = await requireBusiness(request)
    if ("error" in r) return r.error

    const body = await request.json()
    const amount = Number(body?.amount)
    const note = typeof body?.note === "string" ? body.note.trim() : ""
    const expenseDate = parseDate(body?.expenseDate)

    if (!Number.isFinite(amount) || amount <= 0) return NextResponse.json({ error: "Amount must be greater than 0" }, { status: 400 })
    if (!note) return NextResponse.json({ error: "Note (reason for the expense) is required" }, { status: 400 })
    if (!expenseDate) return NextResponse.json({ error: "Valid date is required" }, { status: 400 })

    const created = await prisma.expense.create({
      data: { businessId: r.business.id, amount: Number(amount.toFixed(2)), note, expenseDate },
    })
    return NextResponse.json({ id: created.id, amount: Number(created.amount), note: created.note, expenseDate: created.expenseDate.toISOString().slice(0, 10) })
  } catch (error) {
    console.error("Expense create error:", error)
    return NextResponse.json({ error: "Failed to create expense" }, { status: 500 })
  }
}
