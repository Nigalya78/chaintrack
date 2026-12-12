import { lengthSlots } from "../lib/lengths";
import { FilterBar, PersonTotalsLines, useDirectoryFilter } from "../components/DirectoryFilter";
import React, { useCallback, useRef, useState } from "react";
import { Keyboard, StyleSheet, Switch, Text, TextInput, TouchableOpacity, View } from "react-native";
import { useLanguage } from "../context/LanguageContext";
import { mobileApi } from "../lib/api";
import { useAutoReload } from "../hooks/useAutoReload";
import { COLORS } from "../theme";
import type { ChainTypeItem, Labourer, Shop, Supplier, Vendor } from "../types";
import {
  AppDialog,
  Badge,
  ConfirmDialog,
  EmptyState,
  ErrorBanner,
  InputField,
  PageTitleRow,
  PrimaryButton,
  RowActions,
  ScreenContainer,
  SectionCard,
  SegmentedTabs,
} from "../components/ui";

type DirTab = "labourers" | "vendors" | "shops" | "suppliers";

function buildRatesStrings(
  chainTypes: ChainTypeItem[],
  entity?: { rates?: Record<string, number>; rateOt?: string | number | null; rateMedium?: string | number | null }
): Record<string, string> {
  const out: Record<string, string> = {};
  for (const sl of lengthSlots(chainTypes)) {
    const val =
      entity?.rates?.[sl.key] ??
      (sl.length !== 24 ? undefined : sl.key === "OT" ? entity?.rateOt : sl.key === "MEDIUM" ? entity?.rateMedium : undefined);
    out[sl.key] = val != null ? String(val) : "";
  }
  return out;
}

/** Rate fields for the form: one per chain type. */
function slotsFor(chainTypes: ChainTypeItem[], perLength: boolean) {
  const all = lengthSlots(chainTypes);
  return perLength ? all : all.filter((sl) => sl.length === 24).map((sl) => ({ ...sl, label: sl.type.name }));
}

function formatRatesSummary(
  chainTypes: ChainTypeItem[],
  entity: { rates?: Record<string, number>; rateOt?: string | number | null; rateMedium?: string | number | null },
  emptyText: string,
  perLength = true
): string {
  const parts = slotsFor(chainTypes, perLength)
    .map((sl) => {
      const val =
        entity.rates?.[sl.key] ??
        (sl.length !== 24 ? undefined : sl.key === "OT" ? entity.rateOt : sl.key === "MEDIUM" ? entity.rateMedium : undefined);
      return val != null ? `${sl.label} ₹${val}` : null;
    })
    .filter(Boolean);
  return parts.length > 0 ? parts.join(" · ") : emptyText;
}

/** Counts per chain type on one line, e.g. "OT 340 M 0". */
function formatCounts(chainTypes: ChainTypeItem[], counts: Record<string, number> | undefined): string {
  return chainTypes
    .filter((c) => c.active)
    .map((c) => `${c.code === "MEDIUM" ? "M" : c.name} ${(counts?.[c.code] ?? 0).toLocaleString("en-IN")}`)
    .join(" ");
}

