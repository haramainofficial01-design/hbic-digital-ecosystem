"use client";
import { addDays, resolveHijriDate, type HijriSettings } from "@hbic/shared";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useState } from "react";
import styles from "./MoonCalendar.module.css";

function Moon({ day }: { day: number }) {
  const angle = (day - .5) * Math.PI / 14.765;
  const curve = Math.cos(angle);
  const side = angle <= Math.PI ? 1 : 0;
  return <svg viewBox="0 0 40 40" aria-hidden="true">
    <circle cx="20" cy="20" r="19" fill="#355667"/>
    <path fill="#ffe7ad" d={`M20 1 A19 19 0 0 ${side} 20 39 A${Math.abs(19*curve)} 19 0 0 ${curve > 0 ? 1-side : side} 20 1`}/>
  </svg>;
}

export function MoonCalendar({ today, settings }: { today: string; settings: HijriSettings }) {
  const [offset, move] = useState(0);
  const date = (n: number) => new Date(addDays(today, n) + "T12:00:00Z");
  const label = (n: number, options: Intl.DateTimeFormatOptions) =>
    date(n).toLocaleDateString("en-CA", { ...options, timeZone: "UTC" });
  const start = offset - date(offset).getUTCDay();
  const selected = resolveHijriDate(date(offset), settings);
  return <section className={styles.calendar} aria-label="Islamic calendar">
    <header>
      <div aria-live="polite">
        <h3>{selected?.label ?? "Islamic calendar"}</h3>
        <span>{label(offset, { weekday:"long", month:"long", day:"numeric", year:"numeric" })}</span>
      </div>
      <div className={styles.controls}>
        <button aria-label="Previous week" onClick={() => move(offset-7)}><ChevronLeft/></button>
        <button onClick={() => move(0)}>Today</button>
        <button aria-label="Next week" onClick={() => move(offset+7)}><ChevronRight/></button>
      </div>
    </header>
    <div className={styles.week}>
      {Array.from({length:7}, (_,i) => {
        const n = start+i;
        const h = resolveHijriDate(date(n), settings);
        return <button key={n} aria-pressed={n === offset} aria-current={n === 0 ? "date" : undefined}
          aria-label={label(n, { dateStyle:"full" }) + (h ? ", " + h.label : "")} onClick={() => move(n)}>
          {label(n,{ weekday:"short" }).replace(".","")}
          {h && <Moon day={h.day}/>}
          {date(n).getUTCDate()}
        </button>;
      })}
    </div>
    <small>Illustrated moon phases follow the Hijri calendar. Local sightings may differ.</small>
  </section>;
}
