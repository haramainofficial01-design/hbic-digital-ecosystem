import { ReceiptNotice } from "../components/ReceiptNotice";
import { JumuahTimingNotice } from "../components/JumuahTimingNotice";
import { getPublishedPageContent as getPublishedContent } from "../lib/contentStore";
import { HomeSequence } from "../components/HomeSequence";
import { HomePrayer } from "../components/HomePrayer";
import { isQuranPublicEnabled } from "../lib/quranRelease";
import { PrayerTable } from "../components/PrayerTable";
import { SiteChrome } from "../components/SiteChrome";
import { WelcomeFilm } from "../components/WelcomeFilm";
import { AppLaunchPromotion } from "../components/AppLaunchPromotion";
import { AcademyStars } from "../components/AcademyStars";
import { getEffectiveJumuahDoorNotice, getPublicEvents, isVisibleItem } from "@hbic/shared";
import Image from "next/image";
import Link from "next/link";

export const revalidate = 300;

function eventImagePath(image: string) {
  return image === "summer-camp-2026.jpeg" || image === "quran-academy.jpeg" || image === "HBIC_Quran_Academy_2026-27_Poster.jpeg" ? `/photos/${image}` : `/media/images/${image}`;
}

export default async function HomePage() {
  const { content } = await getPublishedContent();
  const renderedAt = new Date().toISOString();
  const { donationCategories, iqamahTime, jumuahSchedule, prayerTime, settings } = content;
  const announcements = content.announcements.filter(isVisibleItem);
  const events = getPublicEvents(content);
  const breakfast = events.find(event => event.id === "event-rijal-al-fajr");
  const summerCamp = events.find((event) => event.id === "event-summer-camp-2026") ?? events.find((event) => event.featured) ?? events[0];
  const announcement = announcements.find((item) => item.pinned) ?? announcements[0];
  const featuredMedia = content.mediaItems.find((item) => item.visible && item.featured) ?? content.mediaItems.find((item) => item.visible);
  const jumuahDoorNotice = getEffectiveJumuahDoorNotice(
    jumuahSchedule,
    new Date(),
    content.featureFlags.jumuahDoorNoticeEnabled
  );
  const academyEnabled = process.env.ACADEMY_PREVIEW_ENABLED === "true";

  return (
    <SiteChrome settings={settings} contentVersion={content.version}>
      <section className="hero home-story-hero" aria-labelledby="home-story-heading">
        <div className="hero-panel">
          <Image className="hero-photo" style={{ pointerEvents: "none" }} src="/photos/prayer-hall.png" alt="" fill sizes="(max-width: 800px) 100vw, 1440px" priority />
          <div className="hero-content">
            <div className="home-place">
              <h1 id="home-story-heading">Masjid Bilal</h1>
              <Link href="/contact#visit">20 Saddlestone Drive NE, Calgary<br /><strong>Tour the plaza &amp; find parking →</strong></Link>
              <PrayerTable scheduleOnly prayerTime={prayerTime} iqamahTime={iqamahTime}
                hijriSettings={content.hijriSettings} showWhiteDays={content.featureFlags.whiteDaysEnabled} initialNow={renderedAt} />
            </div>
            <HomePrayer prayer={prayerTime} iqamah={iqamahTime} friday={jumuahSchedule} initialNow={renderedAt} />
          </div>
        </div>
        <HomeSequence settings={content.hijriSettings} initialNow={renderedAt} event={
          breakfast ? <section className="section home-feature-event">
            <div className="promo-card">
              {breakfast.image ? <Image src={eventImagePath(breakfast.image)} alt={`${breakfast.title} flyer`} width={1024} height={1280} sizes="(max-width: 800px) 100vw, 50vw" style={{ objectFit: "contain", height: "auto" }} /> : null}
              <div>
                <span className="kicker">FEATURED · {breakfast.category}</span>
                <h2>{breakfast.title}</h2>
                <p>{breakfast.summary ?? breakfast.description}</p>
                <div className="actions">
                  <a className="button primary" href="/rijal-al-fajr">Register or track prayers</a>
                  <a className="button light" href="/prayer-times">Check Fajr iqamah</a>
                  <a className="button light" href="/events">All events</a>
                </div>
              </div>
            </div>
          </section> : null
        }>
        <ReceiptNotice />
        <nav className="home-destinations" aria-label="Quick access">
          {isQuranPublicEnabled() ? <Link href="/quran">Read the Qur’an</Link> : null}
          {academyEnabled ? <Link href="/quran-academy">Qur’an Academy</Link> : null}
          <Link href="/events">Upcoming events</Link>
          <Link href="/about">About the masjid</Link>
          <div id="home-bilal" />
        </nav>
        </HomeSequence>
      </section>
      <JumuahTimingNotice announcements={content.announcements} />
      {academyEnabled ? (
        <section className="section home-academy" aria-labelledby="home-academy-heading">
          <div className="home-parent">
            <h2 id="home-academy-heading"><span aria-hidden="true"><Image src="/brand/academy-logo.png" width={360} height={360} alt="" unoptimized /></span>HBIC Qur’an Academy</h2>
            <div className="actions">
              <Link className="button primary" href="/quran-academy?entry=register#academy-account">Register a child</Link>
              <Link className="button secondary" href="/quran-academy?entry=manage#academy-account">Manage enrolment</Link>
            </div>
          </div>
          <AcademyStars months={content.academyStars ?? []} grouped />
        </section>
      ) : <AcademyStars months={content.academyStars ?? []} />}

      <WelcomeFilm />
      <AppLaunchPromotion />

      <section className="section home-current-section">
        <div className="home-section-intro"><span className="eyebrow">THE RHYTHM OF OUR WEEK</span><h2>Here for every day.</h2><p>Jumu&apos;ah, timely notices, and community life in one clear place.</p></div>
        <div className="grid home-current-grid">
          <div className="card dark wide home-current-jumuah">
            <span className="kicker">Jumu&apos;ah</span>
            <h3>Two khutbahs</h3>
            <p className="muted">
              First khutbah {jumuahSchedule.firstKhutbahTime}. Second khutbah {jumuahSchedule.secondKhutbahTime}.
              {jumuahDoorNotice ? ` ${jumuahDoorNotice.body}` : ""}
            </p>
            <a className="home-text-link" href="/prayer-times">View the full schedule <span aria-hidden="true">↗</span></a>
          </div>
          {announcement ? (
            <div className="card gold wide home-current-announcement">
              <span className="kicker">Announcement</span>
              <h3>{announcement.title}</h3>
              <p className="muted">{announcement.body}</p>
            </div>
          ) : null}
        </div>
      </section>

      {content.featureFlags.communityHubEnabled ? <section className="section compact-section">
        <h2>Community</h2>
        <p>One timely starting point for learning, events, volunteering, and community information.</p>
        <div className="grid">
          <div className="card wide gold">
            <span className="kicker">Community spotlight</span>
            <h3>{summerCamp?.title ?? "What’s happening at Masjid Bilal"}</h3>
            <p className="muted">{summerCamp?.summary ?? "See current events, Jumu'ah information, volunteer opportunities, and new community services."}</p>
            <div className="actions">
              <a className="button primary" href="/community">Open Community</a>
              <a className="button secondary" href="/events">View events</a>
            </div>
          </div>
        </div>
      </section> : null}

      {summerCamp && summerCamp.id !== "event-rijal-al-fajr" ? <section className="section home-feature-event">
        <div className="promo-card">
          {summerCamp.image ? <Image src={eventImagePath(summerCamp.image)} alt={`${summerCamp.title} flyer`} width={1024} height={1280} sizes="(max-width: 800px) 100vw, 50vw" style={{ objectFit: "contain", height: "auto" }} /> : null}
          <div>
            <span className="kicker">FEATURED · {summerCamp.category}</span>
            <h2>{summerCamp.title}</h2>
            <p>{summerCamp.summary ?? summerCamp.description}</p>
            <div className="actions">
              <a className="button primary" href={summerCamp.registrationLink || "/events"}>{summerCamp.id === "event-quran-academy" ? "Register Now" : "Learn More"}</a>
              <a className="button light" href="/events">All events</a>
            </div>
          </div>
        </div>
      </section> : null}

      <section className="section home-programs-section">
        <div className="home-section-intro"><span className="eyebrow">LEARN · GATHER · SERVE</span><h2>There is room for you here.</h2><p>Explore real programs and gatherings happening through the centre.</p></div>
        <div className="grid home-programs-grid">
          {events.slice(0, 3).map((event) => (
            <div className="card" key={event.id}>
              <span className="kicker">{event.category}</span>
              <h3>{event.title}</h3>
              <p className="muted">{event.date} · {event.startTime} · {event.description}</p>
              <a className="home-text-link" href="/events">Explore events <span aria-hidden="true">↗</span></a>
            </div>
          ))}
          <div className="card dark">
            <span className="kicker">Donate</span>
            <h3>{donationCategories[0]?.title ?? "General Donation"}</h3>
            <p className="muted">Support daily prayer services, classes, youth programs, and community work.</p>
            <div className="actions"><a className="button secondary" href="/donate">Donation options</a></div>
          </div>
        </div>
      </section>

      <section className="section compact-section home-media-section">
        <h2>Community Media</h2>
        <div className="grid">
          <div className="card wide media-preview">
            <Image src={featuredMedia?.posterUrl ?? "/media/videos/taraweeh-2025-recitation-poster.jpg"} alt={`${featuredMedia?.title ?? "Taraweeh 2025 Recitation"} poster`} width={720} height={440} sizes="(max-width: 800px) 100vw, 50vw" />
            <div>
              <span className="kicker">Featured clip</span>
              <h3>{featuredMedia?.title ?? "Taraweeh 2025 Recitation"}</h3>
              <p className="muted">{featuredMedia?.description ?? "Watch a beautiful Ramadan recitation moment from Masjid Bilal."}</p>
              <div className="actions"><a className="button primary" href="/media">Watch on Media Page</a></div>
            </div>
          </div>
        </div>
      </section>

      <section className="section home-final-invitation">
        <div className="home-final-image" role="img" aria-label="Prayer hall at Hazrat Bilal Islamic Centre" />
        <div className="home-final-copy">
          <span className="eyebrow">YOUR MASJID IN CALGARY</span>
          <h2>Come as you are.<br />Be part of what grows here.</h2>
          <p>Visit for prayer, meet your community, and find a place to contribute.</p>
          <div className="actions"><a className="button primary" href="/contact#visit">Plan your visit</a><a className="button secondary" href="/programs">Explore programs</a></div>
        </div>
      </section>
    </SiteChrome>
  );
}
