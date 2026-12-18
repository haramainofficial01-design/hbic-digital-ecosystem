import {
  dateStringInTimeZone,
  formatCountdown,
  timetableIqamah,
  getNextPrayerFocus,
  isJumuahWindow,
  resolveHijriDate,
  prayerOrder, prayerLabels, type PrayerName
} from "@hbic/shared";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { AccessibilityInfo, Animated, Easing, Platform, Pressable, StyleSheet, View, useWindowDimensions } from "react-native";
import { Text, Image } from "../i18n/LocalizedText";

import { useVisibleClock } from "../services/useVisibleClock";
import { brandAssets } from "../constants/assets";
import { useAppLanguage } from "../i18n/LanguageProvider";
import { usePublishedContent } from "../services/content";
import { spacing } from "../theme/theme";
import { useAppTheme } from "../theme/ThemeProvider";
import { CalgaryDay } from "./CalgaryDay";
import { ArrivalPlan } from "./ArrivalPlan";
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


export function PrayerHero({ focusPrayer, homeBackdrop }: { focusPrayer?: CongregationalPrayer; homeBackdrop?: ReactNode }) {
  const { theme } = useAppTheme();
  const { language, t, translate } = useAppLanguage();
  const { content, loading, source } = usePublishedContent();
  const now = useVisibleClock();
  const [expanded, setExpanded] = useState(true);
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

  return (
    <GlassCard tone="navy" style={[styles.card,isMacQuranHost&&styles.desktopCard, { backgroundColor: palette.surface, borderColor: palette.border }]}>
      {homeBackdrop}
      {homeBackdrop && <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: palette.surface, opacity: 0.82 }]} />}
      <View pointerEvents="none" style={styles.measure} onLayout={event => {
        const width = Math.round(event.nativeEvent.layout.width);
        setCardWidth(old => old === width ? old : width);
      }} />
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
      <View style={styles.skyHeading}>
        <Text accessibilityRole="header" style={styles.skyTitle}>{t(focusedPrayer)}</Text>
        <Text style={styles.skyStatus}>
          {isLiveNext ? `${nextDay ? translate("Tomorrow") + " · " : ""}${formatCountdown(next.date, now)} to ${t(next.kind)}` : language === "en" ? "Closest adhan today" : dateLabel}
        </Text>
      </View>

      <View
        style={[styles.timePanel,desktopRow&&styles.desktopTimePanel, stackTimes && styles.stack]}
        accessibilityLabel={`${t(focusedPrayer)}. ${t("adhan")}, ${focusedAdhan}. ${t("iqamah")}, ${focusedIqamah ?? t("unavailable")}.`}
      >
        <View style={[styles.timeBlock, stackTimes && styles.auto]}>
          <Text style={styles.timeLabel}>{t("adhan")}</Text>
          <Text style={styles.timeValue}>{focusedAdhan}</Text>
        </View>

        <View style={[styles.timeBlock, stackTimes && styles.auto]}>
          <Text style={styles.timeLabel}>{t("iqamah")}</Text>
          <Text style={[styles.timeValue, { color: "#ffe1a1" }]}>{focusedIqamah ?? "--"}</Text>
        </View>
      </View>
      </PrayerFocus>
      <CalgaryDay prayer={content.prayerTime} now={now} selected={selectedPrayer} onPick={setSelectedPrayer} />

      {homeBackdrop && <>
        <Pressable accessibilityRole="button" accessibilityState={{ expanded }} onPress={() => setExpanded(!expanded)}
          style={{ minHeight: 44, justifyContent: "center" }}>
          <Text style={{color:"#FFE5AB",fontWeight:"700"}}>Today’s prayer times   {expanded ? "−" : "+"}</Text>
        </Pressable>
        {expanded && (["heading", ...prayerOrder] as const).map(key => {
          const heading = key === "heading";
          const active = !heading && key === next.name && next.scheduleDate === dateStringInTimeZone(now);
          const cell = {flex:1, color:active ? "#ffe4a2" : heading ? "#bfdae7" : "#fff", fontVariant:["tabular-nums" as const]};
          return <View key={key} style={{flexDirection:"row",alignItems:"center",paddingVertical:7,borderTopWidth:StyleSheet.hairlineWidth,borderTopColor:"#ffffff30"}}>
            <Text style={cell}>{heading ? "Prayer" : prayerLabels[key]}</Text>
            <Text style={[cell,{textAlign:"right"}]}>{heading ? "Adhan" : content.prayerTime[key]}</Text>
            <Text style={[cell,{textAlign:"right",fontWeight:"700"}]}>{heading ? "Iqamah" : timetableIqamah(key,content.prayerTime,content.iqamahTime,now) ?? "—"}</Text>
          </View>;
        })}
      </>}
      {homeBackdrop && (
        <View style={styles.friday}>
          <Text style={styles.fridayLabel}>Friday khutbahs</Text>
          <Text style={styles.fridayTimes}>{content.jumuahSchedule.firstKhutbahTime} · {content.jumuahSchedule.secondKhutbahTime}</Text>
        </View>
      )}

      {!homeBackdrop && <ArrivalPlan prayer={focusedPrayer} day={selectedPrayer ? dateStringInTimeZone(now) : next.scheduleDate}
        iqamah={focusedIqamah} now={now} select={setSelectedPrayer} />}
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

const styles = StyleSheet.create({
  skyHeading: {flexDirection:"row", flexWrap:"wrap", alignItems:"baseline", justifyContent:"space-between", gap:6},
  skyTitle: {fontFamily:Platform.OS === "ios" ? "Georgia" : "serif",fontWeight:"700", fontSize:40, color:"white",flexShrink:1},
  skyStatus: {fontSize:14,fontWeight:"700",color:"#ffe1a1",flexShrink:1},
  friday: {borderTopWidth:StyleSheet.hairlineWidth,borderColor:"#ffffff55",paddingTop:12, flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", gap: 6 },
  fridayLabel: { color: "#e0eeed", fontSize: 15 },
  fridayTimes: { color: "#fff", fontSize: 15, fontWeight: "600", fontVariant: ["tabular-nums"] },
  stack: { flexDirection: "column", gap: 10 },
  auto: { flex: 0 },
  wideDate: { maxWidth: "100%", textAlign: "left" },
  measure:{position:"absolute",left:0,right:0,height:0},
  desktopCard:{padding:24,borderRadius:26,gap:20},
  focusContent:{gap:spacing.lg},
  desktopFocusContent:{flexDirection:"row",alignItems:"center",gap:32,paddingVertical:4},
  desktopTimePanel:{flex:1,minWidth:0,paddingVertical:24},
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
  kicker: {
    color: "rgba(255,255,255,0.72)",
    fontWeight: "900",
    fontSize: 12,
    textTransform: "uppercase"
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
    paddingVertical: 2
  },
  timeBlock: {
    flex: 1,
    alignItems: "flex-start",
    paddingHorizontal: 0
  },
  timeLabel: {
    color: "#deeaea",
    fontSize: 13,
    fontWeight: "500"
  },
  timeValue: {
    color: "#FFFFFF",
    fontVariant: ["tabular-nums"],
    fontSize: 23,
    fontWeight: "900",
    marginTop: 4
  },
});
