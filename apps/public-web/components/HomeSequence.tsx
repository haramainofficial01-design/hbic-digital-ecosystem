"use client";
import { useState, useEffect, type ReactNode } from "react";
import { dateStringInTimeZone, inFajrSeason, featureFajrBreakfast, type HijriSettings } from "@hbic/shared";
import { startVisibleMinuteClock } from "../lib/visibleMinuteClock";
import { MoonCalendar } from "./MoonCalendar";

export function HomeSequence({ initialNow, settings, event, children }: {
  initialNow:string; settings:HijriSettings; event:ReactNode; children:ReactNode;
}) {
  const [now,setNow] = useState(() => new Date(initialNow));
  useEffect(() => {
    const clock = startVisibleMinuteClock(() => setNow(new Date()), () => !document.hidden);
    document.addEventListener("visibilitychange",clock.update);
    return () => { clock.stop(); document.removeEventListener("visibilitychange",clock.update); };
  },[]);
  const featured = featureFajrBreakfast(now);
  return <>
    {featured && event}
    <MoonCalendar today={dateStringInTimeZone(now)} settings={settings} />
    {children}
    {!featured && inFajrSeason(now) && event}
  </>;
}
