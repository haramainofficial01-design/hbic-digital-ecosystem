import { Ionicons } from "@expo/vector-icons";
import { plazaTiles, visitStops } from "@hbic/shared";
import { useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Animated, PanResponder, AppState, Easing, Pressable, StyleSheet, View } from "react-native";
import { photoAssets } from "../constants/assets";
import { Image, Text } from "../i18n/LocalizedText";
import { useAppTheme } from "../theme/ThemeProvider";
import { AppButton } from "./AppButton";

export function VisitGuide() {
  const { theme } = useAppTheme();
  const [step, setStep] = useState(0);
  const [detail, enlarge] = useState(false);
  const [playing, play] = useState(false);
  const [failed, setFailed] = useState(false);
  const [reduced, setReduced] = useState(true);
  const swipe = useRef(PanResponder.create({
    onMoveShouldSetPanResponder: (_,g) => Math.abs(g.dx)>12 && Math.abs(g.dx)>Math.abs(g.dy)*1.4,
    onPanResponderRelease: (_,g) => {
      if(Math.abs(g.dx)<42)return;
      play(false); enlarge(false);
      setStep(n=>Math.max(0,Math.min(visitStops.length-1,n+(g.dx<0?1:-1))));
    }
  })).current;
  const zoom = useRef(new Animated.Value(1)).current;
  const current = visitStops[step];
  const last = step === visitStops.length - 1;
  const select = (n: number) => { enlarge(false); play(false); setStep(n); };

  useEffect(() => {
    let mounted = true;
    void AccessibilityInfo.isReduceMotionEnabled().then(value => { if (mounted) setReduced(value); }).catch(() => {});
    const motion = AccessibilityInfo.addEventListener("reduceMotionChanged", setReduced);
    const state = AppState.addEventListener("change", status => { if (status !== "active") play(false); });
    return () => { mounted = false; motion.remove(); state.remove(); };
  }, []);
  useEffect(() => {
    if (!playing) return;
    const timer = setTimeout(() => last ? play(false) : setStep(step + 1), 6000);
    return () => clearTimeout(timer);
  }, [playing, last, step]);
  useEffect(() => {
    const target = (step === 1 ? 1.44 : 1) * (detail ? 1.45 : 1);
    if (reduced) { zoom.setValue(target); return; }
    const animation = Animated.timing(zoom, { toValue: target, duration: 800, easing: Easing.out(Easing.cubic), useNativeDriver: true });
    animation.start();
    return () => animation.stop();
  }, [step, reduced, zoom, detail]);

  return <View style={styles.stack}>
    <View style={styles.scene} {...swipe.panHandlers}>
      {step > 1 ? <Animated.View style={[StyleSheet.absoluteFill,{ transform:[{scale:zoom}] }]}><Image source={step === 2 ? require("../../../public-web/public/photos/hbic-entrance.jpg") : photoAssets.prayerHall}
        style={{ width: "100%", height: "100%" }} resizeMode="cover" accessibilityLabel={current.alt} accessible /></Animated.View>
      : failed ? <AppButton label="Reload aerial view" icon="reload" onPress={() => setFailed(false)} />
      : <>
        <Animated.View accessible accessibilityLabel={current.alt} accessibilityRole="image"
          style={[StyleSheet.absoluteFill, { transform: [{ scale: zoom }] }]}>
          {plazaTiles.map((uri, i) => <Image key={uri} source={{ uri }} accessible={false}
            onError={() => { setFailed(true); play(false); }} resizeMode="stretch"
            style={{ position: "absolute", left: `${i % 3 * 25600 / 660}%`, top: `${Math.floor(i / 3) * 25600 / 540}%`,
              width: "38.92%", height: "47.6%" }} />)}
          <View style={[styles.pin, step === 1 ? { left: "60%", top: "54%" } : { left: "35%", top: "22%" }]}>
            <Ionicons name={step ? "car" : "location"} color="white" size={19} />
          </View>
        </Animated.View>
        <Text style={styles.credit}>© The City of Calgary</Text>
      </>}
      {(step>1 || !failed) && <Pressable accessibilityRole="button" onPress={()=>{play(false);enlarge(!detail)}} style={{position:"absolute",top:10,right:10,padding:13,borderRadius:24,backgroundColor:"#042436dd"}}>
        <Text style={{color:"white"}}>{detail?"Reset view":"Zoom in"}</Text>
      </Pressable>}
    </View>
    <View style={styles.row}>
      {visitStops.map(({ label }, i) => <Pressable key={label} accessibilityRole="button" accessibilityState={{ selected: step === i }}
        style={[styles.stop, { backgroundColor: step === i ? "#ffe6ac" : theme.colors.tintSoft }]} onPress={() => select(i)}>
        <Text style={{ fontWeight: "600", color: step === i ? "#062738" : theme.colors.text }}>{label}</Text>
      </Pressable>)}
    </View>
    <Text accessibilityLiveRegion="polite" style={{ color: theme.colors.text, fontSize: 22, fontWeight: "700" }}>{current.title}</Text>
    <Text style={{ color: theme.colors.muted, lineHeight: 22 }}>{current.hint}</Text>
    <View style={styles.row}>
      <AppButton style={styles.flex} label={playing ? "Pause" : last ? "Replay tour" : "Play tour"} icon={playing ? "pause" : "play"}
        onPress={() => { enlarge(false); if (last && !playing) setStep(0); play(!playing); }} />
      <AppButton style={styles.flex} label={last ? "Start over" : visitStops[step + 1].label} icon={last ? "reload" : "arrow-forward"}
        variant="secondary" onPress={() => select(last ? 0 : step + 1)} />
    </View>
  </View>;
}

const styles = StyleSheet.create({
  stack: { gap: 12 },
  scene: { alignSelf: "center", width: "100%", maxWidth: 660, aspectRatio: 660 / 540, backgroundColor: "#062738", borderRadius: 22, overflow: "hidden", justifyContent: "center", direction: "ltr" },
  pin: { position: "absolute", marginLeft: -16, marginTop: -16, width: 32, height: 32, alignItems: "center", justifyContent: "center", backgroundColor: "#073347", borderColor: "#fff", borderWidth: 2, borderRadius: 16 },
  credit: { position: "absolute", bottom: 0, right: 0, padding: 6, backgroundColor: "#062738", color: "#fff", fontSize: 11 },
  row: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  stop: { flexGrow: 1, alignItems: "center", justifyContent: "center", minHeight: 46, borderRadius: 12, padding: 8 },
  flex: { flexGrow: 1, flexBasis: 138 }
});
