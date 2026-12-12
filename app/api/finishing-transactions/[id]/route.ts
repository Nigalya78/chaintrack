export const dynamic = "force-dynamic"

import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { bumpInventory, parseDate, requireBusiness, type Tx } from "@/lib/api-helpers"
import { ensureBusinessChainTypes, extractRates, normalizeChainCode } from "@/lib/chain-types"
import { finishedInvType, parseLength, rateKey } from "@/lib/chain-lengths"

// Finishing effect: unfinished chains go out, finished chains (of the chosen length) come in.
async function applyEffect(tx: Tx, businessId: string, code: string, length: number, given: number, received: number, sign: 1 | -1) {
  await bumpInventory(tx, businessId, `CHAIN_${code}`, -sign * given, "pieces")
  await bumpInventory(tx, businessId, finishedInvType(code, length), sign * received, "pieces")
}

export async function DELETE(request: Request, { params }: { params: { id: string } }) {
  try {
    const r = await requireBusiness(request)
    if ("error" in r) return r.error
    const { business } = r

    const old = await prisma.finishingTransaction.findFirst({ where: { id: params.id, businessId: business.id } })
    if (!old) return NextResponse.json({ error: "Transaction not found" }, { status: 404 })

    await prisma.$transaction(async (tx) => {
      await applyEffect(tx, business.id, old.chainType, old.finishedLength, old.chainsGiven, old.finishedChainsReceived, -1)
      await tx.finishingTransaction.delete({ where: { id: old.id } })
    })
    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Finishing transaction delete error:", error)
    return NextResponse.json({ error: "Failed to delete finishing transaction" }, { status: 500 })
  }
}

export async function PUT(request: Request, { params }: { params: { id: string } }) {
  try {
    const r = await requireBusiness(request)
    if ("error" in r) return r.error
    const { business } = r

    const old = await prisma.finishingTransaction.findFirst({ where: { id: params.id, businessId: business.id } })
    if (!old) return NextResponse.json({ error: "Transaction not found" }, { status: 404 })

    const body = await request.json()
    const vendorId = typeof body?.vendorId === "string" ? body.vendorId : ""
    const code = typeof body?.chainType === "string" ? normalizeChainCode(body.chainType) : ""
    const chainsGiven = Math.trunc(Number(body?.chainsGiven ?? 0))
    const finishedChainsReceived = Math.trunc(Number(body?.finishedChainsReceived ?? 0))
    const finishedLength = parseLength(body?.finishedLength)
    const transactionDate = parseDate(body?.transactionDate)

    if (finishedLength === null) return NextResponse.json({ error: "Invalid finished chain length" }, { status: 400 })
    if (!vendorId || !code) return NextResponse.json({ error: "Vendor and chain type are required" }, { status: 400 })
    if (!Number.isFinite(chainsGiven) || chainsGiven < 0 || !Number.isFinite(finishedChainsReceived) || finishedChainsReceived < 0) {
      return NextResponse.json({ error: "Quantities cannot be negative" }, { status: 400 })
    }
    if (chainsGiven === 0 && finishedChainsReceived === 0) return NextResponse.json({ error: "Enter chains given or finished chains received" }, { status: 400 })
    if (!transactionDate) return NextResponse.json({ error: "Valid transaction date is required" }, { status: 400 })

    const chainTypes = await ensureBusinessChainTypes(business.id)
    const ct = chainTypes.find((c) => c.code === code)
    if (!ct) return NextResponse.json({ error: "Invalid chain type" }, { status: 400 })

    const vendor = await prisma.finishingVendor.findFirst({ where: { id: vendorId, businessId: business.id } })
    if (!vendor) return NextResponse.json({ error: "Vendor not found" }, { status: 404 })

    // Keep the saved rate unless the vendor, chain type or length changed.
    const unchanged =
      old.vendorId === vendor.id && old.chainType === ct.code && old.finishedLength === finishedLength && old.ratePerPiece !== null
    const current = extractRates(vendor)[rateKey(ct.code, finishedLength)]
    const ratePerPiece = unchanged ? Number(old.ratePerPiece) : current !== undefined ? Number(current) : null
    if (finishedChainsReceived > 0 && ratePerPiece === null) {
      return NextResponse.json(
        { error: `Finishing rate is missing for ${ct.name}${finishedLength === 24 ? "" : ` ${finishedLength}"`}. Set it on the vendor first.` },
        { status: 400 }
      )
    }

    const updated = await prisma.$transaction(async (tx) => {
      await applyEffect(tx, business.id, old.chainType, old.finishedLength, old.chainsGiven, old.finishedChainsReceived, -1)
      const row = await tx.finishingTransaction.update({
        where: { id: old.id },
        data: {
          vendorId: vendor.id,
          chainType: ct.code,
          chainsGiven,
          finishedChainsReceived,
          finishedLength,
          ratePerPiece,
          transactionDate,
          notes: typeof body.notes === "string" && body.notes.trim() ? body.notes.trim() : null,
        },
      })
      await applyEffect(tx, business.id, ct.code, finishedLength, chainsGiven, finishedChainsReceived, 1)
      return row
    })
    return NextResponse.json(updated)
  } catch (error) {
    console.error("Finishing transaction update error:", error)
    return NextResponse.json({ error: "Failed to update finishing transaction" }, { status: 500 })
  }
}
