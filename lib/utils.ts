import { type ClassValue, clsx } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/**
 * Convert kanni kg into whole chains plus leftover grams (display only; storage stays exact kg).
 * e.g. 1.2 kg at 24 chains/kg = 28.8 chains -> { chains: 28, grams: 33 }
 */
export function kanniToChains(kg: number, chainsPerKg: number): { chains: number; grams: number } {
  const sign = kg < 0 ? -1 : 1
  const totalGrams = Math.round(Math.abs(kg) * 1000)
  const gramsPerChain = 1000 / chainsPerKg
  const chains = Math.floor(totalGrams / gramsPerChain + 1e-9)
  const grams = Math.max(0, Math.round(totalGrams - chains * gramsPerChain))
  return { chains: sign * chains, grams }
}
