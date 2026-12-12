import { prisma } from "@/lib/prisma"

// Per person and chain type: chains returned (all entries) and chains still with them.
// Pending = opening balance + given - received.
// The opening balance is also how a figure is corrected to match a physical count.
export type Pending = Record<string, number>

type Opening = { otChains: number; mediumChains: number; pendingByType: unknown }

function fromOpening(row: Opening): Pending {
  const byType = row.pendingByType
  if (byType && typeof byType === "object" && !Array.isArray(byType)) {
    return Object.fromEntries(Object.entries(byType).map(([code, v]) => [code, Number(v) || 0]))
  }
  return { OT: row.otChains, MEDIUM: row.mediumChains }
}

function add(map: Map<string, Pending>, id: string, code: string, value: number) {
  const person = map.get(id) ?? {}
  person[code] = (person[code] ?? 0) + value
  map.set(id, person)
}

export async function labourPending(businessId: string) {
  const [openings, sums] = await Promise.all([
    prisma.labourOpeningBalance.findMany({ where: { businessId } }),
    prisma.labourTransaction.groupBy({
      by: ["labourerId", "chainType"],
      where: { businessId },
      _sum: { chainsGiven: true, chainsReceived: true },
    }),
  ])
  const map = new Map<string, Pending>()
  const returned = new Map<string, Pending>()
  for (const o of openings) for (const [code, v] of Object.entries(fromOpening(o))) add(map, o.labourerId, code, v)
  for (const s of sums) {
    add(map, s.labourerId, s.chainType, (s._sum.chainsGiven ?? 0) - (s._sum.chainsReceived ?? 0))
    add(returned, s.labourerId, s.chainType, s._sum.chainsReceived ?? 0)
  }
  return { pending: map, returned }
}

export async function finishingPending(businessId: string) {
  const [openings, sums] = await Promise.all([
    prisma.finishingOpeningBalance.findMany({ where: { businessId } }),
    prisma.finishingTransaction.groupBy({
      by: ["vendorId", "chainType"],
      where: { businessId },
      _sum: { chainsGiven: true, finishedChainsReceived: true },
    }),
  ])
  const map = new Map<string, Pending>()
  const returned = new Map<string, Pending>()
  for (const o of openings) for (const [code, v] of Object.entries(fromOpening(o))) add(map, o.vendorId, code, v)
  for (const s of sums) {
    add(map, s.vendorId, s.chainType, (s._sum.chainsGiven ?? 0) - (s._sum.finishedChainsReceived ?? 0))
    add(returned, s.vendorId, s.chainType, s._sum.finishedChainsReceived ?? 0)
  }
  return { pending: map, returned }
}
