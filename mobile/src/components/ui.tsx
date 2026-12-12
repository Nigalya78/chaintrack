import React, {
  createContext,
  forwardRef,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  ActivityIndicator,
  Dimensions,
  FlatList,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  useWindowDimensions,
  type KeyboardTypeOptions,
  type ReturnKeyTypeOptions,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { COLORS } from "../theme";
import { useLanguage } from "../context/LanguageContext";

export type KeyboardMetrics = {
  height: number;
  screenY: number;
};

export function useKeyboardMetrics(): KeyboardMetrics {
  const { height: winHeight } = useWindowDimensions();
  const [metrics, setMetrics] = useState<KeyboardMetrics>({
    height: 0,
    screenY: winHeight,
  });

  useEffect(() => {
    const showEvent = Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
    const hideEvent = Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";

    const showSub = Keyboard.addListener(showEvent, (e) => {
      const h = e.endCoordinates?.height ?? 0;
      const sy =
        typeof e.endCoordinates?.screenY === "number" && e.endCoordinates.screenY > 0
          ? e.endCoordinates.screenY
          : Dimensions.get("window").height - h;
      setMetrics({ height: h, screenY: sy });
    });
    const hideSub = Keyboard.addListener(hideEvent, () => {
      setMetrics({ height: 0, screenY: Dimensions.get("window").height });
    });

    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  return metrics;
}

export function useKeyboardHeight(): number {
  return useKeyboardMetrics().height;
}

type KeyboardScrollContextValue = {
  notifyInputFocused: (target: React.ComponentRef<typeof View> | null) => void;
};

const KeyboardScrollContext = createContext<KeyboardScrollContextValue | null>(null);

export function KeyboardScrollView({
  children,
  contentContainerStyle,
  refreshing,
  onRefresh,
  extraBottomPadding = 32,
  fill = true,
  addKeyboardPadding = true,
  style,
}: {
  children: React.ReactNode;
  contentContainerStyle?: StyleProp<ViewStyle>;
  refreshing?: boolean;
  onRefresh?: () => void;
  extraBottomPadding?: number;
  fill?: boolean;
  addKeyboardPadding?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const kb = useKeyboardMetrics();
  const { height: winHeight } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const containerRef = useRef<React.ComponentRef<typeof View>>(null);
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const scrollYRef = useRef(0);
  const focusedTargetRef = useRef<React.ComponentRef<typeof View> | null>(null);
  const kbRef = useRef<KeyboardMetrics>(kb);
  const [overlapPadding, setOverlapPadding] = useState(0);

  const measureAndAdjust = useCallback(
    (target: React.ComponentRef<typeof View> | null, curKb: KeyboardMetrics) => {
      if (!containerRef.current || curKb.height <= 0) {
        setOverlapPadding(0);
        return;
      }

      const kbTop = curKb.screenY > 0 ? curKb.screenY : winHeight - curKb.height;

      containerRef.current.measureInWindow((_cx, cy, _cw, ch) => {
        if (typeof cy !== "number" || typeof ch !== "number" || ch <= 0) return;
        const containerBottom = cy + ch;
        const overlap = Math.max(0, containerBottom - kbTop);
        if (addKeyboardPadding) {
          setOverlapPadding((prev) => (Math.abs(prev - overlap) > 2 ? overlap : prev));
        }

        if (!target || !scrollRef.current) return;
        target.measureInWindow((_tx, ty, _tw, th) => {
          if (typeof ty !== "number" || typeof th !== "number") return;
          const visibleTop = Math.max(cy, insets.top + 8);
          const visibleBottom = Math.min(containerBottom, kbTop) - 18;
          const inputBottom = ty + th;

          if (inputBottom > visibleBottom) {
            const delta = inputBottom - visibleBottom + 16;
            scrollRef.current?.scrollTo({
              y: Math.max(0, scrollYRef.current + delta),
              animated: true,
            });
          } else if (ty < visibleTop) {
            const delta = visibleTop - ty + 12;
            scrollRef.current?.scrollTo({
              y: Math.max(0, scrollYRef.current - delta),
              animated: true,
            });
          }
        });
      });
    },
    [addKeyboardPadding, insets.top, winHeight]
  );

  useEffect(() => {
    kbRef.current = kb;
    if (kb.height <= 0) {
      setOverlapPadding(0);
      return;
    }
    const t1 = setTimeout(() => measureAndAdjust(focusedTargetRef.current, kb), 60);
    const t2 = setTimeout(() => measureAndAdjust(focusedTargetRef.current, kb), 220);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [kb, measureAndAdjust]);

  const notifyInputFocused = useCallback(
    (target: React.ComponentRef<typeof View> | null) => {
      focusedTargetRef.current = target;
      if (kbRef.current.height > 0) {
        setTimeout(() => measureAndAdjust(target, kbRef.current), 60);
        setTimeout(() => measureAndAdjust(target, kbRef.current), 200);
      } else {
        setTimeout(() => {
          if (kbRef.current.height > 0) {
            measureAndAdjust(target, kbRef.current);
          }
        }, 280);
      }
    },
    [measureAndAdjust]
  );

  const bottomPad = addKeyboardPadding
    ? Math.max(extraBottomPadding + insets.bottom, overlapPadding + extraBottomPadding)
    : extraBottomPadding;

  const scrollNode = (
    <ScrollView
      ref={scrollRef}
      style={[!fill && { flexGrow: 0 }, style]}
      contentContainerStyle={[contentContainerStyle, { paddingBottom: bottomPad }]}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="interactive"
      showsVerticalScrollIndicator={false}
      scrollEventThrottle={16}
      onScroll={(e) => {
        scrollYRef.current = e.nativeEvent.contentOffset.y;
      }}
      refreshControl={
        onRefresh ? (
          <RefreshControl
            refreshing={Boolean(refreshing)}
            onRefresh={onRefresh}
            tintColor={COLORS.gold}
            colors={[COLORS.gold]}
          />
        ) : undefined
      }
    >
      {children}
    </ScrollView>
  );

  return (
    <KeyboardScrollContext.Provider value={{ notifyInputFocused }}>
      <View
        ref={containerRef}
        collapsable={false}
        style={fill ? { flex: 1 } : { flexShrink: 1 }}
        onLayout={() => {
          if (kbRef.current.height > 0) {
            setTimeout(() => measureAndAdjust(focusedTargetRef.current, kbRef.current), 40);
          }
        }}
      >
        {Platform.OS === "ios" && fill ? (
          <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
            {scrollNode}
          </KeyboardAvoidingView>
        ) : (
          scrollNode
        )}
      </View>
    </KeyboardScrollContext.Provider>
  );
}

export function ScreenContainer({
  children,
  refreshing,
  onRefresh,
  scrollable = true,
  contentStyle,
  loading = false,
}: {
  loading?: boolean;
  children: React.ReactNode;
  refreshing?: boolean;
  onRefresh?: () => void;
  scrollable?: boolean;
  contentStyle?: StyleProp<ViewStyle>;
}) {
  if (!scrollable) {
    return (
      <SafeAreaView style={styles.safeArea} edges={["left", "right"]}>
        <View style={styles.inner}>{children}</View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={["left", "right"]}>
      <KeyboardScrollView
        refreshing={refreshing}
        onRefresh={onRefresh}
        contentContainerStyle={[styles.scrollContent, contentStyle]}
      >
        <LoadingContext.Provider value={loading}>{children}</LoadingContext.Provider>
      </KeyboardScrollView>
    </SafeAreaView>
  );
}

export function SegmentedTabs<T extends string>({
  tabs,
  value,
  onChange,
}: {
  tabs: ReadonlyArray<{ key: T; label: string }>;
  value: T;
  onChange: (key: T) => void;
}) {
  // With many tabs (e.g. 5 in Tamil on a small phone) let the bar scroll sideways
  // instead of squeezing every label into an unreadable size.
  const scrollable = tabs.length > 4;
  const buttons = tabs.map((t) => {
    const active = value === t.key;
    return (
      <TouchableOpacity
        key={t.key}
        onPress={() => onChange(t.key)}
        style={[styles.segBtn, scrollable && { flex: 0, paddingHorizontal: 16, minWidth: 84 }, active && styles.segBtnActive]}
        activeOpacity={0.85}
      >
        <Text
          style={[styles.segText, active && styles.segTextActive]}
          numberOfLines={1}
          adjustsFontSizeToFit={!scrollable}
          minimumFontScale={0.76}
        >
          {t.label}
        </Text>
      </TouchableOpacity>
    );
  });

  if (scrollable) {
    return (
      <View style={styles.segmentWrap}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 4 }}>
          {buttons}
        </ScrollView>
      </View>
    );
  }
  return <View style={styles.segmentWrap}>{buttons}</View>;
}

export function PageTitleRow({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}) {
  return (
    <View style={styles.topRow}>
      <View style={{ flex: 1, paddingRight: 8 }}>
        <Text style={styles.pageTitle} numberOfLines={1}>
          {title}
        </Text>
        {subtitle ? (
          <Text style={styles.pageSubtitle} numberOfLines={1}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {action ? <View style={{ flexDirection: "row", gap: 8 }}>{action}</View> : null}
    </View>
  );
}

export function RowActions({
  onEdit,
  onDelete,
}: {
  onEdit?: () => void;
  onDelete?: () => void;
}) {
  return (
    <View style={styles.actions}>
      {onEdit && (
        <TouchableOpacity
          onPress={onEdit}
          style={[styles.iconBtn, { backgroundColor: COLORS.goldSoft }]}
          activeOpacity={0.75}
        >
          <Ionicons name="pencil-outline" size={16} color={COLORS.navy} />
        </TouchableOpacity>
      )}
      {onDelete && (
        <TouchableOpacity
          onPress={onDelete}
          style={[styles.iconBtn, { backgroundColor: COLORS.redSoft }]}
          activeOpacity={0.75}
        >
          <Ionicons name="trash-outline" size={16} color={COLORS.red} />
        </TouchableOpacity>
      )}
    </View>
  );
}

export function AppDialog({
  open,
  onClose,
  title,
  subtitle,
  footer,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  footer?: React.ReactNode;
  children: React.ReactNode;
}) {
  const insets = useSafeAreaInsets();
  const kb = useKeyboardMetrics();
  const { height: winHeight } = useWindowDimensions();
  const backdropRef = useRef<React.ComponentRef<typeof View>>(null);
  const [modalOverlap, setModalOverlap] = useState(0);
  const [maxCardHeight, setMaxCardHeight] = useState(Math.round(winHeight * 0.88));

  const recomputeModalBounds = useCallback(() => {
    if (!backdropRef.current) return;
    backdropRef.current.measureInWindow((_x, y, _w, h) => {
      if (typeof y !== "number" || typeof h !== "number" || h <= 0) return;
      const backdropBottom = y + h;
      const kbTop =
        kb.height > 0
          ? kb.screenY > 0
            ? kb.screenY
            : winHeight - kb.height
          : backdropBottom;
      const overlap = kb.height > 0 ? Math.max(0, backdropBottom - kbTop) : 0;
      const visibleBottom = kb.height > 0 ? Math.min(backdropBottom, kbTop) : backdropBottom;
      const visibleTop = Math.max(y, insets.top + 8);
      const nextMax =
        kb.height > 0
          ? Math.max(220, visibleBottom - visibleTop - 10)
          : Math.round(h * 0.88);
      setModalOverlap(overlap);
      setMaxCardHeight(nextMax);
    });
  }, [insets.top, kb.height, kb.screenY, winHeight]);

  useEffect(() => {
    if (!open) {
      setModalOverlap(0);
      setMaxCardHeight(Math.round(winHeight * 0.88));
      return;
    }
    const t = setTimeout(recomputeModalBounds, 40);
    return () => clearTimeout(t);
  }, [open, kb, recomputeModalBounds, winHeight]);

  return (
    <Modal visible={open} transparent animationType="slide" onRequestClose={onClose}>
      <View
        ref={backdropRef}
        collapsable={false}
        onLayout={recomputeModalBounds}
        style={[styles.modalBackdrop, { paddingBottom: modalOverlap }]}
      >
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <View style={[styles.modalCard, { maxHeight: maxCardHeight }]}>
          <View style={styles.modalHeader}>
            <View style={{ flex: 1, paddingRight: 10 }}>
              <Text style={styles.modalTitle} numberOfLines={1}>
                {title}
              </Text>
              {subtitle ? (
                <Text style={styles.modalSubtitle} numberOfLines={2}>
                  {subtitle}
                </Text>
              ) : null}
            </View>
            <TouchableOpacity onPress={onClose} style={styles.modalCloseBtn} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <Ionicons name="close" size={18} color="#FFFFFF" />
            </TouchableOpacity>
          </View>
          <View style={styles.dragHandleWrap}>
            <View style={styles.dragHandle} />
          </View>
          <KeyboardScrollView
            fill={false}
            addKeyboardPadding={false}
            contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 6 }}
            extraBottomPadding={footer ? 14 : Math.max(20, insets.bottom + 14)}
          >
            {children}
          </KeyboardScrollView>
          {footer ? (
            <View
              style={[
                styles.modalFooter,
                { paddingBottom: kb.height > 0 ? 12 : Math.max(14, insets.bottom + 8) },
              ]}
            >
              {footer}
            </View>
          ) : null}
        </View>
      </View>
    </Modal>
  );
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  description,
  message,
  confirmLabel,
  confirmVariant = "danger",
  loading = false,
  error,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  description?: string;
  message: string;
  confirmLabel?: string;
  confirmVariant?: "danger" | "gold" | "navy";
  loading?: boolean;
  error?: string;
}) {
  const { t } = useLanguage();
  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.centerBackdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <View style={styles.confirmCard}>
          <View style={styles.modalHeader}>
            <View style={{ flex: 1, paddingRight: 10 }}>
              <Text style={styles.modalTitle}>{title}</Text>
              {description ? <Text style={styles.modalSubtitle}>{description}</Text> : null}
            </View>
            <TouchableOpacity onPress={onClose} style={styles.modalCloseBtn}>
              <Ionicons name="close" size={18} color="#FFFFFF" />
            </TouchableOpacity>
          </View>
          <View style={styles.confirmBody}>
            <ErrorBanner message={error} />
            <Text style={styles.confirmMsg}>{message}</Text>
            <View style={styles.confirmActions}>
              <View style={{ flex: 1 }}>
                <PrimaryButton
                  title={t("cancel")}
                  onPress={onClose}
                  variant="outline"
                  compact
                  disabled={loading}
                />
              </View>
              <View style={{ flex: 1 }}>
                <PrimaryButton
                  title={confirmLabel ?? t("delete")}
                  onPress={onConfirm}
                  variant={confirmVariant}
                  compact
                  loading={loading}
                />
              </View>
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
}

export function SectionCard({
  title,
  subtitle,
  action,
  children,
}: {
  title?: string;
  subtitle?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <View style={styles.card}>
      {(title || action) && (
        <View style={styles.cardHeader}>
          <View style={{ flex: 1 }}>
            {title && (
              <Text style={styles.cardTitle} numberOfLines={1}>
                {title}
              </Text>
            )}
            {subtitle && (
              <Text style={styles.cardSubtitle} numberOfLines={2}>
                {subtitle}
              </Text>
            )}
          </View>
          {action}
        </View>
      )}
      <View style={styles.cardBody}>{children}</View>
    </View>
  );
}

export function StatTile({
  label,
  value,
  sub,
  icon,
  accentBg,
  iconColor,
}: {
  label: string;
  value: string | number;
  sub?: string;
  icon: keyof typeof Ionicons.glyphMap;
  accentBg: string;
  iconColor: string;
}) {
  return (
    <View style={styles.statTile}>
      <View style={{ flex: 1 }}>
        <Text style={styles.statLabel} numberOfLines={1}>
          {label}
        </Text>
        <Text
          style={styles.statValue}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.75}
        >
          {value}
        </Text>
        {sub ? (
          <Text style={styles.statSub} numberOfLines={1}>
            {sub}
          </Text>
        ) : null}
      </View>
      <View style={[styles.statIconWrap, { backgroundColor: accentBg }]}>
        <Ionicons name={icon} size={16} color={iconColor} />
      </View>
    </View>
  );
}

export function PrimaryButton({
  title,
  onPress,
  loading,
  disabled,
  variant = "gold",
  compact = false,
  icon,
}: {
  title: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  variant?: "gold" | "navy" | "outline" | "danger" | "ghost";
  compact?: boolean;
  icon?: keyof typeof Ionicons.glyphMap;
}) {
  const isDisabled = disabled || loading;
  const bgStyle =
    variant === "gold"
      ? styles.btnGold
      : variant === "navy"
      ? styles.btnNavy
      : variant === "danger"
      ? styles.btnDanger
      : variant === "outline"
      ? styles.btnOutline
      : styles.btnGhost;

  const textStyle =
    variant === "outline" || variant === "ghost" ? styles.btnTextDark : styles.btnTextLight;

  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={isDisabled}
      activeOpacity={0.82}
      style={[
        styles.btnBase,
        compact && styles.btnCompact,
        bgStyle,
        isDisabled && { opacity: 0.55 },
      ]}
    >
      {loading ? (
        <ActivityIndicator
          size="small"
          color={variant === "outline" || variant === "ghost" ? COLORS.navy : "#fff"}
        />
      ) : (
        <View style={styles.btnContent}>
          {icon && (
            <Ionicons
              name={icon}
              size={15}
              color={variant === "outline" || variant === "ghost" ? COLORS.navy : "#fff"}
              style={{ marginRight: 6 }}
            />
          )}
          <Text style={[styles.btnTextBase, textStyle]} numberOfLines={1}>
            {title}
          </Text>
        </View>
      )}
    </TouchableOpacity>
  );
}

type InputFieldProps = {
  label: string;
  value: string;
  onChangeText: (val: string) => void;
  placeholder?: string;
  required?: boolean;
  error?: string;
  hint?: string;
  keyboardType?: KeyboardTypeOptions;
  autoCapitalize?: "none" | "sentences" | "words" | "characters";
  autoComplete?: "email" | "name" | "tel" | "off" | "organization";
  returnKeyType?: ReturnKeyTypeOptions;
  onSubmitEditing?: () => void;
  blurOnSubmit?: boolean;
  multiline?: boolean;
  editable?: boolean;
  leftIcon?: keyof typeof Ionicons.glyphMap;
};

export const InputField = forwardRef<React.ComponentRef<typeof TextInput>, InputFieldProps>(
  function InputField(
    {
      label,
      value,
      onChangeText,
      placeholder,
      required,
      error,
      hint,
      keyboardType,
      autoCapitalize = "sentences",
      autoComplete,
      returnKeyType,
      onSubmitEditing,
      blurOnSubmit,
      multiline = false,
      editable = true,
      leftIcon,
    },
    ref
  ) {
    const [focused, setFocused] = useState(false);
    const wrapRef = useRef<React.ComponentRef<typeof View>>(null);
    const kbScroll = useContext(KeyboardScrollContext);

    return (
      <View ref={wrapRef} style={styles.fieldWrap} collapsable={false}>
        <Text style={styles.fieldLabel} numberOfLines={1}>
          {label}
          {required ? <Text style={{ color: COLORS.red }}> *</Text> : null}
        </Text>
        <View
          style={[
            styles.inputBox,
            multiline && styles.inputBoxMultiline,
            focused && styles.inputBoxFocused,
            Boolean(error) && styles.inputBoxError,
            !editable && { backgroundColor: COLORS.mutedBg },
          ]}
        >
          {leftIcon && (
            <Ionicons
              name={leftIcon}
              size={17}
              color={focused ? COLORS.gold : COLORS.textLight}
              style={{ marginLeft: 12 }}
            />
          )}
          <TextInput
            ref={ref}
            value={value}
            onChangeText={onChangeText}
            placeholder={placeholder}
            placeholderTextColor={COLORS.textLight}
            keyboardType={keyboardType}
            autoCapitalize={autoCapitalize}
            autoComplete={autoComplete}
            returnKeyType={returnKeyType}
            onSubmitEditing={onSubmitEditing}
            blurOnSubmit={blurOnSubmit}
            multiline={multiline}
            editable={editable}
            onFocus={() => {
              setFocused(true);
              kbScroll?.notifyInputFocused(wrapRef.current);
            }}
            onBlur={() => setFocused(false)}
            style={[
              styles.inputInner,
              leftIcon && { paddingLeft: 8 },
              multiline && {
                minHeight: 80,
                textAlignVertical: "top",
                paddingTop: 12,
                paddingBottom: 12,
              },
            ]}
          />
        </View>
        {error ? (
          <Text style={styles.fieldError}>{error}</Text>
        ) : hint ? (
          <Text style={styles.fieldHint}>{hint}</Text>
        ) : null}
      </View>
    );
  }
);

type PasswordFieldProps = {
  label: string;
  value: string;
  onChangeText: (val: string) => void;
  placeholder?: string;
  required?: boolean;
  error?: string;
  hint?: string;
  returnKeyType?: ReturnKeyTypeOptions;
  onSubmitEditing?: () => void;
  blurOnSubmit?: boolean;
  leftIcon?: keyof typeof Ionicons.glyphMap;
};

export const PasswordField = forwardRef<React.ComponentRef<typeof TextInput>, PasswordFieldProps>(
  function PasswordField(
    {
      label,
      value,
      onChangeText,
      placeholder,
      required,
      error,
      hint,
      returnKeyType,
      onSubmitEditing,
      blurOnSubmit,
      leftIcon,
    },
    ref
  ) {
    const [hidden, setHidden] = useState(true);
    const [focused, setFocused] = useState(false);
    const wrapRef = useRef<React.ComponentRef<typeof View>>(null);
    const kbScroll = useContext(KeyboardScrollContext);

    return (
      <View ref={wrapRef} style={styles.fieldWrap} collapsable={false}>
        <Text style={styles.fieldLabel} numberOfLines={1}>
          {label}
          {required ? <Text style={{ color: COLORS.red }}> *</Text> : null}
        </Text>
        <View
          style={[
            styles.inputBox,
            focused && styles.inputBoxFocused,
            Boolean(error) && styles.inputBoxError,
          ]}
        >
          {leftIcon && (
            <Ionicons
              name={leftIcon}
              size={17}
              color={focused ? COLORS.gold : COLORS.textLight}
              style={{ marginLeft: 12 }}
            />
          )}
          <TextInput
            ref={ref}
            value={value}
            onChangeText={onChangeText}
            placeholder={placeholder || "••••••••"}
            placeholderTextColor={COLORS.textLight}
            secureTextEntry={hidden}
            autoCapitalize="none"
            returnKeyType={returnKeyType}
            onSubmitEditing={onSubmitEditing}
            blurOnSubmit={blurOnSubmit}
            onFocus={() => {
              setFocused(true);
              kbScroll?.notifyInputFocused(wrapRef.current);
            }}
            onBlur={() => setFocused(false)}
            style={[styles.inputInner, leftIcon && { paddingLeft: 8 }]}
          />
          <TouchableOpacity
            onPress={() => setHidden((p) => !p)}
            style={styles.eyeBtn}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Ionicons
              name={hidden ? "eye-outline" : "eye-off-outline"}
              size={18}
              color={COLORS.textMuted}
            />
          </TouchableOpacity>
        </View>
        {error ? (
          <Text style={styles.fieldError}>{error}</Text>
        ) : hint ? (
          <Text style={styles.fieldHint}>{hint}</Text>
        ) : null}
      </View>
    );
  }
);

export function ChipSelector<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label?: string;
  options: { label: string; value: T }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <View style={styles.fieldWrap}>
      {label ? <Text style={styles.fieldLabel}>{label}</Text> : null}
      <View style={styles.chipRow}>
        {options.map((opt) => {
          const active = opt.value === value;
          return (
            <TouchableOpacity
              key={opt.value}
              onPress={() => onChange(opt.value)}
              style={[styles.chip, active && styles.chipActive]}
              activeOpacity={0.8}
            >
              <Text style={[styles.chipText, active && styles.chipTextActive]}>
                {opt.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

export function SelectPicker({
  label,
  required,
  placeholder,
  options,
  value,
  onChange,
  error,
}: {
  label: string;
  required?: boolean;
  placeholder?: string;
  options: { label: string; value: string; subtitle?: string }[];
  value: string;
  onChange: (value: string) => void;
  error?: string;
}) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const insets = useSafeAreaInsets();
  const kb = useKeyboardMetrics();
  const { height: winHeight } = useWindowDimensions();
  const backdropRef = useRef<React.ComponentRef<typeof View>>(null);
  const [modalOverlap, setModalOverlap] = useState(0);
  const [maxCardHeight, setMaxCardHeight] = useState(Math.round(winHeight * 0.8));

  const recomputePickerBounds = useCallback(() => {
    if (!backdropRef.current) return;
    backdropRef.current.measureInWindow((_x, y, _w, h) => {
      if (typeof y !== "number" || typeof h !== "number" || h <= 0) return;
      const backdropBottom = y + h;
      const kbTop =
        kb.height > 0
          ? kb.screenY > 0
            ? kb.screenY
            : winHeight - kb.height
          : backdropBottom;
      const overlap = kb.height > 0 ? Math.max(0, backdropBottom - kbTop) : 0;
      const visibleBottom = kb.height > 0 ? Math.min(backdropBottom, kbTop) : backdropBottom;
      const visibleTop = Math.max(y, insets.top + 8);
      setModalOverlap(overlap);
      setMaxCardHeight(
        kb.height > 0 ? Math.max(220, visibleBottom - visibleTop - 10) : Math.round(h * 0.82)
      );
    });
  }, [insets.top, kb.height, kb.screenY, winHeight]);

  useEffect(() => {
    if (!open) {
      setModalOverlap(0);
      return;
    }
    const timer = setTimeout(recomputePickerBounds, 40);
    return () => clearTimeout(timer);
  }, [open, kb, recomputePickerBounds]);

  const selected = options.find((o) => o.value === value);
  const effectivePlaceholder = placeholder ?? t("selectOption");

  const filtered = query.trim()
    ? options.filter(
        (o) =>
          o.label.toLowerCase().includes(query.trim().toLowerCase()) ||
          (o.subtitle && o.subtitle.toLowerCase().includes(query.trim().toLowerCase()))
      )
    : options;

  return (
    <View style={styles.fieldWrap}>
      <Text style={styles.fieldLabel}>
        {label}
        {required ? <Text style={{ color: COLORS.red }}> *</Text> : null}
      </Text>
      <TouchableOpacity
        onPress={() => {
          Keyboard.dismiss();
          setQuery("");
          setOpen(true);
        }}
        style={[styles.selectTrigger, Boolean(error) && styles.inputBoxError]}
        activeOpacity={0.8}
      >
        <Text
          style={[styles.selectText, !selected && { color: COLORS.textLight }]}
          numberOfLines={1}
        >
          {selected ? selected.label : effectivePlaceholder}
        </Text>
        <Ionicons name="chevron-down" size={16} color={COLORS.gold} />
      </TouchableOpacity>
      {error ? <Text style={styles.fieldError}>{error}</Text> : null}

      <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}>
        <View
          ref={backdropRef}
          collapsable={false}
          onLayout={recomputePickerBounds}
          style={[styles.modalBackdrop, { paddingBottom: modalOverlap }]}
        >
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setOpen(false)} />
          <View
            style={[
              styles.modalCard,
              {
                maxHeight: maxCardHeight,
                paddingBottom: kb.height > 0 ? 8 : Math.max(16, insets.bottom),
              },
            ]}
          >
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{label}</Text>
              <TouchableOpacity onPress={() => setOpen(false)} style={styles.modalCloseBtn}>
                <Ionicons name="close" size={18} color="#fff" />
              </TouchableOpacity>
            </View>
            <View style={styles.dragHandleWrap}>
              <View style={styles.dragHandle} />
            </View>
            {options.length > 5 && (
              <View style={styles.pickerSearchWrap}>
                <Ionicons name="search-outline" size={16} color={COLORS.textLight} />
                <TextInput
                  value={query}
                  onChangeText={setQuery}
                  placeholder={t("searchPlaceholder")}
                  placeholderTextColor={COLORS.textLight}
                  style={styles.pickerSearchInput}
                />
              </View>
            )}
            {filtered.length === 0 ? (
              <View style={{ padding: 24, alignItems: "center" }}>
                <Text style={{ color: COLORS.textMuted, fontSize: 14 }}>
                  {options.length === 0 ? t("noOptionsYet") : t("noMatchingResults")}
                </Text>
              </View>
            ) : (
              <FlatList
                data={filtered}
                keyExtractor={(item) => item.value}
                style={{ maxHeight: 340 }}
                keyboardShouldPersistTaps="handled"
                renderItem={({ item, index }) => {
                  const isSel = item.value === value;
                  const isLast = index === filtered.length - 1;
                  return (
                    <TouchableOpacity
                      onPress={() => {
                        onChange(item.value);
                        setOpen(false);
                      }}
                      style={[
                        styles.optionRow,
                        isLast && { borderBottomWidth: 0 },
                        isSel && { backgroundColor: COLORS.goldSoft },
                      ]}
                    >
                      <View style={{ flex: 1 }}>
                        <Text
                          style={[
                            styles.optionLabel,
                            isSel && { color: COLORS.gold, fontWeight: "700" },
                          ]}
                        >
                          {item.label}
                        </Text>
                        {item.subtitle ? (
                          <Text style={styles.optionSub}>{item.subtitle}</Text>
                        ) : null}
                      </View>
                      {isSel && <Ionicons name="checkmark-circle" size={18} color={COLORS.gold} />}
                    </TouchableOpacity>
                  );
                }}
              />
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
}

export function ErrorBanner({ message }: { message?: string | null }) {
  if (!message) return null;
  return (
    <View style={styles.errorBanner}>
      <Ionicons name="alert-circle" size={16} color={COLORS.red} style={{ marginRight: 8 }} />
      <Text style={styles.errorBannerText}>{message}</Text>
    </View>
  );
}

export function InfoBanner({ text }: { text: string }) {
  return (
    <View style={styles.infoBanner}>
      <Text style={styles.infoBannerText}>{text}</Text>
    </View>
  );
}

export function Badge({
  label,
  tone = "gold",
}: {
  label: string;
  tone?: "gold" | "emerald" | "red" | "blue" | "violet" | "muted";
}) {
  const palette: Record<string, { bg: string; fg: string }> = {
    gold: { bg: COLORS.goldSoft, fg: COLORS.gold },
    emerald: { bg: COLORS.emeraldSoft, fg: COLORS.emerald },
    red: { bg: COLORS.redSoft, fg: COLORS.red },
    blue: { bg: COLORS.blueSoft, fg: COLORS.blue },
    violet: { bg: COLORS.violetSoft, fg: COLORS.violet },
    muted: { bg: COLORS.mutedBg, fg: COLORS.textMuted },
  };
  const p = palette[tone];
  return (
    <View style={[styles.badge, { backgroundColor: p.bg }]}>
      <Text style={[styles.badgeText, { color: p.fg }]}>{label}</Text>
    </View>
  );
}

/** True while the screen's first load is running, so lists don't claim to be empty. */
const LoadingContext = createContext(false);

export function EmptyState({ text }: { text: string }) {
  const loading = useContext(LoadingContext);
  if (loading) {
    return (
      <View style={styles.emptyWrap}>
        <ActivityIndicator color={COLORS.gold} />
      </View>
    );
  }
  return (
    <View style={styles.emptyWrap}>
      <Text style={styles.emptyText}>{text}</Text>
    </View>
  );
}

export function LanguageToggle({ compact = false }: { compact?: boolean }) {
  const { lang, setLang } = useLanguage();
  return (
    <View style={[styles.langWrap, compact && styles.langWrapCompact]}>
      {(
        [
          { code: "en" as const, label: "English" },
          { code: "ta" as const, label: "தமிழ்" },
        ]
      ).map((item) => {
        const active = lang === item.code;
        return (
          <TouchableOpacity
            key={item.code}
            onPress={() => void setLang(item.code)}
            style={[
              styles.langBtn,
              compact && styles.langBtnCompact,
              active && styles.langBtnActive,
            ]}
            activeOpacity={0.8}
          >
            <Text
              style={[
                styles.langText,
                compact && styles.langTextCompact,
                active && styles.langTextActive,
              ]}
            >
              {item.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  inner: {
    flex: 1,
    padding: 14,
  },
  scrollContent: {
    padding: 14,
    paddingBottom: 28,
    gap: 12,
  },
  segmentWrap: {
    flexDirection: "row",
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 4,
    gap: 4,
  },
  segBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
  },
  segBtnActive: {
    backgroundColor: COLORS.navy,
  },
  segText: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.textMuted,
  },
  segTextActive: {
    color: "#FFFFFF",
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 2,
  },
  pageTitle: {
    fontSize: 19,
    fontWeight: "800",
    color: COLORS.navy,
  },
  pageSubtitle: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginTop: 1,
  },
  actions: {
    flexDirection: "row",
    gap: 6,
  },
  iconBtn: {
    width: 34,
    height: 34,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOpacity: 0.04,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 1 },
    elevation: 1,
  },
  cardHeader: {
    backgroundColor: COLORS.navy,
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  cardTitle: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "700",
  },
  cardSubtitle: {
    color: "#9AA8BA",
    fontSize: 11,
    marginTop: 2,
  },
  cardBody: {
    padding: 16,
  },
  statTile: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 12,
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 8,
  },
  statLabel: {
    fontSize: 10,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.6,
    color: COLORS.textMuted,
  },
  statValue: {
    fontSize: 20,
    fontWeight: "800",
    color: COLORS.navy,
    marginTop: 4,
  },
  statSub: {
    fontSize: 11,
    color: COLORS.textMuted,
    marginTop: 2,
  },
  statIconWrap: {
    padding: 8,
    borderRadius: 9,
  },
  btnBase: {
    minHeight: 48,
    borderRadius: 11,
    paddingHorizontal: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  btnCompact: {
    minHeight: 38,
    paddingHorizontal: 12,
    borderRadius: 9,
  },
  btnContent: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  btnGold: {
    backgroundColor: COLORS.gold,
  },
  btnNavy: {
    backgroundColor: COLORS.navy,
  },
  btnDanger: {
    backgroundColor: COLORS.red,
  },
  btnOutline: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  btnGhost: {
    backgroundColor: "transparent",
  },
  btnTextBase: {
    fontSize: 14,
    fontWeight: "700",
  },
  btnTextLight: {
    color: "#FFFFFF",
  },
  btnTextDark: {
    color: COLORS.navy,
  },
  fieldWrap: {
    marginBottom: 14,
  },
  fieldLabel: {
    fontSize: 12.5,
    fontWeight: "700",
    color: COLORS.navy,
    marginBottom: 6,
  },
  inputBox: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.surface,
    borderWidth: 1.25,
    borderColor: COLORS.border,
    borderRadius: 11,
    minHeight: 48,
  },
  inputBoxMultiline: {
    alignItems: "flex-start",
    minHeight: 84,
  },
  inputBoxFocused: {
    borderColor: COLORS.gold,
    backgroundColor: "#FFFDF9",
  },
  inputBoxError: {
    borderColor: COLORS.red,
    backgroundColor: "#FFFBFB",
  },
  inputInner: {
    flex: 1,
    paddingHorizontal: 13,
    paddingVertical: 11,
    fontSize: 14.5,
    color: COLORS.text,
  },
  fieldError: {
    fontSize: 11.5,
    color: COLORS.red,
    marginTop: 4,
    fontWeight: "500",
  },
  fieldHint: {
    fontSize: 11.5,
    color: COLORS.textMuted,
    marginTop: 4,
  },
  eyeBtn: {
    paddingHorizontal: 13,
    height: 46,
    justifyContent: "center",
  },
  chipRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  chip: {
    minHeight: 38,
    justifyContent: "center",
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
  },
  chipActive: {
    backgroundColor: COLORS.gold,
    borderColor: COLORS.gold,
  },
  chipText: {
    fontSize: 13,
    fontWeight: "600",
    color: COLORS.text,
  },
  chipTextActive: {
    color: "#FFFFFF",
  },
  selectTrigger: {
    minHeight: 48,
    borderRadius: 11,
    borderWidth: 1.25,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
    paddingHorizontal: 13,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  selectText: {
    fontSize: 14.5,
    color: COLORS.text,
    flex: 1,
    marginRight: 8,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(23, 32, 45, 0.55)",
    justifyContent: "flex-end",
  },
  modalCard: {
    backgroundColor: COLORS.surface,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: "hidden",
  },
  modalFooter: {
    paddingHorizontal: 16,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    backgroundColor: COLORS.surface,
  },
  modalHeader: {
    backgroundColor: COLORS.navy,
    paddingHorizontal: 16,
    paddingVertical: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  modalTitle: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "700",
  },
  modalSubtitle: {
    color: "#9AA8BA",
    fontSize: 11.5,
    marginTop: 2,
  },
  modalCloseBtn: {
    width: 30,
    height: 30,
    borderRadius: 8,
    backgroundColor: "rgba(255,255,255,0.12)",
    alignItems: "center",
    justifyContent: "center",
  },
  dragHandleWrap: {
    alignItems: "center",
    paddingTop: 8,
    paddingBottom: 2,
  },
  dragHandle: {
    width: 34,
    height: 4,
    borderRadius: 2,
    backgroundColor: COLORS.border,
  },
  centerBackdrop: {
    flex: 1,
    backgroundColor: "rgba(23, 32, 45, 0.55)",
    justifyContent: "center",
    padding: 20,
  },
  confirmCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOpacity: 0.2,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
  confirmBody: {
    padding: 16,
  },
  confirmMsg: {
    fontSize: 14,
    color: COLORS.navy,
    lineHeight: 20,
    marginBottom: 16,
  },
  confirmActions: {
    flexDirection: "row",
    gap: 10,
  },
  pickerSearchWrap: {
    flexDirection: "row",
    alignItems: "center",
    margin: 12,
    paddingHorizontal: 12,
    height: 42,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.background,
    gap: 8,
  },
  pickerSearchInput: {
    flex: 1,
    fontSize: 14,
    color: COLORS.text,
  },
  optionRow: {
    paddingHorizontal: 16,
    paddingVertical: 13,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  optionLabel: {
    fontSize: 14,
    color: COLORS.text,
    fontWeight: "500",
  },
  optionSub: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginTop: 2,
  },
  errorBanner: {
    backgroundColor: COLORS.redSoft,
    borderWidth: 1,
    borderColor: "#FECACA",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 14,
  },
  errorBannerText: {
    color: COLORS.red,
    fontSize: 13,
    flex: 1,
  },
  infoBanner: {
    backgroundColor: COLORS.goldSoft,
    borderWidth: 1,
    borderColor: COLORS.goldBorder,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 14,
  },
  infoBannerText: {
    color: COLORS.navy,
    fontSize: 13,
    fontWeight: "600",
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 99,
    alignSelf: "flex-start",
  },
  badgeText: {
    fontSize: 11,
    fontWeight: "700",
  },
  emptyWrap: {
    paddingVertical: 24,
    alignItems: "center",
  },
  emptyText: {
    fontSize: 13,
    color: COLORS.textMuted,
  },
  langWrap: {
    flexDirection: "row",
    backgroundColor: COLORS.mutedBg,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 3,
    gap: 4,
  },
  langWrapCompact: {
    borderRadius: 9,
    padding: 2,
    gap: 2,
  },
  langBtn: {
    flex: 1,
    paddingVertical: 9,
    paddingHorizontal: 12,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  langBtnCompact: {
    flex: 0,
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: 7,
  },
  langBtnActive: {
    backgroundColor: COLORS.navy,
  },
  langText: {
    fontSize: 13,
    fontWeight: "700",
    color: COLORS.textMuted,
  },
  langTextCompact: {
    fontSize: 11.5,
  },
  langTextActive: {
    color: "#FFFFFF",
  },
});
