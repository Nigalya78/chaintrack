import React, { useRef, useState } from "react";
import {
  Keyboard,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { Ionicons } from "@expo/vector-icons";
import { useLanguage } from "../context/LanguageContext";
import { mobileApi } from "../lib/api";
import { COLORS } from "../theme";
import {
  ErrorBanner,
  InputField,
  KeyboardScrollView,
  PasswordField,
  PrimaryButton,
  SectionCard,
  useKeyboardHeight,
} from "../components/ui";
import type { AuthStackParamList } from "../navigation/types";

type Props = NativeStackScreenProps<AuthStackParamList, "ForgotPassword">;

export function ForgotPasswordScreen({ navigation }: Props) {
  const { t } = useLanguage();
  const keyboardVisible = useKeyboardHeight() > 0;

  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [keepOtherDevices, setKeepOtherDevices] = useState(true);

  const newPassRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const confirmRef = useRef<React.ComponentRef<typeof TextInput>>(null);

  async function handleReset() {
    Keyboard.dismiss();
    setError("");
    if (!email.includes("@")) return setError(t("errValidEmail"));
    if (phone.replace(/\D/g, "").length < 10) return setError(t("phoneLabel") + " (10 digits)");
    if (newPassword.length < 8) return setError(t("errMin8Chars"));
    if (newPassword !== confirmPassword) return setError(t("errPasswordMismatch"));

    setLoading(true);
    try {
      await mobileApi.forgotPassword({
        email: email.trim().toLowerCase(),
        phone,
        newPassword,
        keepOtherDevices,
      });
      setSuccess(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("errResetFailed"));
    } finally {
      setLoading(false);
    }
  }

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardScrollView
        contentContainerStyle={[
          styles.container,
          !keyboardVisible && styles.containerCentered,
        ]}
      >
        <View style={styles.topHeader}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
            <Ionicons name="arrow-back" size={20} color={COLORS.navy} />
          </TouchableOpacity>
          <View style={styles.brandInline}>
            <Text style={styles.brandTitle}>
              Forge<Text style={{ color: COLORS.gold }}>OS</Text>
            </Text>
          </View>
          <View style={{ width: 36 }} />
        </View>

        <SectionCard title={t("resetPasswordTitle")} subtitle={t("resetPasswordSub")}>
          {success ? (
            <View style={{ gap: 12, alignItems: "center", paddingVertical: 8 }}>
              <Ionicons name="checkmark-circle" size={44} color={COLORS.emerald} />
              <Text style={{ fontSize: 16, fontWeight: "700", color: COLORS.emerald }}>
                {t("passwordUpdatedTitle")}
              </Text>
              <Text style={{ fontSize: 13, color: COLORS.textMuted, textAlign: "center" }}>
                {t("passwordUpdatedSub")}
              </Text>
              <View style={{ width: "100%" }}>
                <PrimaryButton title={t("goToSignInBtn")} onPress={() => navigation.navigate("Login")} />
              </View>
            </View>
          ) : (
            <>
              <ErrorBanner message={error} />
              <InputField
                label={t("emailLabel")}
                value={email}
                onChangeText={setEmail}
                placeholder="your@email.com"
                keyboardType="email-address"
                autoCapitalize="none"
                leftIcon="mail-outline"
                returnKeyType="next"
                blurOnSubmit={false}
                onSubmitEditing={() => newPassRef.current?.focus()}
                required
              />
              <InputField
                label={t("phoneLabel")}
                value={phone}
                onChangeText={setPhone}
                placeholder="Registered phone number"
                keyboardType="phone-pad"
                leftIcon="call-outline"
                returnKeyType="next"
                blurOnSubmit={false}
                onSubmitEditing={() => newPassRef.current?.focus()}
                required
              />
              <PasswordField
                ref={newPassRef}
                label={t("newPasswordLabel")}
                value={newPassword}
                onChangeText={setNewPassword}
                placeholder={t("min8CharsPlaceholder")}
                leftIcon="lock-closed-outline"
                returnKeyType="next"
                blurOnSubmit={false}
                onSubmitEditing={() => confirmRef.current?.focus()}
                required
              />
              <PasswordField
                ref={confirmRef}
                label={t("confirmPasswordLabel")}
                value={confirmPassword}
                onChangeText={setConfirmPassword}
                placeholder={t("repeatPasswordPlaceholder")}
                leftIcon="shield-checkmark-outline"
                returnKeyType="done"
                onSubmitEditing={() => void handleReset()}
                required
              />
              <TouchableOpacity
                onPress={() => setKeepOtherDevices((v) => !v)}
                style={styles.checkRow}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: keepOtherDevices }}
              >
                <Ionicons name={keepOtherDevices ? "checkbox" : "square-outline"} size={22} color={COLORS.navy} />
                <Text style={styles.checkText}>{t("keepSignedInLabel")}</Text>
              </TouchableOpacity>
              <PrimaryButton title={t("updatePasswordBtn")} onPress={() => void handleReset()} loading={loading} />
            </>
          )}
        </SectionCard>

        <View style={styles.footerRow}>
          <Text style={styles.footerText}>{t("rememberPasswordText")}</Text>
          <TouchableOpacity onPress={() => navigation.navigate("Login")}>
            <Text style={styles.footerLink}>{t("signInLink")}</Text>
          </TouchableOpacity>
        </View>
      </KeyboardScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  container: {
    flexGrow: 1,
    paddingHorizontal: 18,
    paddingTop: 14,
    gap: 16,
  },
  containerCentered: {
    justifyContent: "center",
  },
  topHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: "center",
    justifyContent: "center",
  },
  brandInline: {
    flexDirection: "row",
    alignItems: "center",
  },
  brandTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: COLORS.navy,
  },
  checkRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 12,
  },
  checkText: {
    flex: 1,
    fontSize: 14,
    color: COLORS.text,
  },
  footerRow: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
  },
  footerText: {
    fontSize: 14,
    color: COLORS.textMuted,
  },
  footerLink: {
    fontSize: 14,
    fontWeight: "700",
    color: COLORS.navy,
  },
});
