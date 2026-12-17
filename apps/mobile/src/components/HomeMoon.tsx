import { dateStringInTimeZone, type HijriSettings } from "@hbic/shared";
import { useRouter } from "expo-router";
import { useState } from "react";
import { useVisibleClock } from "../services/useVisibleClock";
import { MoonWeek } from "./MoonWeek";

export function HomeMoon({ settings }: { settings: HijriSettings }) {
  const today = dateStringInTimeZone(useVisibleClock(60000));
  const [preview, setPreview] = useState<{day: string; date: string}>();
  const router = useRouter();
  return <MoonWeek
    today={today}
    settings={settings}
    date={preview?.day === today ? preview.date : today}
    choose={date => setPreview({ day: today, date })}
    openCalendar={() => router.push("/hijri-calendar" as never)}
  />;
}
