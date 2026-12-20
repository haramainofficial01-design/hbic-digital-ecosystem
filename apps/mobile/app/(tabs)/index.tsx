import { useAppViewport } from "../../src/components/AppViewport";
import { ReceiptPoster } from "../../src/components/ReceiptPoster";
import { HomeMoon } from "../../src/components/HomeMoon";
import { displayFace } from "../../src/theme/display";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { Animated, AccessibilityInfo, Pressable, StyleSheet, View } from "react-native";
import { Text, Image } from "../../src/i18n/LocalizedText";

import { useVisibleClock } from "../../src/services/useVisibleClock";
import { inFajrSeason, featureFajrBreakfast, getPublicEvents, isVisibleItem } from "@hbic/shared";
import { AppButton } from "../../src/components/AppButton";
import { BilalLauncher } from "../../src/companion/BilalCompanion";
import { AppScreen } from "../../src/components/AppScreen";
import { EventCard } from "../../src/components/EventCard";
import { GlassCard } from "../../src/components/GlassCard";
import { PrayerHero } from "../../src/components/PrayerHero";
import { AcademyStars } from "../../src/components/AcademyStars";
import { DesktopColumns } from "../../src/components/DesktopColumns";
import { academyEnabled, quranReaderAvailable } from "../../src/config/releaseFeatures";
import { WhiteDaysNotice } from "../../src/components/WhiteDaysNotice";
import { SectionHeader } from "../../src/components/SectionHeader";
import { photoAssets } from "../../src/constants/assets";
import { usePublishedContent } from "../../src/services/content";
import { spacing } from "../../src/theme/theme";
import { useAppTheme } from "../../src/theme/ThemeProvider";
import { RatingCampaignHost } from "../../src/rating/RatingCampaignHost";
import { noteRatingHomeInteraction } from "../../src/rating/homeActivity";

const etransferEmail = "bilalislamiccentrecalgary@gmail.com";

