export const dynamic = "force-dynamic"

import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { getAuthUserId } from "@/lib/mobile-auth"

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

    const suppliers = await prisma.supplier.findMany({
      where: { businessId: business.id },
      orderBy: [{ createdAt: "desc" }, { name: "asc" }, { id: "asc" }],
    })

    return NextResponse.json(suppliers)
  } catch (error) {
    console.error("Suppliers fetch error:", error)
    return NextResponse.json(
      { error: "Failed to fetch suppliers" },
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
    const name = typeof body?.name === "string" ? body.name.trim() : ""
    const phone = typeof body?.phone === "string" ? body.phone.trim() : ""

    if (!name || !phone) {
      return NextResponse.json({ error: "Name and phone are required" }, { status: 400 })
    }

    const supplier = await prisma.supplier.create({
      data: {
        businessId: business.id,
        name,
        phone,
        area: typeof body.area === "string" && body.area.trim() ? body.area.trim() : null,
      },
    })

    return NextResponse.json(supplier)
  } catch (error) {
    console.error("Supplier creation error:", error)
    return NextResponse.json(
      { error: "Failed to create supplier" },
      { status: 500 }
    )
  }
}
