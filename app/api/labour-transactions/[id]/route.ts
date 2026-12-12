export const dynamic = "force-dynamic"

import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { bumpInventory, parseDate, requireBusiness, type Tx } from "@/lib/api-helpers"
import { ensureBusinessChainTypes, extractRates, normalizeChainCode } from "@/lib/chain-types"

// Labour effect: kanni (kg) is used up for the chains given, finished-by-labour chains come in.
async function applyEffect(tx: Tx, businessId: string, code: string, chainsPerKg: number, given: number, received: number, sign: 1 | -1) {
  await bumpInventory(tx, businessId, `KANNI_${code}`, -sign * (given / chainsPerKg), "kg")
  await bumpInventory(tx, businessId, `CHAIN_${code}`, sign * received, "pieces")
}

export async function DELETE(request: Request, { params }: { params: { id: string } }) {
  try {
    const r = await requireBusiness(request)
    if ("error" in r) return r.error
    const { business } = r

    const old = await prisma.labourTransaction.findFirst({ where: { id: params.id, businessId: business.id } })
    if (!old) return NextResponse.json({ error: "Transaction not found" }, { status: 404 })

    const chainTypes = await ensureBusinessChainTypes(business.id)
    const oldCt = chainTypes.find((c) => c.code === old.chainType)

    await prisma.$transaction(async (tx) => {
      // Undo the original effect
      await applyEffect(tx, business.id, old.chainType, oldCt?.chainsPerKg ?? 1, old.chainsGiven, old.chainsReceived, -1)
      await tx.labourTransaction.delete({ where: { id: old.id } })
    })
    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Labour transaction delete error:", error)
    return NextResponse.json({ error: "Failed to delete labour transaction" }, { status: 500 })
  }
}

export async function PUT(request: Request, { params }: { params: { id: string } }) {
  try {
    const r = await requireBusiness(request)
    if ("error" in r) return r.error
    const { business } = r

    const old = await prisma.labourTransaction.findFirst({ where: { id: params.id, businessId: business.id } })
    if (!old) return NextResponse.json({ error: "Transaction not found" }, { status: 404 })

    const body = await request.json()
    const labourerId = typeof body?.labourerId === "string" ? body.labourerId : ""
    const code = typeof body?.chainType === "string" ? normalizeChainCode(body.chainType) : ""
    const chainsGiven = Math.trunc(Number(body?.chainsGiven ?? 0))
    const chainsReceived = Math.trunc(Number(body?.chainsReceived ?? 0))
    const transactionDate = parseDate(body?.transactionDate)

    if (!labourerId || !code) return NextResponse.json({ error: "Labourer and chain type are required" }, { status: 400 })
    if (!Number.isFinite(chainsGiven) || chainsGiven < 0 || !Number.isFinite(chainsReceived) || chainsReceived < 0) {
      return NextResponse.json({ error: "Quantities cannot be negative" }, { status: 400 })
    }
    if (chainsGiven === 0 && chainsReceived === 0) return NextResponse.json({ error: "Enter chains given or chains received" }, { status: 400 })
    if (!transactionDate) return NextResponse.json({ error: "Valid transaction date is required" }, { status: 400 })

    const chainTypes = await ensureBusinessChainTypes(business.id)
    const ct = chainTypes.find((c) => c.code === code)
    if (!ct) return NextResponse.json({ error: "Invalid chain type" }, { status: 400 })
    const oldCt = chainTypes.find((c) => c.code === old.chainType)

    const labourer = await prisma.labourer.findFirst({ where: { id: labourerId, businessId: business.id } })
    if (!labourer) return NextResponse.json({ error: "Labourer not found" }, { status: 404 })

    // Keep the rate the entry was saved with unless the labourer or chain type changed.
    const unchanged = old.labourerId === labourer.id && old.chainType === ct.code && old.ratePerPiece !== null
    const currentRate = extractRates(labourer)[ct.code]
    const rate = unchanged ? Number(old.ratePerPiece) : currentRate !== undefined ? Number(currentRate) : null
    if (chainsReceived > 0 && rate === null) {
      return NextResponse.json({ error: `Rate per piece is missing for ${ct.name}. Set it on the Labourers page first.` }, { status: 400 })
    }

    const updated = await prisma.$transaction(async (tx) => {
      await applyEffect(tx, business.id, old.chainType, oldCt?.chainsPerKg ?? ct.chainsPerKg, old.chainsGiven, old.chainsReceived, -1)
      const row = await tx.labourTransaction.update({
        where: { id: old.id },
        data: {
          labourerId: labourer.id,
          chainType: ct.code,
          chainsGiven,
          chainsReceived,
          ratePerPiece: rate,
          amountGiven: rate !== null ? Number((rate * chainsReceived).toFixed(2)) : null,
          transactionDate,
          notes: typeof body.notes === "string" && body.notes.trim() ? body.notes.trim() : null,
        },
      })
      await applyEffect(tx, business.id, ct.code, ct.chainsPerKg, chainsGiven, chainsReceived, 1)
      return row
    })
    return NextResponse.json(updated)
  } catch (error) {
    console.error("Labour transaction update error:", error)
    return NextResponse.json({ error: "Failed to update labour transaction" }, { status: 500 })
  }
}
