"use client";

import {
  congregationalPrayerOrder, dateStringInTimeZone, formatCountdown,
  timetableIqamah, getNextPrayerFocus, prayerLabels,
  type IqamahTime, type JumuahSchedule, type PrayerName, type PrayerTime
} from "@hbic/shared";
import { ArrowRight, CloudMoon, CloudSun, MoonStar, Sun, Sunset } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { startVisibleMinuteClock } from "../lib/visibleMinuteClock";
import styles from "./HomePrayer.module.css";

const symbols = { fajr: CloudMoon, dhuhr: Sun, asr: CloudSun, maghrib: Sunset, isha: MoonStar };

type HomePrayerProps = {
  prayer: PrayerTime;
  iqamah: IqamahTime;
  friday: JumuahSchedule;
  initialNow: string;
};

export function HomePrayer({ prayer, iqamah, friday, initialNow }: HomePrayerProps) {
  const [selected, setSelected] = useState<Exclude<PrayerName, "sunrise"> | null>(null);
  const [now, setNow] = useState(() => new Date(initialNow));
  useEffect(() => {
    const clock = startVisibleMinuteClock(() => setNow(new Date()), () => !document.hidden);
    document.addEventListener("visibilitychange", clock.update);
    return () => {
      clock.stop();
      document.removeEventListener("visibilitychange", clock.update);
    };
  }, []);

  const next = getNextPrayerFocus(prayer, iqamah, now);
  const name = selected ?? next?.name;
  const adhanTime = selected ? prayer[selected] : next?.adhanTime;
  const iqamahTime = selected ? timetableIqamah(selected, prayer, iqamah, now) : next?.iqamahTime;
  const upcomingDay = next && next.scheduleDate !== dateStringInTimeZone(now);
  return (
    <div className={styles.prayer} aria-label="Masjid Bilal prayer times" role="region" data-sky={name}>
      {next && name ? (
        <>
          <div aria-live="polite" aria-atomic="true">
            <div key={name + (selected ? "selected" : next.kind)} className={styles.focus}>
              <div className={styles.heading}>
                <h2>{prayerLabels[name]}</h2>
                <span>{selected ? "Today in Calgary" :
                  `${upcomingDay ? "Tomorrow · " : ""}${formatCountdown(next.date, now)} to ${next.kind}`}</span>
              </div>
              <dl className={styles.pair}>
                <div><dt>Adhan</dt><dd>{adhanTime}</dd></div>
                <div><dt>Iqamah</dt><dd>{iqamahTime ?? "—"}</dd></div>
              </dl>
            </div>
          </div>
          <div className={styles.track} role="group" aria-label="Choose a prayer">
            <button type="button" aria-pressed={!selected} onClick={() => setSelected(null)}>Now</button>
            {congregationalPrayerOrder.map(key => {
              const Icon = symbols[key];
              return (
                <button key={key} type="button" aria-pressed={selected === key}
                  onClick={() => setSelected(key)}>
                  <Icon size={20} strokeWidth={1.6} aria-hidden />
                  {prayerLabels[key]}
                </button>
              );
            })}
          </div>
        </>
      ) : <p>Prayer times are temporarily unavailable.</p>}
      <div className={styles.friday}>
        <span>Friday khutbahs</span>
        <strong>{friday.firstKhutbahTime} · {friday.secondKhutbahTime}</strong>
      </div>
      <Link href="/prayer-times">Full prayer schedule <ArrowRight size={19} aria-hidden /></Link>
    </div>
  );
}
