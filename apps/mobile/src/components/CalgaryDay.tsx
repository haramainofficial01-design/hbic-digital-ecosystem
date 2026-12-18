import {
  congregationalPrayerOrder,
  dateStringInTimeZone,
  derivePrayerCelestialPosition,
  timeToDate,
  type PrayerName,
  type PrayerTime,
} from "@hbic/shared";
import { useMemo, useState } from "react";
import { Pressable, Image, View, StyleSheet, PanResponder } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { Text } from "../i18n/LocalizedText";

type Key = Exclude<PrayerName, "sunrise">;
export function CalgaryDay({
  prayer,
  now,
  selected,
  onPick,
}: {
  prayer: PrayerTime;
  now: Date;
  selected: Key | null;
  onPick: (key: Key | null) => void;
}) {
  const day = dateStringInTimeZone(now);
  const data = useMemo(() => {
    const at = (key: PrayerName) => timeToDate(day, prayer[key]);
    const start = timeToDate(day, "12:00 AM")!.getTime();
    const stops = congregationalPrayerOrder.flatMap((key) => {
      const d = at(key);
      return d ? [{ key, m: (d.getTime() - start) / 60000 }] : [];
    });
    return {
      start,
      stops,
      sunrise: at("sunrise"),
      maghrib: at("maghrib"),
      fajr: at("fajr"),
      isha: at("isha"),
    };
  }, [day, prayer]);
  const [drag, setDrag] = useState<number | null>(null);
  const [preview, setPreview] = useState<{
    key: Key;
    m: number;
    day: string;
  } | null>(null);
  const [width, resize] = useState(0);
  const current = selected
    ? data.stops.find((s) => s.key === selected)?.m
    : undefined;
  const minute =
    drag ??
    (preview && preview.key === selected && preview.day === day
      ? preview.m
      : null) ??
    current ??
    Math.floor((now.getTime() - data.start) / 60000);
  const gestures = useMemo(() => {
    const value = (x: number) =>
      Math.round(1439 * Math.max(0, Math.min(1, x / Math.max(1, width))));
    return PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) =>
        Math.abs(g.dx) > 4 && Math.abs(g.dx) > Math.abs(g.dy) * 1.3,
      onPanResponderMove: (e) => setDrag(value(e.nativeEvent.locationX)),
      onPanResponderRelease: (e) => {
        const m = value(e.nativeEvent.locationX);
        if (data.stops.length) {
          const { key } = data.stops.reduce((a, b) =>
            Math.abs(a.m - m) <= Math.abs(b.m - m) ? a : b,
          );
          setPreview({ key, m, day });
          onPick(key);
        }
        setDrag(null);
      },
      onPanResponderTerminate: () => setDrag(null),
    });
  }, [width, data, day, onPick]);
  if (!data.sunrise || !data.maghrib || !data.stops.length) return null;
  const sun = derivePrayerCelestialPosition(
    data,
    new Date(data.start + minute * 60000),
  );
  const clock = `${Math.floor(minute / 60) % 12 || 12}:${String(minute % 60).padStart(2, "0")} ${minute < 720 ? "AM" : "PM"}`;
  return (
    <View style={{ gap: 5 }}>
      <View style={styles.row}>
        {selected ? (
          <Pressable
            accessibilityRole="button"
            hitSlop={10}
            onPress={() => {
              setPreview(null);
              onPick(null);
            }}
          >
            <Text style={styles.label}>Return to now</Text>
          </Pressable>
        ) : (
          <Text style={styles.label}>Drag to explore</Text>
        )}
        <Text style={styles.label}>Calgary · {clock}</Text>
      </View>
      <View
        {...gestures.panHandlers}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel="Calgary prayer timeline"
        accessibilityValue={{ text: clock }}
        accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
        onAccessibilityAction={(e) => {
          const after = e.nativeEvent.actionName === "increment";
          const stop = after
            ? data.stops.find((s) => s.m > minute)
            : data.stops
                .slice()
                .reverse()
                .find((s) => s.m < minute);
          if (stop) {
            setPreview(null);
            onPick(stop.key);
          }
        }}
        onLayout={(e) => resize(e.nativeEvent.layout.width)}
        style={{ height: 144 }}
      >
        <View
          pointerEvents="none"
          style={{ height: 132, overflow: "hidden", borderRadius: 12 }}
        >
          <LinearGradient
            colors={[
              `rgba(21,112,179,${sun.altitude.toFixed(3)})`,
              `rgba(192,230,247,${sun.altitude.toFixed(3)})`,
              `rgba(255,170,93,${(sun.visibility * sun.warmth).toFixed(3)})`,
            ]}
            locations={[0, 0.62, 1]}
            style={StyleSheet.absoluteFill}
          />
          <View
            style={{
              position: "absolute",
              left: Math.max(0, ((width - 20) * minute) / 1439),
              bottom: sun.visibility >= .7 ? Math.min(width * 0.245, 94) + 15 * sun.altitude : 104,
            }}
          >
            {sun.visibility >= .7 ? (
              <View
                style={{
                  width: 18,
                  height: 18,
                  borderRadius: 9,
                  backgroundColor: "#ffdf94",
                  opacity: sun.visibility,
                }}
              />
            ) : (
              <Ionicons name="moon" size={18} color="#ffe4a4" />
            )}
          </View>
          <View
            style={[styles.city, { height: Math.min(width * 9 / 32, 108) }]}
          >
            <Image
              source={require("../../assets/calgary/day.png")}
              fadeDuration={0}
              resizeMode="stretch"
              style={styles.layer}
            />
            <Image
              source={require("../../assets/calgary/night.png")}
              fadeDuration={0}
              resizeMode="stretch"
              style={[styles.layer, { opacity: 1 - sun.visibility }]}
            />
            <LinearGradient colors={["transparent", "#061c32ee"]} style={{ position: "absolute", bottom: 0, width: "100%", height: "45%" }} />
          </View>
        </View>
        <View
          pointerEvents="none"
          style={{ height: 1, backgroundColor: "#ffffff77" }}
        >
          {data.stops.map((s) => (
            <View
              key={s.key}
              style={{
                position: "absolute",
                left: ((width - 5) * s.m) / 1439,
                top: -2,
                width: 5,
                height: 5,
                borderRadius: 3,
                backgroundColor: "#fff2cf",
              }}
            />
          ))}
          <View
            style={{
              position: "absolute",
              left: Math.max(0, ((width - 20) * minute) / 1439),
              top: -10,
              width: 20,
              height: 20,
              borderRadius: 10,
              borderWidth: 3,
              borderColor: "#ffedc8",
              backgroundColor: "#064358",
            }}
          />
        </View>
      </View>
      <View style={styles.row}>
        <Text style={styles.label}>Sunrise {prayer.sunrise}</Text>
        <Text style={styles.label}>Maghrib {prayer.maghrib}</Text>
      </View>
    </View>
  );
}
const styles = StyleSheet.create({
  city: {
    position: "absolute",
    bottom: 0,
    width: "100%",
  },
  layer: { position: "absolute", width: "100%", height: "100%" },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 6,
  },
  label: {
    color: "#e9f6fa",
    fontSize: 12,
    fontWeight: "600",
    fontVariant: ["tabular-nums"],
  },
});
