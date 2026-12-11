import { prisma } from "@/lib/prisma"

export const DEFAULT_CHAIN_TYPES = [
  { code: "OT", name: "OT", chainsPerKg: 24 },
  { code: "MEDIUM", name: "Medium", chainsPerKg: 40 },
] as const

export function normalizeChainCode(input: string): string {
  return input
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
}

export async function ensureBusinessChainTypes(businessId: string) {
  const existing = await prisma.chainType.findMany({
    where: { businessId },
    orderBy: { createdAt: "asc" },
  })

  if (existing.length > 0) {
    return existing
  }

  await prisma.chainType.createMany({
    data: DEFAULT_CHAIN_TYPES.map((t) => ({
      businessId,
      code: t.code,
      name: t.name,
      chainsPerKg: t.chainsPerKg,
    })),
    skipDuplicates: true,
  })

  return prisma.chainType.findMany({
    where: { businessId },
    orderBy: { createdAt: "asc" },
  })
}

export function extractRates(entity: {
  rateOt?: unknown
  rateMedium?: unknown
  rates?: unknown
}): Record<string, number> {
  const result: Record<string, number> = {}

  if (entity.rates && typeof entity.rates === "object" && !Array.isArray(entity.rates)) {
    for (const [key, val] of Object.entries(entity.rates as Record<string, unknown>)) {
      const num = Number(val)
      if (val !== null && val !== undefined && val !== "" && Number.isFinite(num) && num >= 0) {
        result[normalizeChainCode(key)] = num
      }
    }
  }

  if (result.OT === undefined && entity.rateOt !== null && entity.rateOt !== undefined) {
    const num = Number(entity.rateOt)
    if (Number.isFinite(num)) result.OT = num
  }
  if (result.MEDIUM === undefined && entity.rateMedium !== null && entity.rateMedium !== undefined) {
    const num = Number(entity.rateMedium)
    if (Number.isFinite(num)) result.MEDIUM = num
  }

  return result
}

export function buildRatesPayload(body: Record<string, unknown>) {
  const rates: Record<string, number> = {}

  if (body.rates && typeof body.rates === "object" && !Array.isArray(body.rates)) {
    for (const [key, val] of Object.entries(body.rates as Record<string, unknown>)) {
      if (val === null || val === undefined || val === "") continue
      const num = Number(val)
      if (Number.isFinite(num) && num >= 0) {
        const code = normalizeChainCode(key)
        if (code) rates[code] = num
      }
    }
  }

  const rawOt = body.rateOt ?? body.rateOT
  if (rawOt !== null && rawOt !== undefined && rawOt !== "") {
    const num = Number(rawOt)
    if (Number.isFinite(num) && num >= 0 && rates.OT === undefined) {
      rates.OT = num
    }
  }

  const rawMed = body.rateMedium
  if (rawMed !== null && rawMed !== undefined && rawMed !== "") {
    const num = Number(rawMed)
    if (Number.isFinite(num) && num >= 0 && rates.MEDIUM === undefined) {
      rates.MEDIUM = num
    }
  }

  return {
    rates,
    rateOt: rates.OT ?? null,
    rateMedium: rates.MEDIUM ?? null,
  }
}
