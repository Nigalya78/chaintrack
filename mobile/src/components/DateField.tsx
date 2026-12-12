import React, { forwardRef, useImperativeHandle, useState } from "react";
import { Keyboard, Modal, Pressable, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useLanguage } from "../context/LanguageContext";
import { COLORS, todayISO } from "../theme";

export type DateFieldHandle = { focus: () => void };

type Props = {
  label: string;
  value: string; // "YYYY-MM-DD", or "" when not chosen
  onChangeText: (v: string) => void;
  required?: boolean;
  /** Show a Clear button (for date-range filters, where empty means "all"). */
  clearable?: boolean;
};

const pad = (v: number) => String(v).padStart(2, "0");
const toISO = (y: number, m: number, d: number) => `${y}-${pad(m + 1)}-${pad(d)}`;
const parse = (v: string) => {
  const ok = /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : todayISO();
  const [y, m] = ok.split("-").map(Number);
  return { y, m: m - 1 };
};

const MONTHS_EN = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const MONTHS_TA = ["ஜனவரி", "பிப்ரவரி", "மார்ச்", "ஏப்ரல்", "மே", "ஜூன்", "ஜூலை", "ஆகஸ்ட்", "செப்டம்பர்", "அக்டோபர்", "நவம்பர்", "டிசம்பர்"];
const DAYS_EN = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];
const DAYS_TA = ["ஞா", "தி", "செ", "பு", "வி", "வெ", "ச"];

