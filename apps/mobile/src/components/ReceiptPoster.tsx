import { LinearGradient } from "expo-linear-gradient";
import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Image, Text } from "../i18n/LocalizedText";
import { useAppLanguage } from "../i18n/LanguageProvider";
import { isMacQuranHost } from "../quran/macRuntime";
import { displayFace } from "../theme/display";
import { spacing } from "../theme/theme";
import { useAppViewport } from "./AppViewport";
import { desktopAppLayout } from "./desktopLayout";

/** Side-by-side only when the poster itself has room (e.g. not inside a Mac column). */
export function receiptPosterWide(posterWidth: number, fontScale: number) {
  return posterWidth >= 600 && fontScale <= 1.25;
}

/** First-frame guess of the poster's width (content pane, halved in Mac two-column home); onLayout then corrects it. */
export function estimatedPosterWidth(viewportWidth: number, fontScale: number, macHost = isMacQuranHost) {
  const layout = desktopAppLayout(viewportWidth, macHost, fontScale);
  const content = Math.min(viewportWidth, layout.maxWidth) - 2 * spacing.lg;
  return layout.columns === 2 ? (content - spacing.md) / 2 : content;
}

/** Artwork width: about a third of a wide poster (max 280), otherwise up to 200 inside the card's padding. */
export function receiptPosterArtWidth(posterWidth: number, wide: boolean) {
  return Math.max(0, wide ? Math.min(280, Math.round(posterWidth * 0.32)) : Math.min(200, posterWidth - 40));
}

export function ReceiptPoster({ onPress }: { onPress: () => void }) {
  const { width, fontScale } = useAppViewport();
  const [posterWidth, setPosterWidth] = useState(() => estimatedPosterWidth(width, fontScale));
  const wide = receiptPosterWide(posterWidth, fontScale);
  const { language, translate } = useAppLanguage();
  // Explicit sizes: aspectRatio with a percentage maxWidth let the art fill the card on phones.
  // Sized from the poster's own width (less its 20pt padding) so a Mac column gets the compact art too.
  const art = receiptPosterArtWidth(posterWidth, wide);
  return (
    <Pressable onPress={onPress} accessibilityRole="button"
      onLayout={event => setPosterWidth(Math.round(event.nativeEvent.layout.width))}
      accessibilityLabel={translate("Request your 2026 donation tax receipt")}
      accessibilityHint={translate("Opens the tax receipt form")}
      style={({ pressed }) => pressed && styles.pressed}>
      <LinearGradient colors={["#032436", "#0a515c", "#032436"]}
        start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
        style={[styles.poster, wide && styles.wide]}>
        <Image source={require("../../assets/brand/receipt-2026.png")} accessible={false}
          resizeMode="contain" style={{ width: art, height: art / 1.25 }} />
        <View style={[styles.copy, wide && styles.flex]}>
          {/* The two-tone split is English word order; other languages get one translated line. */}
          <Text style={styles.heading}>{language === "en"
            ? <>Request your <Text style={styles.gold}>2026 tax receipt</Text></>
            : "Request your 2026 tax receipt"}</Text>
          <Text style={styles.detail}>Submit your donation details now. If your email app opens, tap Send.</Text>
          <Text style={styles.timing}>Receipts will be issued in January or February.</Text>
          <Text style={styles.action}>Request a tax receipt</Text>
        </View>
      </LinearGradient>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pressed: { opacity: 0.85 },
  poster: { alignItems: "center", gap: 12, padding: 20, borderRadius: 24 },
  wide: { flexDirection: "row", gap: 20 },
  flex: { flex: 1 },
  copy: { alignItems: "center", gap: 12 },
  heading: { fontFamily: displayFace, fontSize: 30, color: "#fff8e4", textAlign: "center" },
  gold: { color: "#f4cd80", fontStyle: "italic" },
  detail: { fontSize: 16, color: "#fff", textAlign: "center" },
  timing: { fontSize: 14, color: "#d1e8e9", textAlign: "center" },
  action: { color: "#032436", backgroundColor: "#f4cd80", fontSize: 16, fontWeight: "700",
    textAlign: "center", paddingHorizontal: 20, paddingVertical: 14, borderRadius: 26, overflow: "hidden" }
});
