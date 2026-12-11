export const dynamic = "force-dynamic"

import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { getAuthUserId } from "@/lib/mobile-auth"
import { ensureBusinessChainTypes } from "@/lib/chain-types"

type TypeBalance = {
  kanniKg: number
  chains: number
  finishedChains: number
}

function buildBalancesMap(
  ob: {
    kanniOtKg: unknown
    kanniMediumKg: unknown
    otChains: number
    mediumChains: number
    finishingOtChains: number
    finishingMediumChains: number
    balances: unknown
  } | null,
  chainCodes: string[]
): Record<string, TypeBalance> {
  const result: Record<string, TypeBalance> = {}
  const stored =
    ob?.balances && typeof ob.balances === "object" && !Array.isArray(ob.balances)
      ? (ob.balances as Record<string, Partial<TypeBalance>>)
      : {}

  for (const code of chainCodes) {
    const entry = stored[code]
    if (entry) {
      result[code] = {
        kanniKg: Number(entry.kanniKg ?? 0) || 0,
        chains: Math.trunc(Number(entry.chains ?? 0) || 0),
        finishedChains: Math.trunc(Number(entry.finishedChains ?? 0) || 0),
      }
    } else if (code === "OT") {
      result[code] = {
        kanniKg: Number(ob?.kanniOtKg ?? 0) || 0,
        chains: ob?.otChains ?? 0,
        finishedChains: ob?.finishingOtChains ?? 0,
      }
    } else if (code === "MEDIUM") {
      result[code] = {
        kanniKg: Number(ob?.kanniMediumKg ?? 0) || 0,
        chains: ob?.mediumChains ?? 0,
        finishedChains: ob?.finishingMediumChains ?? 0,
      }
    } else {
      result[code] = { kanniKg: 0, chains: 0, finishedChains: 0 }
    }
  }
  return result
}

export async function GET(request: Request) {
  try {
    const userId = await getAuthUserId(request)

    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const business = await prisma.business.findUnique({
      where: { userId },
      include: { openingBalance: true },
    })

    if (!business) {
      return NextResponse.json({ error: "Business not found" }, { status: 404 })
    }

    const chainTypes = await ensureBusinessChainTypes(business.id)
    const codes = chainTypes.map((c) => c.code)
    const balances = buildBalancesMap(business.openingBalance, codes)

    return NextResponse.json({
      kanniOtKg: balances.OT?.kanniKg ?? 0,
      kanniMediumKg: balances.MEDIUM?.kanniKg ?? 0,
      otChains: balances.OT?.chains ?? 0,
      mediumChains: balances.MEDIUM?.chains ?? 0,
      finishingOtChains: balances.OT?.finishedChains ?? 0,
      finishingMediumChains: balances.MEDIUM?.finishedChains ?? 0,
      balances,
    })
  } catch (error) {
    console.error("Opening balance fetch error:", error)
    return NextResponse.json(
      { error: "Failed to fetch opening balance" },
      { status: 500 }
    )
  }
}

