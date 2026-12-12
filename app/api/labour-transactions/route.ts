export const dynamic = "force-dynamic"

import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { getAuthUserId } from "@/lib/mobile-auth"
import { ensureBusinessChainTypes, extractRates, normalizeChainCode } from "@/lib/chain-types"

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

    const transactions = await prisma.labourTransaction.findMany({
      where: { businessId: business.id },
      include: {
        labourer: {
          select: { name: true },
        },
      },
      orderBy: [{ transactionDate: "desc" }, { createdAt: "desc" }, { id: "desc" }],
    })

    const data = transactions.map((t) => ({
      id: t.id,
      labourerId: t.labourerId,
      labourerName: t.labourer.name,
      chainType: t.chainType,
      chainsGiven: t.chainsGiven,
      chainsReceived: t.chainsReceived,
      ratePerPiece: t.ratePerPiece,
      amountGiven: t.amountGiven,
      transactionDate: t.transactionDate.toISOString().slice(0, 10),
      notes: t.notes,
    }))

    return NextResponse.json(data)
  } catch (error) {
    console.error("Labour transactions fetch error:", error)
    return NextResponse.json(
      { error: "Failed to fetch labour transactions" },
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
    const labourerId = typeof body?.labourerId === "string" ? body.labourerId : ""
    const rawCode = typeof body?.chainType === "string" ? normalizeChainCode(body.chainType) : ""
    const chainsGiven = Math.trunc(Number(body?.chainsGiven ?? 0))
    const chainsReceived = Math.trunc(Number(body?.chainsReceived ?? 0))
    const transactionDate = body?.transactionDate ? new Date(body.transactionDate) : null

    if (!labourerId || !rawCode) {
      return NextResponse.json({ error: "Labourer and chain type are required" }, { status: 400 })
    }
    if (!Number.isFinite(chainsGiven) || chainsGiven < 0 || !Number.isFinite(chainsReceived) || chainsReceived < 0) {
      return NextResponse.json({ error: "Quantities cannot be negative" }, { status: 400 })
    }
    if (chainsGiven === 0 && chainsReceived === 0) {
      return NextResponse.json({ error: "Enter chains given or chains received" }, { status: 400 })
    }
    if (!transactionDate || Number.isNaN(transactionDate.getTime())) {
      return NextResponse.json({ error: "Valid transaction date is required" }, { status: 400 })
    }

    const chainTypes = await ensureBusinessChainTypes(business.id)
    const chainTypeRow = chainTypes.find((c) => c.code === rawCode)
    if (!chainTypeRow) {
      return NextResponse.json({ error: "Invalid chain type" }, { status: 400 })
    }

    const labourer = await prisma.labourer.findFirst({
      where: { id: labourerId, businessId: business.id },
    })

    if (!labourer) {
      return NextResponse.json({ error: "Labourer not found" }, { status: 404 })
    }

    const rates = extractRates(labourer)
    const rate = rates[chainTypeRow.code]
    if (chainsReceived > 0 && (rate === undefined || rate === null)) {
      return NextResponse.json(
        { error: `Rate per piece is missing for ${chainTypeRow.name}. Set it on the Labourers page first.` },
        { status: 400 }
      )
    }

    const numericRate = rate !== undefined && rate !== null ? Number(rate) : null
    const amountGiven = numericRate !== null ? Number((numericRate * chainsReceived).toFixed(2)) : null

    const kanniType = `KANNI_${chainTypeRow.code}`
    const chainInventoryType = `CHAIN_${chainTypeRow.code}`
    const kanniGiven = chainsGiven / chainTypeRow.chainsPerKg

    const transaction = await prisma.$transaction(async (tx) => {
      const created = await tx.labourTransaction.create({
        data: {
          businessId: business.id,
          labourerId: labourer.id,
          chainType: chainTypeRow.code,
          chainsGiven,
          chainsReceived,
          ratePerPiece: numericRate,
          amountGiven,
          transactionDate,
          notes: typeof body.notes === "string" && body.notes.trim() ? body.notes.trim() : null,
        },
      })

      if (kanniGiven > 0) {
        await tx.inventory.upsert({
          where: {
            businessId_type: {
              businessId: business.id,
              type: kanniType,
            },
          },
          update: {
            quantity: { decrement: kanniGiven },
          },
          create: {
            businessId: business.id,
            type: kanniType,
            quantity: -kanniGiven,
            unit: "kg",
          },
        })
      }

      if (chainsReceived > 0) {
        await tx.inventory.upsert({
          where: {
            businessId_type: {
              businessId: business.id,
              type: chainInventoryType,
            },
          },
          update: {
            quantity: { increment: chainsReceived },
          },
          create: {
            businessId: business.id,
            type: chainInventoryType,
            quantity: chainsReceived,
            unit: "pieces",
          },
        })
      }

      return created
    })

    return NextResponse.json(transaction)
  } catch (error) {
    console.error("Labour transaction creation error:", error)
    return NextResponse.json(
      { error: "Failed to create labour transaction" },
      { status: 500 }
    )
  }
}
