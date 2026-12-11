export const dynamic = "force-dynamic"

import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { getAuthUserId } from "@/lib/mobile-auth"
import { ensureBusinessChainTypes, normalizeChainCode } from "@/lib/chain-types"

export async function GET(request: Request) {
  try {
    const userId = await getAuthUserId(request)
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const business = await prisma.business.findUnique({ where: { userId } })
    if (!business) {
      return NextResponse.json({ error: "Business not found" }, { status: 404 })
    }

    const types = await ensureBusinessChainTypes(business.id)
    return NextResponse.json(types)
  } catch (error) {
    console.error("Chain types fetch error:", error)
    return NextResponse.json({ error: "Failed to fetch chain types" }, { status: 500 })
  }
}

export async function POST(request: Request) {
  try {
    const userId = await getAuthUserId(request)
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const business = await prisma.business.findUnique({ where: { userId } })
    if (!business) {
      return NextResponse.json({ error: "Business not found" }, { status: 404 })
    }

    await ensureBusinessChainTypes(business.id)

    const body = await request.json()
    const name = typeof body?.name === "string" ? body.name.trim() : ""
    const rawCode = typeof body?.code === "string" && body.code.trim() ? body.code : name
    const code = normalizeChainCode(rawCode)
    const chainsPerKg = Math.trunc(Number(body?.chainsPerKg))

    if (!name || !code) {
      return NextResponse.json({ error: "Chain type name is required" }, { status: 400 })
    }
    if (!Number.isFinite(chainsPerKg) || chainsPerKg <= 0) {
      return NextResponse.json({ error: "Chains per kg must be greater than 0" }, { status: 400 })
    }

    const existing = await prisma.chainType.findUnique({
      where: { businessId_code: { businessId: business.id, code } },
    })
    if (existing) {
      return NextResponse.json({ error: `Chain type "${existing.name}" already exists` }, { status: 400 })
    }

    const created = await prisma.$transaction(async (tx) => {
      const ct = await tx.chainType.create({
        data: {
          businessId: business.id,
          code,
          name,
          chainsPerKg,
          active: true,
        },
      })

      const buckets = [
        { type: `KANNI_${code}`, unit: "kg" },
        { type: `CHAIN_${code}`, unit: "pieces" },
        { type: `FINISHED_CHAIN_${code}`, unit: "pieces" },
      ]
      for (const b of buckets) {
        await tx.inventory.upsert({
          where: { businessId_type: { businessId: business.id, type: b.type } },
          update: {},
          create: {
            businessId: business.id,
            type: b.type,
            quantity: 0,
            unit: b.unit,
          },
        })
      }

      return ct
    })

    return NextResponse.json(created, { status: 201 })
  } catch (error) {
    console.error("Chain type creation error:", error)
    return NextResponse.json({ error: "Failed to create chain type" }, { status: 500 })
  }
}
