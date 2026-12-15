import { addDays, resolveHijriDate, type HijriSettings } from "@hbic/shared";
import { Pressable, Text, View, StyleSheet } from "react-native";
import { NativeGlassSurface } from "./NativeGlassSurface";

export function MoonWeek({
  today,
  date,
  choose,
  settings,
}: {
  today: string;
  date: string;
  choose: (date: string) => void;
  settings: HijriSettings;
}) {
  const noon = (key: string) => new Date(key + "T12:00:00Z");
  const start = addDays(date, -noon(date).getUTCDay());
  const selected = resolveHijriDate(noon(date), settings);
  const label = (key: string) =>
    noon(key).toLocaleDateString("en-CA", {
      timeZone: "UTC",
      month: "short",
      day: "numeric",
    });
  return (
    <NativeGlassSurface style={{ borderRadius: 20, overflow: "hidden" }}>
      <View style={{ backgroundColor: "#06283bef", padding: 12, gap: 12 }}>
        <Text
          style={{ color: "#ffe2a2", fontSize: 19, fontWeight: "600" }}
          accessibilityLiveRegion="polite"
        >
          {label(date)} · {selected?.label}
        </Text>
        <View style={s.row}>
          {Array.from({ length: 7 }, (_, i) => {
            const key = addDays(start, i),
              h = resolveHijriDate(noon(key), settings);
            const phase = Math.round((((h?.day ?? 1) - 0.5) / 29.53) * 8) % 8;
            return (
              <Pressable
                key={key}
                accessibilityRole="button"
                accessibilityLabel={label(key) + " " + (h?.label ?? "")}
                accessibilityState={{ selected: date === key }}
                style={[
                  s.cell,
                  date === key && { backgroundColor: "#ffffff29" },
                ]}
                onPress={() => choose(key)}
              >
                <Text style={s.white}>
                  {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"][i]}
                </Text>
                <Text allowFontScaling={false} style={{ fontSize: 21 }}>
                  {h
                    ? ["🌑", "🌒", "🌓", "🌔", "🌕", "🌖", "🌗", "🌘"][phase]
                    : "—"}
                </Text>
                <Text style={s.white}>{noon(key).getUTCDate()}</Text>
              </Pressable>
            );
          })}
        </View>
        <View style={s.row}>
          {[-7, 0, 7].map((n) => (
            <Pressable
              key={n}
              accessibilityRole="button"
              style={s.cell}
              onPress={() => choose(n ? addDays(date, n) : today)}
            >
              <Text style={{ color: "#ffe2a2", textAlign: "center" }}>
                {n === 0 ? "Today" : n < 0 ? "‹ Week" : "Week ›"}
              </Text>
            </Pressable>
          ))}
        </View>
        <Text style={s.white}>Approximate moon phases · Calgary</Text>
      </View>
    </NativeGlassSurface>
  );
}
const s = StyleSheet.create({
  row: { flexDirection: "row", flexWrap: "wrap" },
  cell: {
    flex: 1,
    minWidth: 34,
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 7,
    gap: 5,
    borderRadius: 14,
  },
  white: { color: "#fff", fontSize: 13 },
});
