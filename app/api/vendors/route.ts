export const dynamic = "force-dynamic"

import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { getAuthUserId } from "@/lib/mobile-auth"
import { buildRatesPayload, extractRates } from "@/lib/chain-types"
import { finishingPending } from "@/lib/pending"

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

    const [suppliers, finishingVendors, chains] = await Promise.all([
      prisma.supplier.findMany({
        where: { businessId: business.id },
        select: {
          id: true,
          name: true,
          phone: true,
          area: true,
        },
        orderBy: [{ createdAt: "desc" }, { name: "asc" }, { id: "asc" }],
      }),
      prisma.finishingVendor.findMany({
        where: { businessId: business.id },
        select: {
          id: true,
          name: true,
          phone: true,
          area: true,
          rateOt: true,
          rateMedium: true,
          rates: true,
          active: true,
        },
        orderBy: [{ createdAt: "desc" }, { name: "asc" }, { id: "asc" }],
      }),
      finishingPending(business.id),
    ])

    const vendors = [
      ...suppliers.map((s) => ({
        id: s.id,
        name: s.name,
        phone: s.phone || null,
        area: s.area,
        type: "SUPPLIER" as const,
        rateOt: null,
        rateMedium: null,
        rates: {},
      })),
      ...finishingVendors.map((v) => ({
        id: v.id,
        name: v.name,
        phone: v.phone,
        area: v.area,
        type: "FINISHING" as const,
        active: v.active,
        rateOt: v.rateOt,
        rateMedium: v.rateMedium,
        rates: extractRates(v),
        pending: chains.pending.get(v.id) ?? {},
        returned: chains.returned.get(v.id) ?? {},
      })),
    ]

    return NextResponse.json(vendors)
  } catch (error) {
    console.error("Vendors fetch error:", error)
    return NextResponse.json(
      { error: "Failed to fetch vendors" },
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

    if (!name) {
      return NextResponse.json({ error: "Name is required" }, { status: 400 })
    }

    if (body.type === "SUPPLIER") {
      const supplier = await prisma.supplier.create({
        data: {
          businessId: business.id,
          name,
          phone: typeof body.phone === "string" ? body.phone.trim() : "",
          area: typeof body.area === "string" && body.area.trim() ? body.area.trim() : null,
        },
      })
      return NextResponse.json({ ...supplier, type: "SUPPLIER", rates: {} })
    } else if (body.type === "FINISHING") {
      const rateData = buildRatesPayload(body)
      const vendor = await prisma.finishingVendor.create({
        data: {
          businessId: business.id,
          name,
          phone: typeof body.phone === "string" && body.phone.trim() ? body.phone.trim() : null,
          area: typeof body.area === "string" && body.area.trim() ? body.area.trim() : null,
          rateOt: rateData.rateOt,
          rateMedium: rateData.rateMedium,
          rates: rateData.rates,
        },
      })
      return NextResponse.json({ ...vendor, type: "FINISHING", rates: extractRates(vendor) })
    } else {
      return NextResponse.json({ error: "Invalid vendor type" }, { status: 400 })
    }
  } catch (error) {
    console.error("Vendor creation error:", error)
    return NextResponse.json(
      { error: "Failed to create vendor" },
      { status: 500 }
    )
  }
}
