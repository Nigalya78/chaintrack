import { FINISH_LENGTHS, lengthLabel, rateKey } from "../lib/lengths";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { Keyboard, StyleSheet, Text, TextInput, View } from "react-native";
import { useFocusEffect, useRoute } from "@react-navigation/native";
import { useLanguage } from "../context/LanguageContext";
import { mobileApi } from "../lib/api";
import { COLORS, formatCurrency, todayISO } from "../theme";
import type {
  ChainTypeItem,
  FinishingTransaction,
  FinishingVendor,
  Labourer,
  LabourTransaction,
  Purchase,
  Sale,
  Expense,
  Shop,
  Supplier,
} from "../types";
import {
  Badge,
  ChipSelector,
  EmptyState,
  RowActions,
  ConfirmDialog,
  ErrorBanner,
  InfoBanner,
  InputField,
  PageTitleRow,
  PrimaryButton,
  ScreenContainer,
  SectionCard,
  SegmentedTabs,
  SelectPicker,
} from "../components/ui";

type Section = "purchases" | "labour" | "finishing" | "sales" | "expenses";

function getEntityRate(
  entity: { rates?: Record<string, number>; rateOt?: string | number | null; rateMedium?: string | number | null } | undefined,
  code: string
): number | null {
  if (!entity) return null;
  if (entity.rates && entity.rates[code] !== undefined) return Number(entity.rates[code]);
  if (code === "OT" && entity.rateOt != null) return Number(entity.rateOt);
  if (code === "MEDIUM" && entity.rateMedium != null) return Number(entity.rateMedium);
  return null;
}

