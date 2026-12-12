import React, { useCallback, useState } from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { mobileApi } from "../lib/api";
import { COLORS, formatCompactCurrency, formatCurrency } from "../theme";
import type { DashboardStats } from "../types";
import { ErrorBanner, ScreenContainer, SectionCard, StatTile } from "../components/ui";
import { MonthlyReportCard } from "../components/Reports";

const DIST_COLORS = [COLORS.gold, COLORS.navy, COLORS.blue, COLORS.emerald, COLORS.violet, COLORS.orange];

export function DashboardScreen() {
  const navigation = useNavigation<any>();
  const { setBusinessName } = useAuth();
  const { t } = useLanguage();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    setError("");
    try {
      const data = await mobileApi.getDashboard();
      setStats(data);
      if (data.businessName) setBusinessName(data.businessName);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("errLoadDashboard"));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [setBusinessName]);

  useFocusEffect(
    useCallback(() => {
      void load(false);
    }, [load])
  );

  const maxMonthlySale = Math.max(
    1,
    ...(stats?.monthlySales.map((m) => m.amount) ?? [1])
  );

  const stockItems = stats?.finishedStockByType ?? [
    { code: "OT", name: "OT", chainsPerKg: 24, quantity: stats?.stockOT ?? 0 },
    { code: "MEDIUM", name: "Medium", chainsPerKg: 40, quantity: stats?.stockMedium ?? 0 },
  ];
  const totalFinished = stockItems.reduce((sum, s) => sum + Math.max(0, s.quantity), 0);
  const stockRows: (typeof stockItems)[] = [];
  for (let i = 0; i < stockItems.length; i += 2) {
    stockRows.push(stockItems.slice(i, i + 2));
  }

  return (
    <ScreenContainer refreshing={refreshing} onRefresh={() => void load(true)}>
      <ErrorBanner message={error} />

      {stats && !stats.setupCompleted && (
        <TouchableOpacity
          onPress={() => navigation.navigate("SetupWizard")}
          style={styles.setupBanner}
          activeOpacity={0.85}
        >
          <Ionicons name="alert-circle" size={18} color={COLORS.gold} style={{ marginRight: 10 }} />
          <View style={{ flex: 1 }}>
            <Text style={styles.setupTitle}>{t("setupPendingBannerTitle")}</Text>
            <Text style={styles.setupSub}>{t("setupPendingBannerSub")}</Text>
          </View>
        </TouchableOpacity>
      )}

      {stats && (
        <>
          <View>
            <Text style={styles.bizName}>{stats.businessName}</Text>
            <Text style={styles.bizSub}>{t("businessOverview")}</Text>
          </View>

          <View style={styles.gridRow}>
            <StatTile
              label={t("statPurchases")}
              value={formatCompactCurrency(stats.totalPurchases)}
              sub={t("statRawMaterial")}
              icon="bag-outline"
              accentBg={COLORS.orangeSoft}
              iconColor={COLORS.orange}
            />
            <StatTile
              label={t("statSales")}
              value={formatCompactCurrency(stats.totalSales)}
              sub={t("statRevenue")}
              icon="trending-up-outline"
              accentBg={COLORS.emeraldSoft}
              iconColor={COLORS.emerald}
            />
          </View>

          <View style={styles.gridRow}>
            <StatTile
              label={t("statLabourers")}
              value={stats.totalLabourers}
              sub={t("statWorkforce")}
              icon="people-outline"
              accentBg={COLORS.blueSoft}
              iconColor={COLORS.blue}
            />
            <StatTile
              label={t("statShops")}
              value={stats.totalShops}
              sub={`${stats.totalSuppliers} ${t("suppliersCountSuffix")}`}
              icon="storefront-outline"
              accentBg={COLORS.violetSoft}
              iconColor={COLORS.violet}
            />
          </View>

          {stockRows.map((pair, rowIdx) => (
            <View key={rowIdx} style={styles.gridRow}>
              {pair.map((item, idx) => {
                const colorIdx = rowIdx * 2 + idx;
                const pct = totalFinished > 0 ? Math.round((Math.max(0, item.quantity) / totalFinished) * 100) : 0;
                const color = DIST_COLORS[colorIdx % DIST_COLORS.length];
                return (
                  <View key={item.code} style={styles.stockCard}>
                    <View style={styles.stockHead}>
                      <Text style={styles.stockLabel} numberOfLines={1}>{item.name.toUpperCase()}</Text>
                      <View style={[styles.stockBadgeIcon, { backgroundColor: COLORS.goldSoft }]}>
                        <Ionicons name="cube-outline" size={14} color={color} />
                      </View>
                    </View>
                    <Text style={styles.stockNum} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>
                      {item.quantity.toLocaleString("en-IN")}
                    </Text>
                    <Text style={styles.stockUnit} numberOfLines={1}>{t("finishedLabel")} · {item.chainsPerKg}/{t("kg")}</Text>
                    <View style={styles.barTrack}>
                      <View style={[styles.barFill, { width: `${pct}%`, backgroundColor: color }]} />
                    </View>
                  </View>
                );
              })}
              {pair.length === 1 && <View style={{ flex: 1 }} />}
            </View>
          ))}

          <SectionCard title={t("quickActionsTitle")} subtitle={t("quickActionsSub")}>
            <View style={styles.quickGrid}>
              <TouchableOpacity
                style={styles.quickBtn}
                onPress={() => navigation.navigate("Operations", { initialSection: "purchases" })}
              >
                <Ionicons name="cart-outline" size={18} color={COLORS.gold} />
                <Text style={styles.quickText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>{t("quickPurchase")}</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.quickBtn}
                onPress={() => navigation.navigate("Operations", { initialSection: "labour" })}
              >
                <Ionicons name="hammer-outline" size={18} color={COLORS.gold} />
                <Text style={styles.quickText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>{t("quickLabour")}</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.quickBtn}
                onPress={() => navigation.navigate("Operations", { initialSection: "finishing" })}
              >
                <Ionicons name="sparkles-outline" size={18} color={COLORS.gold} />
                <Text style={styles.quickText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>{t("quickFinishing")}</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.quickBtn}
                onPress={() => navigation.navigate("Operations", { initialSection: "sales" })}
              >
                <Ionicons name="cash-outline" size={18} color={COLORS.gold} />
                <Text style={styles.quickText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>{t("quickSale")}</Text>
              </TouchableOpacity>
            </View>
          </SectionCard>

          <SectionCard title={t("monthlySalesTitle")} subtitle={t("monthlySalesSub")}>
            <View style={styles.chartWrap}>
              {stats.monthlySales.map((item) => {
                const heightPct = Math.max(4, Math.round((item.amount / maxMonthlySale) * 100));
                return (
                  <View key={item.month} style={styles.chartCol}>
                    <Text style={styles.chartAmount} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
                      {item.amount > 0 ? formatCompactCurrency(item.amount) : "0"}
                    </Text>
                    <View style={styles.chartTrack}>
                      <View style={[styles.chartBar, { height: `${heightPct}%` }]} />
                    </View>
                    <Text style={styles.chartMonth}>{item.month}</Text>
                  </View>
                );
              })}
            </View>
          </SectionCard>

          <MonthlyReportCard />

          <SectionCard title={t("chainDistTitle")} subtitle={t("chainDistSub")}>
            <View style={styles.distWrap}>
              {stockItems.map((item, idx) => {
                const pct = totalFinished > 0 ? Math.round((Math.max(0, item.quantity) / totalFinished) * 100) : 0;
                const color = DIST_COLORS[idx % DIST_COLORS.length];
                return (
                  <View key={item.code} style={styles.distItem}>
                    <View style={[styles.dot, { backgroundColor: color }]} />
                    <Text style={styles.distText}>
                      {item.name}: {item.quantity.toLocaleString("en-IN")} ({pct}%)
                    </Text>
                  </View>
                );
              })}
            </View>
            <View style={[styles.barTrack, { height: 10, marginTop: 10, flexDirection: "row" }]}>
              {totalFinished > 0 &&
                stockItems.map((item, idx) => {
                  const pct = (Math.max(0, item.quantity) / totalFinished) * 100;
                  return (
                    <View
                      key={item.code}
                      style={{
                        width: `${pct}%`,
                        backgroundColor: DIST_COLORS[idx % DIST_COLORS.length],
                        height: "100%",
                      }}
                    />
                  );
                })}
            </View>
            <Text style={{ fontSize: 11, color: COLORS.textMuted, marginTop: 8 }}>
              {t("totalRevenueRecorded")}: {formatCurrency(stats.totalSales)}
            </Text>
          </SectionCard>
        </>
      )}

      {loading && !stats && (
        <View style={{ padding: 24, alignItems: "center" }}>
          <Text style={{ color: COLORS.textMuted }}>{t("loadingDashboard")}</Text>
        </View>
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  setupBanner: {
    backgroundColor: COLORS.goldSoft,
    borderWidth: 1,
    borderColor: COLORS.goldBorder,
    borderRadius: 12,
    padding: 12,
    flexDirection: "row",
    alignItems: "center",
  },
  setupTitle: { fontSize: 13, fontWeight: "700", color: COLORS.navy },
  setupSub: { fontSize: 12, color: COLORS.gold, fontWeight: "600", marginTop: 2 },
  bizName: { fontSize: 22, fontWeight: "800", color: COLORS.navy },
  bizSub: { fontSize: 12, color: COLORS.textMuted, marginTop: 2 },
  gridRow: { flexDirection: "row", gap: 10 },
  stockCard: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 12,
  },
  stockHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  stockLabel: { fontSize: 10, fontWeight: "700", color: COLORS.textMuted, letterSpacing: 0.6 },
  stockBadgeIcon: { padding: 6, borderRadius: 8 },
  stockNum: { fontSize: 24, fontWeight: "800", color: COLORS.navy, marginTop: 6 },
  stockUnit: { fontSize: 11, color: COLORS.textMuted },
  barTrack: {
    height: 5,
    backgroundColor: COLORS.mutedBg,
    borderRadius: 99,
    overflow: "hidden",
    marginTop: 10,
  },
  barFill: { height: "100%", borderRadius: 99 },
  quickGrid: { flexDirection: "row", gap: 8 },
  quickBtn: {
    flex: 1,
    backgroundColor: COLORS.goldSoft,
    borderWidth: 1,
    borderColor: COLORS.goldBorder,
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: "center",
    gap: 4,
  },
  quickText: { fontSize: 11, fontWeight: "700", color: COLORS.navy },
  chartWrap: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    height: 140,
    gap: 6,
  },
  chartCol: { flex: 1, alignItems: "center", height: "100%" },
  chartAmount: { fontSize: 9, color: COLORS.textMuted, marginBottom: 4 },
  chartTrack: {
    flex: 1,
    width: "70%",
    justifyContent: "flex-end",
    backgroundColor: COLORS.mutedBg,
    borderRadius: 6,
    overflow: "hidden",
  },
  chartBar: { width: "100%", backgroundColor: COLORS.gold, borderRadius: 6 },
  chartMonth: { fontSize: 11, fontWeight: "600", color: COLORS.navy, marginTop: 6 },
  distWrap: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  distItem: { flexDirection: "row", alignItems: "center", gap: 6 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  distText: { fontSize: 12, fontWeight: "600", color: COLORS.navy },
});
