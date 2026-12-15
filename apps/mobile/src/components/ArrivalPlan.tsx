import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  congregationalPrayerOrder,
  resolvedMasjidTimeZone,
  timeToDate,
  dateStringInTimeZone,
  type PrayerName,
} from "@hbic/shared";
import { useEffect, useState } from "react";
import { Pressable, View, StyleSheet } from "react-native";
import { Text } from "../i18n/LocalizedText";
import { NativeGlassSurface } from "./NativeGlassSurface";
import { useAppLanguage } from "../i18n/LanguageProvider";

type Key = Exclude<PrayerName, "sunrise">;
const storageKey = "hbic.trip.v1";
export function ArrivalPlan({
  prayer,
  day,
  iqamah,
  now,
  select,
}: {
  prayer: Key;
  day: string;
  iqamah?: string;
  now: Date;
  select: (key: Key) => void;
}) {
  const { t } = useAppLanguage();
  const [open, expand] = useState(false);
  const [pins, pin] = useState<Key[]>([]);
  const [travel, change] = useState(10);
  const [early, adjust] = useState(5);
  const [status, ready] = useState("loading");
  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(storageKey)
      .then((raw) => {
        if (!active) return;
        const data = JSON.parse(raw || "{}");
        if (Array.isArray(data.pins))
          pin(congregationalPrayerOrder.filter((p) => data.pins.includes(p)));
        if (
          Number.isInteger(data.travel) &&
          data.travel >= 1 &&
          data.travel <= 90
        )
          change(data.travel);
        if ([0, 5, 10, 15].includes(data.early)) adjust(data.early);
        ready("saved");
      })
      .catch(() => {
        if (active) ready("session");
      });
    return () => {
      active = false;
    };
  }, []);
  useEffect(() => {
    if (status === "saved")
      void AsyncStorage.setItem(
        storageKey,
        JSON.stringify({ pins, travel, early }),
      ).catch(() => ready("session"));
  }, [status, pins, travel, early]);
  const at = iqamah && timeToDate(day, iqamah);
  const leave = at && new Date(at.getTime() - (travel + early) * 60000);
  const pinned = pins.includes(prayer);
  const depart =
    leave &&
    new Intl.DateTimeFormat("en-CA", {
      hour: "numeric",
      minute: "2-digit",
      timeZone: resolvedMasjidTimeZone(leave),
    }).format(leave);
  const button = (label: string, action: () => void, active = false) => (
    <Pressable
      accessibilityRole="button"
      key={label}
      onPress={action}
      style={({ pressed }) => [
        styles.button,
        (pressed || active) && { backgroundColor: "#ffe3a7" },
      ]}
    >
      {({ pressed }) => (
        <Text
          style={{
            color: pressed || active ? "#062538" : "white",
            fontWeight: "600",
          }}
        >
          {label}
        </Text>
      )}
    </Pressable>
  );
  return (
    <NativeGlassSurface
      style={{
        borderRadius: 18,
        overflow: "hidden",
        backgroundColor: "#061d32cc",
      }}
    >
      <View style={{ padding: 10, gap: 8, backgroundColor: "#031c32bc" }}>
        <View style={styles.row}>
          {button(
            open ? "Close planner" : "Plan my trip",
            () => expand(!open),
            open,
          )}
          {pins.map((key) => button(t(key), () => select(key), key === prayer))}
        </View>
        {open && (
          <>
            {button((pinned ? "Unpin " : "Pin ") + t(prayer), () =>
              pin(
                pinned ? pins.filter((k) => k !== prayer) : [...pins, prayer],
              ),
            )}
            <View style={styles.row}>
              {button("−", () => change(Math.max(1, travel - 1)))}
              <Text style={styles.text}>Travel · {travel} min</Text>
              {button("+", () => change(Math.min(90, travel + 1)))}
            </View>
            <Text style={styles.text}>Arrive before Iqamah</Text>
            <View style={styles.row}>
              {[0, 5, 10, 15].map((m) =>
                button(m + " min", () => adjust(m), early === m),
              )}
            </View>
            <Text
              accessibilityLiveRegion="polite"
              style={[styles.text, { color: "#ffe3a7" }]}
            >
              {!leave || !at
                ? "Iqamah unavailable"
                : at <= now
                  ? "Iqamah has passed"
                  : leave <= now
                    ? "Departure time has passed"
                    : `Leave by ${depart} ${dateStringInTimeZone(leave) === dateStringInTimeZone(now) ? "today" : "tomorrow"} for ${t(prayer)}`}
            </Text>
            {status === "session" && (
              <Text style={styles.text}>For this visit only</Text>
            )}
          </>
        )}
      </View>
    </NativeGlassSurface>
  );
}
const styles = StyleSheet.create({
  row: { flexDirection: "row", flexWrap: "wrap", gap: 6, alignItems: "center" },
  text: { color: "white", fontWeight: "600" },
  button: {
    minHeight: 44,
    minWidth: 44,
    paddingHorizontal: 11,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 16,
    backgroundColor: "#ffffff1c",
  },
});
