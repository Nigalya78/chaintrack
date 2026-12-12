export const dynamic = "force-dynamic"

import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { getAuthUserId } from "@/lib/mobile-auth"
import { buildRatesPayload, ensureBusinessChainTypes } from "@/lib/chain-types"

export async function POST(request: Request) {
  try {
    const userId = await getAuthUserId(request)

    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const data = await request.json()
    const { complete } = data

    const business = await prisma.business.findUnique({
      where: { userId },
      include: { openingBalance: true },
    })

    if (!business) {
      return NextResponse.json({ error: "Business not found" }, { status: 404 })
    }

    await ensureBusinessChainTypes(business.id)

    if (complete === false) {
      await prisma.business.update({
        where: { id: business.id },
        data: { setupCompleted: false },
      })
      return NextResponse.json({ success: true })
    }

    const inv = data.openingInventory ?? {}
    const kanniOtKg = Math.max(0, Number(inv.kanniOtKg) || 0)
    const kanniMediumKg = Math.max(0, Number(inv.kanniMediumKg) || 0)
    const otChains = Math.max(0, Math.trunc(Number(inv.otChains) || 0))
    const mediumChains = Math.max(0, Math.trunc(Number(inv.mediumChains) || 0))
    const finishingOtChains = Math.max(0, Math.trunc(Number(inv.finishingOtChains) || 0))
    const finishingMediumChains = Math.max(0, Math.trunc(Number(inv.finishingMediumChains) || 0))

    const balances = {
      OT: { kanniKg: kanniOtKg, chains: otChains, finishedChains: finishingOtChains },
      MEDIUM: { kanniKg: kanniMediumKg, chains: mediumChains, finishedChains: finishingMediumChains },
    }

    const labourers = Array.isArray(data.labourers) ? data.labourers : []
    const vendors = Array.isArray(data.vendors) ? data.vendors : []

    await prisma.$transaction(async (tx) => {
      await tx.business.update({
        where: { id: business.id },
        data: {
          logo: data.businessDetails?.logo?.trim() || null,
          address: data.businessDetails?.address?.trim() || null,
          setupCompleted: true,
        },
      })

      const prevOb = business.openingBalance

      await tx.openingBalance.upsert({
        where: { businessId: business.id },
        update: {
          kanniOtKg,
          kanniMediumKg,
          otChains,
          mediumChains,
          finishingOtChains,
          finishingMediumChains,
          balances,
        },
        create: {
          businessId: business.id,
          kanniOtKg,
          kanniMediumKg,
          otChains,
          mediumChains,
          finishingOtChains,
          finishingMediumChains,
          balances,
        },
      })

      const inventoryDeltas = [
        { type: "KANNI_OT", delta: kanniOtKg - Number(prevOb?.kanniOtKg ?? 0), unit: "kg" },
        { type: "KANNI_MEDIUM", delta: kanniMediumKg - Number(prevOb?.kanniMediumKg ?? 0), unit: "kg" },
        { type: "CHAIN_OT", delta: otChains - (prevOb?.otChains ?? 0), unit: "pieces" },
        { type: "CHAIN_MEDIUM", delta: mediumChains - (prevOb?.mediumChains ?? 0), unit: "pieces" },
        { type: "FINISHED_CHAIN_OT", delta: finishingOtChains - (prevOb?.finishingOtChains ?? 0), unit: "pieces" },
        { type: "FINISHED_CHAIN_MEDIUM", delta: finishingMediumChains - (prevOb?.finishingMediumChains ?? 0), unit: "pieces" },
      ]

      for (const item of inventoryDeltas) {
        await tx.inventory.upsert({
          where: {
            businessId_type: {
              businessId: business.id,
              type: item.type,
            },
          },
          update: {
            quantity: { increment: item.delta },
          },
          create: {
            businessId: business.id,
            type: item.type,
            quantity: item.delta,
            unit: item.unit,
          },
        })
      }

      // Re-running the wizard must not create duplicates of people already added.
      const existingLabourers = new Set(
        (await tx.labourer.findMany({ where: { businessId: business.id }, select: { name: true } })).map((l) => l.name.trim().toLowerCase())
      )
      const existingVendors = new Set(
        (await tx.finishingVendor.findMany({ where: { businessId: business.id }, select: { name: true } })).map((v) => v.name.trim().toLowerCase())
      )

      for (const labourer of labourers) {
        const name = typeof labourer?.name === "string" ? labourer.name.trim() : ""
        if (!name) continue

        if (existingLabourers.has(name.toLowerCase())) continue
        existingLabourers.add(name.toLowerCase())

        const rateData = buildRatesPayload(labourer)
        const createdLabourer = await tx.labourer.create({
          data: {
            businessId: business.id,
            name,
            phone: labourer.phone?.trim() || null,
            rateOt: rateData.rateOt,
            rateMedium: rateData.rateMedium,
            rates: rateData.rates,
          },
        })

        const lOt = Math.max(0, Math.trunc(Number(labourer.otChains) || 0))
        const lMed = Math.max(0, Math.trunc(Number(labourer.mediumChains) || 0))
        if (lOt > 0 || lMed > 0) {
          await tx.labourOpeningBalance.create({
            data: {
              businessId: business.id,
              labourerId: createdLabourer.id,
              otChains: lOt,
              mediumChains: lMed,
              pendingByType: { OT: lOt, MEDIUM: lMed },
            },
          })
        }
      }

      for (const vendor of vendors) {
        const name = typeof vendor?.name === "string" ? vendor.name.trim() : ""
        if (!name) continue

        if (existingVendors.has(name.toLowerCase())) continue
        existingVendors.add(name.toLowerCase())

        const rateData = buildRatesPayload(vendor)
        const createdVendor = await tx.finishingVendor.create({
          data: {
            businessId: business.id,
            name,
            phone: vendor.phone?.trim() || null,
            area: vendor.area?.trim() || null,
            rateOt: rateData.rateOt,
            rateMedium: rateData.rateMedium,
            rates: rateData.rates,
          },
        })

        const vOt = Math.max(0, Math.trunc(Number(vendor.otChains) || 0))
        const vMed = Math.max(0, Math.trunc(Number(vendor.mediumChains) || 0))
        if (vOt > 0 || vMed > 0) {
          await tx.finishingOpeningBalance.create({
            data: {
              businessId: business.id,
              vendorId: createdVendor.id,
              otChains: vOt,
              mediumChains: vMed,
              pendingByType: { OT: vOt, MEDIUM: vMed },
            },
          })
        }
      }
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Setup error:", error)
    return NextResponse.json(
      { error: "Setup failed" },
      { status: 500 }
    )
  }
}
