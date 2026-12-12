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
  Shop,
  Supplier,
} from "../types";
import {
  Badge,
  ChipSelector,
  EmptyState,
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

type Section = "purchases" | "labour" | "finishing" | "sales";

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
  const [fRate, setFRate] = useState("");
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
  const fRateRef = useRef<React.ComponentRef<typeof TextInput>>(null);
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
      const [cts, sup, lab, ven, sho, pur, ltx, ftx, sal] = await Promise.all([
        mobileApi.listChainTypes(),
        mobileApi.listSuppliers(),
        mobileApi.listLabourers(),
        mobileApi.listFinishingVendors(),
        mobileApi.listShops(),
        mobileApi.listPurchases(),
        mobileApi.listLabourTransactions(),
        mobileApi.listFinishingTransactions(),
        mobileApi.listSales(),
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

  function switchSection(next: Section) {
    setSection(next);
    setShowForm(false);
    setError("");
  }

  async function submitPurchase() {
    Keyboard.dismiss();
    setError("");
    if (!pSupplierId) return setError("Please select a supplier.");
    if (!pKg || !(parseFloat(pKg) > 0)) return setError("Enter valid kilograms.");
    if (pPrice === "" || parseFloat(pPrice) < 0) return setError("Enter valid price per kg.");
    setSubmitting(true);
    try {
      await mobileApi.createPurchase({
        supplierId: pSupplierId,
        chainType: pChainType,
        kilograms: parseFloat(pKg),
        pricePerKg: parseFloat(pPrice),
        purchaseDate: pDate,
      });
      setShowForm(false);
      setPSupplierId("");
      setPKg("");
      setPPrice("");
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
      await mobileApi.createLabourTransaction({
        labourerId: lId,
        chainType: lType,
        chainsGiven: parseInt(lGiven) || 0,
        chainsReceived: parseInt(lRecv) || 0,
        transactionDate: lDate,
        notes: lNotes.trim() || null,
      });
      setShowForm(false);
      setLId("");
      setLGiven("0");
      setLRecv("0");
      setLNotes("");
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
      await mobileApi.createFinishingTransaction({
        vendorId: fVendorId,
        chainType: fType,
        chainsGiven: parseInt(fGiven) || 0,
        finishedChainsReceived: parseInt(fRecv) || 0,
        finishedLength: fLen,
        ratePerPiece: fRate !== "" ? parseFloat(fRate) : null,
        transactionDate: fDate,
        notes: fNotes.trim() || null,
      });
      setShowForm(false);
      setFVendorId("");
      setFGiven("0");
      setFRecv("0");
      setFRate("");
      setFNotes("");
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
      await mobileApi.createSale({
        shopId: sShopId,
        chainType: sType,
        chainCount: parseInt(sCount),
        length: sLen,
        pricePerChain: parseFloat(sPrice),
        saleDate: sDate,
      });
      setShowForm(false);
      setSShopId("");
      setSCount("");
      setSPrice("");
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
            : t("tabSales")
        }
        action={
          <PrimaryButton
            title={showForm ? t("cancel") : t("add")}
            onPress={() => {
              setError("");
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
            <SectionCard title={t("newPurchaseTitle")}>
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
            <SectionCard title={t("newLabourTxTitle")}>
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
            <SectionCard title={t("newFinishingTxTitle")}>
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
                  const r = getEntityRate(v, rateKey(fType, fLen));
                  setFRate(r != null ? String(r) : "");
                }}
              />
              <ChipSelector
                label={t("chainTypeLabel")}
                options={activeTypes.map((ct) => ({ label: ct.name, value: ct.code }))}
                value={fType}
                onChange={(val) => {
                  setFType(val);
                  const v = vendors.find((x) => x.id === fVendorId);
                  const r = getEntityRate(v, rateKey(val, fLen));
                  setFRate(r != null ? String(r) : "");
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
                    onSubmitEditing={() => fRateRef.current?.focus()}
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
                  const r = getEntityRate(v, rateKey(fType, len));
                  setFRate(r != null ? String(r) : "");
                }}
              />
              <View style={styles.twoCol}>
                <View style={{ flex: 1 }}>
                  <InputField
                    ref={fRateRef}
                    label={t("ratePerChainLabel")}
                    value={fRate}
                    onChangeText={setFRate}
                    keyboardType="decimal-pad"
                    placeholder={t("optional")}
                    returnKeyType="next"
                    blurOnSubmit={false}
                    onSubmitEditing={() => fDateRef.current?.focus()}
                  />
                </View>
                <View style={{ flex: 1 }}>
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
                </View>
              </View>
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
            <SectionCard title={t("newSaleTitle")}>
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
                </View>
              ))
            )}
          </SectionCard>
        </>
      )}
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
  txAmount: { fontSize: 14, fontWeight: "800", color: COLORS.navy },
});
