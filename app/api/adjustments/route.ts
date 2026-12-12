export const dynamic = "force-dynamic"

import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { getAuthUserId } from "@/lib/mobile-auth"
import { ensureBusinessChainTypes } from "@/lib/chain-types"
import { FINISH_LENGTHS, finishedInvType } from "@/lib/chain-lengths"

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

    const adjustments = await prisma.adjustment.findMany({
      where: { businessId: business.id },
      orderBy: [{ adjustmentDate: "desc" }, { createdAt: "desc" }, { id: "desc" }],
    })

    const data = adjustments.map((a) => ({
      id: a.id,
      type: a.type,
      quantity: a.quantity,
      reason: a.reason,
      adjustmentDate: a.adjustmentDate.toISOString().slice(0, 10),
    }))

    return NextResponse.json(data)
  } catch (error) {
    console.error("Adjustments fetch error:", error)
    return NextResponse.json(
      { error: "Failed to fetch adjustments" },
      { status: 500 }
    )
  }
}

export async function POST(request: Request) {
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

    const chainTypes = await ensureBusinessChainTypes(business.id)
    const validInventoryTypes = new Set<string>()
    for (const ct of chainTypes) {
      validInventoryTypes.add(`KANNI_${ct.code}`)
      validInventoryTypes.add(`CHAIN_${ct.code}`)
      for (const len of FINISH_LENGTHS) validInventoryTypes.add(finishedInvType(ct.code, len))
    }

    const body = await request.json()
    const inventoryType =
      typeof body?.inventoryType === "string" && validInventoryTypes.has(body.inventoryType)
        ? body.inventoryType
        : body?.chainType && validInventoryTypes.has(`CHAIN_${body.chainType}`)
        ? `CHAIN_${body.chainType}`
        : null

    const rawQty = Number(body?.quantity)
    const reason = typeof body?.reason === "string" ? body.reason.trim() : ""
    const adjustmentDate = body?.adjustmentDate ? new Date(body.adjustmentDate) : null

    if (!inventoryType) {
      return NextResponse.json({ error: "Valid inventory type is required" }, { status: 400 })
    }
    if (!Number.isFinite(rawQty) || rawQty <= 0) {
      return NextResponse.json({ error: "Quantity must be greater than 0" }, { status: 400 })
    }
    if (!reason) {
      return NextResponse.json({ error: "Reason is required" }, { status: 400 })
    }
    if (!adjustmentDate || Number.isNaN(adjustmentDate.getTime())) {
      return NextResponse.json({ error: "Valid adjustment date is required" }, { status: 400 })
    }

    const isKanni = inventoryType.startsWith("KANNI_")
    const normalizedQty = isKanni ? rawQty : Math.trunc(rawQty)
    if (normalizedQty <= 0) {
      return NextResponse.json({ error: "Quantity must be greater than 0" }, { status: 400 })
    }

    const signedQuantity = body.adjustmentType === "REMOVE" ? -normalizedQty : normalizedQty
    const unit = isKanni ? "kg" : "pieces"

    const adjustment = await prisma.$transaction(async (tx) => {
      const created = await tx.adjustment.create({
        data: {
          businessId: business.id,
          type: inventoryType,
          quantity: signedQuantity,
          reason,
          adjustmentDate,
        },
      })

      await tx.inventory.upsert({
        where: {
          businessId_type: {
            businessId: business.id,
            type: inventoryType,
          },
        },
        update: {
          quantity: { increment: signedQuantity },
        },
        create: {
          businessId: business.id,
          type: inventoryType,
          quantity: signedQuantity,
          unit,
        },
      })

      return created
    })

    return NextResponse.json(adjustment)
  } catch (error) {
    console.error("Adjustment creation error:", error)
    return NextResponse.json(
      { error: "Failed to create adjustment" },
      { status: 500 }
    )
  }
}
