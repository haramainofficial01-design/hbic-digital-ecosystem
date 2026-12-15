"use client";

import {
  datePartsInTimeZone, derivePrayerCelestialPosition, timeToDate,
  congregationalPrayerOrder, dateStringInTimeZone, formatCountdown,
  timetableIqamah, getNextPrayerFocus, prayerLabels,
  type IqamahTime, type JumuahSchedule, type PrayerName, type PrayerTime
} from "@hbic/shared";
import { ArrowRight, CloudMoon, CloudSun, MoonStar, Sun, Sunset } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { startVisibleMinuteClock } from "../lib/visibleMinuteClock";
import { Downtown } from "./Downtown";
import styles from "./HomePrayer.module.css";

const symbols = { fajr: CloudMoon, dhuhr: Sun, asr: CloudSun, maghrib: Sunset, isha: MoonStar };

type HomePrayerProps = {
  prayer: PrayerTime;
  iqamah: IqamahTime;
  friday: JumuahSchedule;
  initialNow: string;
};

export function HomePrayer({ prayer, iqamah, friday, initialNow }: HomePrayerProps) {
  const [preview, setPreview] = useState<number | null>(null);
  const [now, setNow] = useState(() => new Date(initialNow));
  useEffect(() => {
    const clock = startVisibleMinuteClock(() => setNow(new Date()), () => !document.hidden);
    document.addEventListener("visibilitychange", clock.update);
    return () => {
      clock.stop();
      document.removeEventListener("visibilitychange", clock.update);
    };
  }, []);

  const next = useMemo(() => getNextPrayerFocus(prayer, iqamah, now), [prayer, iqamah, now]);
  const day = dateStringInTimeZone(now);
  const times = useMemo(() => {
    const at = (key: PrayerName) => timeToDate(day, prayer[key]);
    const start = timeToDate(day, "12:00 AM")!;
    const stops = congregationalPrayerOrder.flatMap(key => {
      const date = at(key);
      return date ? [{ key, minute: (date.getTime() - start.getTime()) / 60000 }] : [];
    });
    return { start, stops, fajr: at("fajr"), sunrise: at("sunrise"), maghrib: at("maghrib"), isha: at("isha") };
  }, [day, prayer]);
  useEffect(() => setPreview(null), [day]);
  const minute = preview ?? Math.floor((now.getTime() - times.start.getTime()) / 60000);
  const instant = new Date(times.start.getTime() + minute * 60000);
  const { hour, minute: mm } = datePartsInTimeZone(instant);
  const clock = `${hour % 12 || 12}:${String(mm).padStart(2, "0")} ${hour >= 12 ? "PM" : "AM"}`;
  const sun = derivePrayerCelestialPosition(times, instant);
  const selected = preview === null || !times.stops.length ? null : times.stops.reduce((a, b) =>
    Math.abs(b.minute - minute) < Math.abs(a.minute - minute) ? b : a).key;
  const daylight = !!times.sunrise && !!times.maghrib && times.maghrib > times.sunrise;
  const x = (date: Date) => (date.getTime() - times.start.getTime()) / 60000 / 1439 * 100;
  const rise = times.sunrise ? x(times.sunrise) : 0;
  const width = times.maghrib ? x(times.maghrib) - rise : 0;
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
                <span>{selected ? "Closest adhan today" :
                  `${upcomingDay ? "Tomorrow · " : ""}${formatCountdown(next.date, now)} to ${next.kind}`}</span>
              </div>
              <dl className={styles.pair}>
                <div><dt>Adhan</dt><dd>{adhanTime}</dd></div>
                <div><dt>Iqamah</dt><dd>{iqamahTime ?? "—"}</dd></div>
              </dl>
            </div>
          </div>
          {daylight && (
            <label className={styles.sky}>
              <span className={styles.readout}>
                <span>{preview === null ? "Drag to explore" : "Preview"}</span>
                <strong>Calgary · {clock}</strong>
              </span>
              <span className={styles.plot} aria-hidden="true" style={{
                background: `linear-gradient(transparent, rgba(64,178,210,${sun.altitude * .7})), radial-gradient(ellipse at ${rise + width * sun.progress}% 88%, rgba(255,170,93,${sun.visibility * sun.warmth}), transparent 68%)`
              }}>
                <Downtown light={sun.visibility} />
                <svg className={styles.arc} viewBox="0 0 100 60" preserveAspectRatio="none" width="100%" height="60">
                  <path d={Array.from({ length: 61 }, (_, i) =>
                    `${i ? "L" : "M"}${rise + width * i / 60} ${53 - 43 * Math.sin(Math.PI * i / 60)}`).join(" ")}
                    fill="none" stroke="#ffe4ac" strokeDasharray="3 4" vectorEffect="non-scaling-stroke" />
                </svg>
                {!sun.visibility && <MoonStar className={styles.moon} size={16} style={{ left: `${minute / 1439 * 100}%` }} />}
                <span className={styles.sun} style={{ left: `${rise + width * sun.progress}%`,
                  bottom: 35 + 43 * sun.altitude, opacity: sun.visibility,
                  backgroundColor: `hsl(${35 + sun.altitude * 15} 100% ${65 + sun.altitude * 21}%)` }} />
                {times.stops.map(stop => <i key={stop.key} style={{ left: `${stop.minute / 1439 * 100}%` }} />)}
              </span>
              <span className={styles.horizon}>
                <span>Sunrise {prayer.sunrise}</span><span>Maghrib {prayer.maghrib}</span>
              </span>
              <input type="range" min={0} max={1439} value={minute}
                aria-label="Explore Calgary prayer times" aria-valuetext={clock}
                onChange={event => setPreview(event.currentTarget.valueAsNumber)}
                onKeyDown={event => { if (event.key === "Escape") setPreview(null); }} />
            </label>
          )}
          <div className={styles.track} role="group" aria-label="Choose a prayer">
            <button type="button" aria-pressed={!selected} onClick={() => setPreview(null)}>Now</button>
            {times.stops.map(({ key, minute }) => {
              const Icon = symbols[key];
              return (
                <button key={key} type="button" aria-pressed={selected === key}
                  onClick={() => setPreview(minute)}>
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
