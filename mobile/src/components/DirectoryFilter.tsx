import React, { useCallback, useState } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, TouchableOpacity, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useLanguage } from "../context/LanguageContext";
import { useAutoReload } from "../hooks/useAutoReload";
import { mobileApi } from "../lib/api";
import { COLORS, todayISO } from "../theme";
import type { ChainTypeItem, PersonTotals } from "../types";
import type { TranslationKey } from "../i18n/translations";
import { DateField } from "./DateField";

export type DirectoryKind = "labourers" | "vendors" | "shops" | "suppliers";

type Sort = "newest" | "oldest" | "name" | "countHigh" | "countLow";
type Period = "all" | "month" | "lastMonth" | "custom";

type Filters = {
  sort: Sort;
  period: Period;
  from: string;
  to: string;
  chainType: string; // "" = all chain types
  status: "all" | "active" | "inactive";
  vendorType: "all" | "FINISHING" | "SUPPLIER";
  showTotals: boolean;
  onlyWithEntries: boolean;
};

const DEFAULTS: Filters = {
  sort: "newest",
  period: "all",
  from: "",
  to: "",
  chainType: "",
  status: "all",
  vendorType: "all",
  showTotals: false,
  onlyWithEntries: false,
};

const n = (v: number | undefined) => (v ?? 0).toLocaleString("en-IN");
const byCount = (s: Sort) => s === "countHigh" || s === "countLow";
/** Totals are needed when they are shown, sorted on, or used to hide people without entries. */
const needsTotals = (f: Filters) => f.showTotals || f.onlyWithEntries || byCount(f.sort) || f.period !== "all";

function dateRange(f: Filters): { from?: string; to?: string } {
  if (f.period === "custom") return { from: f.from || undefined, to: f.to || undefined };
  if (f.period === "all") return {};
  const [y, m] = todayISO().split("-").map(Number);
  const offset = f.period === "month" ? 0 : -1;
  const iso = (d: Date) => d.toISOString().slice(0, 10);
  return { from: iso(new Date(Date.UTC(y, m - 1 + offset, 1))), to: iso(new Date(Date.UTC(y, m + offset, 0))) };
}

type Row = { id: string; name: string; active?: boolean; type?: string };

/** Search, filter and sort state for one Directory list. */
export function useDirectoryFilter(kind: DirectoryKind) {
  const [filters, setFilters] = useState<Filters>(DEFAULTS);
  const [search, setSearch] = useState("");
  const [byId, setById] = useState<Record<string, PersonTotals>>({});
  const totalsOn = needsTotals(filters);
  const { from, to } = dateRange(filters);

  const load = useCallback(async () => {
    if (!totalsOn) return;
    try {
      // Supplier totals come from the vendors summary.
      const list = await mobileApi.getPeopleSummary(kind === "suppliers" ? "vendors" : kind, from, to);
      setById(Object.fromEntries(list.map((p) => [p.id, p])));
    } catch {
      setById({});
    }
  }, [kind, totalsOn, from, to]);

  useAutoReload(load);

  /** Chains received (labour, finishing), sold (shops) or kg bought (suppliers). */
  function score(id: string): number {
    const types = byId[id]?.byType ?? {};
    return Object.entries(types)
      .filter(([code]) => !filters.chainType || code === filters.chainType)
      .reduce((sum, [, x]) => sum + (x.received ?? x.sold ?? x.kg ?? 0), 0);
  }

  function apply<T extends Row>(list: T[]): T[] {
    const q = search.trim().toLowerCase();
    const rows = list.filter(
      (r) =>
        (!q || r.name.toLowerCase().includes(q)) &&
        (filters.status === "all" || (r.active !== false) === (filters.status === "active")) &&
        (filters.vendorType === "all" || r.type === filters.vendorType) &&
        (!filters.onlyWithEntries || score(r.id) > 0)
    );
    switch (filters.sort) {
      case "oldest":
        return rows.reverse();
      case "name":
        return rows.sort((a, b) => a.name.localeCompare(b.name));
      case "countHigh":
        return rows.sort((a, b) => score(b.id) - score(a.id));
      case "countLow":
        return rows.sort((a, b) => score(a.id) - score(b.id));
      default:
        return rows; // server order: newest first
    }
  }

  const activeCount = [
    filters.sort !== "newest",
    filters.period !== "all",
    filters.chainType !== "",
    filters.status !== "all",
    filters.vendorType !== "all",
    filters.showTotals,
    filters.onlyWithEntries,
  ].filter(Boolean).length;

  return { kind, filters, setFilters, search, setSearch, byId, totalsOn, apply, activeCount };
}

export type DirectoryFilterCtl = ReturnType<typeof useDirectoryFilter>;

