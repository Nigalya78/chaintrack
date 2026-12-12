export const dynamic = "force-dynamic"

import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { auth } from "@/lib/auth"

export async function GET() {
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

    const rows = await prisma.finishingVendor.findMany({
      where: { businessId: business.id },
      orderBy: [{ createdAt: "desc" }, { name: "asc" }, { id: "asc" }],
    })

    return NextResponse.json(
      rows.map((r) => ({
        id: r.id,
        name: r.name,
        phone: r.phone ?? "",
        area: r.area ?? undefined,
        rateOT: r.rateOt ? Number(r.rateOt) : undefined,
        rateMedium: r.rateMedium ? Number(r.rateMedium) : undefined,
        active: r.active,
      }))
    )
  } catch (error) {
    console.error("Finishing workers fetch error:", error)
    return NextResponse.json({ error: "Failed to fetch finishing workers" }, { status: 500 })
  }
}

export async function POST(request: Request) {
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

    const created = await prisma.finishingVendor.create({
      data: {
        businessId: business.id,
        name,
        phone: typeof body.phone === "string" && body.phone.trim() ? body.phone.trim() : null,
        area: typeof body.area === "string" && body.area.trim() ? body.area.trim() : null,
        rateOt: body.rateOT ?? body.rateOt ?? null,
        rateMedium: body.rateMedium ?? null,
      },
    })

    return NextResponse.json(
      {
        id: created.id,
        name: created.name,
        phone: created.phone ?? "",
        area: created.area ?? undefined,
        rateOT: created.rateOt ? Number(created.rateOt) : undefined,
        rateMedium: created.rateMedium ? Number(created.rateMedium) : undefined,
        active: created.active,
      },
      { status: 201 }
    )
  } catch (error) {
    console.error("Finishing worker creation error:", error)
    return NextResponse.json({ error: "Failed to create finishing worker" }, { status: 500 })
  }
}
