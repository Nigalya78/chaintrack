export const dynamic = "force-dynamic"

import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { getAuthUserId } from "@/lib/mobile-auth"
import { ensureBusinessChainTypes, normalizeChainCode } from "@/lib/chain-types"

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

    const purchases = await prisma.purchase.findMany({
      where: { businessId: business.id },
      include: {
        supplier: {
          select: { name: true },
        },
      },
      orderBy: [{ purchaseDate: "desc" }, { createdAt: "desc" }, { id: "desc" }],
    })

    const data = purchases.map((p) => ({
      id: p.id,
      supplierId: p.supplierId,
      supplierName: p.supplier.name,
      chainType: p.chainType,
      kilograms: p.kilograms,
      packetCount: p.packetCount,
      pricePerKg: p.pricePerKg,
      totalCost: p.totalCost,
      purchaseDate: p.purchaseDate.toISOString().slice(0, 10),
    }))

    return NextResponse.json(data)
  } catch (error) {
    console.error("Purchases fetch error:", error)
    return NextResponse.json(
      { error: "Failed to fetch purchases" },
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

    const body = await request.json()
    const supplierId = typeof body?.supplierId === "string" ? body.supplierId : ""
    const rawCode = typeof body?.chainType === "string" ? normalizeChainCode(body.chainType) : ""
    const kilograms = Number(body?.kilograms)
    const pricePerKg = Number(body?.pricePerKg)
    const purchaseDate = body?.purchaseDate ? new Date(body.purchaseDate) : null

    if (!supplierId || !rawCode) {
      return NextResponse.json({ error: "Supplier and chain type are required" }, { status: 400 })
    }
    if (!Number.isFinite(kilograms) || kilograms <= 0) {
      return NextResponse.json({ error: "Kilograms must be greater than 0" }, { status: 400 })
    }
    if (!Number.isFinite(pricePerKg) || pricePerKg < 0) {
      return NextResponse.json({ error: "Price per kg must be 0 or greater" }, { status: 400 })
    }
    if (!purchaseDate || Number.isNaN(purchaseDate.getTime())) {
      return NextResponse.json({ error: "Valid purchase date is required" }, { status: 400 })
    }

    const chainTypes = await ensureBusinessChainTypes(business.id)
    const chainTypeRow = chainTypes.find((c) => c.code === rawCode)
    if (!chainTypeRow) {
      return NextResponse.json({ error: "Invalid chain type" }, { status: 400 })
    }

    const supplier = await prisma.supplier.findFirst({
      where: { id: supplierId, businessId: business.id },
    })

    if (!supplier) {
      return NextResponse.json({ error: "Supplier not found" }, { status: 404 })
    }

    const packets = body.packetCount
      ? Math.max(0, Math.trunc(Number(body.packetCount)))
      : Math.round(kilograms * chainTypeRow.chainsPerKg)
    const totalCost = Number((kilograms * pricePerKg).toFixed(2))
    const kanniType = `KANNI_${chainTypeRow.code}`

    const purchase = await prisma.$transaction(async (tx) => {
      const created = await tx.purchase.create({
        data: {
          businessId: business.id,
          supplierId: supplier.id,
          chainType: chainTypeRow.code,
          kilograms,
          packetCount: packets,
          pricePerKg,
          totalCost,
          purchaseDate,
        },
      })

      await tx.inventory.upsert({
        where: {
          businessId_type: {
            businessId: business.id,
            type: kanniType,
          },
        },
        update: {
          quantity: { increment: kilograms },
        },
        create: {
          businessId: business.id,
          type: kanniType,
          quantity: kilograms,
          unit: "kg",
        },
      })

      return created
    })

    return NextResponse.json(purchase)
  } catch (error) {
    console.error("Purchase creation error:", error)
    return NextResponse.json(
      { error: "Failed to create purchase" },
      { status: 500 }
    )
  }
}
