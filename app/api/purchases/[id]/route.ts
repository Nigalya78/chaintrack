export const dynamic = "force-dynamic"

import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { bumpInventory, parseDate, requireBusiness } from "@/lib/api-helpers"
import { ensureBusinessChainTypes, normalizeChainCode } from "@/lib/chain-types"

export async function DELETE(request: Request, { params }: { params: { id: string } }) {
  try {
    const r = await requireBusiness(request)
    if ("error" in r) return r.error
    const { business } = r

    const old = await prisma.purchase.findFirst({ where: { id: params.id, businessId: business.id } })
    if (!old) return NextResponse.json({ error: "Purchase not found" }, { status: 404 })

    await prisma.$transaction(async (tx) => {
      await bumpInventory(tx, business.id, `KANNI_${old.chainType}`, -Number(old.kilograms), "kg")
      await tx.purchase.delete({ where: { id: old.id } })
    })
    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Purchase delete error:", error)
    return NextResponse.json({ error: "Failed to delete purchase" }, { status: 500 })
  }
}

export async function PUT(request: Request, { params }: { params: { id: string } }) {
  try {
    const r = await requireBusiness(request)
    if ("error" in r) return r.error
    const { business } = r

    const old = await prisma.purchase.findFirst({ where: { id: params.id, businessId: business.id } })
    if (!old) return NextResponse.json({ error: "Purchase not found" }, { status: 404 })

    const body = await request.json()
    const supplierId = typeof body?.supplierId === "string" ? body.supplierId : ""
    const code = typeof body?.chainType === "string" ? normalizeChainCode(body.chainType) : ""
    const kilograms = Number(body?.kilograms)
    const pricePerKg = Number(body?.pricePerKg)
    const purchaseDate = parseDate(body?.purchaseDate)

    if (!supplierId || !code) return NextResponse.json({ error: "Supplier and chain type are required" }, { status: 400 })
    if (!Number.isFinite(kilograms) || kilograms <= 0) return NextResponse.json({ error: "Kilograms must be greater than 0" }, { status: 400 })
    if (!Number.isFinite(pricePerKg) || pricePerKg < 0) return NextResponse.json({ error: "Price per kg must be 0 or greater" }, { status: 400 })
    if (!purchaseDate) return NextResponse.json({ error: "Valid purchase date is required" }, { status: 400 })

    const chainTypes = await ensureBusinessChainTypes(business.id)
    const ct = chainTypes.find((c) => c.code === code)
    if (!ct) return NextResponse.json({ error: "Invalid chain type" }, { status: 400 })

    const supplier = await prisma.supplier.findFirst({ where: { id: supplierId, businessId: business.id } })
    if (!supplier) return NextResponse.json({ error: "Supplier not found" }, { status: 404 })

    const updated = await prisma.$transaction(async (tx) => {
      await bumpInventory(tx, business.id, `KANNI_${old.chainType}`, -Number(old.kilograms), "kg")
      const row = await tx.purchase.update({
        where: { id: old.id },
        data: {
          supplierId: supplier.id,
          chainType: ct.code,
          kilograms,
          packetCount: Math.round(kilograms * ct.chainsPerKg),
          pricePerKg,
          totalCost: Number((kilograms * pricePerKg).toFixed(2)),
          purchaseDate,
        },
      })
      await bumpInventory(tx, business.id, `KANNI_${ct.code}`, kilograms, "kg")
      return row
    })
    return NextResponse.json(updated)
  } catch (error) {
    console.error("Purchase update error:", error)
    return NextResponse.json({ error: "Failed to update purchase" }, { status: 500 })
  }
}
