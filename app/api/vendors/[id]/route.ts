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
    const { searchParams } = new URL(request.url)
    const type = searchParams.get("type")

    if (type === "SUPPLIER") {
      const existing = await prisma.supplier.findFirst({
        where: { id, businessId: business.id },
      })
      if (!existing) {
        return NextResponse.json({ error: "Supplier not found" }, { status: 404 })
      }
      const used = await prisma.purchase.count({ where: { supplierId: id, businessId: business.id } })
      if (used > 0) {
        return NextResponse.json(
          { error: "Cannot delete: this supplier has " + used + " recorded transaction(s). Deleting would erase that history and break your stock and totals." },
          { status: 409 }
        )
      }

      await prisma.supplier.delete({ where: { id } })
      return NextResponse.json({ success: true })
    } else if (type === "FINISHING") {
      const existing = await prisma.finishingVendor.findFirst({
        where: { id, businessId: business.id },
      })
      if (!existing) {
        return NextResponse.json({ error: "Finishing vendor not found" }, { status: 404 })
      }
      const used = await prisma.finishingTransaction.count({ where: { vendorId: id, businessId: business.id } })
      if (used > 0) {
        return NextResponse.json(
          { error: "Cannot delete: this vendor has " + used + " recorded transaction(s). Deleting would erase that history and break your stock and totals." },
          { status: 409 }
        )
      }

      await prisma.finishingVendor.delete({ where: { id } })
      return NextResponse.json({ success: true })
    } else {
      return NextResponse.json({ error: "Invalid vendor type" }, { status: 400 })
    }
  } catch (error) {
    console.error("Vendor delete error:", error)
    return NextResponse.json({ error: "Failed to delete vendor" }, { status: 500 })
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

    if (typeof body?.name !== "string" || !body.name.trim()) {
      return NextResponse.json({ error: "Name is required" }, { status: 400 })
    }

    if (body.type === "SUPPLIER") {
      const existing = await prisma.supplier.findFirst({
        where: { id, businessId: business.id },
      })
      if (!existing) {
        return NextResponse.json({ error: "Supplier not found" }, { status: 404 })
      }

      const updated = await prisma.supplier.update({
        where: { id },
        data: {
          name: body.name.trim(),
          phone: typeof body.phone === "string" ? body.phone.trim() : "",
          area: typeof body.area === "string" && body.area.trim() ? body.area.trim() : null,
        },
      })
      return NextResponse.json({ ...updated, type: "SUPPLIER", rates: {} })
    } else if (body.type === "FINISHING") {
      const existing = await prisma.finishingVendor.findFirst({
        where: { id, businessId: business.id },
      })
      if (!existing) {
        return NextResponse.json({ error: "Finishing vendor not found" }, { status: 404 })
      }

      const rateData = buildRatesPayload(body)
      const updated = await prisma.finishingVendor.update({
        where: { id },
        data: {
          name: body.name.trim(),
          phone: typeof body.phone === "string" && body.phone.trim() ? body.phone.trim() : null,
          area: typeof body.area === "string" && body.area.trim() ? body.area.trim() : null,
          rateOt: rateData.rateOt,
          rateMedium: rateData.rateMedium,
          rates: rateData.rates,
          ...(typeof body.active === "boolean" ? { active: body.active } : {}),
        },
      })
      return NextResponse.json({ ...updated, type: "FINISHING", rates: extractRates(updated) })
    } else {
      return NextResponse.json({ error: "Invalid vendor type" }, { status: 400 })
    }
  } catch (error) {
    console.error("Vendor update error:", error)
    return NextResponse.json({ error: "Failed to update vendor" }, { status: 500 })
  }
}
