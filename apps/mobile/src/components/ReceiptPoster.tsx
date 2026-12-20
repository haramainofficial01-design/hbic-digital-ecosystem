import { LinearGradient } from "expo-linear-gradient";
import { Pressable, StyleSheet, View, useWindowDimensions } from "react-native";
import { Image, Text } from "../i18n/LocalizedText";
import { displayFace } from "../theme/display";

export function ReceiptPoster({ onPress }: { onPress: () => void }) {
  const { width, fontScale } = useWindowDimensions();
  const wide = width >= 660 && fontScale <= 1.25;
  // Explicit sizes: aspectRatio with a percentage maxWidth let the art fill the card on phones.
  const art = wide ? Math.min(280, Math.round(width * 0.3)) : Math.min(200, width - 88);
  return (
    <Pressable onPress={onPress} accessibilityRole="button"
      accessibilityLabel="Request your 2026 donation tax receipt"
      accessibilityHint="Opens the tax receipt form"
      style={({ pressed }) => pressed && styles.pressed}>
      <LinearGradient colors={["#032436", "#0a515c", "#032436"]}
        start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
        style={[styles.poster, wide && styles.wide]}>
        <Image source={require("../../assets/brand/receipt-2026.png")} accessible={false}
          resizeMode="contain" style={{ width: art, height: art / 1.25 }} />
        <View style={[styles.copy, wide && styles.flex]}>
          <Text style={styles.heading}>Request your <Text style={styles.gold}>2026 tax receipt</Text></Text>
          <Text style={styles.detail}>Submit your donation details now. If your email app opens, tap Send.</Text>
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
  action: { color: "#032436", backgroundColor: "#f4cd80", fontSize: 16, fontWeight: "700",
    textAlign: "center", paddingHorizontal: 20, paddingVertical: 14, borderRadius: 26, overflow: "hidden" }
});
