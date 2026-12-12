export const dynamic = "force-dynamic"

import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { parseDate, requireBusiness } from "@/lib/api-helpers"

export async function PUT(request: Request, { params }: { params: { id: string } }) {
  try {
    const r = await requireBusiness(request)
    if ("error" in r) return r.error
    const existing = await prisma.expense.findFirst({ where: { id: params.id, businessId: r.business.id } })
    if (!existing) return NextResponse.json({ error: "Expense not found" }, { status: 404 })

    const body = await request.json()
    const amount = Number(body?.amount)
    const note = typeof body?.note === "string" ? body.note.trim() : ""
    const expenseDate = parseDate(body?.expenseDate)
    if (!Number.isFinite(amount) || amount <= 0) return NextResponse.json({ error: "Amount must be greater than 0" }, { status: 400 })
    if (!note) return NextResponse.json({ error: "Note (reason for the expense) is required" }, { status: 400 })
    if (!expenseDate) return NextResponse.json({ error: "Valid date is required" }, { status: 400 })

    const updated = await prisma.expense.update({ where: { id: existing.id }, data: { amount: Number(amount.toFixed(2)), note, expenseDate } })
    return NextResponse.json({ id: updated.id, amount: Number(updated.amount), note: updated.note, expenseDate: updated.expenseDate.toISOString().slice(0, 10) })
  } catch (error) {
    console.error("Expense update error:", error)
    return NextResponse.json({ error: "Failed to update expense" }, { status: 500 })
  }
}

export async function DELETE(request: Request, { params }: { params: { id: string } }) {
  try {
    const r = await requireBusiness(request)
    if ("error" in r) return r.error
    const existing = await prisma.expense.findFirst({ where: { id: params.id, businessId: r.business.id } })
    if (!existing) return NextResponse.json({ error: "Expense not found" }, { status: 404 })
    await prisma.expense.delete({ where: { id: existing.id } })
    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Expense delete error:", error)
    return NextResponse.json({ error: "Failed to delete expense" }, { status: 500 })
  }
}
