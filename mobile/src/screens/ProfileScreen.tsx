import React, { useCallback, useRef, useState } from "react";
import { ActivityIndicator, Image, Keyboard, StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import * as ImagePicker from "expo-image-picker";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { mobileApi } from "../lib/api";
import { COLORS } from "../theme";
import { ProfileResponse } from "../types";
import {
  AppDialog,
  ConfirmDialog,
  ErrorBanner,
  InputField,
  LanguageToggle,
  PrimaryButton,
  ScreenContainer,
  SectionCard,
} from "../components/ui";

export function ProfileScreen() {
  const { signOut, setBusinessName } = useAuth();
  const { t } = useLanguage();
  const navigation = useNavigation<any>();
  const [profile, setProfile] = useState<ProfileResponse | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editError, setEditError] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [ownerName, setOwnerName] = useState("");
  const [phone, setPhone] = useState("");
  const [logo, setLogo] = useState("");
  const [address, setAddress] = useState("");
  const [fieldErrors, setFieldErrors] = useState<{ name?: string; ownerName?: string }>({});

  const ownerRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const phoneRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const addressRef = useRef<React.ComponentRef<typeof TextInput>>(null);

  const [showSignOutConfirm, setShowSignOutConfirm] = useState(false);

  const syncFormFromProfile = useCallback((p: ProfileResponse | null) => {
    if (!p?.business) return;
    setName(p.business.name);
    setOwnerName(p.business.ownerName);
    setPhone(p.business.phone || "");
    setLogo(p.business.logo || "");
    setAddress(p.business.address || "");
  }, []);

  const load = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      setError(null);
      try {
        const p = await mobileApi.getProfile();
        setProfile(p);
        syncFormFromProfile(p);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Failed to load profile");
      } finally {
        setRefreshing(false);
      }
    },
    [syncFormFromProfile]
  );

  useFocusEffect(
    useCallback(() => {
      void load(false);
    }, [load])
  );

  function openEditDialog() {
    syncFormFromProfile(profile);
    setFieldErrors({});
    setEditError(null);
    setEditing(true);
  }

  function closeEditDialog() {
    if (saving || uploading) return;
    Keyboard.dismiss();
    syncFormFromProfile(profile);
    setFieldErrors({});
    setEditError(null);
    setEditing(false);
  }

  async function pickLogo() {
    setEditError(null);
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      setEditError(t("errPhotoPermission"));
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.7,
    });

    if (result.canceled || !result.assets?.[0]) return;
    const asset = result.assets[0];
    setUploading(true);
    try {
      const res = await mobileApi.uploadImage(asset.uri, asset.mimeType || "image/jpeg");
      setLogo(res.url);
    } catch (e) {
      setEditError(e instanceof Error ? e.message : "Failed to upload image");
    } finally {
      setUploading(false);
    }
  }

  async function saveProfile() {
    Keyboard.dismiss();
    const errs: { name?: string; ownerName?: string } = {};
    if (!name.trim()) errs.name = t("errMin2Chars");
    if (!ownerName.trim()) errs.ownerName = t("errMin2Chars");
    setFieldErrors(errs);
    if (Object.keys(errs).length > 0) {
      setEditError(t("errBusinessOwnerReq"));
      return;
    }
    setSaving(true);
    setEditError(null);
    try {
      await mobileApi.updateProfile({
        business: {
          name: name.trim(),
          ownerName: ownerName.trim(),
          phone: phone.trim(),
          logo: logo.trim(),
          address: address.trim(),
        },
      });
      setBusinessName(name.trim());
      await load(false);
      setEditing(false);
    } catch (e) {
      setEditError(e instanceof Error ? e.message : "Failed to update business");
    } finally {
      setSaving(false);
    }
  }

  const business = profile?.business;
  const businessInitial = (business?.name || profile?.email || "B")
    .trim()
    .charAt(0)
    .toUpperCase();

  return (
    <ScreenContainer refreshing={refreshing} onRefresh={() => void load(true)}>
      {/* Without this the fields look empty while the first request is still on its way. */}
      {!profile && !error ? <ActivityIndicator color={COLORS.gold} style={{ marginVertical: 24 }} /> : null}
      <ErrorBanner message={error} />

      {/* Show setup pending box at the top ONLY when setup is pending */}
      {business && !business.setupCompleted && (
        <View style={styles.setupBanner}>
          <View style={styles.setupBannerTop}>
            <View style={styles.setupIconWrap}>
              <Ionicons name="alert-circle-outline" size={20} color={COLORS.gold} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.setupTitle}>{t("setupPendingBadge")}</Text>
              <Text style={styles.setupSub}>{t("setupPendingBannerSub")}</Text>
            </View>
          </View>
          <PrimaryButton
            title={t("completeSetupCta")}
            onPress={() => navigation.navigate("SetupWizard")}
            variant="gold"
            compact
            icon="arrow-forward-outline"
          />
        </View>
      )}

      {/* Business Details with nearby Edit button */}
      <SectionCard
        title={t("businessDetailsTitle")}
        subtitle={t("businessDetailsSub")}
        action={
          business ? (
            <PrimaryButton
              title={t("edit")}
              onPress={openEditDialog}
              variant="gold"
              compact
              icon="create-outline"
            />
          ) : undefined
        }
      >
        <View style={styles.bizSummaryRow}>
          {business?.logo ? (
            <Image source={{ uri: business.logo }} style={styles.bizAvatarImg} />
          ) : (
            <View style={styles.bizAvatarPlaceholder}>
              <Text style={styles.bizAvatarInitial}>{businessInitial}</Text>
            </View>
          )}
          <View style={{ flex: 1 }}>
            <Text style={styles.bizSummaryName} numberOfLines={1}>
              {business?.name || t("yourBusinessFallback")}
            </Text>
            <Text style={styles.bizSummaryOwner} numberOfLines={1}>
              {t("ownerPrefix")}: {business?.ownerName || "-"}
            </Text>
          </View>
        </View>

        <InfoRow
          icon="call-outline"
          label={t("phoneShortLabel")}
          value={business?.phone || t("notSet")}
        />
        <InfoRow
          icon="location-outline"
          label={t("addressLabel")}
          value={business?.address || t("notSet")}
        />
        <InfoRow
          icon="mail-outline"
          label={t("accountEmailLabel")}
          value={profile?.email || "-"}
          last
        />
      </SectionCard>

      {/* App Language Selection */}
      <SectionCard title={t("languageTitle")} subtitle={t("languageSubtitle")}>
        <LanguageToggle />
      </SectionCard>

      {/* Sign Out */}
      <PrimaryButton
        title={t("signOutBtn")}
        onPress={() => setShowSignOutConfirm(true)}
        variant="danger"
        icon="log-out-outline"
      />

      {/* Branded Edit Business Dialog */}
      <AppDialog
        open={editing}
        onClose={closeEditDialog}
        title={t("editBusinessTitle")}
        subtitle={t("editBusinessSub")}
        footer={
          <View style={styles.dialogActions}>
            <View style={styles.dialogBtn}>
              <PrimaryButton
                title={t("cancel")}
                onPress={closeEditDialog}
                variant="outline"
                compact
                disabled={saving || uploading}
              />
            </View>
            <View style={styles.dialogBtn}>
              <PrimaryButton
                title={t("saveChanges")}
                onPress={() => void saveProfile()}
                loading={saving}
                disabled={uploading}
                compact
                icon="checkmark-outline"
              />
            </View>
          </View>
        }
      >
        <ErrorBanner message={editError} />

        <View style={styles.editLogoRow}>
          {logo ? (
            <Image source={{ uri: logo }} style={styles.editLogoImg} />
          ) : (
            <View style={styles.editLogoPlaceholder}>
              <Text style={styles.bizAvatarInitial}>
                {(name || businessInitial).trim().charAt(0).toUpperCase() || "B"}
              </Text>
            </View>
          )}
          <View style={styles.editLogoActions}>
            <PrimaryButton
              title={uploading ? t("uploadingLabel") : t("uploadBusinessImgBtn")}
              onPress={() => void pickLogo()}
              variant="outline"
              compact
              loading={uploading}
              icon="image-outline"
            />
            {logo ? (
              <TouchableOpacity
                onPress={() => setLogo("")}
                style={styles.clearLogoBtn}
                activeOpacity={0.7}
              >
                <Text style={styles.clearLogoText}>{t("removeImageBtn")}</Text>
              </TouchableOpacity>
            ) : null}
          </View>
        </View>

        <InputField
          label={t("businessNameLabel")}
          required
          value={name}
          onChangeText={(v) => {
            setName(v);
            if (fieldErrors.name) setFieldErrors((p) => ({ ...p, name: undefined }));
          }}
          placeholder={t("businessNamePlaceholder")}
          leftIcon="business-outline"
          returnKeyType="next"
          blurOnSubmit={false}
          onSubmitEditing={() => ownerRef.current?.focus()}
          error={fieldErrors.name}
        />
        <InputField
          ref={ownerRef}
          label={t("ownerNameLabel")}
          required
          value={ownerName}
          onChangeText={(v) => {
            setOwnerName(v);
            if (fieldErrors.ownerName) setFieldErrors((p) => ({ ...p, ownerName: undefined }));
          }}
          placeholder={t("ownerNamePlaceholder")}
          leftIcon="person-outline"
          returnKeyType="next"
          blurOnSubmit={false}
          onSubmitEditing={() => phoneRef.current?.focus()}
          error={fieldErrors.ownerName}
        />
        <InputField
          ref={phoneRef}
          label={t("phoneShortLabel")}
          value={phone}
          onChangeText={setPhone}
          keyboardType="phone-pad"
          placeholder={t("phoneShortLabel")}
          leftIcon="call-outline"
          returnKeyType="next"
          blurOnSubmit={false}
          onSubmitEditing={() => addressRef.current?.focus()}
        />
        <InputField
          ref={addressRef}
          label={t("addressLabel")}
          value={address}
          onChangeText={setAddress}
          multiline
          placeholder={t("shopOfficePlaceholder")}
          leftIcon="location-outline"
        />
      </AppDialog>

      <ConfirmDialog
        open={showSignOutConfirm}
        onClose={() => setShowSignOutConfirm(false)}
        onConfirm={() => {
          setShowSignOutConfirm(false);
          void signOut();
        }}
        title={t("signOutBtn")}
        message={t("signOutConfirmMsg")}
        confirmLabel={t("signOutBtn")}
        confirmVariant="danger"
      />
    </ScreenContainer>
  );
}

