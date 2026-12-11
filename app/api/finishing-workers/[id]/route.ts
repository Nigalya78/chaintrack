export const dynamic = "force-dynamic"

import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { auth } from "@/lib/auth"

export async function PUT(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const session = await auth()
    const userId = session?.user?.id
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const business = await prisma.business.findUnique({ where: { userId } })
    if (!business) {
      return NextResponse.json({ error: "Business not found" }, { status: 404 })
    }

    const body = await request.json()
    const name = typeof body?.name === "string" ? body.name.trim() : ""
    if (!name) {
      return NextResponse.json({ error: "Name is required" }, { status: 400 })
    }

    const existing = await prisma.finishingVendor.findFirst({
      where: { id: params.id, businessId: business.id },
    })
    if (!existing) {
      return NextResponse.json({ error: "Finishing worker not found" }, { status: 404 })
    }

    const updated = await prisma.finishingVendor.update({
      where: { id: params.id },
      data: {
        name,
        phone: typeof body.phone === "string" && body.phone.trim() ? body.phone.trim() : null,
        area: typeof body.area === "string" && body.area.trim() ? body.area.trim() : null,
        rateOt: body.rateOT ?? body.rateOt ?? null,
        rateMedium: body.rateMedium ?? null,
      },
    })

    return NextResponse.json({
      id: updated.id,
      name: updated.name,
      phone: updated.phone ?? "",
      area: updated.area ?? undefined,
      rateOT: updated.rateOt ? Number(updated.rateOt) : undefined,
      rateMedium: updated.rateMedium ? Number(updated.rateMedium) : undefined,
      active: updated.active,
    })
  } catch (error) {
    console.error("Finishing worker update error:", error)
    return NextResponse.json({ error: "Failed to update finishing worker" }, { status: 500 })
  }
}