function Chips<T extends string>({
  title,
  options,
  value,
  onChange,
}: {
  title: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      <View style={styles.chips}>
        {options.map((o) => {
          const active = o.value === value;
          return (
            <TouchableOpacity
              key={o.value || "all"}
              onPress={() => onChange(o.value)}
              activeOpacity={0.8}
              style={[styles.chip, active && styles.chipActive]}
            >
              {active ? <Ionicons name="checkmark" size={13} color="#FFFFFF" /> : null}
              <Text style={[styles.chipText, active && styles.chipTextActive]}>{o.label}</Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

function Toggle({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <View style={styles.toggle}>
      <Text style={styles.toggleText}>{label}</Text>
      <Switch value={value} onValueChange={onChange} trackColor={{ true: COLORS.gold, false: COLORS.border }} thumbColor="#FFFFFF" />
    </View>
  );
}

/** Search box with the filter button; the button opens a bottom sheet with all options. */
export function FilterBar({ ctl, chainTypes }: { ctl: DirectoryFilterCtl; chainTypes: ChainTypeItem[] }) {
  const { t } = useLanguage();
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<Filters>(ctl.filters);
  const set = (patch: Partial<Filters>) => setDraft((p) => ({ ...p, ...patch }));
  const countLabel: TranslationKey = ctl.kind === "suppliers" ? "kg" : "chainsWord";
  const on = ctl.activeCount > 0;

  return (
    <View style={styles.bar}>
      <View style={styles.search}>
        <Ionicons name="search-outline" size={16} color={COLORS.textLight} />
        <TextInput
          value={ctl.search}
          onChangeText={ctl.setSearch}
          placeholder={t("searchNamePlaceholder")}
          placeholderTextColor={COLORS.textLight}
          style={styles.searchInput}
          returnKeyType="search"
        />
        {ctl.search ? (
          <TouchableOpacity onPress={() => ctl.setSearch("")} hitSlop={8}>
            <Ionicons name="close-circle" size={16} color={COLORS.textLight} />
          </TouchableOpacity>
        ) : null}
      </View>
      <TouchableOpacity
        onPress={() => {
          setDraft(ctl.filters);
          setOpen(true);
        }}
        activeOpacity={0.8}
        accessibilityLabel={t("filterTitle")}
        style={[styles.filterBtn, on && styles.filterBtnOn]}
      >
        <Ionicons name="options-outline" size={20} color={on ? "#FFFFFF" : COLORS.navy} />
        {on ? (
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{ctl.activeCount}</Text>
          </View>
        ) : null}
      </TouchableOpacity>

      <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}>
        <View style={styles.backdrop}>
          <Pressable style={{ flex: 1 }} onPress={() => setOpen(false)} />
          <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 12) }]}>
            <View style={styles.handle} />
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>{t("filterTitle")}</Text>
              <TouchableOpacity onPress={() => setOpen(false)} hitSlop={10}>
                <Ionicons name="close" size={22} color={COLORS.navy} />
              </TouchableOpacity>
            </View>

            <ScrollView style={{ flexShrink: 1 }} keyboardShouldPersistTaps="handled">
              <Chips<Sort>
                title={t("sortByLabel")}
                value={draft.sort}
                onChange={(sort) => set({ sort, showTotals: byCount(sort) ? true : draft.showTotals })}
                options={[
                  { value: "newest", label: t("sortNewestOpt") },
                  { value: "oldest", label: t("sortOldestOpt") },
                  { value: "name", label: t("sortNameOpt") },
                  { value: "countHigh", label: `${t(countLabel)}: ${t("highToLow")}` },
                  { value: "countLow", label: `${t(countLabel)}: ${t("lowToHigh")}` },
                ]}
              />
              <Chips<Period>
                title={t("periodLabel")}
                value={draft.period}
                onChange={(period) => set({ period, showTotals: period !== "all" ? true : draft.showTotals })}
                options={[
                  { value: "all", label: t("allTimeOpt") },
                  { value: "month", label: t("thisMonthOpt") },
                  { value: "lastMonth", label: t("lastMonthOpt") },
                  { value: "custom", label: t("customOpt") },
                ]}
              />
              {draft.period === "custom" && (
                <View style={styles.dates}>
                  <View style={{ flex: 1 }}>
                    <DateField label={t("fromLabel")} value={draft.from} onChangeText={(from) => set({ from })} clearable />
                  </View>
                  <View style={{ flex: 1 }}>
                    <DateField label={t("toLabel")} value={draft.to} onChangeText={(to) => set({ to })} clearable />
                  </View>
                </View>
              )}
              <Chips<string>
                title={t("chainTypeLabel")}
                value={draft.chainType}
                onChange={(chainType) => set({ chainType })}
                options={[
                  { value: "", label: t("allOpt") },
                  ...chainTypes.filter((c) => c.active).map((c) => ({ value: c.code, label: c.name })),
                ]}
              />
              {ctl.kind === "vendors" && (
                <Chips<Filters["vendorType"]>
                  title={t("vendorTypeLabel")}
                  value={draft.vendorType}
                  onChange={(vendorType) => set({ vendorType })}
                  options={[
                    { value: "all", label: t("allOpt") },
                    { value: "FINISHING", label: t("tabFinishing") },
                    { value: "SUPPLIER", label: t("vendorSupplier") },
                  ]}
                />
              )}
              {ctl.kind === "shops" && (
                <Chips<Filters["status"]>
                  title={t("statusLabel")}
                  value={draft.status}
                  onChange={(status) => set({ status })}
                  options={[
                    { value: "all", label: t("allOpt") },
                    { value: "active", label: t("active") },
                    { value: "inactive", label: t("inactive") },
                  ]}
                />
              )}
              <Toggle label={t("showTotalsOpt")} value={draft.showTotals} onChange={(showTotals) => set({ showTotals })} />
              <Toggle
                label={t("onlyWithEntriesOpt")}
                value={draft.onlyWithEntries}
                onChange={(onlyWithEntries) => set({ onlyWithEntries })}
              />
            </ScrollView>

            <View style={styles.footer}>
              <TouchableOpacity style={[styles.btn, styles.btnOutline]} onPress={() => {
                  setDraft(DEFAULTS);
                  ctl.setFilters(DEFAULTS);
                  setOpen(false);
                }} activeOpacity={0.8}>
                <Text style={[styles.btnText, { color: COLORS.navy }]}>{t("resetOpt")}</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.btn, styles.btnPrimary]}
                onPress={() => {
                  ctl.setFilters(draft);
                  setOpen(false);
                }}
                activeOpacity={0.85}
              >
                <Text style={[styles.btnText, { color: "#FFFFFF" }]}>{t("applyOpt")}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

/** Per-person totals shown under a name, one line per chain type. */
export function PersonTotalsLines({ ctl, id, chainTypes }: { ctl: DirectoryFilterCtl; id: string; chainTypes: ChainTypeItem[] }) {
  const { t } = useLanguage();
  if (!ctl.totalsOn) return null;
  const p = ctl.byId[id];
  const types = chainTypes.filter((c) => c.active && (!ctl.filters.chainType || c.code === ctl.filters.chainType));

  function line(code: string): string {
    const x = p?.byType[code] ?? {};
    if (p?.type === "SHOP") {
      const split = (x.sold24 ?? 0) > 0 || (x.sold30 ?? 0) > 0 ? ` (24": ${n(x.sold24)} · 30": ${n(x.sold30)})` : "";
      return `${t("soldCol")} ${n(x.sold)}${split}`;
    }
    if (ctl.kind === "suppliers" || p?.type === "SUPPLIER") return `${(x.kg ?? 0).toFixed(3)} ${t("kg")}`;
    const split =
      p?.type === "FINISHING" && ((x.received24 ?? 0) > 0 || (x.received30 ?? 0) > 0)
        ? ` (24": ${n(x.received24)} · 30": ${n(x.received30)})`
        : "";
    return `${t("givenCol")} ${n(x.given)} · ${t("receivedCol")} ${n(x.received)}${split}`;
  }

  return (
    <View style={styles.totals}>
      {types.map((c) => (
        <Text key={c.code} style={styles.totalLine}>
          <Text style={styles.totalType}>{c.name}: </Text>
          {line(c.code)}
        </Text>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: "row", gap: 8, marginBottom: 10 },
  search: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 12,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
  },
  searchInput: { flex: 1, fontSize: 14, color: COLORS.text, paddingVertical: 0 },
  filterBtn: {
    width: 44,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  filterBtnOn: { backgroundColor: COLORS.navy, borderColor: COLORS.navy },
  badge: {
    position: "absolute",
    top: -5,
    right: -5,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    paddingHorizontal: 4,
    backgroundColor: COLORS.gold,
    alignItems: "center",
    justifyContent: "center",
  },
  badgeText: { fontSize: 10, fontWeight: "800", color: "#FFFFFF" },
  backdrop: { flex: 1, backgroundColor: "rgba(15,23,42,0.5)" },
  sheet: { maxHeight: "85%", backgroundColor: COLORS.surface, borderTopLeftRadius: 22, borderTopRightRadius: 22, paddingHorizontal: 18 },
  handle: { alignSelf: "center", width: 40, height: 4, borderRadius: 2, backgroundColor: COLORS.border, marginTop: 10 },
  sheetHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  sheetTitle: { fontSize: 17, fontWeight: "800", color: COLORS.navy },
  section: { paddingTop: 16 },
  sectionTitle: { fontSize: 12, fontWeight: "800", color: COLORS.textMuted, marginBottom: 8 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  chipActive: { backgroundColor: COLORS.navy, borderColor: COLORS.navy },
  chipText: { fontSize: 13, fontWeight: "600", color: COLORS.navy },
  chipTextActive: { color: "#FFFFFF" },
  dates: { flexDirection: "row", gap: 10, paddingTop: 12 },
  toggle: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12, paddingTop: 14 },
  toggleText: { flex: 1, fontSize: 14, fontWeight: "600", color: COLORS.navy },
  footer: { flexDirection: "row", gap: 10, paddingTop: 14 },
  btn: { flex: 1, height: 48, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  btnOutline: { borderWidth: 1.25, borderColor: COLORS.border },
  btnPrimary: { backgroundColor: COLORS.navy },
  btnText: { fontSize: 15, fontWeight: "800" },
  totals: { marginTop: 4, gap: 1 },
  totalLine: { fontSize: 12, color: COLORS.textMuted },
  totalType: { fontWeight: "700", color: COLORS.navy },
});
