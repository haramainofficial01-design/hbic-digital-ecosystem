"use client";
import { academyCelebrationPresentation, academyStarMonthLabel, academyStarCategories, type AcademyStarMonth } from "@hbic/shared";
import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Play } from "lucide-react";
import styles from "./AcademyStars.module.css";

export function AcademyStars({ months, registrationHref = "/quran-academy", grouped = false }: { months: AcademyStarMonth[]; registrationHref?: string; grouped?: boolean }) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const expiry = Math.min(...months.map(row => Date.parse(row.photosUntil || "")).filter(at => at > Date.now()));
    const refresh = () => setNow(new Date());
    const timer = Number.isFinite(expiry) ? setTimeout(refresh, Math.min(2_147_483_647, expiry - Date.now() + 30)) : undefined;
    document.addEventListener("visibilitychange", refresh);
    return () => { clearTimeout(timer); document.removeEventListener("visibilitychange", refresh); };
  }, [months, now]);
  const { featured, previous } = academyCelebrationPresentation(months, now);
  if (!featured) return null;
  return <section className={grouped ? styles.grouped : `section ${styles.section}`} aria-labelledby="academy-stars-title">
    <div className={styles.heading}>
      {grouped ? <><h3 id="academy-stars-title">Star of the Month</h3><p>{academyStarMonthLabel(featured.month)}</p></> :
        <><h2 id="academy-stars-title">Star of the Month</h2><p>HBIC Qur’an Academy</p></>}
    </div>
    <div className={styles.month}>
      {!grouped && <h3>{academyStarMonthLabel(featured.month)}</h3>}
      <div className={styles.students}>{academyStarCategories.map(({ side, label }) => {
        const winner = featured.winners.find(entry => entry.side === side);
        return <figure key={side} className={side === "sisters" ? styles.sisters : undefined}>
          <figcaption><span className={styles.category}>{label}</span>{winner?.name ?? "To be announced!"}</figcaption>
          {winner?.photoUrl && <img src={winner.photoUrl} alt={`${winner.name}, HBIC Qur’an Academy Star of the Month`} loading="lazy" decoding="async" width={900} height={1050} />}
        </figure>;
      })}</div>
      {featured.highlightUrl ? <a className={styles.reel} href={featured.highlightUrl} target="_blank" rel="noopener noreferrer">
        <span className={styles.play} aria-hidden="true"><Play size={22} fill="currentColor" /></span>
        <span className={styles.reelCopy}><strong>Watch the class celebration</strong><span>{academyStarMonthLabel(featured.month)} · Instagram</span></span>
        <ArrowUpRight className={styles.arrow} size={22} aria-hidden="true" />
      </a> : null}
    </div>
    {previous.length > 0 && <div className={styles.archive}>
      <h3>Previous Months’ Winners</h3>
      {previous.map(row => <div key={row.month}><h4>{academyStarMonthLabel(row.month)}</h4><ul>
        {row.winners.map(winner => <li key={winner.side}>{academyStarCategories.find(({ side }) => side === winner.side)?.label}: {winner.name}</li>)}
      </ul></div>)}
    </div>}
    {!grouped && <div className={styles.registration}><div><h3>A place to learn and grow.</h3><p>Qur’an reading, recitation and good character.</p></div><Link className="button primary" href={registrationHref}>Register for HBIC Qur’an Academy <span aria-hidden="true">↗</span></Link></div>}
  </section>;
}
