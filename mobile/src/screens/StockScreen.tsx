import React, { useCallback, useRef, useState } from "react";
import { Keyboard, StyleSheet, Switch, Text, TextInput, View } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { useLanguage } from "../context/LanguageContext";
import { mobileApi } from "../lib/api";
import { COLORS, todayISO } from "../theme";
import { BASE_LENGTH, FINISH_LENGTHS, finishedInvType, lengthLabel } from "../lib/lengths";
import type { Adjustment, ChainTypeItem, InventoryItem, TypeBalance } from "../types";
import {
  AppDialog,
  Badge,
  ChipSelector,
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
  SelectPicker,
} from "../components/ui";

type StockTab = "inventory" | "adjustments" | "types";

export function StockScreen() {
  const { t } = useLanguage();
  const [tab, setTab] = useState<StockTab>("inventory");
  const [chainTypes, setChainTypes] = useState<ChainTypeItem[]>([]);
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [adjustments, setAdjustments] = useState<Adjustment[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  // Edit Opening Balance
  const [showOB, setShowOB] = useState(false);
  const [obSaving, setObSaving] = useState(false);
  const [obForm, setObForm] = useState<Record<string, { kanniKg: string; chains: string; finishedChains: string }>>({});

  // Adjustment Form
  const [showAdjForm, setShowAdjForm] = useState(false);
  const [adjSaving, setAdjSaving] = useState(false);
  const [adjItem, setAdjItem] = useState("CHAIN_OT");
  const [adjType, setAdjType] = useState<"ADD" | "REMOVE">("ADD");
  const [adjQty, setAdjQty] = useState("");
  const [adjDate, setAdjDate] = useState(todayISO());
  const [adjReason, setAdjReason] = useState("");

  // Chain Type Add / Edit / Delete
  const [showAddType, setShowAddType] = useState(false);
  const [typeName, setTypeName] = useState("");
  const [typeChainsPerKg, setTypeChainsPerKg] = useState("24");
  const [typeSaving, setTypeSaving] = useState(false);

  const [editType, setEditType] = useState<ChainTypeItem | null>(null);
  const [editTypeName, setEditTypeName] = useState("");
  const [editTypePerKg, setEditTypePerKg] = useState("");
  const [editTypeActive, setEditTypeActive] = useState(true);

  const [deleteTarget, setDeleteTarget] = useState<ChainTypeItem | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  const adjDateRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const adjReasonRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const typePerKgRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const editTypePerKgRef = useRef<React.ComponentRef<typeof TextInput>>(null);

  const load = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    setError("");
    try {
      const [cts, inv, ob, adj] = await Promise.all([
        mobileApi.listChainTypes(),
        mobileApi.getInventory(),
        mobileApi.getOpeningBalance(),
        mobileApi.listAdjustments(),
      ]);
      setChainTypes(cts);
      setInventory(inv);
      setAdjustments(adj);

      const nextObForm: Record<string, { kanniKg: string; chains: string; finishedChains: string }> = {};
      for (const ct of cts) {
        const entry = ob.balances?.[ct.code];
        nextObForm[ct.code] = {
          kanniKg: String(entry?.kanniKg ?? (ct.code === "OT" ? ob.kanniOtKg : ct.code === "MEDIUM" ? ob.kanniMediumKg : 0)),
          chains: String(entry?.chains ?? (ct.code === "OT" ? ob.otChains : ct.code === "MEDIUM" ? ob.mediumChains : 0)),
          finishedChains: String(
            entry?.finishedChains ??
              (ct.code === "OT" ? ob.finishingOtChains : ct.code === "MEDIUM" ? ob.finishingMediumChains : 0)
          ),
        };
      }
      setObForm(nextObForm);

      if (cts.length > 0 && !cts.some((c) => adjItem.endsWith(`_${c.code}`))) {
        setAdjItem(`CHAIN_${cts[0].code}`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load stock");
    } finally {
      setRefreshing(false);
    }
  }, [adjItem]);

  useFocusEffect(
    useCallback(() => {
      void load(false);
    }, [load])
  );

  async function saveOB() {
    Keyboard.dismiss();
    setError("");
    setObSaving(true);
    try {
      const balances: Record<string, TypeBalance> = {};
      for (const ct of chainTypes) {
        const entry = obForm[ct.code];
        balances[ct.code] = {
          kanniKg: parseFloat(entry?.kanniKg || "0") || 0,
          chains: parseInt(entry?.chains || "0") || 0,
          finishedChains: parseInt(entry?.finishedChains || "0") || 0,
        };
      }
      await mobileApi.updateOpeningBalance({ balances });
      setShowOB(false);
      await load(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update opening balance");
    } finally {
      setObSaving(false);
    }
  }

  async function saveAdjustment() {
    Keyboard.dismiss();
    setError("");
    setAdjSaving(true);
    const isKanni = adjItem.startsWith("KANNI_");
    try {
      await mobileApi.createAdjustment({
        inventoryType: adjItem,
        adjustmentType: adjType,
        quantity: isKanni ? parseFloat(adjQty) : parseInt(adjQty),
        reason: adjReason,
        adjustmentDate: adjDate,
      });
      setShowAdjForm(false);
      setAdjQty("");
      setAdjReason("");
      await load(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save adjustment");
    } finally {
      setAdjSaving(false);
    }
  }

  async function createType() {
    Keyboard.dismiss();
    setError("");
    setTypeSaving(true);
    try {
      await mobileApi.createChainType({
        name: typeName.trim(),
        chainsPerKg: parseInt(typeChainsPerKg),
      });
      setShowAddType(false);
      setTypeName("");
      setTypeChainsPerKg("24");
      await load(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create chain type");
    } finally {
      setTypeSaving(false);
    }
  }

  async function saveEditType() {
    Keyboard.dismiss();
    if (!editType) return;
    setError("");
    setTypeSaving(true);
    try {
      await mobileApi.updateChainType(editType.id, {
        name: editTypeName.trim(),
        chainsPerKg: parseInt(editTypePerKg),
        active: editTypeActive,
      });
      setEditType(null);
      await load(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update chain type");
    } finally {
      setTypeSaving(false);
    }
  }

  async function confirmDeleteType() {
    if (!deleteTarget) return;
    setDeleteError("");
    setDeleting(true);
    try {
      await mobileApi.deleteChainType(deleteTarget.id);
      setDeleteTarget(null);
      await load(false);
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : "Delete failed");
    } finally {
      setDeleting(false);
    }
  }

  const invMap = new Map(inventory.map((i) => [i.type, Number(i.quantity) || 0]));

  const adjustmentOptions = chainTypes.flatMap((ct) => [
    { label: `${t("bucketKanni")} — ${ct.name} (${t("kg")})`, value: `KANNI_${ct.code}` },
    { label: `${t("unfinishedLabel")} — ${ct.name}`, value: `CHAIN_${ct.code}` },
    ...FINISH_LENGTHS.map((l) => ({ label: `${t("finishedShort")} — ${ct.name} ${lengthLabel(l)}`, value: finishedInvType(ct.code, l) })),
  ]);

  function getInvLabel(invType: string): string {
    for (const ct of chainTypes) {
      if (invType === `KANNI_${ct.code}`) return `${t("bucketKanni")} — ${ct.name}`;
      if (invType === `CHAIN_${ct.code}`) return `${t("unfinishedLabel")} — ${ct.name}`;
      for (const l of FINISH_LENGTHS) {
        if (invType === finishedInvType(ct.code, l)) return `${t("finishedShort")} — ${ct.name} ${lengthLabel(l)}`;
      }
    }
    return invType.replace(/_/g, " ");
  }

  const isKanniAdj = adjItem.startsWith("KANNI_");

  return (
    <ScreenContainer refreshing={refreshing} onRefresh={() => void load(true)}>
      <SegmentedTabs
        tabs={[
          { key: "inventory", label: t("tabInventory") },
          { key: "adjustments", label: t("tabAdjustments") },
          { key: "types", label: t("tabChainTypes") },
        ]}
        value={tab}
        onChange={(next) => {
          setTab(next);
          setError("");
        }}
      />

      <ErrorBanner message={error} />

      {/* INVENTORY TAB */}
      {tab === "inventory" && (
        <>
          <PageTitleRow
            title={t("liveInventoryTitle")}
            subtitle={`${chainTypes.length} ${chainTypes.length !== 1 ? t("chainTypePlural") : t("chainTypeSingular")}`}
          />

          {chainTypes.map((ct) => {
            const kanniQty = invMap.get(`KANNI_${ct.code}`) ?? 0;
            const chainQty = invMap.get(`CHAIN_${ct.code}`) ?? 0;
            const finQty = invMap.get(finishedInvType(ct.code, BASE_LENGTH)) ?? 0;
            const finOther = FINISH_LENGTHS.filter((l) => l !== BASE_LENGTH)
              .map((l) => ({ l, q: invMap.get(finishedInvType(ct.code, l)) ?? 0 }))
              .filter((o) => o.q !== 0);
            const kanniTotalGrams = Math.round(Math.abs(kanniQty) * 1000);
            const kanniGramsPerChain = 1000 / ct.chainsPerKg;
            const kanniChainsWhole = Math.floor(kanniTotalGrams / kanniGramsPerChain + 1e-9);
            const kanniExtraGrams = Math.max(0, Math.round(kanniTotalGrams - kanniChainsWhole * kanniGramsPerChain));
            const kanniChains = (kanniQty < 0 ? -1 : 1) * kanniChainsWhole;
            return (
              <SectionCard
                key={ct.id}
                title={ct.name}
                subtitle={`${ct.chainsPerKg} ${t("chains")} / ${t("kg")}${ct.active ? "" : ` · ${t("inactive")}`}`}
              >
                <View style={styles.threeCol}>
                  <View style={styles.bucketTile}>
                    <Text style={styles.bucketSub} numberOfLines={1}>{t("bucketKanni")}</Text>
                    <Text style={styles.bucketVal} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>{kanniChains.toLocaleString("en-IN")}</Text>
                    <Text style={styles.bucketUnit} numberOfLines={1}>{t("chains")}{kanniExtraGrams > 0 ? ` + ${kanniExtraGrams} g` : ""} · {kanniQty.toFixed(3)} {t("kg")}</Text>
                  </View>
                  <View style={styles.bucketTile}>
                    <Text style={styles.bucketSub} numberOfLines={1}>{t("bucketUnfinished")}</Text>
                    <Text style={styles.bucketVal} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>{chainQty.toLocaleString("en-IN")}</Text>
                    <Text style={styles.bucketUnit} numberOfLines={1}>{t("pcs")}</Text>
                  </View>
                  <View style={[styles.bucketTile, { backgroundColor: COLORS.emeraldSoft, borderColor: "#A7F3D0" }]}>
                    <Text style={[styles.bucketSub, { color: COLORS.emerald }]} numberOfLines={1}>{t("bucketFinished")}</Text>
                    <Text style={[styles.bucketVal, { color: COLORS.emerald }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>{finQty.toLocaleString("en-IN")}</Text>
                    <Text style={styles.bucketUnit} numberOfLines={1}>
                      {t("pcs")} · {lengthLabel(BASE_LENGTH)}
                      {finOther.map((o) => ` | ${o.q.toLocaleString("en-IN")} · ${lengthLabel(o.l)}`).join("")}
                    </Text>
                  </View>
                </View>
              </SectionCard>
            );
          })}
        </>
      )}

      {/* ADJUSTMENTS TAB */}
      {tab === "adjustments" && (
        <>
          <PageTitleRow
            title={t("tabAdjustments")}
            subtitle={t("adjustmentsSubtitle")}
            action={
              <>
                <PrimaryButton
                  title={showOB ? t("cancel") : t("editOpeningBtn")}
                  onPress={() => {
                    setError("");
                    setShowOB((p) => !p);
                    setShowAdjForm(false);
                  }}
                  variant="outline"
                  compact
                  icon={showOB ? "close" : "create-outline"}
                />
                <PrimaryButton
                  title={showAdjForm ? t("cancel") : t("add")}
                  onPress={() => {
                    setError("");
                    setShowAdjForm((p) => !p);
                    setShowOB(false);
                  }}
                  variant={showAdjForm ? "outline" : "gold"}
                  compact
                  icon={showAdjForm ? "close" : "add"}
                />
              </>
            }
          />

          {showOB && (
            <SectionCard title={t("editOpeningTitle")} subtitle={t("editOpeningSub")}>
              {chainTypes.map((ct, idx) => {
                const entry = obForm[ct.code] || { kanniKg: "0", chains: "0", finishedChains: "0" };
                const isLast = idx === chainTypes.length - 1;
                return (
                  <View key={ct.id} style={[styles.obGroup, isLast && { borderBottomWidth: 0, marginBottom: 0 }]}>
                    <Text style={styles.obGroupTitle}>{ct.name} ({ct.chainsPerKg}/{t("kg")})</Text>
                    <View style={styles.twoCol}>
                      <View style={{ flex: 1 }}>
                        <InputField
                          label={t("kanniKgLabel")}
                          value={entry.kanniKg}
                          onChangeText={(v) =>
                            setObForm((p) => ({ ...p, [ct.code]: { ...entry, kanniKg: v } }))
                          }
                          keyboardType="decimal-pad"
                        />
                      </View>
                      <View style={{ flex: 1 }}>
                        <InputField
                          label={t("unfinishedLabel")}
                          value={entry.chains}
                          onChangeText={(v) =>
                            setObForm((p) => ({ ...p, [ct.code]: { ...entry, chains: v } }))
                          }
                          keyboardType="number-pad"
                        />
                      </View>
                    </View>
                    <InputField
                      label={t("finishedChainsLabel")}
                      value={entry.finishedChains}
                      onChangeText={(v) =>
                        setObForm((p) => ({ ...p, [ct.code]: { ...entry, finishedChains: v } }))
                      }
                      keyboardType="number-pad"
                    />
                  </View>
                );
              })}
              <PrimaryButton title={t("saveOpeningBtn")} onPress={saveOB} loading={obSaving} />
            </SectionCard>
          )}

          {showAdjForm && (
            <SectionCard title={t("newAdjustmentTitle")}>
              <SelectPicker
                label={t("inventoryItemLabel")}
                options={adjustmentOptions}
                value={adjItem}
                onChange={(v) => { setAdjItem(v); setAdjQty(""); }}
              />
              <ChipSelector
                label={t("actionLabel")}
                options={[
                  { label: t("addStock"), value: "ADD" },
                  { label: t("removeStock"), value: "REMOVE" },
                ]}
                value={adjType}
                onChange={setAdjType}
              />
              <View style={styles.twoCol}>
                <View style={{ flex: 1 }}>
                  <InputField
                    label={`${t("qtyLabel")} (${isKanniAdj ? t("kg") : t("chains")})`}
                    required
                    value={adjQty}
                    onChangeText={setAdjQty}
                    keyboardType={isKanniAdj ? "decimal-pad" : "number-pad"}
                    returnKeyType="next"
                    blurOnSubmit={false}
                    onSubmitEditing={() => adjDateRef.current?.focus()}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <InputField
                    ref={adjDateRef}
                    label={t("dateLabel")}
                    required
                    value={adjDate}
                    onChangeText={setAdjDate}
                    returnKeyType="next"
                    blurOnSubmit={false}
                    onSubmitEditing={() => adjReasonRef.current?.focus()}
                  />
                </View>
              </View>
              <InputField
                ref={adjReasonRef}
                label={t("reasonLabel")}
                required
                value={adjReason}
                onChangeText={setAdjReason}
                placeholder={t("reasonPlaceholder")}
                returnKeyType="done"
                onSubmitEditing={() => void saveAdjustment()}
              />
              <PrimaryButton title={t("saveAdjustmentBtn")} onPress={saveAdjustment} loading={adjSaving} />
            </SectionCard>
          )}

          <SectionCard title={t("adjustmentHistoryTitle")} subtitle={`${adjustments.length} ${t("recordsSuffix")}`}>
            {adjustments.length === 0 ? (
              <EmptyState text={t("noAdjustmentsYet")} />
            ) : (
              adjustments.map((a, idx) => {
                const qty = Number(a.quantity);
                const added = qty >= 0;
                const unitLabel = a.type.startsWith("KANNI_")
                  ? `${Math.abs(qty).toFixed(3)} ${t("kg")}`
                  : `${Math.abs(qty)} ${t("pcs")}`;
                const isLast = idx === adjustments.length - 1;
                return (
                  <View key={a.id} style={[styles.adjRow, isLast && { borderBottomWidth: 0, paddingBottom: 2 }]}>
                    <View style={{ flex: 1 }}>
                      <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 3 }}>
                        <Text style={styles.adjTitle}>{getInvLabel(a.type)}</Text>
                        <Badge label={added ? t("badgeAdded") : t("badgeRemoved")} tone={added ? "emerald" : "red"} />
                      </View>
                      <Text style={styles.adjSub}>{a.adjustmentDate} · {a.reason}</Text>
                    </View>
                    <Text style={styles.adjQty}>{unitLabel}</Text>
                  </View>
                );
              })
            )}
          </SectionCard>
        </>
      )}

      {/* CHAIN TYPES TAB */}
      {tab === "types" && (
        <>
          <PageTitleRow
            title={t("tabChainTypes")}
            subtitle={t("chainTypesSubtitle")}
            action={
              <PrimaryButton
                title={showAddType ? t("cancel") : t("addTypeBtn")}
                onPress={() => { setError(""); setShowAddType((p) => !p); }}
                variant={showAddType ? "outline" : "gold"}
                compact
                icon={showAddType ? "close" : "add"}
              />
            }
          />

          {showAddType && (
            <SectionCard title={t("newChainTypeTitle")} subtitle={t("newChainTypeSub")}>
              <InputField
                label={t("typeNameLabel")}
                required
                value={typeName}
                onChangeText={setTypeName}
                placeholder={t("typeNamePlaceholder")}
                returnKeyType="next"
                blurOnSubmit={false}
                onSubmitEditing={() => typePerKgRef.current?.focus()}
              />
              <InputField
                ref={typePerKgRef}
                label={t("chainsPerKgLabel")}
                required
                value={typeChainsPerKg}
                onChangeText={setTypeChainsPerKg}
                keyboardType="number-pad"
                placeholder="e.g. 24"
                returnKeyType="done"
                onSubmitEditing={() => void createType()}
              />
              <PrimaryButton title={t("createChainTypeBtn")} onPress={createType} loading={typeSaving} />
            </SectionCard>
          )}

          <SectionCard
            title={t("configuredChainTypesTitle")}
            subtitle={`${chainTypes.length} ${chainTypes.length !== 1 ? t("typePlural") : t("typeSingular")}`}
          >
            {chainTypes.map((ct, idx) => {
              const isLast = idx === chainTypes.length - 1;
              return (
                <View key={ct.id} style={[styles.adjRow, isLast && { borderBottomWidth: 0, paddingBottom: 2 }]}>
                  <View style={{ flex: 1 }}>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 3 }}>
                      <Text style={styles.adjTitle}>{ct.name}</Text>
                      <Badge label={ct.active ? t("active") : t("inactive")} tone={ct.active ? "emerald" : "muted"} />
                    </View>
                    <Text style={styles.adjSub}>
                      Code: {ct.code} · {ct.chainsPerKg} {t("chains")} / {t("kg")}
                    </Text>
                  </View>
                  <RowActions
                    onEdit={() => {
                      setError("");
                      setEditType(ct);
                      setEditTypeName(ct.name);
                      setEditTypePerKg(String(ct.chainsPerKg));
                      setEditTypeActive(ct.active);
                    }}
                    onDelete={() => {
                      setDeleteError("");
                      setDeleteTarget(ct);
                    }}
                  />
                </View>
              );
            })}
          </SectionCard>
        </>
      )}

      {/* Branded Edit Chain Type Dialog */}
      <AppDialog
        open={editType !== null}
        onClose={() => {
          Keyboard.dismiss();
          setEditType(null);
        }}
        title={`${t("edit")} ${editType?.name || ""}`}
        subtitle={`Code: ${editType?.code || ""}`}
        footer={
          <View style={styles.dialogFooter}>
            <View style={{ flex: 1 }}>
              <PrimaryButton
                title={t("cancel")}
                onPress={() => {
                  Keyboard.dismiss();
                  setEditType(null);
                }}
                variant="outline"
                compact
              />
            </View>
            <View style={{ flex: 1 }}>
              <PrimaryButton title={t("saveChanges")} onPress={saveEditType} loading={typeSaving} compact />
            </View>
          </View>
        }
      >
        <ErrorBanner message={error} />
        <InputField
          label={t("displayNameLabel")}
          required
          value={editTypeName}
          onChangeText={setEditTypeName}
          placeholder={t("typeNamePlaceholder")}
          returnKeyType="next"
          blurOnSubmit={false}
          onSubmitEditing={() => editTypePerKgRef.current?.focus()}
        />
        <InputField
          ref={editTypePerKgRef}
          label={t("chainsPerKgLabel")}
          required
          value={editTypePerKg}
          onChangeText={setEditTypePerKg}
          keyboardType="number-pad"
          returnKeyType="done"
          onSubmitEditing={() => void saveEditType()}
        />
        <View style={styles.switchPanel}>
          <View style={{ flex: 1, paddingRight: 12 }}>
            <Text style={{ fontSize: 14, fontWeight: "700", color: COLORS.navy }}>{t("activeInFormsTitle")}</Text>
            <Text style={{ fontSize: 12, color: COLORS.textMuted, marginTop: 2 }}>
              {t("activeInFormsSub")}
            </Text>
          </View>
          <Switch
            value={editTypeActive}
            onValueChange={setEditTypeActive}
            trackColor={{ false: COLORS.border, true: COLORS.gold }}
            thumbColor="#FFFFFF"
          />
        </View>
      </AppDialog>

      {/* Branded Delete Confirmation Dialog */}
      <ConfirmDialog
        open={deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => void confirmDeleteType()}
        title={t("deleteChainTypeTitle")}
        description={t("deleteChainTypeDesc")}
        message={`${t("delete")} "${deleteTarget?.name || ""}"? ${t("cannotUndo")}`}
        confirmLabel={t("delete")}
        loading={deleting}
        error={deleteError}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  twoCol: { flexDirection: "row", gap: 10 },
  threeCol: { flexDirection: "row", gap: 8 },
  obGroup: {
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    marginBottom: 12,
  },
  obGroupTitle: {
    fontSize: 12,
    fontWeight: "800",
    color: COLORS.gold,
    marginBottom: 8,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  bucketTile: {
    flex: 1,
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    padding: 10,
  },
  bucketSub: { fontSize: 9, fontWeight: "800", color: COLORS.textMuted, letterSpacing: 0.4 },
  bucketVal: { fontSize: 17, fontWeight: "800", color: COLORS.navy, marginTop: 4 },
  bucketUnit: { fontSize: 10, color: COLORS.textMuted, marginTop: 2 },
  adjRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    gap: 10,
  },
  adjTitle: { fontSize: 14, fontWeight: "700", color: COLORS.navy },
  adjSub: { fontSize: 12, color: COLORS.textMuted },
  adjQty: { fontSize: 14, fontWeight: "800", color: COLORS.navy },
  switchPanel: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 11,
    padding: 12,
    marginBottom: 14,
  },
  dialogFooter: {
    flexDirection: "row",
    gap: 10,
    marginTop: 4,
  },
});
