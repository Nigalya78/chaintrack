import React, { useCallback, useEffect, useState } from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useAutoReload } from "../hooks/useAutoReload";
import { useLanguage } from "../context/LanguageContext";
import { mobileApi } from "../lib/api";
import { COLORS, formatCurrency } from "../theme";
import { DateField } from "./DateField";
import type { ChainTypeItem, MonthlyReport, PersonTotals } from "../types";
import { EmptyState, SectionCard } from "./ui";

const REPORT_FROM_KEY = "chaintrack_report_from";
const DEFAULT_FROM = "2026-12-01";
const n = (v: number | undefined) => (v ?? 0).toLocaleString("en-IN");
const validDate = (v: string) => v === "" || /^\d{4}-\d{2}-\d{2}$/.test(v);
const monthName = (y: number, m: number) =>
  new Date(Date.UTC(y, m - 1, 1)).toLocaleString("default", { month: "short", year: "numeric", timeZone: "UTC" });

export type TotalsCtl = {
  kind: "labourers" | "vendors" | "shops";
  open: boolean;
  setOpen: (v: boolean) => void;
  showTotals: boolean;
  setShowTotals: (v: boolean) => void;
  from: string;
  to: string;
  setFrom: (v: string) => void;
  setTo: (v: string) => void;
  byId: Record<string, PersonTotals>;
  sortByCount: boolean;
  setSortByCount: (v: boolean) => void;
  /** Keeps the server order (newest first) unless "Chain count" sorting is on. */
  sort: <T extends { id: string }>(list: T[]) => T[];
};

/** One number per person for sorting: chains received (labour, finishing), sold (shop) or kg (supplier). */
function chainScore(p: PersonTotals | undefined): number {
  return Object.values(p?.byType ?? {}).reduce((sum, x) => sum + (x.received ?? x.sold ?? x.kg ?? 0), 0);
}

/** State for the filter on the Labourers / Vendors lists: date range + "total chains" view. */
export function usePeopleTotals(kind: "labourers" | "vendors" | "shops"): TotalsCtl {
  const [open, setOpen] = useState(false);
  const [showTotals, setShowTotals] = useState(false);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [byId, setById] = useState<Record<string, PersonTotals>>({});

  const load = useCallback(async () => {
    if (!showTotals || !validDate(from) || !validDate(to)) return;
    try {
      const list = await mobileApi.getPeopleSummary(kind, from || undefined, to || undefined);
      setById(Object.fromEntries(list.map((p) => [p.id, p])));
    } catch {
      setById({});
    }
  }, [kind, showTotals, from, to]);

  useEffect(() => {
    void load();
  }, [load]);
  useAutoReload(load);

  const [sortByCount, setSortByCount] = useState(false);
  const sort = <T extends { id: string }>(list: T[]): T[] =>
    sortByCount && showTotals ? [...list].sort((a, b) => chainScore(byId[b.id]) - chainScore(byId[a.id])) : list;

  return { kind, open, setOpen, showTotals, setShowTotals, from, to, setFrom, setTo, byId, sortByCount, setSortByCount, sort };
}

/** Small filter icon for a list card header. Highlighted while totals are shown. */
export function FilterIconButton({ ctl }: { ctl: TotalsCtl }) {
  const on = ctl.open || ctl.showTotals;
  return (
    <TouchableOpacity
      onPress={() => ctl.setOpen(!ctl.open)}
      activeOpacity={0.8}
      hitSlop={8}
      style={[styles.filterBtn, on && styles.filterBtnOn]}
    >
      <Ionicons name={on ? "funnel" : "funnel-outline"} size={16} color={on ? "#FFFFFF" : COLORS.navy} />
    </TouchableOpacity>
  );
}

