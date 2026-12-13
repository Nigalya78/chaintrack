import React, { useCallback, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { useLanguage } from "../context/LanguageContext";
import { mobileApi } from "../lib/api";
import { COLORS } from "../theme";
import { SessionsResponse } from "../types";
import { ConfirmDialog, ErrorBanner, PrimaryButton, SectionCard } from "./ui";

type Device = SessionsResponse["devices"][number];
type Target = Device | "all";

const when = (iso: string) =>
  new Date(iso).toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });

export function LoginSecurity({ onSignOut }: { onSignOut: () => Promise<void> }) {
  const { t } = useLanguage();
  const [data, setData] = useState<SessionsResponse>({ devices: [], activity: [] });
  const [target, setTarget] = useState<Target | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setData(await mobileApi.getSessions());
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load login activity");
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load])
  );

  async function confirm() {
    const picked = target;
    setTarget(null);
    if (!picked) return;
    if (picked !== "all" && picked.current) return onSignOut();
    try {
      if (picked === "all") {
        await mobileApi.logoutAll();
        return onSignOut();
      }
      await mobileApi.logoutDevice(picked.id);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to log out");
    }
  }

  // This phone can always log out, even if the list failed to load
  const devices: Device[] = data.devices.length
    ? data.devices
    : [{ id: "current", device: "", lastSeenAt: "", current: true }];

  return (
    <>
      <ErrorBanner message={error} />
      <SectionCard title={t("devicesTitle")} subtitle={t("devicesSub")}>
        {devices.map((d, i) => (
          <View key={d.id} style={[styles.row, i < devices.length - 1 && styles.border]}>
            <View style={styles.text}>
              <Text style={styles.name}>{d.device || t("thisDevice")}</Text>
              <Text style={styles.sub}>
                {d.current ? t("thisDevice") : `${t("lastActive")}: ${when(d.lastSeenAt)}`}
              </Text>
            </View>
            <PrimaryButton title={t("logOutBtn")} onPress={() => setTarget(d)} variant="outline" compact />
          </View>
        ))}
      </SectionCard>

      <SectionCard title={t("activityTitle")} subtitle={t("activitySub")}>
        {data.activity.length === 0 ? <Text style={styles.sub}>{t("noActivity")}</Text> : null}
        {data.activity.map((a, i) => (
          <View key={a.id} style={[styles.row, i < data.activity.length - 1 && styles.border]}>
            <View style={styles.text}>
              <Text style={styles.name}>{a.device}</Text>
              <Text style={styles.sub}>{when(a.createdAt)}</Text>
            </View>
            <Text style={[styles.result, { color: a.success ? COLORS.emerald : COLORS.red }]}>
              {a.success ? t("loginOk") : t("loginFail")}
            </Text>
          </View>
        ))}
      </SectionCard>

      <PrimaryButton title={t("logOutAllBtn")} onPress={() => setTarget("all")} variant="danger" icon="log-out-outline" />

      <ConfirmDialog
        open={target !== null}
        onClose={() => setTarget(null)}
        onConfirm={() => void confirm()}
        title={target === "all" ? t("logOutAllBtn") : t("logOutBtn")}
        message={target === "all" ? t("logOutAllMsg") : t("logOutDeviceMsg")}
        confirmLabel={t("logOutBtn")}
        confirmVariant="danger"
      />
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 10 },
  border: { borderBottomWidth: 1, borderBottomColor: COLORS.border },
  text: { flex: 1 },
  name: { fontSize: 14, fontWeight: "600", color: COLORS.text },
  sub: { fontSize: 12, color: COLORS.textMuted, marginTop: 2 },
  result: { fontSize: 12, fontWeight: "700" },
});