export function DirectoryScreen() {
  const { t } = useLanguage();
  const [tab, setTab] = useState<DirTab>("labourers");
  const [phoneFor, setPhoneFor] = useState<string | null>(null);
  const labTotals = useDirectoryFilter("labourers");
  const venTotals = useDirectoryFilter("vendors");
  const shopTotals = useDirectoryFilter("shops");
  const supTotals = useDirectoryFilter("suppliers");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [showAdd, setShowAdd] = useState(false);
  const [saving, setSaving] = useState(false);

  const [chainTypes, setChainTypes] = useState<ChainTypeItem[]>([]);
  const [labourers, setLabourers] = useState<Labourer[]>([]);
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [shops, setShops] = useState<Shop[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);

  const [editId, setEditId] = useState<string | null>(null);
  const [editKind, setEditKind] = useState<DirTab>("labourers");
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editError, setEditError] = useState("");

  const [deleteDialog, setDeleteDialog] = useState<{
    label: string;
    onConfirm: () => Promise<void>;
  } | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  const [fName, setFName] = useState("");
  const [fPhone, setFPhone] = useState("");
  const [fArea, setFArea] = useState("");
  const [fVendorType, setFVendorType] = useState<"SUPPLIER" | "FINISHING">("FINISHING");
  const [fRates, setFRates] = useState<Record<string, string>>({});
  const [fActive, setFActive] = useState(true);

  const phoneRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const areaRef = useRef<React.ComponentRef<typeof TextInput>>(null);

  const loadAll = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    try {
      const [cts, l, v, sh, su] = await Promise.all([
        mobileApi.listChainTypes(),
        mobileApi.listLabourers(),
        mobileApi.listVendors(),
        mobileApi.listShops(),
        mobileApi.listSuppliers(),
      ]);
      setChainTypes(cts);
      setLabourers(l);
      // Suppliers have their own tab, so this one lists finishing vendors only.
      setVendors(v.filter((x) => x.type === "FINISHING"));
      setShops(sh);
      setSuppliers(su);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load directory");
    } finally {
      setRefreshing(false);
      setLoading(false);
    }
  }, []);

  useAutoReload(loadAll);

  function resetForm() {
    setFName("");
    setFPhone("");
    setFArea("");
    setFVendorType("FINISHING");
    setFRates({});
    setEditId(null);
  }

  function switchTab(next: DirTab) {
    void loadAll(false);
    setTab(next);
    setShowAdd(false);
    setError("");
    resetForm();
  }

  async function handleSave(isEdit: boolean) {
    Keyboard.dismiss();
    if (isEdit) setEditError("");
    else setError("");
    setSaving(true);
    const kind = isEdit ? editKind : tab;
    try {
      const rates: Record<string, number> = {};
      for (const [code, val] of Object.entries(fRates)) {
        if (val.trim() !== "") {
          const num = parseFloat(val);
          if (Number.isFinite(num) && num >= 0) rates[code] = num;
        }
      }

      if (kind === "labourers") {
        if (isEdit && editId) {
          await mobileApi.updateLabourer(editId, { name: fName, phone: fPhone, rates, active: fActive });
        } else {
          await mobileApi.createLabourer({ name: fName, phone: fPhone, rates });
        }
      } else if (kind === "vendors") {
        if (fVendorType === "FINISHING" && !chainTypes.some((ct) => ct.active && rates[ct.code] !== undefined)) {
          const msg = t("finishingRateRequired");
          if (isEdit) setEditError(msg);
          else setError(msg);
          setSaving(false);
          return;
        }
        if (isEdit && editId) {
          await mobileApi.updateVendor(editId, {
            type: fVendorType,
            active: fActive,
            name: fName,
            phone: fPhone,
            area: fArea,
            rates,
          });
        } else {
          await mobileApi.createVendor({
            type: fVendorType,
            name: fName,
            phone: fPhone,
            area: fArea,
            rates,
          });
        }
      } else if (kind === "shops") {
        if (isEdit && editId) {
          await mobileApi.updateShop(editId, { name: fName, phone: fPhone, area: fArea, rates, active: fActive });
        } else {
          await mobileApi.createShop({ name: fName, phone: fPhone, area: fArea, rates });
        }
      } else if (kind === "suppliers") {
        if (isEdit && editId) {
          await mobileApi.updateSupplier(editId, { name: fName, phone: fPhone, area: fArea });
        } else {
          await mobileApi.createSupplier({ name: fName, phone: fPhone, area: fArea });
        }
      }

      if (isEdit) setEditModalOpen(false);
      else setShowAdd(false);
      resetForm();
      await loadAll(false);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to save record";
      if (isEdit) setEditError(msg);
      else setError(msg);
    } finally {
      setSaving(false);
    }
  }

  function requestDelete(label: string, onConfirm: () => Promise<void>) {
    setDeleteError("");
    setDeleteDialog({ label, onConfirm });
  }

  async function executeDelete() {
    if (!deleteDialog) return;
    setDeleteError("");
    setDeleting(true);
    try {
      await deleteDialog.onConfirm();
      setDeleteDialog(null);
      await loadAll(false);
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : "Delete failed");
    } finally {
      setDeleting(false);
    }
  }

  function openEditLabourer(item: Labourer) {
    setEditError("");
    setEditKind("labourers");
    setEditId(item.id);
    setFName(item.name);
    setFPhone(item.phone || "");
    setFRates(buildRatesStrings(chainTypes, item));
    setFActive(item.active !== false);
    setEditModalOpen(true);
  }

  function openEditVendor(item: Vendor) {
    setEditError("");
    setEditKind("vendors");
    setEditId(item.id);
    setFVendorType(item.type);
    setFName(item.name);
    setFPhone(item.phone || "");
    setFArea(item.area || "");
    setFRates(buildRatesStrings(chainTypes, item));
    setFActive(item.active !== false);
    setEditModalOpen(true);
  }

  function openEditShop(item: Shop) {
    setEditError("");
    setEditKind("shops");
    setEditId(item.id);
    setFName(item.name);
    setFPhone(item.phone || "");
    setFArea(item.area || "");
    setFRates(buildRatesStrings(chainTypes, item));
    setFActive(item.active !== false);
    setEditModalOpen(true);
  }

  function openEditSupplier(item: Supplier) {
    setEditError("");
    setEditKind("suppliers");
    setEditId(item.id);
    setFName(item.name);
    setFPhone(item.phone || "");
    setFArea(item.area || "");
    setEditModalOpen(true);
  }

  const activeTypes = chainTypes.filter((c) => c.active);

  function renderFields(kind: DirTab, isEdit: boolean) {
    const showRates =
      kind === "labourers" || kind === "shops" || (kind === "vendors" && fVendorType === "FINISHING");

    return (
      <>
        <InputField
          label={t("fullNameLabel")}
          required
          value={fName}
          onChangeText={setFName}
          placeholder={t("fullNamePlaceholder")}
          returnKeyType="next"
          blurOnSubmit={false}
          onSubmitEditing={() => phoneRef.current?.focus()}
        />
        <InputField
          ref={phoneRef}
          label={t("phoneShortLabel")}
          required={kind === "suppliers"}
          value={fPhone}
          onChangeText={setFPhone}
          placeholder={kind === "suppliers" ? t("phoneShortLabel") : t("optional")}
          keyboardType="phone-pad"
          returnKeyType={kind !== "labourers" ? "next" : "done"}
          blurOnSubmit={kind === "labourers"}
          onSubmitEditing={() => {
            if (kind !== "labourers") areaRef.current?.focus();
          }}
        />
        {kind !== "labourers" && (
          <InputField
            ref={areaRef}
            label={t("areaLabel")}
            value={fArea}
            onChangeText={setFArea}
            placeholder={t("areaPlaceholder")}
            returnKeyType={showRates && activeTypes.length > 0 ? "next" : "done"}
          />
        )}
        {showRates &&
          slotsFor(activeTypes, kind !== "labourers").map((sl) => (
            <InputField
              key={sl.key}
              label={`${sl.label} ${t("rateSuffix")}`}
              value={fRates[sl.key] ?? ""}
              onChangeText={(v) => setFRates((p) => ({ ...p, [sl.key]: v }))}
              keyboardType="decimal-pad"
              placeholder="0.00"
            />
          ))}
        {isEdit && kind !== "suppliers" && (
          <View style={styles.activeRow}>
            <Text style={styles.rowTitle}>{t("active")}</Text>
            <Switch value={fActive} onValueChange={setFActive} trackColor={{ true: COLORS.gold, false: COLORS.border }} thumbColor="#FFFFFF" />
          </View>
        )}
      </>
    );
  }

  const editTitle =
    editKind === "labourers"
      ? `${t("edit")} — ${t("labourerLabel")}`
      : editKind === "vendors"
      ? `${t("edit")} — ${fVendorType === "FINISHING" ? t("vendorFinishing") : t("vendorSupplier")}`
      : editKind === "shops"
      ? `${t("edit")} — ${t("shopLabel")}`
      : `${t("edit")} — ${t("supplierLabel")}`;

  return (
    <ScreenContainer loading={loading} refreshing={refreshing} onRefresh={() => void loadAll(true)}>
      <SegmentedTabs
        tabs={[
          { key: "labourers", label: t("tabDirLabour") },
          { key: "vendors", label: t("tabDirVendors") },
          { key: "shops", label: t("tabDirShops") },
          { key: "suppliers", label: t("tabDirSuppliers") },
        ]}
        value={tab}
        onChange={switchTab}
      />

      <PageTitleRow
        title={
          tab === "labourers"
            ? t("statLabourers")
            : tab === "vendors"
            ? t("allVendorsTitle")
            : tab === "shops"
            ? t("tabDirShops")
            : t("tabDirSuppliers")
        }
        subtitle={
          tab === "labourers"
            ? `${labourers.length} ${t("workersSuffix")}`
            : tab === "vendors"
            ? `${vendors.length} ${t("recordsSuffix")}`
            : tab === "shops"
            ? `${shops.length} ${t("outletsSuffix")}`
            : `${suppliers.length} ${t("suppliersCountSuffix")}`
        }
        action={
          <PrimaryButton
            title={showAdd ? t("cancel") : t("add")}
            onPress={() => {
              setError("");
              resetForm();
              setShowAdd((p) => !p);
            }}
            variant={showAdd ? "outline" : "gold"}
            compact
            icon={showAdd ? "close" : "add"}
          />
        }
      />

      <ErrorBanner message={error} />

      {showAdd && (
        <SectionCard title={`${t("add")} — ${tab === "labourers" ? t("labourerLabel") : tab === "vendors" ? t("tabDirVendors") : tab === "shops" ? t("shopLabel") : t("supplierLabel")}`}>
          {renderFields(tab, false)}
          <PrimaryButton title={t("save")} onPress={() => void handleSave(false)} loading={saving} />
        </SectionCard>
      )}

      {tab === "labourers" && <FilterBar ctl={labTotals} chainTypes={chainTypes} />}

      {tab === "labourers" && (
        <SectionCard>
          {labourers.length > 0 && labTotals.apply(labourers).length === 0 ? <EmptyState text={t("noMatches")} /> : null}
          {labourers.length === 0 ? (
            <EmptyState text={t("noLabourersYet")} />
          ) : (
            labTotals.apply(labourers).map((item, idx, shown) => (
              <View key={item.id} style={[styles.row, idx === shown.length - 1 && { borderBottomWidth: 0, paddingBottom: 2 }]}>
                {/* Tap the labourer to show or hide returned chains, prices and phone number. */}
                <TouchableOpacity
                  style={{ flex: 1 }}
                  activeOpacity={0.7}
                  onPress={() => setPhoneFor((p) => (p === item.id ? null : item.id))}
                >
                  <View style={styles.rowTop}>
                    <Text style={styles.rowTitle}>{item.name}</Text>
                    {item.active === false ? <Badge label={t("inactive")} tone="muted" /> : null}
                  </View>
                  <Text style={styles.rowSub}>{t("pendingLabel")}: {formatCounts(chainTypes, item.pending)}</Text>
                  {phoneFor === item.id ? (
                    <>
                      <Text style={styles.rowSub}>{t("returnedLabel")}: {formatCounts(chainTypes, item.returned)}</Text>
                      <Text style={styles.rowSub}>{formatRatesSummary(chainTypes, item, t("noRatesSet"), false)}</Text>
                      <Text style={styles.rowPhone}>{item.phone || t("noPhone")}</Text>
                    </>
                  ) : null}
                  <PersonTotalsLines ctl={labTotals} id={item.id} chainTypes={chainTypes} />
                </TouchableOpacity>
                <RowActions
                  onEdit={() => openEditLabourer(item)}
                  onDelete={() => requestDelete(item.name, () => mobileApi.deleteLabourer(item.id).then(() => undefined))}
                />
              </View>
            ))
          )}
        </SectionCard>
      )}

      {tab === "vendors" && <FilterBar ctl={venTotals} chainTypes={chainTypes} />}

      {tab === "vendors" && (
        <SectionCard>
          {vendors.length > 0 && venTotals.apply(vendors).length === 0 ? <EmptyState text={t("noMatches")} /> : null}
          {vendors.length === 0 ? (
            <EmptyState text={t("noVendorsYet")} />
          ) : (
            venTotals.apply(vendors).map((item, idx, shown) => (
              <View key={`${item.type}-${item.id}`} style={[styles.row, idx === shown.length - 1 && { borderBottomWidth: 0, paddingBottom: 2 }]}>
                {/* Tap to show or hide the phone number. */}
                <TouchableOpacity
                  style={{ flex: 1 }}
                  activeOpacity={0.7}
                  onPress={() => setPhoneFor((p) => (p === item.id ? null : item.id))}
                >
                  <View style={styles.rowTop}>
                    <Text style={styles.rowTitle}>{item.name}</Text>
                    {"active" in item && item.active === false ? <Badge label={t("inactive")} tone="muted" /> : null}
                  </View>
                  <Text style={styles.rowSub}>
                    {t("pendingLabel")}: {formatCounts(chainTypes, "pending" in item ? item.pending : undefined)}
                  </Text>
                  {phoneFor === item.id ? (
                    <>
                      <Text style={styles.rowSub}>
                        {t("returnedLabel")}: {formatCounts(chainTypes, "returned" in item ? item.returned : undefined)}
                      </Text>
                      <Text style={styles.rowSub}>
                        {[item.area, formatRatesSummary(chainTypes, item, t("noRatesSet"))].filter(Boolean).join(" · ")}
                      </Text>
                      <Text style={styles.rowPhone}>{item.phone || t("noPhone")}</Text>
                    </>
                  ) : null}
                  <PersonTotalsLines ctl={venTotals} id={item.id} chainTypes={chainTypes} />
                </TouchableOpacity>
                <RowActions
                  onEdit={() => openEditVendor(item)}
                  onDelete={() => requestDelete(item.name, () => mobileApi.deleteVendor(item.id, item.type).then(() => undefined))}
                />
              </View>
            ))
          )}
        </SectionCard>
      )}

      {tab === "shops" && <FilterBar ctl={shopTotals} chainTypes={chainTypes} />}

      {tab === "shops" && (
        <SectionCard>
          {shops.length > 0 && shopTotals.apply(shops).length === 0 ? <EmptyState text={t("noMatches")} /> : null}
          {shops.length === 0 ? (
            <EmptyState text={t("noShopsYet")} />
          ) : (
            shopTotals.apply(shops).map((item, idx, shown) => (
              <View key={item.id} style={[styles.row, idx === shown.length - 1 && { borderBottomWidth: 0, paddingBottom: 2 }]}>
                {/* Tap to show or hide the phone number. */}
                <TouchableOpacity
                  style={{ flex: 1 }}
                  activeOpacity={0.7}
                  onPress={() => setPhoneFor((p) => (p === item.id ? null : item.id))}
                >
                  <View style={styles.rowTop}>
                    <Text style={styles.rowTitle}>{item.name}</Text>
                    {item.active === false ? <Badge label={t("inactive")} tone="muted" /> : null}
                  </View>
                  <Text style={styles.rowSub}>
                    {[item.area, formatRatesSummary(chainTypes, item, t("noRatesSet"))].filter(Boolean).join(" · ")}
                  </Text>
                  {phoneFor === item.id ? <Text style={styles.rowPhone}>{item.phone || t("noPhone")}</Text> : null}
                  <PersonTotalsLines ctl={shopTotals} id={item.id} chainTypes={chainTypes} />
                </TouchableOpacity>
                <RowActions
                  onEdit={() => openEditShop(item)}
                  onDelete={() => requestDelete(item.name, () => mobileApi.deleteShop(item.id).then(() => undefined))}
                />
              </View>
            ))
          )}
        </SectionCard>
      )}

      {tab === "suppliers" && <FilterBar ctl={supTotals} chainTypes={chainTypes} />}

      {tab === "suppliers" && (
        <SectionCard>
          {suppliers.length > 0 && supTotals.apply(suppliers).length === 0 ? <EmptyState text={t("noMatches")} /> : null}
          {suppliers.length === 0 ? (
            <EmptyState text={t("noSuppliersYet")} />
          ) : (
            supTotals.apply(suppliers).map((item, idx, shown) => (
              <View key={item.id} style={[styles.row, idx === shown.length - 1 && { borderBottomWidth: 0, paddingBottom: 2 }]}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowTitle}>{item.name}</Text>
                  <Text style={styles.rowSub}>
                    {item.phone || "-"}
                    {item.area ? ` · ${item.area}` : ""}
                  </Text>
                  <PersonTotalsLines ctl={supTotals} id={item.id} chainTypes={chainTypes} />
                </View>
                <RowActions
                  onEdit={() => openEditSupplier(item)}
                  onDelete={() => requestDelete(item.name, () => mobileApi.deleteSupplier(item.id).then(() => undefined))}
                />
              </View>
            ))
          )}
        </SectionCard>
      )}

      {/* Branded Edit Dialog */}
      <AppDialog
        open={editModalOpen}
        onClose={() => {
          Keyboard.dismiss();
          setEditModalOpen(false);
        }}
        title={editTitle}
        subtitle={t("updateDetailsSub")}
        footer={
          <View style={styles.dialogFooter}>
            <View style={{ flex: 1 }}>
              <PrimaryButton
                title={t("cancel")}
                onPress={() => {
                  Keyboard.dismiss();
                  setEditModalOpen(false);
                }}
                variant="outline"
                compact
              />
            </View>
            <View style={{ flex: 1 }}>
              <PrimaryButton title={t("saveChanges")} onPress={() => void handleSave(true)} loading={saving} compact />
            </View>
          </View>
        }
      >
        <ErrorBanner message={editError} />
        {renderFields(editKind, true)}
      </AppDialog>

      {/* Branded Delete Confirmation Dialog */}
      <ConfirmDialog
        open={deleteDialog !== null}
        onClose={() => setDeleteDialog(null)}
        onConfirm={() => void executeDelete()}
        title={t("deleteRecordTitle")}
        description={t("cannotUndo")}
        message={`${t("delete")} "${deleteDialog?.label || ""}"?`}
        confirmLabel={t("delete")}
        loading={deleting}
        error={deleteError}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    gap: 8,
  },
  rowTop: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 3 },
  rowTitle: { fontSize: 14, fontWeight: "700", color: COLORS.navy },
  rowSub: { fontSize: 12, color: COLORS.textMuted },
  activeRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: 4, marginBottom: 10 },
  rowPhone: { fontSize: 13, fontWeight: "700", color: COLORS.navy, marginTop: 3 },
  dialogFooter: { flexDirection: "row", gap: 10, marginTop: 4 },
});
