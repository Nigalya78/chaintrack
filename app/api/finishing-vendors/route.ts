export const dynamic = "force-dynamic"

import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { getAuthUserId } from "@/lib/mobile-auth"
import { buildRatesPayload, extractRates } from "@/lib/chain-types"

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

    const vendors = await prisma.finishingVendor.findMany({
      where: { businessId: business.id },
      orderBy: [{ createdAt: "desc" }, { name: "asc" }, { id: "asc" }],
    })

    return NextResponse.json(
      vendors.map((v) => ({
        ...v,
        rates: extractRates(v),
      }))
    )
  } catch (error) {
    console.error("Finishing vendors fetch error:", error)
    return NextResponse.json(
      { error: "Failed to fetch finishing vendors" },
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

    return NextResponse.json({ ...vendor, rates: extractRates(vendor) }, { status: 201 })
  } catch (error) {
    console.error("Finishing vendor creation error:", error)
    return NextResponse.json(
      { error: "Failed to create finishing vendor" },
      { status: 500 }
    )
  }
}
