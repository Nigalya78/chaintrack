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

    const sales = await prisma.sale.findMany({
      where: { businessId: business.id },
      include: {
        shop: {
          select: { name: true },
        },
      },
      orderBy: [{ saleDate: "desc" }, { createdAt: "desc" }, { id: "desc" }],
    })

    const data = sales.map((s) => ({
      id: s.id,
      shopId: s.shopId,
      shopName: s.shop.name,
      chainType: s.chainType,
      chainCount: s.chainCount,
      length: s.length,
      pricePerChain: s.pricePerChain,
      totalAmount: s.totalAmount,
      saleDate: s.saleDate.toISOString().slice(0, 10),
    }))

    return NextResponse.json(data)
  } catch (error) {
    console.error("Sales fetch error:", error)
    return NextResponse.json(
      { error: "Failed to fetch sales" },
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
    const shopId = typeof body?.shopId === "string" ? body.shopId : ""
    const rawCode = typeof body?.chainType === "string" ? normalizeChainCode(body.chainType) : ""
    const chainCount = Math.trunc(Number(body?.chainCount))
    const saleDate = body?.saleDate ? new Date(body.saleDate) : null
    const length = parseLength(body?.length)

    if (length === null) {
      return NextResponse.json({ error: "Invalid chain length" }, { status: 400 })
    }
    if (!shopId || !rawCode) {
      return NextResponse.json({ error: "Shop and chain type are required" }, { status: 400 })
    }
    if (!Number.isFinite(chainCount) || chainCount <= 0) {
      return NextResponse.json({ error: "Chains sold must be greater than 0" }, { status: 400 })
    }
    if (!saleDate || Number.isNaN(saleDate.getTime())) {
      return NextResponse.json({ error: "Valid sale date is required" }, { status: 400 })
    }

    const chainTypes = await ensureBusinessChainTypes(business.id)
    const chainTypeRow = chainTypes.find((c) => c.code === rawCode)
    if (!chainTypeRow) {
      return NextResponse.json({ error: "Invalid chain type" }, { status: 400 })
    }

    const shop = await prisma.shop.findFirst({
      where: { id: shopId, businessId: business.id },
    })

    if (!shop) {
      return NextResponse.json({ error: "Shop not found" }, { status: 404 })
    }

    const shopRates = extractRates(shop)
    const fallbackRate = shopRates[rateKey(chainTypeRow.code, length)]
    const rawPrice =
      body.pricePerChain !== undefined && body.pricePerChain !== null && body.pricePerChain !== ""
        ? Number(body.pricePerChain)
        : fallbackRate !== undefined && fallbackRate !== null
        ? Number(fallbackRate)
        : NaN

    if (!Number.isFinite(rawPrice) || rawPrice < 0) {
      return NextResponse.json({ error: "Valid price per chain is required" }, { status: 400 })
    }

    const pricePerChain = Number(rawPrice.toFixed(2))
    const totalAmount = Number((chainCount * pricePerChain).toFixed(2))
    const finishedChainType = finishedInvType(chainTypeRow.code, length)

    const sale = await prisma.$transaction(async (tx) => {
      const created = await tx.sale.create({
        data: {
          businessId: business.id,
          shopId: shop.id,
          chainType: chainTypeRow.code,
          chainCount,
          length,
          pricePerChain,
          totalAmount,
          saleDate,
        },
      })

      await tx.inventory.upsert({
        where: {
          businessId_type: {
            businessId: business.id,
            type: finishedChainType,
          },
        },
        update: {
          quantity: { decrement: chainCount },
        },
        create: {
          businessId: business.id,
          type: finishedChainType,
          quantity: -chainCount,
          unit: "pieces",
        },
      })

      return created
    })

    return NextResponse.json(sale)
  } catch (error) {
    console.error("Sale creation error:", error)
    return NextResponse.json(
      { error: "Failed to create sale" },
      { status: 500 }
    )
  }
}
