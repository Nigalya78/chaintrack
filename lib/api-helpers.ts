import { NextResponse } from "next/server"
import type { Prisma } from "@prisma/client"
import { prisma } from "@/lib/prisma"
import { getAuthUserId } from "@/lib/mobile-auth"

/** Resolve the signed-in user's business, or a ready-made error response. */
export async function requireBusiness(request: Request) {
  const userId = await getAuthUserId(request)
  if (!userId) {
    return { error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) } as const
  }
  const business = await prisma.business.findUnique({ where: { userId } })
  if (!business) {
    return { error: NextResponse.json({ error: "Business not found" }, { status: 404 }) } as const
  }
  return { business } as const
}

export type Tx = Prisma.TransactionClient

/** Add `delta` (may be negative) to one inventory bucket, creating it if needed. */
export async function bumpInventory(
  tx: Tx,
  businessId: string,
  type: string,
  delta: number,
  unit: "kg" | "pieces"
) {
  if (!delta) return
  await tx.inventory.upsert({
    where: { businessId_type: { businessId, type } },
    update: { quantity: { increment: delta } },
    create: { businessId, type, quantity: delta, unit },
  })
}

export function parseDate(value: unknown): Date | null {
  if (!value) return null
  const d = new Date(String(value))
  return Number.isNaN(d.getTime()) ? null : d
}

/** Optional ?from=YYYY-MM-DD&to=YYYY-MM-DD (inclusive) as a Prisma date filter. */
export function dateRangeFilter(request: Request): { gte?: Date; lte?: Date } | undefined {
  const { searchParams } = new URL(request.url)
  const from = parseDate(searchParams.get("from"))
  const to = parseDate(searchParams.get("to"))
  if (!from && !to) return undefined
  return { ...(from ? { gte: from } : {}), ...(to ? { lte: to } : {}) }
}
