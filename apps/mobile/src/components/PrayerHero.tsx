import {
  congregationalPrayerOrder,
  dateStringInTimeZone,
  formatCountdown,
  timetableIqamah,
  getNextPrayerFocus,
  getPrayerCelestialPosition,
  isJumuahWindow,
  resolveHijriDate,
  type PrayerName
} from "@hbic/shared";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { AccessibilityInfo, Animated, Easing, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from "react-native";
import { Text, Image } from "../i18n/LocalizedText";

import { useVisibleClock } from "../services/useVisibleClock";
import { brandAssets } from "../constants/assets";
import { useAppLanguage } from "../i18n/LanguageProvider";
import { usePublishedContent } from "../services/content";
import { spacing } from "../theme/theme";
import { useAppTheme } from "../theme/ThemeProvider";
import { GlassCard } from "./GlassCard";
import { isMacQuranHost } from "../quran/macRuntime";

type CongregationalPrayer = Exclude<PrayerName, "sunrise">;

const prayerPalettes: Record<CongregationalPrayer, { surface: string; border: string; accent: string; softAccent: string }> = {
  fajr: { surface: "#112B4B", border: "rgba(177,211,255,0.34)", accent: "#B9D7FF", softAccent: "#D9E8FF" },
  dhuhr: { surface: "#075465", border: "rgba(119,226,222,0.35)", accent: "#F0D483", softAccent: "#C6F3EF" },
  asr: { surface: "#164664", border: "rgba(240,205,126,0.36)", accent: "#F2D58C", softAccent: "#C4E4F2" },
  maghrib: { surface: "#453442", border: "rgba(242,183,120,0.36)", accent: "#F2B778", softAccent: "#F5D8C4" },
  isha: { surface: "#071D31", border: "rgba(184,215,233,0.3)", accent: "#BBD8E9", softAccent: "#D5E7F1" }
};

const prayerMoments: Record<CongregationalPrayer, { en: string; ur: string }> = {
  fajr: { en: "A quiet beginning", ur: "ایک پُرسکون آغاز" },
  dhuhr: { en: "Pause and return", ur: "توقف کریں اور لوٹ آئیں" },
  asr: { en: "Carry the day with care", ur: "دن کو خیر کے ساتھ آگے بڑھائیں" },
  maghrib: { en: "Close the day with gratitude", ur: "دن کا اختتام شکر کے ساتھ" },
  isha: { en: "End the day in peace", ur: "دن کا اختتام سکون کے ساتھ" }
};

export function PrayerHero({ focusPrayer, homeBackdrop }: { focusPrayer?: CongregationalPrayer; homeBackdrop?: ReactNode }) {
  const { theme } = useAppTheme();
  const { language, t, translate } = useAppLanguage();
  const { content, loading, source } = usePublishedContent();
  const now = useVisibleClock();
  const { fontScale } = useWindowDimensions();
  const [cardWidth, setCardWidth] = useState(0);
  const desktopRow = isMacQuranHost && cardWidth >= 680 && fontScale <= 1.4;
  const [selectedPrayer, setSelectedPrayer] = useState<CongregationalPrayer | null>(null);
  const [showBlessing, setShowBlessing] = useState(false);
  const jumuahActive = isJumuahWindow(content.prayerTime, now);
  const next = getNextPrayerFocus(content.prayerTime, content.iqamahTime, now);
  const focusedPrayer = selectedPrayer ?? next?.name;
  const focusedAdhan = selectedPrayer ? content.prayerTime[selectedPrayer] : next?.adhanTime;
  const focusedIqamah = selectedPrayer ? timetableIqamah(selectedPrayer, content.prayerTime, content.iqamahTime, now) : next?.iqamahTime;
  const nextDay = !selectedPrayer && next && next.scheduleDate !== dateStringInTimeZone(now);
  const stackTimes = fontScale > 1.2 || (cardWidth > 0 && cardWidth < 285);
  const hijri = content.featureFlags.hijriDateEnabled ? resolveHijriDate(now, content.hijriSettings) : null;
  const basePalette = prayerPalettes[focusedPrayer ?? "isha"];
  const palette = jumuahActive
    ? { ...basePalette, surface: "#142B55", border: "rgba(228,196,112,0.42)", accent: "#E4C470", softAccent: "#F2E5BD" }
    : basePalette;
  const celestial = getPrayerCelestialPosition(content.prayerTime, now);
  const sunLeft = `${6 + celestial.progress * 88}%` as `${number}%`;
  const sunTop = `${64 - celestial.altitude * 40}%` as `${number}%`;
  const dateLabel = new Intl.DateTimeFormat(language === "ur" ? "ur-PK" : language === "en" ? "en-CA" : language, {
    timeZone: "America/Edmonton",
    weekday: "long",
    month: "short",
    day: "numeric"
  }).format(now);

  useEffect(() => {
    if (focusPrayer) setSelectedPrayer(focusPrayer);
  }, [focusPrayer]);

  if (source === "bundled-fallback" || !next || !focusedPrayer || !focusedAdhan) {
    return (
      <GlassCard tone="navy" style={styles.card}>
        {homeBackdrop}
        <View style={[styles.topRow, stackTimes && styles.stack]}>
          <Image source={brandAssets.appMark} style={[styles.logo, { backgroundColor: theme.colors.white }]} accessibilityLabel="Masjid Bilal logo" />
          <View style={styles.flex}>
            <Text style={styles.kicker}>{loading ? t("loading") : t("prayerTimes")}</Text>
            <Text style={styles.unavailableTitle}>{loading ? "Getting today's times" : "Temporarily unavailable"}</Text>
          </View>
        </View>
        <Text style={styles.unavailableBody}>{loading ? "Please wait a moment." : "Pull down to try again."}</Text>
      </GlassCard>
    );
  }

  const isLiveNext = selectedPrayer === null;
  const selectorButtons = <>
    <PrayerSelectorButton label={language === "ur" ? "اب" : "Now"} selected={selectedPrayer === null}
      accent={palette.accent} onPress={() => setSelectedPrayer(null)} desktop={isMacQuranHost || Boolean(homeBackdrop)} />
    {congregationalPrayerOrder.map(name=><PrayerSelectorButton key={name} label={t(name)}
      selected={selectedPrayer === name} accent={prayerPalettes[name].accent}
      onPress={()=>setSelectedPrayer(name)} desktop={isMacQuranHost || Boolean(homeBackdrop)} />)}
  </>;

  return (
    <GlassCard tone="navy" style={[styles.card,isMacQuranHost&&styles.desktopCard, { backgroundColor: palette.surface, borderColor: palette.border }]}>
      {homeBackdrop}
      {homeBackdrop && <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: palette.surface, opacity: 0.3 }]} />}
      <View pointerEvents="none" style={styles.measure} onLayout={event => {
        const width = Math.round(event.nativeEvent.layout.width);
        setCardWidth(old => old === width ? old : width);
      }} />
      {!homeBackdrop && !isMacQuranHost ? <View
        pointerEvents="none"
        style={[styles.celestial, { left: sunLeft, top: sunTop, opacity: celestial.visibility * 0.68 }]}
      >
        <View style={styles.sunAura} />
        <View style={styles.sunCore}><View style={styles.sunHighlight} /></View>
      </View> : null}
      <View style={[styles.accentLine, { backgroundColor: palette.accent }]} />
      {jumuahActive ? (
        <View style={styles.jumuahBadge} accessibilityLabel={translate("Yawm al-Jumu’ah")}>
          <Text style={styles.jumuahArabic}>يَوْمُ الْجُمُعَةِ</Text>
          <Text style={styles.jumuahEnglish}>Yawm al-Jumu’ah</Text>
        </View>
      ) : null}
      <View style={[styles.topRow, stackTimes && styles.stack]}>
        <View style={[styles.brandRow, stackTimes && styles.auto]}>
          <Pressable
            accessibilityRole="imagebutton"
            accessibilityLabel="Masjid Bilal logo"
            accessibilityHint="Long press for a message"
            onLongPress={() => setShowBlessing(true)}
          >
            <Image source={brandAssets.appMark} style={[styles.logo, { backgroundColor: theme.colors.white }]} />
          </Pressable>
          <View style={{ flexShrink: 1 }}>
            <Text style={styles.brandName}>Masjid Bilal</Text>
            <Text style={styles.date}>{dateLabel}</Text>
          </View>
        </View>
        {hijri ? (
          <Text
            style={[styles.hijri, stackTimes && styles.wideDate]}
            accessibilityLabel={`Hijri date, ${hijri.label}${content.featureFlags.whiteDaysEnabled && hijri.isWhiteDay ? ", White Day, voluntary fasting reminder" : ""}`}
          >
            {hijri.label}{content.featureFlags.whiteDaysEnabled && hijri.isWhiteDay ? ` · ${t("whiteDay")}` : ""}
          </Text>
        ) : null}
      </View>
      {showBlessing ? (
        <Text style={[styles.blessing, { color: palette.softAccent }]}>May your day carry barakah.</Text>
      ) : null}

      <PrayerFocus animate={Boolean(homeBackdrop)} identity={focusedPrayer + (selectedPrayer ? "selected" : next.kind)} desktopRow={desktopRow}>
      <View style={[styles.prayerHeading,desktopRow&&styles.desktopPrayerHeading]}>
        <Text style={[styles.kicker, { color: palette.softAccent }]}>{nextDay ? translate("Tomorrow") : isLiveNext ? t("nextPrayer") : t("prayerTimes")}</Text>
        <Text accessibilityRole="header" style={[styles.title, homeBackdrop ? styles.homeTitle : null]}>{t(focusedPrayer)}</Text>
        <Text style={[styles.countdown, { color: homeBackdrop ? "#ffe1a1" : palette.accent }]}>
          {isLiveNext ? `${formatCountdown(next.date, now)} to ${t(next.kind)}` : dateLabel}
        </Text>
        {!homeBackdrop && <Text style={styles.prayerMoment}>{prayerMoments[focusedPrayer][language === "ur" ? "ur" : "en"]}</Text>}
      </View>

      <View
        style={[styles.timePanel,desktopRow&&styles.desktopTimePanel, stackTimes && styles.stack]}
        accessibilityLabel={`${t(focusedPrayer)}. ${t("adhan")}, ${focusedAdhan}. ${t("iqamah")}, ${focusedIqamah ?? t("unavailable")}.`}
      >
        <View style={[styles.timeBlock, stackTimes && styles.auto]}>
          <Text style={styles.timeLabel}>{t("adhan")}</Text>
          <Text style={styles.timeValue}>{focusedAdhan}</Text>
        </View>
        {!stackTimes && <View style={styles.timeDivider} />}
        <View style={[styles.timeBlock, stackTimes && styles.auto]}>
          <Text style={styles.timeLabel}>{t("iqamah")}</Text>
          <Text style={[styles.timeValue, { color: homeBackdrop ? "#ffe1a1" : palette.accent }]}>{focusedIqamah ?? "--"}</Text>
        </View>
      </View>
      </PrayerFocus>
      {homeBackdrop && (
        <View style={styles.friday}>
          <Text style={styles.fridayLabel}>Friday khutbahs</Text>
          <Text style={styles.fridayTimes}>{content.jumuahSchedule.firstKhutbahTime} · {content.jumuahSchedule.secondKhutbahTime}</Text>
        </View>
      )}

      {isMacQuranHost || homeBackdrop ? <View style={[styles.selector,styles.desktopSelector]} accessibilityLabel="Prayer selector">
        {selectorButtons}
      </View> : <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.selectorContent}
        style={styles.selector}
        accessibilityLabel="Prayer selector"
      >
        {selectorButtons}
      </ScrollView>}
    </GlassCard>
  );
}

