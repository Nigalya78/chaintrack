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
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { mobileApi } from "../lib/api";
import { COLORS } from "../theme";
import {
  ErrorBanner,
  InputField,
  KeyboardScrollView,
  LanguageToggle,
  PasswordField,
  PrimaryButton,
  SectionCard,
  useKeyboardHeight,
} from "../components/ui";
import type { AuthStackParamList } from "../navigation/types";

type Props = NativeStackScreenProps<AuthStackParamList, "Register">;

type FieldErrors = Partial<
  Record<"businessName" | "ownerName" | "email" | "phone" | "password" | "confirmPassword", string>
>;

export function RegisterScreen({ navigation }: Props) {
  const { setSession } = useAuth();
  const { t } = useLanguage();
  const keyboardVisible = useKeyboardHeight() > 0;

  const [businessName, setBusinessName] = useState("");
  const [ownerName, setOwnerName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const ownerRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const emailRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const phoneRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const passwordRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const confirmRef = useRef<React.ComponentRef<typeof TextInput>>(null);

  function clearFieldError(key: keyof FieldErrors) {
    if (fieldErrors[key]) {
      setFieldErrors((p) => ({ ...p, [key]: undefined }));
    }
  }

  async function handleRegister() {
    Keyboard.dismiss();
    setError("");

    const errs: FieldErrors = {};
    if (businessName.trim().length < 2) errs.businessName = t("errMin2Chars");
    if (ownerName.trim().length < 2) errs.ownerName = t("errMin2Chars");
    if (!email.trim() || !email.includes("@")) errs.email = t("errValidEmail");
    if (phone.trim().length < 10) errs.phone = t("errMin10Digits");
    if (password.length < 8) errs.password = t("errMin8Chars");
    if (confirmPassword !== password) errs.confirmPassword = t("errPasswordMismatch");

    setFieldErrors(errs);
    if (Object.keys(errs).length > 0) return;

    setLoading(true);
    try {
      const res = await mobileApi.register({
        businessName: businessName.trim(),
        ownerName: ownerName.trim(),
        email: email.trim().toLowerCase(),
        phone: phone.trim(),
        password,
        confirmPassword,
      });
      await setSession(res.token, {
        businessName: res.business?.name || businessName.trim(),
        needsSetup: true,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : t("errRegFailed"));
    } finally {
      setLoading(false);
    }
  }

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardScrollView contentContainerStyle={styles.container}>
        <View style={styles.topHeader}>
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            style={styles.backBtn}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Ionicons name="arrow-back" size={20} color={COLORS.navy} />
          </TouchableOpacity>
          <View style={styles.brandInline}>
            <Text style={styles.brandTitle}>
              Chain<Text style={{ color: COLORS.gold }}>Track</Text>
            </Text>
          </View>
          <LanguageToggle compact />
        </View>

        {!keyboardVisible && (
          <View style={styles.introWrap}>
            <Text style={styles.introTitle}>{t("createAccountTitle")}</Text>
            <Text style={styles.introSub}>{t("createAccountSub")}</Text>
          </View>
        )}

        <SectionCard title={t("regDetailsTitle")} subtitle={t("requiredNote")}>
          <ErrorBanner message={error} />

          <Text style={styles.sectionTag}>{t("businessInfoSection")}</Text>
          <InputField
            label={t("businessNameLabel")}
            value={businessName}
            onChangeText={(v) => {
              setBusinessName(v);
              clearFieldError("businessName");
            }}
            placeholder={t("businessNamePlaceholder")}
            autoComplete="organization"
            leftIcon="business-outline"
            returnKeyType="next"
            blurOnSubmit={false}
            onSubmitEditing={() => ownerRef.current?.focus()}
            error={fieldErrors.businessName}
            required
          />
          <InputField
            ref={ownerRef}
            label={t("ownerNameLabel")}
            value={ownerName}
            onChangeText={(v) => {
              setOwnerName(v);
              clearFieldError("ownerName");
            }}
            placeholder={t("ownerNamePlaceholder")}
            autoComplete="name"
            leftIcon="person-outline"
            returnKeyType="next"
            blurOnSubmit={false}
            onSubmitEditing={() => emailRef.current?.focus()}
            error={fieldErrors.ownerName}
            required
          />

          <View style={styles.divider} />
          <Text style={styles.sectionTag}>{t("contactLoginSection")}</Text>
          <InputField
            ref={emailRef}
            label={t("emailLabel")}
            value={email}
            onChangeText={(v) => {
              setEmail(v);
              clearFieldError("email");
            }}
            placeholder="you@example.com"
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            leftIcon="mail-outline"
            returnKeyType="next"
            blurOnSubmit={false}
            onSubmitEditing={() => phoneRef.current?.focus()}
            error={fieldErrors.email}
            required
          />
          <InputField
            ref={phoneRef}
            label={t("phoneLabel")}
            value={phone}
            onChangeText={(v) => {
              setPhone(v);
              clearFieldError("phone");
            }}
            placeholder="+91 98765 43210"
            keyboardType="phone-pad"
            autoComplete="tel"
            leftIcon="call-outline"
            returnKeyType="next"
            blurOnSubmit={false}
            onSubmitEditing={() => passwordRef.current?.focus()}
            error={fieldErrors.phone}
            required
          />

          <View style={styles.divider} />
          <Text style={styles.sectionTag}>{t("securitySection")}</Text>
          <PasswordField
            ref={passwordRef}
            label={t("passwordLabel")}
            value={password}
            onChangeText={(v) => {
              setPassword(v);
              clearFieldError("password");
            }}
            placeholder={t("min8CharsPlaceholder")}
            leftIcon="lock-closed-outline"
            returnKeyType="next"
            blurOnSubmit={false}
            onSubmitEditing={() => confirmRef.current?.focus()}
            error={fieldErrors.password}
            required
          />
          <PasswordField
            ref={confirmRef}
            label={t("confirmPasswordLabel")}
            value={confirmPassword}
            onChangeText={(v) => {
              setConfirmPassword(v);
              clearFieldError("confirmPassword");
            }}
            placeholder={t("reenterPasswordPlaceholder")}
            leftIcon="shield-checkmark-outline"
            returnKeyType="done"
            onSubmitEditing={() => void handleRegister()}
            error={fieldErrors.confirmPassword}
            required
          />

          <View style={{ marginTop: 4 }}>
            <PrimaryButton
              title={t("createAccountBtn")}
              onPress={() => void handleRegister()}
              loading={loading}
            />
          </View>
        </SectionCard>

        <View style={styles.footerRow}>
          <Text style={styles.footerText}>{t("alreadyAccountText")}</Text>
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
    paddingTop: 12,
    gap: 14,
  },
  topHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 4,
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
  introWrap: {
    paddingHorizontal: 2,
  },
  introTitle: {
    fontSize: 22,
    fontWeight: "800",
    color: COLORS.navy,
  },
  introSub: {
    fontSize: 13,
    color: COLORS.textMuted,
    marginTop: 3,
    lineHeight: 18,
  },
  sectionTag: {
    fontSize: 11,
    fontWeight: "800",
    color: COLORS.gold,
    textTransform: "uppercase",
    letterSpacing: 0.7,
    marginBottom: 10,
  },
  divider: {
    height: 1,
    backgroundColor: COLORS.border,
    marginTop: 2,
    marginBottom: 14,
  },
  footerRow: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: 4,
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
