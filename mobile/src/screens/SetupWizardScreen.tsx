import React, { useRef, useState } from "react";
import { Keyboard, StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { mobileApi } from "../lib/api";
import { COLORS } from "../theme";
import {
  ErrorBanner,
  InfoBanner,
  InputField,
  KeyboardScrollView,
  LanguageToggle,
  PrimaryButton,
  SectionCard,
} from "../components/ui";

type SetupLabourer = {
  name: string;
  phone: string;
  rateOt: string;
  rateMedium: string;
  otChains: string;
  mediumChains: string;
};

type SetupVendor = {
  name: string;
  phone: string;
  area: string;
  rateOt: string;
  rateMedium: string;
  otChains: string;
  mediumChains: string;
};

export function SetupWizardScreen({
  onDone,
}: {
  onDone?: () => void;
}) {
  const { markSetupCompleted } = useAuth();
  const { t } = useLanguage();
  const steps = [t("stepBusiness"), t("stepInventory"), t("stepLabourers"), t("stepVendors"), t("stepReview")];
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [logo, setLogo] = useState("");
  const [address, setAddress] = useState("");

  const [kanniOtKg, setKanniOtKg] = useState("0");
  const [kanniMediumKg, setKanniMediumKg] = useState("0");
  const [otChains, setOtChains] = useState("0");
  const [mediumChains, setMediumChains] = useState("0");
  const [finishingOtChains, setFinishingOtChains] = useState("0");
  const [finishingMediumChains, setFinishingMediumChains] = useState("0");

  const [labourers, setLabourers] = useState<SetupLabourer[]>([]);
  const [newL, setNewL] = useState<SetupLabourer>({
    name: "",
    phone: "",
    rateOt: "",
    rateMedium: "",
    otChains: "0",
    mediumChains: "0",
  });

  const [vendors, setVendors] = useState<SetupVendor[]>([]);
  const [newV, setNewV] = useState<SetupVendor>({
    name: "",
    phone: "",
    area: "",
    rateOt: "",
    rateMedium: "",
    otChains: "0",
    mediumChains: "0",
  });

  const lPhoneRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const lRateOtRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const lRateMedRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const lPendOtRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const lPendMedRef = useRef<React.ComponentRef<typeof TextInput>>(null);

  const vPhoneRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const vAreaRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const vRateOtRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const vRateMedRef = useRef<React.ComponentRef<typeof TextInput>>(null);

  function addLabourer() {
    Keyboard.dismiss();
    if (!newL.name.trim()) return;
    setLabourers((p) => [...p, { ...newL, name: newL.name.trim() }]);
    setNewL({ name: "", phone: "", rateOt: "", rateMedium: "", otChains: "0", mediumChains: "0" });
  }

  function addVendor() {
    Keyboard.dismiss();
    if (!newV.name.trim()) return;
    setVendors((p) => [...p, { ...newV, name: newV.name.trim() }]);
    setNewV({ name: "", phone: "", area: "", rateOt: "", rateMedium: "", otChains: "0", mediumChains: "0" });
  }

  async function handleComplete() {
    Keyboard.dismiss();
    setError("");
    setLoading(true);
    try {
      await mobileApi.completeSetup({
        complete: true,
        businessDetails: { logo: logo.trim() || undefined, address: address.trim() || undefined },
        openingInventory: {
          kanniOtKg: parseFloat(kanniOtKg) || 0,
          kanniMediumKg: parseFloat(kanniMediumKg) || 0,
          otChains: parseInt(otChains) || 0,
          mediumChains: parseInt(mediumChains) || 0,
          finishingOtChains: parseInt(finishingOtChains) || 0,
          finishingMediumChains: parseInt(finishingMediumChains) || 0,
        },
        labourers: labourers.map((l) => ({
          name: l.name,
          phone: l.phone,
          rateOt: parseFloat(l.rateOt) || 0,
          rateMedium: parseFloat(l.rateMedium) || 0,
          otChains: parseInt(l.otChains) || 0,
          mediumChains: parseInt(l.mediumChains) || 0,
        })),
        vendors: vendors.map((v) => ({
          name: v.name,
          phone: v.phone,
          area: v.area,
          rateOt: parseFloat(v.rateOt) || 0,
          rateMedium: parseFloat(v.rateMedium) || 0,
          otChains: parseInt(v.otChains) || 0,
          mediumChains: parseInt(v.mediumChains) || 0,
        })),
      });
      markSetupCompleted();
      onDone?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : t("errSetupFailed"));
    } finally {
      setLoading(false);
    }
  }

  async function handleSkip() {
    setError("");
    setLoading(true);
    try {
      await mobileApi.completeSetup({ complete: false });
      markSetupCompleted();
      onDone?.();
    } catch {
      markSetupCompleted();
      onDone?.();
    } finally {
      setLoading(false);
    }
  }

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardScrollView contentContainerStyle={styles.container}>
        <View style={{ alignItems: "flex-end" }}>
          <LanguageToggle compact />
        </View>
        <Text style={styles.heading}>{t("setupHeading")}</Text>
        <View style={styles.stepperRow}>
          {steps.map((label, idx) => {
            const s = idx + 1;
            const active = s === step;
            const done = s < step;
            return (
              <View key={label} style={styles.stepItem}>
                {idx > 0 && (
                  <View
                    style={[
                      styles.stepLine,
                      { backgroundColor: s <= step ? COLORS.gold : COLORS.border },
                    ]}
                  />
                )}
                <View style={[styles.stepCircle, (active || done) && styles.stepCircleActive]}>
                  {done ? (
                    <Ionicons name="checkmark" size={14} color="#fff" />
                  ) : (
                    <Text style={[styles.stepNum, (active || done) && { color: "#fff" }]}>{s}</Text>
                  )}
                </View>
                <Text
                  style={[styles.stepLabel, active && { color: COLORS.navy, fontWeight: "700" }]}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.75}
                >
                  {label}
                </Text>
              </View>
            );
          })}
        </View>

        <ErrorBanner message={error} />

        <SectionCard title={`${t("stepPrefix")} ${step}: ${steps[step - 1]}`}>
          {step === 1 && (
            <>
              <Text style={styles.helper}>{t("setupStep1Help")}</Text>
              <InputField
                label={t("logoUrlLabel")}
                value={logo}
                onChangeText={setLogo}
                placeholder="https://example.com/logo.png"
                autoCapitalize="none"
              />
              <InputField
                label={t("businessAddressLabel")}
                value={address}
                onChangeText={setAddress}
                placeholder={t("shopAddressPlaceholder")}
                multiline
              />
            </>
          )}

          {step === 2 && (
            <>
              <Text style={styles.helper}>{t("setupStep2Help")}</Text>
              <Text style={styles.groupTitle}>{t("kanniRawTitle")}</Text>
              <View style={styles.twoCol}>
                <View style={{ flex: 1 }}>
                  <InputField label={`OT ${t("kanniKgLabel")}`} value={kanniOtKg} onChangeText={setKanniOtKg} keyboardType="decimal-pad" />
                </View>
                <View style={{ flex: 1 }}>
                  <InputField label={`Medium ${t("kanniKgLabel")}`} value={kanniMediumKg} onChangeText={setKanniMediumKg} keyboardType="decimal-pad" />
                </View>
              </View>
              <Text style={styles.groupTitle}>{t("unfinishedChainsTitle")}</Text>
              <View style={styles.twoCol}>
                <View style={{ flex: 1 }}>
                  <InputField label={`OT ${t("chains")}`} value={otChains} onChangeText={setOtChains} keyboardType="number-pad" />
                </View>
                <View style={{ flex: 1 }}>
                  <InputField label={`Medium ${t("chains")}`} value={mediumChains} onChangeText={setMediumChains} keyboardType="number-pad" />
                </View>
              </View>
              <Text style={styles.groupTitle}>{t("finishedChainsTitle")}</Text>
              <View style={styles.twoCol}>
                <View style={{ flex: 1 }}>
                  <InputField label={`${t("finishedShort")} OT`} value={finishingOtChains} onChangeText={setFinishingOtChains} keyboardType="number-pad" />
                </View>
                <View style={{ flex: 1 }}>
                  <InputField label={`${t("finishedShort")} Medium`} value={finishingMediumChains} onChangeText={setFinishingMediumChains} keyboardType="number-pad" />
                </View>
              </View>
            </>
          )}

          {step === 3 && (
            <>
              <Text style={styles.helper}>{t("setupStep3Help")}</Text>
              <InputField
                label={t("fullNameLabel")}
                value={newL.name}
                onChangeText={(v) => setNewL((p) => ({ ...p, name: v }))}
                placeholder={t("labourerNamePlaceholder")}
                returnKeyType="next"
                blurOnSubmit={false}
                onSubmitEditing={() => lPhoneRef.current?.focus()}
              />
              <InputField
                ref={lPhoneRef}
                label={t("phoneShortLabel")}
                value={newL.phone}
                onChangeText={(v) => setNewL((p) => ({ ...p, phone: v }))}
                placeholder={t("optional")}
                keyboardType="phone-pad"
                returnKeyType="next"
                blurOnSubmit={false}
                onSubmitEditing={() => lRateOtRef.current?.focus()}
              />
              <View style={styles.twoCol}>
                <View style={{ flex: 1 }}>
                  <InputField
                    ref={lRateOtRef}
                    label={`OT ${t("rateSuffix")}`}
                    value={newL.rateOt}
                    onChangeText={(v) => setNewL((p) => ({ ...p, rateOt: v }))}
                    keyboardType="decimal-pad"
                    returnKeyType="next"
                    blurOnSubmit={false}
                    onSubmitEditing={() => lRateMedRef.current?.focus()}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <InputField
                    ref={lRateMedRef}
                    label={`Medium ${t("rateSuffix")}`}
                    value={newL.rateMedium}
                    onChangeText={(v) => setNewL((p) => ({ ...p, rateMedium: v }))}
                    keyboardType="decimal-pad"
                    returnKeyType="next"
                    blurOnSubmit={false}
                    onSubmitEditing={() => lPendOtRef.current?.focus()}
                  />
                </View>
              </View>
              <View style={styles.twoCol}>
                <View style={{ flex: 1 }}>
                  <InputField
                    ref={lPendOtRef}
                    label="OT Pending"
                    value={newL.otChains}
                    onChangeText={(v) => setNewL((p) => ({ ...p, otChains: v }))}
                    keyboardType="number-pad"
                    returnKeyType="next"
                    blurOnSubmit={false}
                    onSubmitEditing={() => lPendMedRef.current?.focus()}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <InputField
                    ref={lPendMedRef}
                    label="Medium Pending"
                    value={newL.mediumChains}
                    onChangeText={(v) => setNewL((p) => ({ ...p, mediumChains: v }))}
                    keyboardType="number-pad"
                    returnKeyType="done"
                    onSubmitEditing={addLabourer}
                  />
                </View>
              </View>
              <PrimaryButton title={t("addLabourerBtn")} onPress={addLabourer} variant="outline" compact icon="add" />
              {labourers.map((l, idx) => (
                <View key={`${l.name}-${idx}`} style={styles.listItem}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.listItemTitle}>{l.name}</Text>
                    <Text style={styles.listItemSub}>OT ₹{l.rateOt || 0} · Med ₹{l.rateMedium || 0}</Text>
                  </View>
                  <TouchableOpacity onPress={() => setLabourers((p) => p.filter((_, i) => i !== idx))}>
                    <Ionicons name="trash-outline" size={18} color={COLORS.red} />
                  </TouchableOpacity>
                </View>
              ))}
            </>
          )}

          {step === 4 && (
            <>
              <Text style={styles.helper}>{t("setupStep4Help")}</Text>
              <InputField
                label={t("fullNameLabel")}
                value={newV.name}
                onChangeText={(v) => setNewV((p) => ({ ...p, name: v }))}
                placeholder={t("vendorNamePlaceholder")}
                returnKeyType="next"
                blurOnSubmit={false}
                onSubmitEditing={() => vPhoneRef.current?.focus()}
              />
              <View style={styles.twoCol}>
                <View style={{ flex: 1 }}>
                  <InputField
                    ref={vPhoneRef}
                    label={t("phoneShortLabel")}
                    value={newV.phone}
                    onChangeText={(v) => setNewV((p) => ({ ...p, phone: v }))}
                    keyboardType="phone-pad"
                    returnKeyType="next"
                    blurOnSubmit={false}
                    onSubmitEditing={() => vAreaRef.current?.focus()}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <InputField
                    ref={vAreaRef}
                    label={t("areaLabel")}
                    value={newV.area}
                    onChangeText={(v) => setNewV((p) => ({ ...p, area: v }))}
                    returnKeyType="next"
                    blurOnSubmit={false}
                    onSubmitEditing={() => vRateOtRef.current?.focus()}
                  />
                </View>
              </View>
              <View style={styles.twoCol}>
                <View style={{ flex: 1 }}>
                  <InputField
                    ref={vRateOtRef}
                    label={`OT ${t("rateSuffix")}`}
                    value={newV.rateOt}
                    onChangeText={(v) => setNewV((p) => ({ ...p, rateOt: v }))}
                    keyboardType="decimal-pad"
                    returnKeyType="next"
                    blurOnSubmit={false}
                    onSubmitEditing={() => vRateMedRef.current?.focus()}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <InputField
                    ref={vRateMedRef}
                    label={`Medium ${t("rateSuffix")}`}
                    value={newV.rateMedium}
                    onChangeText={(v) => setNewV((p) => ({ ...p, rateMedium: v }))}
                    keyboardType="decimal-pad"
                    returnKeyType="done"
                    onSubmitEditing={addVendor}
                  />
                </View>
              </View>
              <PrimaryButton title={t("addVendorBtn")} onPress={addVendor} variant="outline" compact icon="add" />
              {vendors.map((v, idx) => (
                <View key={`${v.name}-${idx}`} style={styles.listItem}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.listItemTitle}>{v.name}</Text>
                    <Text style={styles.listItemSub}>OT ₹{v.rateOt || 0} · Med ₹{v.rateMedium || 0}</Text>
                  </View>
                  <TouchableOpacity onPress={() => setVendors((p) => p.filter((_, i) => i !== idx))}>
                    <Ionicons name="trash-outline" size={18} color={COLORS.red} />
                  </TouchableOpacity>
                </View>
              ))}
            </>
          )}

          {step === 5 && (
            <>
              <InfoBanner text={t("setupReviewBanner")} />
              <View style={styles.reviewBox}>
                <ReviewRow label={t("addressLabel")} value={address || t("notSet")} />
                <ReviewRow label={`OT ${t("bucketKanni")}`} value={`${kanniOtKg || 0} ${t("kg")}`} />
                <ReviewRow label={`Medium ${t("bucketKanni")}`} value={`${kanniMediumKg || 0} ${t("kg")}`} />
                <ReviewRow label={t("unfinishedLabel")} value={`OT ${otChains || 0} · Med ${mediumChains || 0}`} />
                <ReviewRow label={t("finishedShort")} value={`OT ${finishingOtChains || 0} · Med ${finishingMediumChains || 0}`} />
                <ReviewRow label={t("navDirectory")} value={`${labourers.length} ${t("statLabourers")} · ${vendors.length} ${t("tabDirVendors")}`} last />
              </View>
            </>
          )}
        </SectionCard>

        <View style={styles.navRow}>
          <PrimaryButton
            title={t("backBtn")}
            onPress={() => {
              Keyboard.dismiss();
              setStep((s) => Math.max(1, s - 1));
            }}
            disabled={step === 1 || loading}
            variant="outline"
            compact
          />
          <View style={{ flexDirection: "row", gap: 8 }}>
            <PrimaryButton title={t("skipBtn")} onPress={handleSkip} disabled={loading} variant="ghost" compact />
            {step < 5 ? (
              <PrimaryButton
                title={t("nextBtn")}
                onPress={() => {
                  Keyboard.dismiss();
                  setStep((s) => Math.min(5, s + 1));
                }}
                compact
              />
            ) : (
              <PrimaryButton title={t("completeBtn")} onPress={handleComplete} loading={loading} compact />
            )}
          </View>
        </View>
      </KeyboardScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.background },
  container: { padding: 16, gap: 14, paddingBottom: 32 },
  heading: { fontSize: 22, fontWeight: "800", color: COLORS.navy, textAlign: "center" },
  stepperRow: { flexDirection: "row", justifyContent: "space-between", paddingHorizontal: 4 },
  stepItem: { alignItems: "center", flex: 1, position: "relative" },
  stepLine: {
    position: "absolute",
    top: 13,
    left: "-50%",
    width: "100%",
    height: 2,
    zIndex: 0,
  },
  stepCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: COLORS.mutedBg,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 1,
  },
  stepCircleActive: { backgroundColor: COLORS.gold },
  stepNum: { fontSize: 12, fontWeight: "700", color: COLORS.textMuted },
  stepLabel: { fontSize: 10, color: COLORS.textMuted, marginTop: 4 },
  helper: { fontSize: 13, color: COLORS.textMuted, marginBottom: 12 },
  groupTitle: { fontSize: 11, fontWeight: "700", color: COLORS.textMuted, textTransform: "uppercase", marginBottom: 6, marginTop: 4 },
  twoCol: { flexDirection: "row", gap: 10 },
  listItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    marginTop: 8,
  },
  listItemTitle: { fontSize: 14, fontWeight: "700", color: COLORS.navy },
  listItemSub: { fontSize: 12, color: COLORS.textMuted },
  reviewBox: {
    backgroundColor: COLORS.background,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: "hidden",
  },
  reviewItemRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    gap: 12,
  },
  reviewLabel: { fontSize: 13, color: COLORS.textMuted, fontWeight: "600" },
  reviewValue: { fontSize: 13, color: COLORS.navy, fontWeight: "700", flex: 1, textAlign: "right" },
  navRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
});

function ReviewRow({ label, value, last = false }: { label: string; value: string; last?: boolean }) {
  return (
    <View style={[styles.reviewItemRow, last && { borderBottomWidth: 0 }]}>
      <Text style={styles.reviewLabel}>{label}</Text>
      <Text style={styles.reviewValue}>{value}</Text>
    </View>
  );
}
