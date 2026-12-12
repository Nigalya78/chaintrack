import React, { useCallback, useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { useLanguage } from "../context/LanguageContext";
import { mobileApi } from "../lib/api";
import { COLORS, formatCurrency } from "../theme";
import type { ChainTypeItem, MonthlyReport, PersonTotals } from "../types";
import { EmptyState, InputField, SectionCard } from "./ui";

const n = (v: number | undefined) => (v ?? 0).toLocaleString("en-IN");
const validDate = (v: string) => v === "" || /^\d{4}-\d{2}-\d{2}$/.test(v);
const monthName = (y: number, m: number) =>
  new Date(Date.UTC(y, m - 1, 1)).toLocaleString("default", { month: "short", year: "numeric", timeZone: "UTC" });

/** Chains given / received per person and chain type (OT, Medium...), optionally within a date range. */
export function PeopleTotals({ kind, chainTypes }: { kind: "labourers" | "vendors"; chainTypes: ChainTypeItem[] }) {
  const { t } = useLanguage();
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [people, setPeople] = useState<PersonTotals[]>([]);

  const load = useCallback(async () => {
    if (!validDate(from) || !validDate(to)) return;
    try {
      setPeople(await mobileApi.getPeopleSummary(kind, from || undefined, to || undefined));
    } catch {
      setPeople([]);
    }
  }, [kind, from, to]);

  useEffect(() => {
    void load();
  }, [load]);
  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load])
  );

  const types = chainTypes.filter((c) => c.active);

  function line(p: PersonTotals, code: string): string {
    const x = p.byType[code] ?? {};
    if (p.type === "SUPPLIER") return `${(x.kg ?? 0).toFixed(3)} ${t("kg")}`;
    const split =
      p.type === "FINISHING" && ((x.received24 ?? 0) > 0 || (x.received30 ?? 0) > 0)
        ? ` (24": ${n(x.received24)} · 30": ${n(x.received30)})`
        : "";
    return `${t("givenCol")} ${n(x.given)} · ${t("receivedCol")} ${n(x.received)}${split}`;
  }

  return (
    <SectionCard title={t("totalsByPerson")}>
      <View style={styles.dates}>
        <View style={{ flex: 1 }}>
          <InputField label={t("fromLabel")} value={from} onChangeText={setFrom} placeholder="YYYY-MM-DD" />
        </View>
        <View style={{ flex: 1 }}>
          <InputField label={t("toLabel")} value={to} onChangeText={setTo} placeholder="YYYY-MM-DD" />
        </View>
      </View>
      {people.length === 0 ? (
        <EmptyState text={t("noActivityInRange")} />
      ) : (
        people.map((p, idx) => (
          <View key={p.id} style={[styles.row, idx === people.length - 1 && { borderBottomWidth: 0 }]}>
            <Text style={styles.name}>{p.name}</Text>
            {types.map((c) => (
              <Text key={c.code} style={styles.line}>
                {c.name}: {line(p, c.code)}
              </Text>
            ))}
          </View>
        ))
      )}
    </SectionCard>
  );
}

/** Month-wise sales, costs, expenses and profit. */
export function MonthlyReportCard() {
  const { t } = useLanguage();
  const [data, setData] = useState<MonthlyReport | null>(null);

  useFocusEffect(
    useCallback(() => {
      mobileApi.getMonthlyReport().then(setData).catch(() => setData(null));
    }, [])
  );

  if (!data) return null;
  const rows = data.monthlyBreakdown;

  return (
    <SectionCard title={t("reportsTitle")} subtitle={t("reportsSub")}>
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
  row: { paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: COLORS.border, gap: 2 },
  rowHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  name: { fontSize: 14, fontWeight: "700", color: COLORS.navy },
  line: { fontSize: 12, color: COLORS.textMuted },
  profit: { fontSize: 13, fontWeight: "800" },
});