export function OperationsScreen() {
  const route = useRoute<any>();
  const { t } = useLanguage();
  const [section, setSection] = useState<Section>("purchases");
  const [showForm, setShowForm] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const [chainTypes, setChainTypes] = useState<ChainTypeItem[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [labourers, setLabourers] = useState<Labourer[]>([]);
  const [vendors, setVendors] = useState<FinishingVendor[]>([]);
  const [shops, setShops] = useState<Shop[]>([]);

  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const [labourTxs, setLabourTxs] = useState<LabourTransaction[]>([]);
  const [finishingTxs, setFinishingTxs] = useState<FinishingTransaction[]>([]);
  const [sales, setSales] = useState<Sale[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);

  // Editing / deleting entries
  const [editId, setEditId] = useState<string | null>(null);
  const [delTarget, setDelTarget] = useState<{ kind: Section; id: string } | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [delError, setDelError] = useState("");

  // Expense form
  const [xAmount, setXAmount] = useState("");
  const [xNote, setXNote] = useState("");
  const [xDate, setXDate] = useState(todayISO());

  // Purchase form
  const [pSupplierId, setPSupplierId] = useState("");
  const [pChainType, setPChainType] = useState("OT");
  const [pKg, setPKg] = useState("");
  const [pPrice, setPPrice] = useState("");
  const [pDate, setPDate] = useState(todayISO());

  // Labour form
  const [lId, setLId] = useState("");
  const [lType, setLType] = useState("OT");
  const [lGiven, setLGiven] = useState("0");
  const [lRecv, setLRecv] = useState("0");
  const [lDate, setLDate] = useState(todayISO());
  const [lNotes, setLNotes] = useState("");

  // Finishing form
  const [fVendorId, setFVendorId] = useState("");
  const [fType, setFType] = useState("OT");
  const [fGiven, setFGiven] = useState("0");
  const [fRecv, setFRecv] = useState("0");
  const [fLen, setFLen] = useState(24);
  const [fDate, setFDate] = useState(todayISO());
  const [fNotes, setFNotes] = useState("");

  // Sales form
  const [sShopId, setSShopId] = useState("");
  const [sType, setSType] = useState("OT");
  const [sCount, setSCount] = useState("");
  const [sLen, setSLen] = useState(24);
  const [sPrice, setSPrice] = useState("");
  const [sDate, setSDate] = useState(todayISO());

  const pPriceRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const pDateRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const lRecvRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const lDateRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const lNotesRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const fRecvRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const fDateRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const fNotesRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const sPriceRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const sDateRef = useRef<React.ComponentRef<typeof TextInput>>(null);

  useEffect(() => {
    const initial = route.params?.initialSection as Section | undefined;
    if (initial) {
      setSection(initial);
      setShowForm(false);
      setError("");
    }
  }, [route.params?.initialSection]);

  const loadAll = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    try {
      const [cts, sup, lab, ven, sho, pur, ltx, ftx, sal, exp] = await Promise.all([
        mobileApi.listChainTypes(),
        mobileApi.listSuppliers(),
        mobileApi.listLabourers(),
        mobileApi.listFinishingVendors(),
        mobileApi.listShops(),
        mobileApi.listPurchases(),
        mobileApi.listLabourTransactions(),
        mobileApi.listFinishingTransactions(),
        mobileApi.listSales(),
        mobileApi.listExpenses(),
      ]);
      setChainTypes(cts);
      setSuppliers(sup);
      setLabourers(lab);
      setVendors(ven);
      setShops(sho);
      setPurchases(pur);
      setLabourTxs(ltx);
      setFinishingTxs(ftx);
      setSales(sal);
      setExpenses(exp);

      const firstActive = cts.find((c) => c.active)?.code || cts[0]?.code;
      if (firstActive) {
        if (!cts.some((c) => c.code === pChainType)) setPChainType(firstActive);
        if (!cts.some((c) => c.code === lType)) setLType(firstActive);
        if (!cts.some((c) => c.code === fType)) setFType(firstActive);
        if (!cts.some((c) => c.code === sType)) setSType(firstActive);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load transactions");
    } finally {
      setRefreshing(false);
    }
  }, [pChainType, lType, fType, sType]);

  useFocusEffect(
    useCallback(() => {
      void loadAll(false);
    }, [loadAll])
  );

  const activeTypes = chainTypes.filter((c) => c.active);
  const typeNameMap = new Map(chainTypes.map((c) => [c.code, c.name]));

  function resetForms() {
    setEditId(null);
    setPSupplierId(""); setPKg(""); setPPrice(""); setPDate(todayISO());
    setLId(""); setLGiven("0"); setLRecv("0"); setLDate(todayISO()); setLNotes("");
    setFVendorId(""); setFGiven("0"); setFRecv("0"); setFLen(24); setFDate(todayISO()); setFNotes("");
    setSShopId(""); setSCount(""); setSLen(24); setSPrice(""); setSDate(todayISO());
    setXAmount(""); setXNote(""); setXDate(todayISO());
  }

  function switchSection(next: Section) {
    setSection(next);
    setShowForm(false);
    resetForms();
    setError("");
  }

  function openEditor() {
    setShowForm(true);
    setError("");
  }

  function startEditPurchase(p: Purchase) {
    resetForms(); setEditId(p.id);
    setPSupplierId(p.supplierId); setPChainType(p.chainType); setPKg(String(Number(p.kilograms)));
    setPPrice(String(Number(p.pricePerKg))); setPDate(p.purchaseDate); openEditor();
  }
  function startEditLabour(tx: LabourTransaction) {
    resetForms(); setEditId(tx.id);
    setLId(tx.labourerId); setLType(tx.chainType); setLGiven(String(tx.chainsGiven)); setLRecv(String(tx.chainsReceived));
    setLDate(tx.transactionDate); setLNotes(tx.notes ?? ""); openEditor();
  }
  function startEditFinishing(tx: FinishingTransaction) {
    resetForms(); setEditId(tx.id);
    setFVendorId(tx.vendorId); setFType(tx.chainType); setFGiven(String(tx.chainsGiven)); setFRecv(String(tx.finishedChainsReceived));
    setFLen(tx.finishedLength ?? 24); setFDate(tx.transactionDate); setFNotes(tx.notes ?? ""); openEditor();
  }
  function startEditSale(sl: Sale) {
    resetForms(); setEditId(sl.id);
    setSShopId(sl.shopId); setSType(sl.chainType); setSLen(sl.length ?? 24); setSCount(String(sl.chainCount));
    setSPrice(String(Number(sl.pricePerChain))); setSDate(sl.saleDate); openEditor();
  }
  function startEditExpense(x: Expense) {
    resetForms(); setEditId(x.id);
    setXAmount(String(x.amount)); setXNote(x.note); setXDate(x.expenseDate); openEditor();
  }

  async function executeDelete() {
    if (!delTarget) return;
    setDeleting(true);
    setDelError("");
    try {
      const { kind, id } = delTarget;
      if (kind === "purchases") await mobileApi.deletePurchase(id);
      else if (kind === "labour") await mobileApi.deleteLabourTransaction(id);
      else if (kind === "finishing") await mobileApi.deleteFinishingTransaction(id);
      else if (kind === "sales") await mobileApi.deleteSale(id);
      else await mobileApi.deleteExpense(id);
      setDelTarget(null);
      await loadAll(false);
    } catch (err) {
      setDelError(err instanceof Error ? err.message : "Failed to delete");
    } finally {
      setDeleting(false);
    }
  }

  async function submitExpense() {
    Keyboard.dismiss();
    setError("");
    if (!xAmount || !(parseFloat(xAmount) > 0)) return setError("Enter a valid amount.");
    if (!xNote.trim()) return setError("Enter a note (reason for the expense).");
    setSubmitting(true);
    try {
      const body = { amount: parseFloat(xAmount), note: xNote.trim(), expenseDate: xDate };
      if (editId) await mobileApi.updateExpense(editId, body);
      else await mobileApi.createExpense(body);
      setShowForm(false);
      resetForms();
      await loadAll(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save expense");
    } finally {
      setSubmitting(false);
    }
  }

  async function submitPurchase() {
    Keyboard.dismiss();
    setError("");
    if (!pSupplierId) return setError("Please select a supplier.");
    if (!pKg || !(parseFloat(pKg) > 0)) return setError("Enter valid kilograms.");
    if (pPrice === "" || parseFloat(pPrice) < 0) return setError("Enter valid price per kg.");
    setSubmitting(true);
    try {
      const body = {
        supplierId: pSupplierId,
        chainType: pChainType,
        kilograms: parseFloat(pKg),
        pricePerKg: parseFloat(pPrice),
        purchaseDate: pDate,
      };
      if (editId) await mobileApi.updatePurchase(editId, body);
      else await mobileApi.createPurchase(body);
      setShowForm(false);
      resetForms();
      await loadAll(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save purchase");
    } finally {
      setSubmitting(false);
    }
  }

  async function submitLabour() {
    Keyboard.dismiss();
    setError("");
    if (!lId) return setError("Please select a labourer.");
    setSubmitting(true);
    try {
      const body = {
        labourerId: lId,
        chainType: lType,
        chainsGiven: parseInt(lGiven) || 0,
        chainsReceived: parseInt(lRecv) || 0,
        transactionDate: lDate,
        notes: lNotes.trim() || null,
      };
      if (editId) await mobileApi.updateLabourTransaction(editId, body);
      else await mobileApi.createLabourTransaction(body);
      setShowForm(false);
      resetForms();
      await loadAll(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save labour transaction");
    } finally {
      setSubmitting(false);
    }
  }

  async function submitFinishing() {
    Keyboard.dismiss();
    setError("");
    if (!fVendorId) return setError("Please select a finishing vendor.");
    setSubmitting(true);
    try {
      const body = {
        vendorId: fVendorId,
        chainType: fType,
        chainsGiven: parseInt(fGiven) || 0,
        finishedChainsReceived: parseInt(fRecv) || 0,
        finishedLength: fLen,
        transactionDate: fDate,
        notes: fNotes.trim() || null,
      };
      if (editId) await mobileApi.updateFinishingTransaction(editId, body);
      else await mobileApi.createFinishingTransaction(body);
      setShowForm(false);
      resetForms();
      await loadAll(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save finishing transaction");
    } finally {
      setSubmitting(false);
    }
  }

  async function submitSale() {
    Keyboard.dismiss();
    setError("");
    if (!sShopId) return setError("Please select a shop.");
    if (!sCount || !(parseInt(sCount) > 0)) return setError("Enter chains sold.");
    if (sPrice === "" || parseFloat(sPrice) < 0) return setError("Enter price per chain.");
    setSubmitting(true);
    try {
      const body = {
        shopId: sShopId,
        chainType: sType,
        chainCount: parseInt(sCount),
        length: sLen,
        pricePerChain: parseFloat(sPrice),
        saleDate: sDate,
      };
      if (editId) await mobileApi.updateSale(editId, body);
      else await mobileApi.createSale(body);
      setShowForm(false);
      resetForms();
      await loadAll(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save sale");
    } finally {
      setSubmitting(false);
    }
  }

  const selectedPurchaseType = chainTypes.find((c) => c.code === pChainType);
  const chainsPerKg = selectedPurchaseType?.chainsPerKg ?? 24;
  const purchaseChainsPreview = pKg ? Math.round((parseFloat(pKg) || 0) * chainsPerKg) : 0;
  const purchaseTotalPreview = pKg && pPrice ? (parseFloat(pKg) || 0) * (parseFloat(pPrice) || 0) : 0;

  const selectedLabourer = labourers.find((l) => l.id === lId);
  const labourerRate = getEntityRate(selectedLabourer, lType);

  const saleTotalPreview = sCount && sPrice ? (parseInt(sCount) || 0) * (parseFloat(sPrice) || 0) : 0;

  return (
    <ScreenContainer refreshing={refreshing} onRefresh={() => void loadAll(true)}>
      <SegmentedTabs
        tabs={[
          { key: "purchases", label: t("tabPurchases") },
          { key: "labour", label: t("tabLabour") },
          { key: "finishing", label: t("tabFinishing") },
          { key: "sales", label: t("tabSales") },
          { key: "expenses", label: t("navExpenses") },
        ]}
        value={section}
        onChange={switchSection}
      />

      <PageTitleRow
        title={
          section === "purchases"
            ? t("tabPurchases")
            : section === "labour"
            ? t("titleLabourTx")
            : section === "finishing"
            ? t("titleFinishingTx")
            : section === "sales"
            ? t("tabSales")
            : t("expensesTitle")
        }
        action={
          <PrimaryButton
            title={showForm ? t("cancel") : t("add")}
            onPress={() => {
              setError("");
              if (showForm) resetForms();
              setShowForm((p) => !p);
            }}
            variant={showForm ? "outline" : "gold"}
            compact
            icon={showForm ? "close" : "add"}
          />
        }
      />

      <ErrorBanner message={error} />

      {/* PURCHASES */}
      {section === "purchases" && (
        <>
          {showForm && (
            <SectionCard title={editId ? t("editEntryTitle") : t("newPurchaseTitle")}>
              <SelectPicker
                label={t("supplierLabel")}
                required
                placeholder={t("selectSupplierPlaceholder")}
                options={suppliers.map((s) => ({ label: s.name, value: s.id, subtitle: s.phone }))}
                value={pSupplierId}
                onChange={setPSupplierId}
              />
              <ChipSelector
                label={t("chainTypeLabel")}
                options={activeTypes.map((ct) => ({
                  label: `${ct.name} (${ct.chainsPerKg}/${t("kg")})`,
                  value: ct.code,
                }))}
                value={pChainType}
                onChange={setPChainType}
              />
              <View style={styles.twoCol}>
                <View style={{ flex: 1 }}>
                  <InputField
                    label={t("kilogramsLabel")}
                    required
                    value={pKg}
                    onChangeText={setPKg}
                    keyboardType="decimal-pad"
                    placeholder="e.g. 2.500"
                    returnKeyType="next"
                    blurOnSubmit={false}
                    onSubmitEditing={() => pPriceRef.current?.focus()}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <InputField
                    ref={pPriceRef}
                    label={t("pricePerKgLabel")}
                    required
                    value={pPrice}
                    onChangeText={setPPrice}
                    keyboardType="decimal-pad"
                    placeholder="e.g. 5500"
                    returnKeyType="next"
                    blurOnSubmit={false}
                    onSubmitEditing={() => pDateRef.current?.focus()}
                  />
                </View>
              </View>
              <InputField
                ref={pDateRef}
                label={t("dateLabel")}
                required
                value={pDate}
                onChangeText={setPDate}
                returnKeyType="done"
                onSubmitEditing={() => void submitPurchase()}
              />
              {(purchaseChainsPreview > 0 || purchaseTotalPreview > 0) && (
                <InfoBanner text={`≈ ${purchaseChainsPreview} ${t("chains")} (${chainsPerKg}/${t("kg")}) · ${t("totalLabel")} ${formatCurrency(purchaseTotalPreview)}`} />
              )}
              <PrimaryButton title={t("savePurchaseBtn")} onPress={submitPurchase} loading={submitting} />
            </SectionCard>
          )}

          <SectionCard title={t("purchaseHistoryTitle")} subtitle={`${purchases.length} ${t("recordsSuffix")}`}>
            {purchases.length === 0 ? (
              <EmptyState text={t("noPurchasesYet")} />
            ) : (
              purchases.map((p, idx) => (
                <View key={p.id} style={[styles.txRow, idx === purchases.length - 1 && { borderBottomWidth: 0, paddingBottom: 2 }]}>
                  <View style={{ flex: 1 }}>
                    <View style={styles.txTop}>
                      <Text style={styles.txTitle}>{p.supplierName}</Text>
                      <Badge label={typeNameMap.get(p.chainType) || p.chainType} tone={p.chainType === "OT" ? "gold" : "blue"} />
                    </View>
                    <Text style={styles.txSub}>
                      {p.purchaseDate} · {Number(p.kilograms).toFixed(3)} {t("kg")} ({p.packetCount} {t("pcs")})
                    </Text>
                  </View>
                  <Text style={styles.txAmount}>{formatCurrency(p.totalCost)}</Text>
                  <RowActions onEdit={() => startEditPurchase(p)} onDelete={() => { setDelError(""); setDelTarget({ kind: "purchases", id: p.id }); }} />
                </View>
              ))
            )}
          </SectionCard>
        </>
      )}

      {/* LABOUR TRANSACTIONS */}
      {section === "labour" && (
        <>
          {showForm && (
            <SectionCard title={editId ? t("editEntryTitle") : t("newLabourTxTitle")}>
              <SelectPicker
                label={t("labourerLabel")}
                required
                placeholder={t("selectLabourerPlaceholder")}
                options={labourers.map((l) => ({
                  label: l.name,
                  value: l.id,
                  subtitle: activeTypes
                    .map((ct) => `${ct.name} ₹${getEntityRate(l, ct.code) ?? "-"}`)
                    .join(" · "),
                }))}
                value={lId}
                onChange={setLId}
              />
              <ChipSelector
                label={t("chainTypeLabel")}
                options={activeTypes.map((ct) => ({ label: ct.name, value: ct.code }))}
                value={lType}
                onChange={setLType}
              />
              <View style={styles.twoCol}>
                <View style={{ flex: 1 }}>
                  <InputField
                    label={t("chainsGivenLabel")}
                    required
                    value={lGiven}
                    onChangeText={setLGiven}
                    keyboardType="number-pad"
                    returnKeyType="next"
                    blurOnSubmit={false}
                    onSubmitEditing={() => lRecvRef.current?.focus()}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <InputField
                    ref={lRecvRef}
                    label={t("chainsReceivedLabel")}
                    required
                    value={lRecv}
                    onChangeText={setLRecv}
                    keyboardType="number-pad"
                    returnKeyType="next"
                    blurOnSubmit={false}
                    onSubmitEditing={() => lDateRef.current?.focus()}
                  />
                </View>
              </View>
              <InputField
                ref={lDateRef}
                label={t("dateLabel")}
                required
                value={lDate}
                onChangeText={setLDate}
                returnKeyType="next"
                blurOnSubmit={false}
                onSubmitEditing={() => lNotesRef.current?.focus()}
              />
              <InputField
                ref={lNotesRef}
                label={t("notesLabel")}
                value={lNotes}
                onChangeText={setLNotes}
                placeholder={t("optional")}
                returnKeyType="done"
                onSubmitEditing={() => void submitLabour()}
              />
              {labourerRate != null && (
                <InfoBanner
                  text={`${t("rateLabel")}: ₹${labourerRate}/${typeNameMap.get(lType) || lType} · ${t("amountLabel")}: ${formatCurrency(
                    labourerRate * (parseInt(lRecv) || 0)
                  )}`}
                />
              )}
              <PrimaryButton title={t("saveTxBtn")} onPress={submitLabour} loading={submitting} />
            </SectionCard>
          )}

          <SectionCard title={t("labourHistoryTitle")} subtitle={`${labourTxs.length} ${t("recordsSuffix")}`}>
            {labourTxs.length === 0 ? (
              <EmptyState text={t("noLabourTxYet")} />
            ) : (
              labourTxs.map((tx, idx) => (
                <View key={tx.id} style={[styles.txRow, idx === labourTxs.length - 1 && { borderBottomWidth: 0, paddingBottom: 2 }]}>
                  <View style={{ flex: 1 }}>
                    <View style={styles.txTop}>
                      <Text style={styles.txTitle}>{tx.labourerName}</Text>
                      <Badge label={typeNameMap.get(tx.chainType) || tx.chainType} tone={tx.chainType === "OT" ? "gold" : "blue"} />
                    </View>
                    <Text style={styles.txSub}>
                      {tx.transactionDate} · {t("givenShort")} {tx.chainsGiven} · {t("recvShort")} {tx.chainsReceived}
                    </Text>
                  </View>
                  <Text style={styles.txAmount}>
                    {tx.amountGiven != null ? formatCurrency(tx.amountGiven) : "-"}
                  </Text>
                  <RowActions onEdit={() => startEditLabour(tx)} onDelete={() => { setDelError(""); setDelTarget({ kind: "labour", id: tx.id }); }} />
                </View>
              ))
            )}
          </SectionCard>
        </>
      )}

      {/* FINISHING TRANSACTIONS */}
      {section === "finishing" && (
        <>
          {showForm && (
            <SectionCard title={editId ? t("editEntryTitle") : t("newFinishingTxTitle")}>
              <SelectPicker
                label={t("finishingVendorLabel")}
                required
                placeholder={t("selectVendorPlaceholder")}
                options={vendors.map((v) => ({
                  label: v.name,
                  value: v.id,
                  subtitle: activeTypes
                    .map((ct) => `${ct.name} ₹${getEntityRate(v, ct.code) ?? "-"}`)
                    .join(" · "),
                }))}
                value={fVendorId}
                onChange={(val) => {
                  setFVendorId(val);
                  const v = vendors.find((x) => x.id === val);
                }}
              />
              <ChipSelector
                label={t("chainTypeLabel")}
                options={activeTypes.map((ct) => ({ label: ct.name, value: ct.code }))}
                value={fType}
                onChange={(val) => {
                  setFType(val);
                  const v = vendors.find((x) => x.id === fVendorId);
                }}
              />
              <View style={styles.twoCol}>
                <View style={{ flex: 1 }}>
                  <InputField
                    label={t("chainsGivenLabel")}
                    required
                    value={fGiven}
                    onChangeText={setFGiven}
                    keyboardType="number-pad"
                    returnKeyType="next"
                    blurOnSubmit={false}
                    onSubmitEditing={() => fRecvRef.current?.focus()}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <InputField
                    ref={fRecvRef}
                    label={t("finishedReceivedLabel")}
                    required
                    value={fRecv}
                    onChangeText={setFRecv}
                    keyboardType="number-pad"
                    returnKeyType="next"
                    blurOnSubmit={false}
                    onSubmitEditing={() => fDateRef.current?.focus()}
                  />
                </View>
              </View>
              <ChipSelector
                label={t("finishedLengthLabel")}
                options={FINISH_LENGTHS.map((l) => ({ label: lengthLabel(l), value: String(l) }))}
                value={String(fLen)}
                onChange={(val) => {
                  const len = parseInt(val);
                  setFLen(len);
                  const v = vendors.find((x) => x.id === fVendorId);
                }}
              />
              <InputField
                ref={fDateRef}
                label={t("dateLabel")}
                required
                value={fDate}
                onChangeText={setFDate}
                returnKeyType="next"
                blurOnSubmit={false}
                onSubmitEditing={() => fNotesRef.current?.focus()}
              />
              <InputField
                ref={fNotesRef}
                label={t("notesLabel")}
                value={fNotes}
                onChangeText={setFNotes}
                placeholder={t("optional")}
                returnKeyType="done"
                onSubmitEditing={() => void submitFinishing()}
              />
              <PrimaryButton title={t("saveTxBtn")} onPress={submitFinishing} loading={submitting} />
            </SectionCard>
          )}

          <SectionCard title={t("finishingHistoryTitle")} subtitle={`${finishingTxs.length} ${t("recordsSuffix")}`}>
            {finishingTxs.length === 0 ? (
              <EmptyState text={t("noFinishingTxYet")} />
            ) : (
              finishingTxs.map((tx, idx) => (
                <View key={tx.id} style={[styles.txRow, idx === finishingTxs.length - 1 && { borderBottomWidth: 0, paddingBottom: 2 }]}>
                  <View style={{ flex: 1 }}>
                    <View style={styles.txTop}>
                      <Text style={styles.txTitle}>{tx.vendorName}</Text>
                      <Badge label={typeNameMap.get(tx.chainType) || tx.chainType} tone={tx.chainType === "OT" ? "gold" : "blue"} />
                    </View>
                    <Text style={styles.txSub}>
                      {tx.transactionDate} · {t("sentShort")} {tx.chainsGiven} · {t("finishedShort")} {tx.finishedChainsReceived} ({lengthLabel(tx.finishedLength ?? 24)})
                    </Text>
                  </View>
                  <Text style={styles.txAmount}>
                    {tx.ratePerPiece != null ? `₹${Number(tx.ratePerPiece).toFixed(2)}` : "-"}
                  </Text>
                  <RowActions onEdit={() => startEditFinishing(tx)} onDelete={() => { setDelError(""); setDelTarget({ kind: "finishing", id: tx.id }); }} />
                </View>
              ))
            )}
          </SectionCard>
        </>
      )}

      {/* SALES */}
      {section === "sales" && (
        <>
          {showForm && (
            <SectionCard title={editId ? t("editEntryTitle") : t("newSaleTitle")}>
              <SelectPicker
                label={t("shopLabel")}
                required
                placeholder={t("selectShopPlaceholder")}
                options={shops.map((s) => ({
                  label: s.name,
                  value: s.id,
                  subtitle: s.area || s.phone || undefined,
                }))}
                value={sShopId}
                onChange={(val) => {
                  setSShopId(val);
                  const sh = shops.find((x) => x.id === val);
                  const r = getEntityRate(sh, rateKey(sType, sLen));
                  if (r != null) setSPrice(String(r));
                }}
              />
              <ChipSelector
                label={t("chainTypeLabel")}
                options={activeTypes.map((ct) => ({ label: ct.name, value: ct.code }))}
                value={sType}
                onChange={(val) => {
                  setSType(val);
                  const sh = shops.find((x) => x.id === sShopId);
                  const r = getEntityRate(sh, rateKey(val, sLen));
                  if (r != null) setSPrice(String(r));
                }}
              />
              <ChipSelector
                label={t("finishedLengthLabel")}
                options={FINISH_LENGTHS.map((l) => ({ label: lengthLabel(l), value: String(l) }))}
                value={String(sLen)}
                onChange={(val) => {
                  const len = parseInt(val);
                  setSLen(len);
                  const sh = shops.find((x) => x.id === sShopId);
                  const r = getEntityRate(sh, rateKey(sType, len));
                  if (r != null) setSPrice(String(r));
                }}
              />
              <View style={styles.twoCol}>
                <View style={{ flex: 1 }}>
                  <InputField
                    label={t("chainsSoldLabel")}
                    required
                    value={sCount}
                    onChangeText={setSCount}
                    keyboardType="number-pad"
                    placeholder={t("qtyPlaceholder")}
                    returnKeyType="next"
                    blurOnSubmit={false}
                    onSubmitEditing={() => sPriceRef.current?.focus()}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <InputField
                    ref={sPriceRef}
                    label={t("ratePerChainLabel")}
                    required
                    value={sPrice}
                    onChangeText={setSPrice}
                    keyboardType="decimal-pad"
                    placeholder={t("pricePlaceholder")}
                    returnKeyType="next"
                    blurOnSubmit={false}
                    onSubmitEditing={() => sDateRef.current?.focus()}
                  />
                </View>
              </View>
              <InputField
                ref={sDateRef}
                label={t("dateLabel")}
                required
                value={sDate}
                onChangeText={setSDate}
                returnKeyType="done"
                onSubmitEditing={() => void submitSale()}
              />
              {saleTotalPreview > 0 && <InfoBanner text={`${t("totalLabel")}: ${formatCurrency(saleTotalPreview)}`} />}
              <PrimaryButton title={t("saveSaleBtn")} onPress={submitSale} loading={submitting} />
            </SectionCard>
          )}

          <SectionCard title={t("salesHistoryTitle")} subtitle={`${sales.length} ${t("recordsSuffix")}`}>
            {sales.length === 0 ? (
              <EmptyState text={t("noSalesYet")} />
            ) : (
              sales.map((s, idx) => (
                <View key={s.id} style={[styles.txRow, idx === sales.length - 1 && { borderBottomWidth: 0, paddingBottom: 2 }]}>
                  <View style={{ flex: 1 }}>
                    <View style={styles.txTop}>
                      <Text style={styles.txTitle}>{s.shopName}</Text>
                      <Badge label={typeNameMap.get(s.chainType) || s.chainType} tone={s.chainType === "OT" ? "gold" : "blue"} />
                    </View>
                    <Text style={styles.txSub}>
                      {s.saleDate} · {s.chainCount} {t("chains")} ({lengthLabel(s.length ?? 24)}) @ {formatCurrency(s.pricePerChain)}
                    </Text>
                  </View>
                  <Text style={styles.txAmount}>{formatCurrency(s.totalAmount)}</Text>
                  <RowActions onEdit={() => startEditSale(s)} onDelete={() => { setDelError(""); setDelTarget({ kind: "sales", id: s.id }); }} />
                </View>
              ))
            )}
          </SectionCard>
        </>
      )}

      {/* EXPENSES */}
      {section === "expenses" && (
        <>
          {showForm && (
            <SectionCard title={editId ? t("editEntryTitle") : t("newExpense")}>
              <InputField
                label={t("amountLabel")}
                required
                value={xAmount}
                onChangeText={setXAmount}
                keyboardType="decimal-pad"
                placeholder="0.00"
              />
              <InputField
                label={t("expenseNoteLabel")}
                required
                value={xNote}
                onChangeText={setXNote}
                placeholder={t("expenseNotePlaceholder")}
              />
              <InputField label={t("dateLabel")} required value={xDate} onChangeText={setXDate} returnKeyType="done" />
              <PrimaryButton title={t("save")} onPress={submitExpense} loading={submitting} />
            </SectionCard>
          )}

          <SectionCard
            title={t("expensesTitle")}
            subtitle={`${expenses.length} ${t("recordsSuffix")} · ${t("expensesTotalLabel")}: ${formatCurrency(expenses.reduce((a, x) => a + x.amount, 0))}`}
          >
            {expenses.length === 0 ? (
              <EmptyState text={t("noExpensesYet")} />
            ) : (
              expenses.map((x, idx) => (
                <View key={x.id} style={[styles.txRow, idx === expenses.length - 1 && { borderBottomWidth: 0, paddingBottom: 2 }]}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.txTitle}>{x.note}</Text>
                    <Text style={styles.txSub}>{x.expenseDate}</Text>
                  </View>
                  <Text style={styles.txAmount}>{formatCurrency(x.amount)}</Text>
                  <RowActions onEdit={() => startEditExpense(x)} onDelete={() => { setDelError(""); setDelTarget({ kind: "expenses", id: x.id }); }} />
                </View>
              ))
            )}
          </SectionCard>
        </>
      )}

      <ConfirmDialog
        open={delTarget !== null}
        onClose={() => { setDelTarget(null); setDelError(""); }}
        onConfirm={() => void executeDelete()}
        title={t("deleteRecordTitle")}
        description={t("cannotUndo")}
        message={delTarget?.kind === "expenses" ? t("deleteExpenseMsg") : t("deleteEntryMsg")}
        confirmLabel={t("delete")}
        loading={deleting}
        error={delError}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  twoCol: { flexDirection: "row", gap: 10 },
  txRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    gap: 10,
  },
  txTop: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 3 },
  txTitle: { fontSize: 14, fontWeight: "700", color: COLORS.navy },
  txSub: { fontSize: 12, color: COLORS.textMuted },
  txAmount: { fontSize: 14, fontWeight: "800", color: COLORS.navy, flexShrink: 0 },
});
