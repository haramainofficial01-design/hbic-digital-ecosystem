"use client";
import { academyCelebrationPresentation, academyStarMonthLabel, novemberAcademyCelebration, type AcademyStarMonth } from "@hbic/shared";
import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Play } from "lucide-react";
import styles from "./AcademyStars.module.css";

export function AcademyStars({ months, registrationHref = "/quran-academy" }: { months: AcademyStarMonth[]; registrationHref?: string }) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const expiry = Math.min(...months.map(row => Date.parse(row.photosUntil || "")).filter(at => at > Date.now()));
    const refresh = () => setNow(new Date());
    const timer = Number.isFinite(expiry) ? setTimeout(refresh, Math.min(2_147_483_647, expiry - Date.now() + 30)) : undefined;
    document.addEventListener("visibilitychange", refresh);
    return () => { clearTimeout(timer); document.removeEventListener("visibilitychange", refresh); };
  }, [months, now]);
  const { showNovember, featured, previous } = academyCelebrationPresentation(months, now);
  if (!showNovember && !featured) return null;
  return <section className={`section ${styles.section}`} aria-labelledby="academy-stars-title">
    <div className={styles.heading}><h2 id="academy-stars-title">Star of the Month</h2><p>HBIC Qur’an Academy</p></div>
    {showNovember && <div className={styles.celebration}>
      <img src={novemberAcademyCelebration.poster} alt={novemberAcademyCelebration.posterDescription} loading="lazy" decoding="async" width={1080} height={1350} />
      {!featured && <div className={styles.reveal}>
        <h3>November winners</h3>
        <dl>{["Brothers", "Sisters"].map(group => <div key={group}><dt>{group}</dt><dd>To be announced!</dd></div>)}</dl>
      </div>}
    </div>}
    {(featured ? [featured] : []).map(row => <div key={row.month} className={styles.month}>
      <h3>{academyStarMonthLabel(row.month)}</h3>
      <div className={styles.students}>{row.winners.map(winner => <figure key={winner.side} className={winner.side === "sisters" ? styles.sisters : undefined}>
        <figcaption>{winner.name}</figcaption>
        {winner.photoUrl ? <img src={winner.photoUrl} alt={`${winner.name}, HBIC Qur’an Academy Star of the Month`} loading="lazy" decoding="async" width={900} height={1050} /> : null}
      </figure>)}</div>
      {row.highlightUrl ? <a className={styles.reel} href={row.highlightUrl} target="_blank" rel="noopener noreferrer">
        <span className={styles.play} aria-hidden="true"><Play size={22} fill="currentColor" /></span>
        <span className={styles.reelCopy}><strong>Watch the class celebration</strong><span>{academyStarMonthLabel(row.month)} · Instagram</span></span>
        <ArrowUpRight className={styles.arrow} size={22} aria-hidden="true" />
      </a> : null}
    </div>)}
    {previous.length > 0 && <div className={styles.archive}>
      <h3>Previous Months’ Winners</h3>
      {previous.map(row => <div key={row.month}><h4>{academyStarMonthLabel(row.month)}</h4><ul>
        {row.winners.map(winner => <li key={winner.side}>{winner.name}</li>)}
      </ul></div>)}
    </div>}
    <div className={styles.registration}><div><h3>A place to learn and grow.</h3><p>Qur’an reading, recitation and good character.</p></div><Link className="button primary" href={registrationHref}>Register for HBIC Qur’an Academy <span aria-hidden="true">↗</span></Link></div>
  </section>;
}