export async function PUT(request: Request) {
  try {
    const userId = await getAuthUserId(request)

    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const business = await prisma.business.findUnique({
      where: { userId },
      include: { openingBalance: true },
    })

    if (!business) {
      return NextResponse.json({ error: "Business not found" }, { status: 404 })
    }

    const chainTypes = await ensureBusinessChainTypes(business.id)
    const codes = chainTypes.map((c) => c.code)
    const prevBalances = buildBalancesMap(business.openingBalance, codes)

    const body = await request.json()
    const nextBalances: Record<string, TypeBalance> = {}

    if (body?.balances && typeof body.balances === "object" && !Array.isArray(body.balances)) {
      for (const code of codes) {
        const entry = (body.balances as Record<string, Partial<TypeBalance>>)[code] ?? prevBalances[code]
        const kanniKg = Number(entry?.kanniKg ?? 0)
        const chains = Math.trunc(Number(entry?.chains ?? 0))
        const finishedChains = Math.trunc(Number(entry?.finishedChains ?? 0))

        if ([kanniKg, chains, finishedChains].some((v) => !Number.isFinite(v) || v < 0)) {
          return NextResponse.json(
            { error: "Opening balance values must be non-negative numbers" },
            { status: 400 }
          )
        }
        nextBalances[code] = { kanniKg, chains, finishedChains }
      }
    } else {
      // Legacy payload fallback
      for (const code of codes) {
        nextBalances[code] = { ...prevBalances[code] }
      }
      if (codes.includes("OT")) {
        nextBalances.OT = {
          kanniKg: Number(body.kanniOtKg ?? prevBalances.OT?.kanniKg ?? 0),
          chains: Math.trunc(Number(body.otChains ?? prevBalances.OT?.chains ?? 0)),
          finishedChains: Math.trunc(Number(body.finishingOtChains ?? prevBalances.OT?.finishedChains ?? 0)),
        }
      }
      if (codes.includes("MEDIUM")) {
        nextBalances.MEDIUM = {
          kanniKg: Number(body.kanniMediumKg ?? prevBalances.MEDIUM?.kanniKg ?? 0),
          chains: Math.trunc(Number(body.mediumChains ?? prevBalances.MEDIUM?.chains ?? 0)),
          finishedChains: Math.trunc(Number(body.finishingMediumChains ?? prevBalances.MEDIUM?.finishedChains ?? 0)),
        }
      }
      for (const val of Object.values(nextBalances)) {
        if ([val.kanniKg, val.chains, val.finishedChains].some((v) => !Number.isFinite(v) || v < 0)) {
          return NextResponse.json(
            { error: "Opening balance values must be non-negative numbers" },
            { status: 400 }
          )
        }
      }
    }

    const kanniOtKg = nextBalances.OT?.kanniKg ?? 0
    const kanniMediumKg = nextBalances.MEDIUM?.kanniKg ?? 0
    const otChains = nextBalances.OT?.chains ?? 0
    const mediumChains = nextBalances.MEDIUM?.chains ?? 0
    const finishingOtChains = nextBalances.OT?.finishedChains ?? 0
    const finishingMediumChains = nextBalances.MEDIUM?.finishedChains ?? 0

    await prisma.$transaction(async (tx) => {
      await tx.openingBalance.upsert({
        where: { businessId: business.id },
        update: {
          kanniOtKg,
          kanniMediumKg,
          otChains,
          mediumChains,
          finishingOtChains,
          finishingMediumChains,
          balances: nextBalances,
        },
        create: {
          businessId: business.id,
          kanniOtKg,
          kanniMediumKg,
          otChains,
          mediumChains,
          finishingOtChains,
          finishingMediumChains,
          balances: nextBalances,
        },
      })

      for (const code of codes) {
        const prev = prevBalances[code] ?? { kanniKg: 0, chains: 0, finishedChains: 0 }
        const next = nextBalances[code] ?? { kanniKg: 0, chains: 0, finishedChains: 0 }

        const deltas = [
          { type: `KANNI_${code}`, delta: next.kanniKg - prev.kanniKg, unit: "kg" },
          { type: `CHAIN_${code}`, delta: next.chains - prev.chains, unit: "pieces" },
          { type: `FINISHED_CHAIN_${code}`, delta: next.finishedChains - prev.finishedChains, unit: "pieces" },
        ]

        for (const inv of deltas) {
          await tx.inventory.upsert({
            where: {
              businessId_type: {
                businessId: business.id,
                type: inv.type,
              },
            },
            update: {
              quantity: { increment: inv.delta },
            },
            create: {
              businessId: business.id,
              type: inv.type,
              quantity: inv.delta,
              unit: inv.unit,
            },
          })
        }
      }
    })

    return NextResponse.json({
      kanniOtKg,
      kanniMediumKg,
      otChains,
      mediumChains,
      finishingOtChains,
      finishingMediumChains,
      balances: nextBalances,
    })
  } catch (error) {
    console.error("Opening balance update error:", error)
    return NextResponse.json(
      { error: "Failed to update opening balance" },
      { status: 500 }
    )
  }
}
