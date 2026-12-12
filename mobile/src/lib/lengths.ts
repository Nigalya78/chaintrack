// Finished chain lengths (inches). 24" is the base length produced by labour and sent to
// finishing; some batches are finished to 30" instead. 24" keeps the original keys so all
// existing data stays valid; other lengths get a "_<length>" suffix.
export const BASE_LENGTH = 24
export const FINISH_LENGTHS = [24, 30] as const

export function parseLength(value: unknown): number | null {
  if (value === undefined || value === null || value === "") return BASE_LENGTH
  const n = Math.trunc(Number(value))
  return (FINISH_LENGTHS as readonly number[]).includes(n) ? n : null
}

/** Key used in vendor/shop `rates` JSON, e.g. "OT" (24") or "OT_30". */
export function rateKey(code: string, length: number): string {
  return length === BASE_LENGTH ? code : `${code}_${length}`
}

/** Inventory type for finished chains, e.g. FINISHED_CHAIN_OT or FINISHED_CHAIN_OT_30. */
export function finishedInvType(code: string, length: number): string {
  return length === BASE_LENGTH ? `FINISHED_CHAIN_${code}` : `FINISHED_CHAIN_${code}_${length}`
}

export function lengthLabel(length: number): string {
  return `${length}"`
}

/** All (chain type, length) rate/stock slots for a list of chain types. */
export function lengthSlots<T extends { code: string; name: string }>(types: T[]) {
  return types.flatMap((ct) =>
    FINISH_LENGTHS.map((length) => ({
      type: ct,
      length,
      key: rateKey(ct.code, length),
      label: length === BASE_LENGTH ? ct.name : `${ct.name} ${lengthLabel(length)}`,
    }))
  )
}
