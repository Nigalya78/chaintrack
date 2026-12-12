export const dynamic = "force-dynamic"

import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { getAuthUserId } from "@/lib/mobile-auth"
import { ensureBusinessChainTypes, extractRates, normalizeChainCode } from "@/lib/chain-types"
import { finishedInvType, parseLength, rateKey } from "@/lib/chain-lengths"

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

    const transactions = await prisma.finishingTransaction.findMany({
      where: { businessId: business.id },
      include: {
        vendor: {
          select: { name: true },
        },
      },
      orderBy: [{ transactionDate: "desc" }, { createdAt: "desc" }, { id: "desc" }],
    })

    const data = transactions.map((t) => ({
      id: t.id,
      vendorId: t.vendorId,
      vendorName: t.vendor.name,
      chainType: t.chainType,
      chainsGiven: t.chainsGiven,
      finishedChainsReceived: t.finishedChainsReceived,
      finishedLength: t.finishedLength,
      ratePerPiece: t.ratePerPiece,
      transactionDate: t.transactionDate.toISOString().slice(0, 10),
      notes: t.notes,
    }))

    return NextResponse.json(data)
  } catch (error) {
    console.error("Finishing transactions fetch error:", error)
    return NextResponse.json(
      { error: "Failed to fetch finishing transactions" },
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
    const vendorId = typeof body?.vendorId === "string" ? body.vendorId : ""
    const rawCode = typeof body?.chainType === "string" ? normalizeChainCode(body.chainType) : ""
    const chainsGiven = Math.trunc(Number(body?.chainsGiven ?? 0))
    const finishedChainsReceived = Math.trunc(Number(body?.finishedChainsReceived ?? 0))
    const transactionDate = body?.transactionDate ? new Date(body.transactionDate) : null
    const finishedLength = parseLength(body?.finishedLength)

    if (finishedLength === null) {
      return NextResponse.json({ error: "Invalid finished chain length" }, { status: 400 })
    }
    if (!vendorId || !rawCode) {
      return NextResponse.json({ error: "Vendor and chain type are required" }, { status: 400 })
    }
    if (!Number.isFinite(chainsGiven) || chainsGiven < 0 || !Number.isFinite(finishedChainsReceived) || finishedChainsReceived < 0) {
      return NextResponse.json({ error: "Quantities cannot be negative" }, { status: 400 })
    }
    if (chainsGiven === 0 && finishedChainsReceived === 0) {
      return NextResponse.json({ error: "Enter chains given or finished chains received" }, { status: 400 })
    }
    if (!transactionDate || Number.isNaN(transactionDate.getTime())) {
      return NextResponse.json({ error: "Valid transaction date is required" }, { status: 400 })
    }

    const chainTypes = await ensureBusinessChainTypes(business.id)
    const chainTypeRow = chainTypes.find((c) => c.code === rawCode)
    if (!chainTypeRow) {
      return NextResponse.json({ error: "Invalid chain type" }, { status: 400 })
    }

    const vendor = await prisma.finishingVendor.findFirst({
      where: { id: vendorId, businessId: business.id },
    })

    if (!vendor) {
      return NextResponse.json({ error: "Vendor not found" }, { status: 404 })
    }

    // The finishing rate is set on the vendor (per chain type and length), not per entry.
    const vendorRates = extractRates(vendor)
    const rateValue = vendorRates[rateKey(chainTypeRow.code, finishedLength)]
    const ratePerPiece = rateValue !== undefined && rateValue !== null ? Number(rateValue) : null

    if (finishedChainsReceived > 0 && ratePerPiece === null) {
      return NextResponse.json(
        {
          error: `Finishing rate is missing for ${chainTypeRow.name}${finishedLength === 24 ? "" : ` ${finishedLength}"`}. Set it on the vendor first.`,
        },
        { status: 400 }
      )
    }

    const chainInventoryType = `CHAIN_${chainTypeRow.code}`
    const finishedChainType = finishedInvType(chainTypeRow.code, finishedLength)

    const transaction = await prisma.$transaction(async (tx) => {
      const created = await tx.finishingTransaction.create({
        data: {
          businessId: business.id,
          vendorId: vendor.id,
          chainType: chainTypeRow.code,
          chainsGiven,
          finishedChainsReceived,
          finishedLength,
          ratePerPiece,
          transactionDate,
          notes: typeof body.notes === "string" && body.notes.trim() ? body.notes.trim() : null,
        },
      })

      if (chainsGiven > 0) {
        await tx.inventory.upsert({
          where: {
            businessId_type: {
              businessId: business.id,
              type: chainInventoryType,
            },
          },
          update: {
            quantity: { decrement: chainsGiven },
          },
          create: {
            businessId: business.id,
            type: chainInventoryType,
            quantity: -chainsGiven,
            unit: "pieces",
          },
        })
      }

      if (finishedChainsReceived > 0) {
        await tx.inventory.upsert({
          where: {
            businessId_type: {
              businessId: business.id,
              type: finishedChainType,
            },
          },
          update: {
            quantity: { increment: finishedChainsReceived },
          },
          create: {
            businessId: business.id,
            type: finishedChainType,
            quantity: finishedChainsReceived,
            unit: "pieces",
          },
        })
      }

      return created
    })

    return NextResponse.json(transaction)
  } catch (error) {
    console.error("Finishing transaction creation error:", error)
    return NextResponse.json(
      { error: "Failed to create finishing transaction" },
      { status: 500 }
    )
  }
}
