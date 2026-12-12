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

    const shops = await prisma.shop.findMany({
      where: { businessId: business.id },
      orderBy: [{ createdAt: "desc" }, { name: "asc" }, { id: "asc" }],
    })

    return NextResponse.json(
      shops.map((s) => ({
        ...s,
        rates: extractRates(s),
      }))
    )
  } catch (error) {
    console.error("Shops fetch error:", error)
    return NextResponse.json(
      { error: "Failed to fetch shops" },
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

    const shop = await prisma.shop.create({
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

    return NextResponse.json({ ...shop, rates: extractRates(shop) })
  } catch (error) {
    console.error("Shop creation error:", error)
    return NextResponse.json(
      { error: "Failed to create shop" },
      { status: 500 }
    )
  }
}
