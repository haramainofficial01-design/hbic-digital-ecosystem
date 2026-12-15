import {
  congregationalPrayerOrder,
  dateStringInTimeZone,
  derivePrayerCelestialPosition,
  timeToDate,
  type PrayerName,
  type PrayerTime,
} from "@hbic/shared";
import { memo, useMemo, useState } from "react";
import { View, StyleSheet, PanResponder } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { Text } from "../i18n/LocalizedText";

type Key = Exclude<PrayerName, "sunrise">;
const skyline = [
  9, 12, 19, 16, 23, 12, 31, 20, 39, 44, 24, 53, 13, 0, 20, 45, 33, 20, 26, 17,
  13, 20, 8,
];
const Downtown = memo(function Downtown({ night }: { night: boolean }) {
  return (
    <View pointerEvents="none" style={styles.city}>
      {skyline.map((h, i) =>
        i === 13 ? (
          <View key={i} style={{ flex: 1, alignItems: "center" }}>
            <View
              style={{ width: 2, height: 13, backgroundColor: "#e87a56" }}
            />
            <View
              style={{
                width: 16,
                height: 7,
                borderTopWidth: 2,
                borderBottomWidth: 2,
                borderColor: "#de6443",
                backgroundColor: night ? "#ffde94" : "#082335",
              }}
            />
            <View
              style={{ width: 5, height: 32, backgroundColor: "#061d2e" }}
            />
          </View>
        ) : (
          <View
            key={i}
            style={{
              flex: i === 15 ? 1.7 : 1,
              height: h,
              backgroundColor: i % 3 ? "#072237" : "#103349",
              borderTopLeftRadius: i === 15 ? 10 : 0,
              borderTopRightRadius: i === 15 ? 10 : 0,
              overflow: "hidden",
            }}
          >
            {night && (
              <View
                style={{
                  height: 2,
                  width: "55%",
                  marginTop: 5,
                  marginLeft: 2,
                  backgroundColor: i % 2 ? "#ffe3a2" : "#90acb8",
                }}
              />
            )}
            {i === 15 &&
              [-21, 21].map((angle) => (
                <View
                  key={angle}
                  style={{
                    position: "absolute",
                    height: 52,
                    width: 1,
                    left: "50%",
                    backgroundColor: "#69939e",
                    transform: [{ rotate: angle + "deg" }],
                  }}
                />
              ))}
          </View>
        ),
      )}
    </View>
  );
});

export function CalgaryDay({
  prayer,
  now,
  selected,
  onPick,
}: {
  prayer: PrayerTime;
  now: Date;
  selected: Key | null;
  onPick: (key: Key) => void;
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
  const [width, resize] = useState(0);
  const current = selected
    ? data.stops.find((s) => s.key === selected)?.m
    : undefined;
  const minute =
    drag ?? current ?? Math.floor((now.getTime() - data.start) / 60000);
  const pick = (m: number) => {
    if (data.stops.length)
      onPick(
        data.stops.reduce((a, b) =>
          Math.abs(a.m - m) <= Math.abs(b.m - m) ? a : b,
        ).key,
      );
  };
  const gestures = useMemo(() => {
    const value = (x: number) =>
      Math.round(1439 * Math.max(0, Math.min(1, x / Math.max(1, width))));
    return PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) =>
        Math.abs(g.dx) > 4 && Math.abs(g.dx) > Math.abs(g.dy) * 1.3,
      onPanResponderMove: (e) => setDrag(value(e.nativeEvent.locationX)),
      onPanResponderRelease: (e) => {
        pick(value(e.nativeEvent.locationX));
        setDrag(null);
      },
      onPanResponderTerminate: () => setDrag(null),
    });
  }, [width, data, onPick]);
  if (!data.sunrise || !data.maghrib || !data.stops.length) return null;
  const sun = derivePrayerCelestialPosition(
    data,
    new Date(data.start + minute * 60000),
  );
  const clock = `${Math.floor(minute / 60) % 12 || 12}:${String(minute % 60).padStart(2, "0")} ${minute < 720 ? "AM" : "PM"}`;
  return (
    <View style={{ gap: 5 }}>
      <View style={styles.row}>
        <Text style={styles.label}>
          {drag !== null
            ? "Preview"
            : selected
              ? "Tap Now for live time"
              : "Drag to a prayer"}
        </Text>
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
          if (stop) onPick(stop.key);
        }}
        onLayout={(e) => resize(e.nativeEvent.layout.width)}
        style={{ height: 98 }}
      >
        <View
          pointerEvents="none"
          style={{ height: 88, overflow: "hidden", borderRadius: 12 }}
        >
          <LinearGradient
            colors={[
              "#031a3522",
              `rgba(61,170,205,${(sun.altitude * 0.85).toFixed(3)})`,
              `rgba(255,165,90,${(sun.warmth * sun.visibility).toFixed(3)})`,
            ]}
            style={StyleSheet.absoluteFill}
          />
          <View
            style={{
              position: "absolute",
              left: Math.max(0, ((width - 20) * minute) / 1439),
              bottom: 36 + 30 * sun.altitude,
            }}
          >
            {sun.visibility > 0 ? (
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
          <Downtown night={sun.visibility < 0.5} />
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
              left: Math.max(0, ((width - 16) * minute) / 1439),
              top: -8,
              width: 16,
              height: 16,
              borderRadius: 8,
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
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 1,
  },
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
