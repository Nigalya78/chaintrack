export const dynamic = "force-dynamic"

import { NextResponse } from "next/server"
import { BASE_LENGTH, FINISH_LENGTHS, finishedInvType } from "@/lib/chain-lengths"
import { prisma } from "@/lib/prisma"
import { getAuthUserId } from "@/lib/mobile-auth"

export async function PUT(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const userId = await getAuthUserId(request)
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const business = await prisma.business.findUnique({ where: { userId } })
    if (!business) {
      return NextResponse.json({ error: "Business not found" }, { status: 404 })
    }

    const existing = await prisma.chainType.findFirst({
      where: { id: params.id, businessId: business.id },
    })
    if (!existing) {
      return NextResponse.json({ error: "Chain type not found" }, { status: 404 })
    }

    const body = await request.json()
    const name = typeof body?.name === "string" ? body.name.trim() : existing.name
    const chainsPerKg =
      body?.chainsPerKg !== undefined
        ? Math.trunc(Number(body.chainsPerKg))
        : existing.chainsPerKg
    const active = typeof body?.active === "boolean" ? body.active : existing.active

    if (!name) {
      return NextResponse.json({ error: "Name is required" }, { status: 400 })
    }
    if (!Number.isFinite(chainsPerKg) || chainsPerKg <= 0) {
      return NextResponse.json({ error: "Chains per kg must be greater than 0" }, { status: 400 })
    }

    const updated = await prisma.chainType.update({
      where: { id: existing.id },
      data: { name, chainsPerKg, active },
    })

    return NextResponse.json(updated)
  } catch (error) {
    console.error("Chain type update error:", error)
    return NextResponse.json({ error: "Failed to update chain type" }, { status: 500 })
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const userId = await getAuthUserId(request)
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const business = await prisma.business.findUnique({ where: { userId } })
    if (!business) {
      return NextResponse.json({ error: "Business not found" }, { status: 404 })
    }

    const existing = await prisma.chainType.findFirst({
      where: { id: params.id, businessId: business.id },
    })
    if (!existing) {
      return NextResponse.json({ error: "Chain type not found" }, { status: 404 })
    }

    const [pCount, lCount, fCount, sCount] = await Promise.all([
      prisma.purchase.count({ where: { businessId: business.id, chainType: existing.code } }),
      prisma.labourTransaction.count({ where: { businessId: business.id, chainType: existing.code } }),
      prisma.finishingTransaction.count({ where: { businessId: business.id, chainType: existing.code } }),
      prisma.sale.count({ where: { businessId: business.id, chainType: existing.code } }),
    ])

    if (pCount + lCount + fCount + sCount > 0) {
      return NextResponse.json(
        { error: "Cannot delete chain type with existing transactions. Deactivate it instead." },
        { status: 400 }
      )
    }

    await prisma.$transaction(async (tx) => {
      await tx.chainType.delete({ where: { id: existing.id } })
      await tx.inventory.deleteMany({
        where: {
          businessId: business.id,
          type: {
            in: [
              `KANNI_${existing.code}`,
              `CHAIN_${existing.code}`,
              `FINISHED_CHAIN_${existing.code}`,
              ...FINISH_LENGTHS.filter((l) => l !== BASE_LENGTH).map((l) => finishedInvType(existing.code, l)),
            ],
          },
          quantity: 0,
        },
      })
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Chain type delete error:", error)
    return NextResponse.json({ error: "Failed to delete chain type" }, { status: 500 })
  }
}
