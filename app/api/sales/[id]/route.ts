export const dynamic = "force-dynamic"

import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { bumpInventory, parseDate, requireBusiness } from "@/lib/api-helpers"
import { ensureBusinessChainTypes, extractRates, normalizeChainCode } from "@/lib/chain-types"
import { finishedInvType, parseLength, rateKey } from "@/lib/chain-lengths"

export async function DELETE(request: Request, { params }: { params: { id: string } }) {
  try {
    const r = await requireBusiness(request)
    if ("error" in r) return r.error
    const { business } = r

    const old = await prisma.sale.findFirst({ where: { id: params.id, businessId: business.id } })
    if (!old) return NextResponse.json({ error: "Sale not found" }, { status: 404 })

    await prisma.$transaction(async (tx) => {
      // The sold chains go back into finished stock
      await bumpInventory(tx, business.id, finishedInvType(old.chainType, old.length), old.chainCount, "pieces")
      await tx.sale.delete({ where: { id: old.id } })
    })
    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Sale delete error:", error)
    return NextResponse.json({ error: "Failed to delete sale" }, { status: 500 })
  }
}

export async function PUT(request: Request, { params }: { params: { id: string } }) {
  try {
    const r = await requireBusiness(request)
    if ("error" in r) return r.error
    const { business } = r

    const old = await prisma.sale.findFirst({ where: { id: params.id, businessId: business.id } })
    if (!old) return NextResponse.json({ error: "Sale not found" }, { status: 404 })

    const body = await request.json()
    const shopId = typeof body?.shopId === "string" ? body.shopId : ""
    const code = typeof body?.chainType === "string" ? normalizeChainCode(body.chainType) : ""
    const chainCount = Math.trunc(Number(body?.chainCount))
    const length = parseLength(body?.length)
    const saleDate = parseDate(body?.saleDate)

    if (length === null) return NextResponse.json({ error: "Invalid chain length" }, { status: 400 })
    if (!shopId || !code) return NextResponse.json({ error: "Shop and chain type are required" }, { status: 400 })
    if (!Number.isFinite(chainCount) || chainCount <= 0) return NextResponse.json({ error: "Chains sold must be greater than 0" }, { status: 400 })
    if (!saleDate) return NextResponse.json({ error: "Valid sale date is required" }, { status: 400 })

    const chainTypes = await ensureBusinessChainTypes(business.id)
    const ct = chainTypes.find((c) => c.code === code)
    if (!ct) return NextResponse.json({ error: "Invalid chain type" }, { status: 400 })

    const shop = await prisma.shop.findFirst({ where: { id: shopId, businessId: business.id } })
    if (!shop) return NextResponse.json({ error: "Shop not found" }, { status: 404 })

    const fallback = extractRates(shop)[rateKey(ct.code, length)]
    const rawPrice =
      body.pricePerChain !== undefined && body.pricePerChain !== null && body.pricePerChain !== ""
        ? Number(body.pricePerChain)
        : fallback !== undefined
        ? Number(fallback)
        : NaN
    if (!Number.isFinite(rawPrice) || rawPrice < 0) return NextResponse.json({ error: "Valid price per chain is required" }, { status: 400 })

    const pricePerChain = Number(rawPrice.toFixed(2))
    const updated = await prisma.$transaction(async (tx) => {
      await bumpInventory(tx, business.id, finishedInvType(old.chainType, old.length), old.chainCount, "pieces")
      const row = await tx.sale.update({
        where: { id: old.id },
        data: {
          shopId: shop.id,
          chainType: ct.code,
          length,
          chainCount,
          pricePerChain,
          totalAmount: Number((chainCount * pricePerChain).toFixed(2)),
          saleDate,
        },
      })
      await bumpInventory(tx, business.id, finishedInvType(ct.code, length), -chainCount, "pieces")
      return row
    })
    return NextResponse.json(updated)
  } catch (error) {
    console.error("Sale update error:", error)
    return NextResponse.json({ error: "Failed to update sale" }, { status: 500 })
  }
}