/** Date input that opens a tap-to-pick calendar. */
export const DateField = forwardRef<DateFieldHandle, Props>(function DateField(
  { label, value, onChangeText, required, clearable },
  ref
) {
  const { t, lang: language } = useLanguage();
  const months = language === "ta" ? MONTHS_TA : MONTHS_EN;
  const dayNames = language === "ta" ? DAYS_TA : DAYS_EN;
  const [open, setOpen] = useState(false);
  const [view, setView] = useState(() => parse(value));

  // "Next" on the previous field lands here: just put the keyboard away.
  useImperativeHandle(ref, () => ({ focus: () => Keyboard.dismiss() }), []);

  function show() {
    Keyboard.dismiss();
    setView(parse(value));
    setOpen(true);
  }

  function pick(v: string) {
    onChangeText(v);
    setOpen(false);
  }

  function shift(monthsBy: number) {
    setView((p) => {
      const d = new Date(Date.UTC(p.y, p.m + monthsBy, 1));
      return { y: d.getUTCFullYear(), m: d.getUTCMonth() };
    });
  }

  const firstDay = new Date(Date.UTC(view.y, view.m, 1)).getUTCDay();
  const count = new Date(Date.UTC(view.y, view.m + 1, 0)).getUTCDate();
  const cells: (number | null)[] = [
    ...Array<null>(firstDay).fill(null),
    ...Array.from({ length: count }, (_, i) => i + 1),
  ];
  while (cells.length % 7 !== 0) cells.push(null);

  const shown = /^\d{4}-\d{2}-\d{2}$/.test(value)
    ? `${Number(value.slice(8))} ${months[Number(value.slice(5, 7)) - 1]} ${value.slice(0, 4)}`
    : "";
  const today = todayISO();

  return (
    <View style={styles.wrap}>
      <Text style={styles.label}>
        {label}
        {required ? <Text style={{ color: COLORS.red }}> *</Text> : null}
      </Text>
      <TouchableOpacity style={styles.box} onPress={show} activeOpacity={0.8}>
        <Text style={[styles.value, !shown && { color: COLORS.textLight }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
          {shown || "—"}
        </Text>
        <Ionicons name="calendar-outline" size={18} color={COLORS.gold} />
      </TouchableOpacity>

      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable style={styles.backdrop} onPress={() => setOpen(false)}>
          <Pressable style={styles.card} onPress={() => {}}>
            <View style={styles.header}>
              <TouchableOpacity onPress={() => shift(-12)} hitSlop={6} style={styles.nav}>
                <Ionicons name="play-back" size={14} color={COLORS.navy} />
              </TouchableOpacity>
              <TouchableOpacity onPress={() => shift(-1)} hitSlop={6} style={styles.nav}>
                <Ionicons name="chevron-back" size={18} color={COLORS.navy} />
              </TouchableOpacity>
              <Text style={styles.month} numberOfLines={1} adjustsFontSizeToFit>
                {months[view.m]} {view.y}
              </Text>
              <TouchableOpacity onPress={() => shift(1)} hitSlop={6} style={styles.nav}>
                <Ionicons name="chevron-forward" size={18} color={COLORS.navy} />
              </TouchableOpacity>
              <TouchableOpacity onPress={() => shift(12)} hitSlop={6} style={styles.nav}>
                <Ionicons name="play-forward" size={14} color={COLORS.navy} />
              </TouchableOpacity>
            </View>

            <View style={styles.grid}>
              {dayNames.map((d) => (
                <View key={d} style={styles.cell}>
                  <Text style={styles.dayName}>{d}</Text>
                </View>
              ))}
              {cells.map((d, i) => {
                if (d === null) return <View key={`e${i}`} style={styles.cell} />;
                const iso = toISO(view.y, view.m, d);
                const selected = iso === value;
                return (
                  <TouchableOpacity key={iso} style={styles.cell} onPress={() => pick(iso)} activeOpacity={0.7}>
                    <View style={[styles.day, iso === today && styles.dayToday, selected && styles.daySelected]}>
                      <Text style={[styles.dayText, selected && { color: "#FFFFFF" }]}>{d}</Text>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>

            <View style={styles.footer}>
              {clearable ? (
                <TouchableOpacity onPress={() => pick("")} hitSlop={8}>
                  <Text style={styles.action}>{t("clearBtn")}</Text>
                </TouchableOpacity>
              ) : null}
              <View style={{ flex: 1 }} />
              <TouchableOpacity onPress={() => setOpen(false)} hitSlop={8}>
                <Text style={styles.action}>{t("cancel")}</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => pick(today)} hitSlop={8}>
                <Text style={[styles.action, { color: COLORS.gold }]}>{t("todayBtn")}</Text>
              </TouchableOpacity>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
});

const styles = StyleSheet.create({
  wrap: { marginBottom: 14 },
  label: { fontSize: 12.5, fontWeight: "700", color: COLORS.navy, marginBottom: 6 },
  box: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: COLORS.surface,
    borderWidth: 1.25,
    borderColor: COLORS.border,
    borderRadius: 11,
    minHeight: 48,
    paddingHorizontal: 13,
  },
  value: { flex: 1, fontSize: 14.5, color: COLORS.text },
  backdrop: { flex: 1, backgroundColor: "rgba(15,23,42,0.55)", alignItems: "center", justifyContent: "center", padding: 20 },
  card: { width: "100%", maxWidth: 360, backgroundColor: COLORS.surface, borderRadius: 16, padding: 14 },
  header: { flexDirection: "row", alignItems: "center", gap: 4, marginBottom: 8 },
  nav: { width: 34, height: 34, alignItems: "center", justifyContent: "center", borderRadius: 9, backgroundColor: COLORS.goldSoft },
  month: { flex: 1, textAlign: "center", fontSize: 15, fontWeight: "800", color: COLORS.navy },
  grid: { flexDirection: "row", flexWrap: "wrap" },
  cell: { width: `${100 / 7}%`, height: 40, alignItems: "center", justifyContent: "center" },
  dayName: { fontSize: 11, fontWeight: "700", color: COLORS.textMuted },
  day: { width: 34, height: 34, borderRadius: 17, alignItems: "center", justifyContent: "center" },
  dayToday: { borderWidth: 1.5, borderColor: COLORS.gold },
  daySelected: { backgroundColor: COLORS.navy, borderColor: COLORS.navy },
  dayText: { fontSize: 14, color: COLORS.text },
  footer: { flexDirection: "row", gap: 22, paddingTop: 12, paddingHorizontal: 4 },
  action: { fontSize: 14, fontWeight: "800", color: COLORS.navy },
});
