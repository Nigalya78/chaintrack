export const dynamic = "force-dynamic"

import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { getAuthUserId } from "@/lib/mobile-auth"
import { buildRatesPayload, extractRates } from "@/lib/chain-types"
import { labourPending } from "@/lib/pending"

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

    const [labourers, chains] = await Promise.all([
      prisma.labourer.findMany({
        where: { businessId: business.id },
        orderBy: [{ createdAt: "desc" }, { name: "asc" }, { id: "asc" }],
      }),
      labourPending(business.id),
    ])

    return NextResponse.json(
      labourers.map((l) => ({
        ...l,
        rates: extractRates(l),
        pending: chains.pending.get(l.id) ?? {},
        returned: chains.returned.get(l.id) ?? {},
      }))
    )
  } catch (error) {
    console.error("Labourers fetch error:", error)
    return NextResponse.json(
      { error: "Failed to fetch labourers" },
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

    const labourer = await prisma.labourer.create({
      data: {
        businessId: business.id,
        name,
        phone: typeof body.phone === "string" && body.phone.trim() ? body.phone.trim() : null,
        rateOt: rateData.rateOt,
        rateMedium: rateData.rateMedium,
        rates: rateData.rates,
      },
    })

    return NextResponse.json({ ...labourer, rates: extractRates(labourer) })
  } catch (error) {
    console.error("Labourer creation error:", error)
    return NextResponse.json(
      { error: "Failed to create labourer" },
      { status: 500 }
    )
  }
}
