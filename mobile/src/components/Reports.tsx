import React, { useCallback, useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useAutoReload } from "../hooks/useAutoReload";
import { useLanguage } from "../context/LanguageContext";
import { mobileApi } from "../lib/api";
import { COLORS, formatCurrency } from "../theme";
import { DateField } from "./DateField";
import type { MonthlyReport } from "../types";
import { EmptyState, SectionCard } from "./ui";

const REPORT_FROM_KEY = "chaintrack_report_from";
const DEFAULT_FROM = "2026-12-01";
const n = (v: number | undefined) => (v ?? 0).toLocaleString("en-IN");
const validDate = (v: string) => v === "" || /^\d{4}-\d{2}-\d{2}$/.test(v);
const monthName = (y: number, m: number) =>
  new Date(Date.UTC(y, m - 1, 1)).toLocaleString("default", { month: "short", year: "numeric", timeZone: "UTC" });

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
  row: { paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: COLORS.border, gap: 2 },
  rowHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  name: { fontSize: 14, fontWeight: "700", color: COLORS.navy },
  line: { fontSize: 12, color: COLORS.textMuted },
  profit: { fontSize: 13, fontWeight: "800" },
});