function PrayerFocus({ children, animate, identity, desktopRow }: {
  children: ReactNode; animate: boolean; identity: string; desktopRow: boolean;
}) {
  const style = [styles.focusContent, desktopRow && styles.desktopFocusContent];
  if (!animate) return <View style={style}>{children}</View>;
  return <HomeFocus identity={identity}><View style={style}>{children}</View></HomeFocus>;
}

function HomeFocus({ children, identity }: { children: ReactNode; identity: string }) {
  const [reduceMotion, setReduceMotion] = useState(true);
  const progress = useRef(new Animated.Value(1)).current;
  const previous = useRef(identity);
  useEffect(() => {
    let active = true;
    void AccessibilityInfo.isReduceMotionEnabled().then(value => { if (active) setReduceMotion(value); });
    const subscription = AccessibilityInfo.addEventListener("reduceMotionChanged", setReduceMotion);
    return () => { active = false; subscription.remove(); };
  }, []);
  useEffect(() => {
    const changed = previous.current !== identity;
    previous.current = identity;
    if (reduceMotion || !changed) {
      progress.setValue(1);
      return;
    }
    progress.setValue(0);
    const transition = Animated.timing(progress, {
      toValue: 1, duration: 260, easing: Easing.out(Easing.cubic), useNativeDriver: true
    });
    transition.start();
    return () => transition.stop();
  }, [identity, progress, reduceMotion]);
  return (
    <Animated.View style={{
      opacity: progress.interpolate({ inputRange: [0, 1], outputRange: [0.74, 1] }),
      transform: [{ translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [6, 0] }) }]
    }}>{children}</Animated.View>
  );
}

