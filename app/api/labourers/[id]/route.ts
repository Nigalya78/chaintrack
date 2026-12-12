export const dynamic = "force-dynamic"

import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { getAuthUserId } from "@/lib/mobile-auth"
import { buildRatesPayload, extractRates } from "@/lib/chain-types"

export async function DELETE(
  request: Request,
  { params }: { params: { id: string } }
) {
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

    const { id } = params

    const existing = await prisma.labourer.findFirst({
      where: { id, businessId: business.id },
    })

    if (!existing) {
      return NextResponse.json({ error: "Labourer not found" }, { status: 404 })
    }

    const used = await prisma.labourTransaction.count({ where: { labourerId: id, businessId: business.id } })
    if (used > 0) {
      return NextResponse.json(
        { error: "Cannot delete: this labourer has " + used + " recorded transaction(s). Deleting would erase that history and break your stock and totals." },
        { status: 409 }
      )
    }

    await prisma.labourer.delete({ where: { id } })
    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Labourer delete error:", error)
    return NextResponse.json({ error: "Failed to delete labourer" }, { status: 500 })
  }
}

export async function PUT(
  request: Request,
  { params }: { params: { id: string } }
) {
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

    const body = await request.json()
    const { id } = params

    if (!body.name?.trim()) {
      return NextResponse.json({ error: "Name is required" }, { status: 400 })
    }

    const existing = await prisma.labourer.findFirst({
      where: { id, businessId: business.id },
    })

    if (!existing) {
      return NextResponse.json({ error: "Labourer not found" }, { status: 404 })
    }

    const rateData = buildRatesPayload(body)

    const updated = await prisma.labourer.update({
      where: { id },
      data: {
        name: body.name.trim(),
        phone: body.phone?.trim() || null,
        rateOt: rateData.rateOt,
        rateMedium: rateData.rateMedium,
        rates: rateData.rates,
        ...(typeof body.active === "boolean" ? { active: body.active } : {}),
      },
    })

    return NextResponse.json({ ...updated, rates: extractRates(updated) })
  } catch (error) {
    console.error("Labourer update error:", error)
    return NextResponse.json({ error: "Failed to update labourer" }, { status: 500 })
  }
}