export default function HomeScreen() {
  // Remount native text measurements when Android changes system font scale.
  const { fontScale } = useAppViewport();
  const scroll = useRef(new Animated.Value(0)).current;
  const [academyTop, measureAcademy]=useState(0);
  const [reduce, setReduce]=useState(true);
  useEffect(()=>{
    void AccessibilityInfo.isReduceMotionEnabled().then(setReduce).catch(()=>{});
    const sub=AccessibilityInfo.addEventListener("reduceMotionChanged",setReduce);
    return ()=>sub.remove();
  },[]);
  const router = useRouter();
  const { theme } = useAppTheme();
  const { content } = usePublishedContent();
  const [homeLaidOut, setHomeLaidOut] = useState(false);
  const [heroLoaded, setHeroLoaded] = useState(false);
  const announcements = content.announcements.filter(isVisibleItem);
  const publicEvents = getPublicEvents(content);
  const fajr = publicEvents.find(event => event.id === "event-rijal-al-fajr");
  const eventClock = useVisibleClock(60000);
  const featuredBreakfast = featureFajrBreakfast(eventClock);
  const breakfast = inFajrSeason(eventClock) && fajr && <EventCard event={fajr} onPress={() => router.push({ pathname: "/event-detail", params: { id: fajr.id } } as never)} />;
  const events = publicEvents.filter(event => event !== fajr);
  const { donationCategories, mediaItems } = content;
  const announcement = announcements.find((item) => item.pinned) ?? announcements[0];
  const featuredEvent = events.find((event) => event.featured) ?? events[0];
  const nextEvent = events.find((event) => event.id !== featuredEvent?.id);
  const featuredMedia = mediaItems.find((item) => item.visible && item.featured) ?? mediaItems.find((item) => item.visible);

  return (
    <AppScreen scrollOffset={reduce?undefined:scroll} companionInContent onReady={() => setHomeLaidOut(true)} onInteraction={() => noteRatingHomeInteraction()}>
      <RatingCampaignHost homeReady={homeLaidOut && heroLoaded} />
      <DesktopColumns key={fontScale}>
        <PrayerHero homeBackdrop={
          <View pointerEvents="none" style={StyleSheet.absoluteFill}>
            <Image source={photoAssets.prayerHall} onLoadEnd={() => setHeroLoaded(true)} resizeMode="cover" style={styles.exterior} />
            <LinearGradient colors={["rgba(3,24,39,0.82)", "rgba(3,24,39,0.65)", "#031827"]} locations={[0, 0.29, 0.71]} style={StyleSheet.absoluteFill} />
          </View>
        } />
        <View style={styles.destinations}>
          {featuredBreakfast && breakfast}
          <HomeMoon settings={content.hijriSettings} />
          <ReceiptPoster onPress={() => router.push("/tax-receipt" as never)} />
          <AppButton label="Full prayer schedule" icon="time-outline" variant="secondary" onPress={() => router.push("/prayer" as never)} />
          {quranReaderAvailable && <AppButton label="Read the Qur’an" icon="book-outline" onPress={() => router.push("/quran" as never)} />}
          <AppButton label="Plaza tour & parking" icon="navigate-outline" variant="secondary" onPress={() => router.push("/contact" as never)} />
          <BilalLauncher inline />
          {!featuredBreakfast && breakfast}
          {academyEnabled && <>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 12, marginTop: spacing.md }}>
              <View style={{width:52,height:52,borderRadius:26,overflow:"hidden",backgroundColor:"#112e3f"}}>
                <Image source={require("../../assets/academy-logo.png")} style={{ position:"absolute", width:59.24,height:59.24,left:-4.61,top:-5.1 }} accessible={false} />
                <View style={{...StyleSheet.absoluteFillObject,borderRadius:26,borderWidth:1.5,borderColor:"#d5b671"}} />
              </View>
              <Text accessibilityRole="header" style={[styles.academyTitle, { color: theme.colors.text, flex: 1, marginTop: 0 }]}>HBIC Qur’an Academy</Text>
            </View>
            <View style={styles.parentActions}>
              <AppButton label="Register a child" icon="person-add-outline" variant="secondary" style={styles.parentButton}
                onPress={() => router.push({ pathname: "/quran-academy", params: { entry: "register" } } as never)} />
              <AppButton label="Manage enrolment" icon="school-outline" variant="secondary" style={styles.parentButton}
                onPress={() => router.push({ pathname: "/quran-academy", params: { entry: "manage" } } as never)} />
            </View>
          </>}
        </View>
      </DesktopColumns>
      <WhiteDaysNotice />
      <AppButton label="Hijri Calendar" icon="calendar-outline" variant="ghost" onPress={() => router.push("/hijri-calendar" as never)} />
      {academyEnabled && <Animated.View onLayout={e=>measureAcademy(e.nativeEvent.layout.y)}
        style={!reduce&&academyTop>0?{
          opacity:scroll.interpolate({inputRange:[academyTop-740,academyTop-320],outputRange:[.68,1],extrapolate:"clamp"}),
          transform:[{translateY:scroll.interpolate({inputRange:[academyTop-740,academyTop-320],outputRange:[24,0],extrapolate:"clamp"})}]
        }:undefined}><AcademyStars months={content.academyStars ?? []} onRegister={() => router.push({ pathname: "/quran-academy", params: { entry: "register" } } as never)} /></Animated.View>}
      {announcement ? (
        <GlassCard compact tone={announcement.urgent ? "gold" : "light"}>
          <Text style={[styles.cardKicker, { color: announcement.urgent ? theme.colors.navy : theme.colors.teal }]}>
            {announcement.urgent ? "Urgent announcement" : "Announcement"}
          </Text>
          <Text style={[styles.cardTitle, { color: theme.colors.text }]}>{announcement.title}</Text>
          <Text style={[styles.body, { color: theme.colors.muted }]} numberOfLines={3}>{announcement.body}</Text>
        </GlassCard>
      ) : (
        <GlassCard compact>
          <Text style={[styles.cardTitle, { color: theme.colors.text }]}>No new announcements</Text>
          <Text style={[styles.body, { color: theme.colors.muted }]}>Check back for the latest Masjid Bilal updates.</Text>
        </GlassCard>
      )}
      {quranReaderAvailable && <AppButton label="Community Challenges" icon="trophy-outline" variant="ghost" onPress={() => router.push({ pathname: "/quran", params: { view: "challenges" } } as never)} />}

      {featuredEvent ? <GlassCard tone="gold">
        {featuredEvent.id === "event-quran-academy" ? <View style={styles.posterFrame}><Image source={photoAssets.quranAcademy} resizeMode="contain" style={{ width: "100%", aspectRatio: 4 / 5, borderRadius: 20, marginBottom: 14 }} /></View> : null}
        <Text style={[styles.cardKicker, { color: theme.colors.navy }]}>Current Program</Text>
        <Text style={[styles.spotlightTitle, { color: theme.colors.text }]}>{featuredEvent.title}</Text>
        <Text style={[styles.body, { color: theme.colors.muted }]} numberOfLines={4}>
          {featuredEvent.summary ?? featuredEvent.description}
        </Text>
        <View style={styles.rowButtons}>
          <AppButton label={featuredEvent.id === "event-quran-academy" ? "Register Now" : "Learn More"} icon="open-outline" onPress={() => featuredEvent.id === "event-quran-academy" ? router.push("/quran-academy" as never) : router.push({ pathname: "/event-detail", params: { id: featuredEvent.id } } as never)} style={styles.flexButton} />
          <AppButton
            label="Details"
            icon="open-outline"
            variant="secondary"
            onPress={() => router.push({ pathname: "/event-detail", params: { id: featuredEvent.id } } as never)}
            style={styles.flexButton}
          />
        </View>
      </GlassCard> : null}

      {nextEvent ? <SectionHeader title="Upcoming" subtitle="Current programs and gatherings." /> : null}
      {nextEvent ? (
        <EventCard event={nextEvent} compact onPress={() => router.push({ pathname: "/event-detail", params: { id: nextEvent.id } } as never)} />
      ) : null}

      <SectionHeader title="Community Media" />
      <Pressable accessibilityRole="button" onPress={() => router.push("/media" as never)}>
        <GlassCard>
          <Image source={photoAssets.taraweehPoster} style={styles.mediaImage} />
          <Text style={[styles.cardKicker, { color: theme.colors.teal }]}>{featuredMedia?.type ?? "Community Media"}</Text>
          <Text style={[styles.cardTitle, { color: theme.colors.text }]}>{featuredMedia?.title ?? "Taraweeh 2025 Recitation"}</Text>
          <Text style={[styles.body, { color: theme.colors.muted }]}>Watch a beautiful Ramadan recitation moment from Masjid Bilal.</Text>
          <AppButton label="Watch on Media Page" icon="play-circle" variant="secondary" onPress={() => router.push("/media" as never)} style={styles.button} />
        </GlassCard>
      </Pressable>

      <GlassCard tone="teal">
        <Text style={[styles.cardKicker, { color: theme.colors.teal }]}>Support the masjid</Text>
        <Text style={[styles.cardTitle, { color: theme.colors.text }]}>{donationCategories[0]?.title ?? "Support Masjid Bilal"}</Text>
        <Text style={[styles.body, { color: theme.colors.muted }]}>
          Donate securely online or use e-transfer: {etransferEmail}.
        </Text>
        <AppButton label="Donate" icon="heart" onPress={() => router.push("/donate" as never)} style={styles.button} />
        <AppButton label="Request a tax receipt" icon="receipt-outline" variant="secondary" onPress={()=>router.push("/tax-receipt" as never)} />
      </GlassCard>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  exterior: { width: "100%", height: "78%" },
  destinations: { gap: spacing.sm },
  // Portrait posters stay readable without filling a tablet screen; the cap sits on a wrapper because
  // aspectRatio sizes an Image from its unclamped width.
  posterFrame: { width: "100%", maxWidth: 480, alignSelf: "center" },
  academyTitle: { fontFamily: displayFace, fontSize: 22, fontWeight: "700", marginTop: spacing.md, marginBottom: 4 },
  parentActions: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  parentButton: { flexGrow: 1, flexBasis: 190 },
  cardKicker: {
    fontWeight: "700",
    marginBottom: 6
  },
  cardTitle: { fontFamily: displayFace,
    fontSize: 20,
    fontWeight: "700",
    marginBottom: 6
  },
  spotlightTitle: { fontFamily: displayFace,
    fontSize: 26,
    fontWeight: "700",
    marginBottom: 8
  },
  body: {
    lineHeight: 21
  },
  spotlightImage: {
    width: "100%",
    height: 220,
    borderRadius: 22,
    marginBottom: spacing.md
  },
  mediaImage: {
    width: "100%",
    height: 176,
    borderRadius: 22,
    marginBottom: spacing.md
  },
  button: {
    marginTop: spacing.md
  },
  rowButtons: {
    flexDirection: "row",
    gap: spacing.sm,
    marginTop: spacing.md
  },
  flexButton: {
    flex: 1
  }
});
