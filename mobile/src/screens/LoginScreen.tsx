import React, { useEffect, useRef, useState } from "react";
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
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { getApiBaseUrl, mobileApi, setApiBaseUrl } from "../lib/api";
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

type Props = NativeStackScreenProps<AuthStackParamList, "Login">;

const HAS_BAKED_API_URL = Boolean(process.env.EXPO_PUBLIC_API_URL?.trim());

export function LoginScreen({ navigation }: Props) {
  const { setSession } = useAuth();
  const { t } = useLanguage();
  const keyboardVisible = useKeyboardHeight() > 0;

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({});
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const [showServer, setShowServer] = useState(false);
  const [serverUrl, setServerUrl] = useState("");
  const [serverSaved, setServerSaved] = useState(false);

  const passwordRef = useRef<React.ComponentRef<typeof TextInput>>(null);

  useEffect(() => {
    void getApiBaseUrl().then(setServerUrl);
  }, []);

  async function handleLogin() {
    Keyboard.dismiss();
    setError("");
    const nextErrors: { email?: string; password?: string } = {};
    if (!email.trim() || !email.includes("@")) nextErrors.email = t("errValidEmail");
    if (!password) nextErrors.password = t("errPasswordRequired");
    setFieldErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setLoading(true);
    try {
      const res = await mobileApi.login({ email: email.trim().toLowerCase(), password });
      await setSession(res.token, {
        businessName: res.business?.name || "ChainTrack",
        needsSetup: false,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : t("errInvalidCreds"));
    } finally {
      setLoading(false);
    }
  }

  async function handleSaveServer() {
    const updated = await setApiBaseUrl(serverUrl);
    setServerUrl(updated);
    setServerSaved(true);
    setTimeout(() => setServerSaved(false), 2000);
  }

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardScrollView
        contentContainerStyle={[
          styles.container,
          !keyboardVisible && styles.containerCentered,
        ]}
      >
        <View style={styles.langRow}>
          <LanguageToggle compact />
        </View>

        <View style={[styles.brandWrap, keyboardVisible && styles.brandWrapCompact]}>
          <Text style={[styles.brandTitle, keyboardVisible && { fontSize: 18 }]}>
            Chain<Text style={{ color: COLORS.gold }}>Track</Text>
          </Text>
          {!keyboardVisible && (
            <Text style={styles.brandSubtitle}>{t("brandSubtitle")}</Text>
          )}
        </View>

        <SectionCard title={t("signInTitle")} subtitle={t("signInSubtitle")}>
          <ErrorBanner message={error} />
          <InputField
            label={t("emailLabel")}
            value={email}
            onChangeText={(v) => {
              setEmail(v);
              if (fieldErrors.email) setFieldErrors((p) => ({ ...p, email: undefined }));
            }}
            placeholder="you@example.com"
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            leftIcon="mail-outline"
            returnKeyType="next"
            blurOnSubmit={false}
            onSubmitEditing={() => passwordRef.current?.focus()}
            error={fieldErrors.email}
            required
          />
          <PasswordField
            ref={passwordRef}
            label={t("passwordLabel")}
            value={password}
            onChangeText={(v) => {
              setPassword(v);
              if (fieldErrors.password) setFieldErrors((p) => ({ ...p, password: undefined }));
            }}
            leftIcon="lock-closed-outline"
            returnKeyType="done"
            onSubmitEditing={() => void handleLogin()}
            error={fieldErrors.password}
            required
          />
          <TouchableOpacity
            onPress={() => navigation.navigate("ForgotPassword")}
            style={styles.forgotLink}
          >
            <Text style={styles.goldLinkText}>{t("forgotPasswordLink")}</Text>
          </TouchableOpacity>
          <PrimaryButton title={t("signInBtn")} onPress={() => void handleLogin()} loading={loading} />
        </SectionCard>

        <View style={styles.footerRow}>
          <Text style={styles.footerText}>{t("noAccountText")}</Text>
          <TouchableOpacity onPress={() => navigation.navigate("Register")}>
            <Text style={styles.footerLink}>{t("createOneLink")}</Text>
          </TouchableOpacity>
        </View>

        {!HAS_BAKED_API_URL && (
          <>
            <TouchableOpacity onPress={() => setShowServer((p) => !p)} style={styles.serverToggle}>
              <Text style={styles.serverToggleText}>
                {showServer ? t("hideServerSettings") : `${t("serverLabel")}: ${serverUrl || "auto"}`}
              </Text>
            </TouchableOpacity>

            {showServer && (
              <SectionCard title={t("backendServerTitle")} subtitle={t("backendServerSub")}>
                <InputField
                  label={t("apiBaseUrlLabel")}
                  value={serverUrl}
                  onChangeText={setServerUrl}
                  placeholder="http://192.168.1.5:3000"
                  autoCapitalize="none"
                  keyboardType="url"
                  leftIcon="server-outline"
                />
                <PrimaryButton
                  title={serverSaved ? t("savedLabel") : t("saveServerUrlBtn")}
                  onPress={handleSaveServer}
                  variant="outline"
                  compact
                />
              </SectionCard>
            )}
          </>
        )}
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
    paddingTop: 18,
    gap: 16,
  },
  containerCentered: {
    justifyContent: "center",
  },
  langRow: {
    alignItems: "flex-end",
  },
  brandWrap: {
    alignItems: "center",
    marginBottom: 2,
  },
  brandWrapCompact: {
    alignItems: "center",
    marginBottom: 0,
  },
  brandTitle: {
    fontSize: 26,
    fontWeight: "800",
    color: COLORS.navy,
  },
  brandSubtitle: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginTop: 2,
  },
  forgotLink: {
    alignSelf: "flex-end",
    marginBottom: 16,
    marginTop: -6,
  },
  goldLinkText: {
    color: COLORS.gold,
    fontSize: 12.5,
    fontWeight: "700",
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
  serverToggle: {
    alignItems: "center",
    paddingVertical: 4,
  },
  serverToggleText: {
    fontSize: 11,
    color: COLORS.textLight,
  },
});
