export const dynamic = "force-dynamic"

import { NextResponse } from "next/server"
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

    const business = await prisma.business.findUnique({
      where: { userId },
    })

    if (!business) {
      return NextResponse.json({ error: "Business not found" }, { status: 404 })
    }

    const body = await request.json()
    const { id } = params
    const name = typeof body?.name === "string" ? body.name.trim() : ""
    const phone = typeof body?.phone === "string" ? body.phone.trim() : ""

    if (!name || !phone) {
      return NextResponse.json({ error: "Name and phone are required" }, { status: 400 })
    }

    const existing = await prisma.supplier.findFirst({
      where: { id, businessId: business.id },
    })

    if (!existing) {
      return NextResponse.json({ error: "Supplier not found" }, { status: 404 })
    }

    const updated = await prisma.supplier.update({
      where: { id },
      data: {
        name,
        phone,
        area: typeof body.area === "string" && body.area.trim() ? body.area.trim() : null,
      },
    })

    return NextResponse.json(updated)
  } catch (error) {
    console.error("Supplier update error:", error)
    return NextResponse.json({ error: "Failed to update supplier" }, { status: 500 })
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

    const business = await prisma.business.findUnique({
      where: { userId },
    })

    if (!business) {
      return NextResponse.json({ error: "Business not found" }, { status: 404 })
    }

    const { id } = params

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
  } catch (error) {
    console.error("Supplier delete error:", error)
    return NextResponse.json({ error: "Failed to delete supplier" }, { status: 500 })
  }
}