function InfoRow({
  icon,
  label,
  value,
  last = false,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  value: string;
  last?: boolean;
}) {
  return (
    <View style={[styles.infoRow, !last && styles.infoRowBorder]}>
      <View style={styles.infoIconWrap}>
        <Ionicons name={icon} size={16} color={COLORS.navy} />
      </View>
      <View style={styles.infoTextWrap}>
        <Text style={styles.infoLabel}>{label}</Text>
        <Text style={styles.infoValue}>{value}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  setupBanner: {
    backgroundColor: COLORS.goldSoft,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.goldBorder,
    gap: 12,
  },
  setupBannerTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  setupIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.goldBorder,
    alignItems: "center",
    justifyContent: "center",
  },
  setupTitle: {
    fontSize: 15,
    fontWeight: "800",
    color: COLORS.navy,
  },
  setupSub: {
    fontSize: 12.5,
    color: COLORS.textMuted,
    marginTop: 2,
  },
  bizSummaryRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingBottom: 14,
    marginBottom: 4,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  bizAvatarImg: {
    width: 52,
    height: 52,
    borderRadius: 12,
    backgroundColor: COLORS.surface,
    borderWidth: 1.5,
    borderColor: COLORS.gold,
  },
  bizAvatarPlaceholder: {
    width: 52,
    height: 52,
    borderRadius: 12,
    backgroundColor: COLORS.navy,
    alignItems: "center",
    justifyContent: "center",
  },
  bizAvatarInitial: {
    fontSize: 22,
    fontWeight: "800",
    color: COLORS.gold,
  },
  bizSummaryName: {
    fontSize: 17,
    fontWeight: "800",
    color: COLORS.navy,
  },
  bizSummaryOwner: {
    fontSize: 13,
    fontWeight: "600",
    color: COLORS.textMuted,
    marginTop: 2,
  },
  infoRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    paddingVertical: 10,
  },
  infoRowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  infoIconWrap: {
    width: 32,
    height: 32,
    borderRadius: 9,
    backgroundColor: COLORS.mutedBg,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 1,
  },
  infoTextWrap: {
    flex: 1,
  },
  infoLabel: {
    fontSize: 11,
    fontWeight: "600",
    color: COLORS.textMuted,
    textTransform: "uppercase",
    letterSpacing: 0.4,
  },
  infoValue: {
    fontSize: 14,
    fontWeight: "600",
    color: COLORS.text,
    marginTop: 2,
    lineHeight: 20,
  },
  editLogoRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 14,
    padding: 10,
    borderRadius: 12,
    backgroundColor: COLORS.mutedBg,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  editLogoImg: {
    width: 50,
    height: 50,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: COLORS.gold,
  },
  editLogoPlaceholder: {
    width: 50,
    height: 50,
    borderRadius: 12,
    backgroundColor: COLORS.navy,
    alignItems: "center",
    justifyContent: "center",
  },
  editLogoActions: {
    flex: 1,
    gap: 6,
  },
  clearLogoBtn: {
    alignSelf: "flex-start",
    paddingVertical: 2,
  },
  clearLogoText: {
    fontSize: 12,
    fontWeight: "600",
    color: COLORS.red,
  },
  dialogActions: {
    flexDirection: "row",
    gap: 10,
  },
  dialogBtn: {
    flex: 1,
  },
});