function PrayerSelectorButton({
  label,
  selected,
  accent,
  onPress,
  desktop = false
}: {
  label: string;
  selected: boolean;
  accent: string;
  onPress: () => void;
  desktop?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={`Show ${label} prayer times`}
      onPress={onPress}
      onAccessibilityTap={desktop ? onPress : undefined}
      style={({ pressed }) => [
        styles.selectorButton,
        desktop&&styles.desktopSelectorButton,
        selected && { backgroundColor: "rgba(255,255,255,0.18)", borderColor: accent },
        pressed && styles.selectorPressed
      ]}
    >
      <Text style={[styles.selectorLabel, selected && { color: accent }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  homeTitle: { fontWeight: "600", fontSize: 42, letterSpacing: -1 },
  friday: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", gap: 6 },
  fridayLabel: { color: "#e0eeed", fontSize: 15 },
  fridayTimes: { color: "#fff", fontSize: 15, fontWeight: "600", fontVariant: ["tabular-nums"] },
  stack: { flexDirection: "column", gap: 10 },
  auto: { flex: 0 },
  wideDate: { maxWidth: "100%", textAlign: "left" },
  measure:{position:"absolute",left:0,right:0,height:0},
  desktopCard:{padding:24,borderRadius:26,gap:20},
  focusContent:{gap:spacing.lg},
  desktopFocusContent:{flexDirection:"row",alignItems:"center",gap:32,paddingVertical:4},
  desktopPrayerHeading:{flex:1,minWidth:0},
  desktopTimePanel:{flex:1,minWidth:0,paddingVertical:24},
  desktopSelector:{flexDirection:"row",flexWrap:"wrap",justifyContent:"center",padding:6,gap:4,marginHorizontal:0},
  desktopSelectorButton:{flexGrow:1,flexBasis:68,minHeight:48,minWidth:60,paddingHorizontal:4},
  card: {
    gap: spacing.lg,
    paddingTop: spacing.lg
  },
  accentLine: {
    position: "absolute",
    top: 0,
    left: 24,
    right: 24,
    height: 3,
    borderBottomLeftRadius: 4,
    borderBottomRightRadius: 4
  },
  celestial: {
    position: "absolute",
    width: 44,
    height: 44,
    marginLeft: -22,
    marginTop: -22,
    alignItems: "center",
    justifyContent: "center"
  },
  sunAura: {
    position: "absolute",
    width: 108,
    height: 108,
    borderRadius: 54,
    backgroundColor: "rgba(255,205,105,0.08)"
  },
  sunCore: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(255,250,220,0.82)",
    backgroundColor: "#FFDB78",
    shadowColor: "#FFCE69",
    shadowOpacity: 0.34,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 0 }
  },
  sunHighlight: {
    position: "absolute",
    top: 4,
    left: 6,
    width: 10,
    height: 5,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(255,255,255,0.84)",
    borderRadius: 8,
    transform: [{ rotate: "-18deg" }]
  },
  jumuahBadge: {
    alignSelf: "center",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(228,196,112,0.42)",
    backgroundColor: "rgba(255,255,255,0.07)"
  },
  jumuahArabic: {
    color: "#F2E5BD",
    fontSize: 14,
    fontWeight: "700"
  },
  jumuahEnglish: {
    color: "rgba(255,255,255,0.64)",
    fontSize: 8,
    fontWeight: "900",
    letterSpacing: 1.5,
    marginTop: 2
  },
  topRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: spacing.sm
  },
  brandRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    flex: 1
  },
  logo: {
    width: 42,
    height: 42,
    borderRadius: 13
  },
  brandName: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "900"
  },
  date: {
    color: "#edf5f6",
    fontSize: 11,
    fontWeight: "700",
    marginTop: 2
  },
  hijri: {
    color: "#edf5f6",
    fontSize: 11,
    fontWeight: "700",
    maxWidth: "42%",
    textAlign: "right"
  },
  blessing: {
    fontSize: 12,
    fontWeight: "800",
    textAlign: "center",
    marginTop: -8
  },
  prayerHeading: {
    alignItems: "center"
  },
  kicker: {
    color: "rgba(255,255,255,0.72)",
    fontWeight: "900",
    fontSize: 12,
    textTransform: "uppercase"
  },
  title: {
    color: "#FFFFFF",
    fontSize: 35,
    fontWeight: "900",
    marginTop: 4
  },
  countdown: {
    fontSize: 21,
    fontWeight: "900",
    marginTop: 4
  },
  prayerMoment: {
    color: "rgba(255,255,255,0.72)",
    fontSize: 12,
    fontWeight: "700",
    marginTop: 5
  },
  flex: {
    flex: 1
  },
  unavailableTitle: {
    color: "#FFFFFF",
    fontSize: 22,
    fontWeight: "900",
    marginTop: 2
  },
  unavailableBody: {
    color: "rgba(255,255,255,0.78)",
    lineHeight: 21
  },
  timePanel: {
    flexDirection: "row",
    alignItems: "stretch",
    borderRadius: 18,
    backgroundColor: "rgba(255,255,255,0.09)",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(255,255,255,0.18)",
    paddingVertical: 14
  },
  timeBlock: {
    flex: 1,
    alignItems: "center",
    paddingHorizontal: 8
  },
  timeLabel: {
    color: "#deeaea",
    fontSize: 13,
    fontWeight: "900",
    textTransform: "uppercase"
  },
  timeValue: {
    color: "#FFFFFF",
    fontVariant: ["tabular-nums"],
    fontSize: 23,
    fontWeight: "900",
    marginTop: 4
  },
  timeDivider: {
    width: StyleSheet.hairlineWidth,
    backgroundColor: "rgba(255,255,255,0.2)"
  },
  selector: {
    marginHorizontal: -4,
    borderRadius: 18,
    backgroundColor: "rgba(3,24,39,0.3)",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(255,255,255,0.16)"
  },
  selectorContent: {
    padding: 5,
    gap: 3
  },
  selectorButton: {
    minWidth: 52,
    minHeight: 48,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "transparent",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 10
  },
  selectorPressed: {
    opacity: 0.76,
    transform: [{ scale: 0.98 }]
  },
  selectorLabel: {
    color: "#deeaea",
    fontSize: 13,
    fontWeight: "900"
  }
});
