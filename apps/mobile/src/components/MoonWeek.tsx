import { displayFace } from "../theme/display";
import { addDays, resolveHijriDate, type HijriSettings } from "@hbic/shared";
import { Pressable, Text, View, StyleSheet } from "react-native";
import { NativeGlassSurface } from "./NativeGlassSurface";

export function MoonWeek({
  today,
  date,
  choose,
  settings,
  openCalendar,
}: {
  today: string;
  date: string;
  choose: (date: string) => void;
  settings: HijriSettings;
  openCalendar?: () => void;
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
        {openCalendar && <Pressable accessibilityRole="button" accessibilityLabel="Open Hijri calendar" onPress={openCalendar}
          style={[s.row,{alignItems:"center",justifyContent:"space-between",minHeight:44}]}>
          <Text style={{fontFamily:displayFace,color:"white",fontSize:23,fontWeight:"700"}}>Moon phases</Text>
          <Text style={s.white}>Calendar  ›</Text>
        </Pressable>}
        <Text
          style={{ color: "#ffe2a2", fontSize: 16, fontWeight: "600" }}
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
                accessibilityLabel={[label(key), h?.label, h && phases[phase]].filter(Boolean).join(", ")}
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
                {h ? <Phase index={phase} /> : <Text style={s.white}>—</Text>}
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
const phases = ["New moon", "Waxing crescent", "First quarter", "Waxing gibbous", "Full moon", "Waning gibbous", "Last quarter", "Waning crescent"];

function Phase({ index }: { index: number }) {
  const light = "#ffe6a5", shade = "#294758";
  const gibbous = index === 3 || index === 5;
  return <View accessible={false} style={{width:22,height:22,borderRadius:11,overflow:"hidden",backgroundColor:index===4 ? light : shade}}>
    {index !== 0 && index !== 4 && <>
      <View style={{position:"absolute",left:index<4 ? 11 : 0,width:11,height:22,backgroundColor:light}} />
      {index !== 2 && index !== 6 && <View style={{position:"absolute",left:0,width:22,height:22,borderRadius:11,transform:[{scaleX:0.707}],backgroundColor:gibbous ? light : shade}} />}
    </>}
  </View>;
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
