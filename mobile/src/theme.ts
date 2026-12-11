export const COLORS = {
  background: "#F6F7F9",
  surface: "#FFFFFF",
  navy: "#1E2A3A",
  navyDark: "#17202D",
  navyMid: "#2A3B50",
  gold: "#C9922A",
  goldLight: "#E8B84B",
  goldSoft: "#FBF5EA",
  goldBorder: "#E8D4A8",
  text: "#1E2A3A",
  textMuted: "#607085",
  textLight: "#8B99AA",
  border: "#E5DFD3",
  mutedBg: "#F3EFE8",
  emerald: "#059669",
  emeraldSoft: "#ECFDF5",
  red: "#DC2626",
  redSoft: "#FEF2F2",
  blue: "#2563EB",
  blueSoft: "#EFF6FF",
  orange: "#EA580C",
  orangeSoft: "#FFF7ED",
  violet: "#7C3AED",
  violetSoft: "#F5F3FF",
} as const;

export const CHAINS_PER_KG: Record<"OT" | "MEDIUM", number> = {
  OT: 24,
  MEDIUM: 40,
};

export function formatCurrency(val: number | string | null | undefined): string {
  const num = Number(val ?? 0);
  if (!Number.isFinite(num)) return "₹0";
  return `₹${num.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
}

export function formatCompactCurrency(val: number): string {
  if (val >= 100000) return `₹${(val / 1000).toFixed(0)}k`;
  if (val >= 1000) return `₹${(val / 1000).toFixed(1).replace(/\.0$/, "")}k`;
  return `₹${val.toLocaleString("en-IN")}`;
}

export function todayISO(): string {
  return new Date().toISOString().slice(0, 10);
}