/** Compact panel under the list header: List only / Total chains, plus the date range. */
export function FilterPanel({ ctl }: { ctl: TotalsCtl }) {
  const { t } = useLanguage();
  if (!ctl.open) return null;
  return (
    <View style={styles.panel}>
      <View style={styles.segRow}>
        {[
          { label: t("listOnlyOpt"), value: false },
          { label: t("totalChainsOpt"), value: true },
        ].map((o) => {
          const active = ctl.showTotals === o.value;
          return (
            <TouchableOpacity
              key={o.label}
              onPress={() => ctl.setShowTotals(o.value)}
              activeOpacity={0.8}
              style={[styles.seg, active && styles.segActive]}
            >
              <Text style={[styles.segText, active && styles.segTextActive]} numberOfLines={1}>
                {o.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
      <Text style={styles.sortLabel}>{t("sortByLabel")}</Text>
      <View style={styles.segRow}>
        {[
          { label: t("sortNewestOpt"), value: false },
          { label: t("sortCountOpt"), value: true },
        ].map((o) => {
          const active = (ctl.sortByCount && ctl.showTotals) === o.value;
          return (
            <TouchableOpacity
              key={o.label}
              onPress={() => {
                ctl.setSortByCount(o.value);
                // Sorting by count needs the counts on screen.
                if (o.value) ctl.setShowTotals(true);
              }}
              activeOpacity={0.8}
              style={[styles.seg, active && styles.segActive]}
            >
              <Text style={[styles.segText, active && styles.segTextActive]} numberOfLines={1}>
                {o.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
      {ctl.showTotals && (
        <View style={styles.dates}>
          <View style={{ flex: 1 }}>
            <DateField label={t("fromLabel")} value={ctl.from} onChangeText={ctl.setFrom} clearable />
          </View>
          <View style={{ flex: 1 }}>
            <DateField label={t("toLabel")} value={ctl.to} onChangeText={ctl.setTo} clearable />
          </View>
        </View>
      )}
    </View>
  );
}

/** Per-person chain totals shown under a name in the list (only in "Total chains" mode). */
export function PersonTotalsLines({ ctl, id, chainTypes }: { ctl: TotalsCtl; id: string; chainTypes: ChainTypeItem[] }) {
  const { t } = useLanguage();
  if (!ctl.showTotals) return null;
  const p = ctl.byId[id];
  const types = chainTypes.filter((c) => c.active);

  function line(code: string): string {
    const x = p?.byType[code] ?? {};
    if (p?.type === "SHOP") {
      const split = (x.sold24 ?? 0) > 0 || (x.sold30 ?? 0) > 0 ? ` (24": ${n(x.sold24)} · 30": ${n(x.sold30)})` : "";
      return `${t("soldCol")} ${n(x.sold)}${split}`;
    }
    if (p?.type === "SUPPLIER") return `${(x.kg ?? 0).toFixed(3)} ${t("kg")}`;
    const split =
      p?.type === "FINISHING" && ((x.received24 ?? 0) > 0 || (x.received30 ?? 0) > 0)
        ? ` (24": ${n(x.received24)} · 30": ${n(x.received30)})`
        : "";
    return `${t("givenCol")} ${n(x.given)} · ${t("receivedCol")} ${n(x.received)}${split}`;
  }

  return (
    <View style={styles.totals}>
      {types.map((c) => (
        <Text key={c.code} style={styles.line}>
          <Text style={styles.lineType}>{c.name}: </Text>
          {line(c.code)}
        </Text>
      ))}
    </View>
  );
}

/** Month-wise sales, costs, expenses and profit. */
export function MonthlyReportCard() {
  const { t } = useLanguage();
  const [data, setData] = useState<MonthlyReport | null>(null);
  const [from, setFrom] = useState(DEFAULT_FROM);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(REPORT_FROM_KEY)
      .then((v) => {
        if (v !== null) setFrom(v);
      })
      .finally(() => setLoaded(true));
  }, []);

  function changeFrom(v: string) {
    setFrom(v);
    void AsyncStorage.setItem(REPORT_FROM_KEY, v);
  }

  useAutoReload(
    useCallback(() => {
      if (!loaded || !validDate(from)) return;
      mobileApi.getMonthlyReport(from || undefined).then(setData).catch(() => setData(null));
    }, [loaded, from])
  );

  if (!data) return null;
  const rows = data.monthlyBreakdown;

  return (
    <SectionCard title={t("reportsTitle")} subtitle={t("reportsSub")}>
      <DateField label={t("fromLabel")} value={from} onChangeText={changeFrom} clearable />
      {rows.length === 0 ? (
        <EmptyState text={t("noActivityInRange")} />
      ) : (
        rows.map((r, idx) => (
          <View key={`${r.year}-${r.month}`} style={[styles.row, idx === rows.length - 1 && { borderBottomWidth: 0 }]}>
            <View style={styles.rowHead}>
              <Text style={styles.name}>{monthName(r.year, r.month)}</Text>
              <Text style={[styles.profit, { color: r.profit < 0 ? COLORS.red : COLORS.emerald }]}>
                {t("profitCol")}: {formatCurrency(r.profit)}
              </Text>
            </View>
            <Text style={styles.line}>
              {t("salesCol")} {formatCurrency(r.revenue)} · {t("kanniCol")} {formatCurrency(r.purchaseAmount)}
            </Text>
            <Text style={styles.line}>
              {t("labourCostCol")} {formatCurrency(r.labourAmount)} · {t("finishingCostCol")} {formatCurrency(r.finishingAmount)} ·{" "}
              {t("expensesCol")} {formatCurrency(r.expenseAmount ?? 0)}
            </Text>
          </View>
        ))
      )}
    </SectionCard>
  );
}

const styles = StyleSheet.create({
  dates: { flexDirection: "row", gap: 10 },
  filterBtn: { width: 34, height: 34, borderRadius: 10, alignItems: "center", justifyContent: "center", backgroundColor: COLORS.goldSoft },
  filterBtnOn: { backgroundColor: COLORS.navy },
  panel: { gap: 8, paddingBottom: 10, marginBottom: 4, borderBottomWidth: 1, borderBottomColor: COLORS.border },
  segRow: { flexDirection: "row", gap: 6 },
  seg: { flex: 1, paddingVertical: 8, borderRadius: 10, alignItems: "center", backgroundColor: COLORS.goldSoft },
  segActive: { backgroundColor: COLORS.navy },
  segText: { fontSize: 12, fontWeight: "700", color: COLORS.navy },
  segTextActive: { color: "#FFFFFF" },
  totals: { marginTop: 4, gap: 1 },
  sortLabel: { fontSize: 11, fontWeight: "700", color: COLORS.textMuted },
  lineType: { fontWeight: "700", color: COLORS.navy },
  row: { paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: COLORS.border, gap: 2 },
  rowHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  name: { fontSize: 14, fontWeight: "700", color: COLORS.navy },
  line: { fontSize: 12, color: COLORS.textMuted },
  profit: { fontSize: 13, fontWeight: "800" },
});
