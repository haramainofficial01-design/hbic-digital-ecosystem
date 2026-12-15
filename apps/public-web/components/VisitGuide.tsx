"use client";

import { plazaTiles, visitDirections, visitStops } from "@hbic/shared";
import { ArrowRight, MapPin, Pause, Play, RotateCcw } from "lucide-react";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import styles from "./VisitGuide.module.css";

export function VisitGuide({ address, phone }: { address: string; phone: string }) {
  const [step, setStep] = useState(0);
  const swipe = useRef<[number, number] | null>(null);
  const [zoom, setZoom] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  const { google, apple } = visitDirections(address);
  const current = visitStops[step];
  const last = step === visitStops.length - 1;
  const select = (index: number) => { setPlaying(false); setZoom(false); setStep(index); };

  useEffect(() => {
    if (!playing) return;
    const timer = window.setTimeout(() => {
      if (last) setPlaying(false);
      else setStep(step + 1);
    }, 6000);
    const pause = () => { if (document.hidden) setPlaying(false); };
    document.addEventListener("visibilitychange", pause);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", pause);
    };
  }, [playing, last, step]);

  return <section id="visit" className={styles.guide} aria-label="Visit Masjid Bilal">
    <div className={styles.viewer}>
      <div className={styles.scene} data-stop={step} data-zoom={zoom}
        onTouchStart={e => { swipe.current = [e.touches[0].clientX, e.touches[0].clientY]; }}
        onTouchEnd={e => {
          if (!swipe.current || e.touches.length) return;
          const dx = e.changedTouches[0].clientX - swipe.current[0];
          const dy = e.changedTouches[0].clientY - swipe.current[1];
          swipe.current = null;
          if (Math.abs(dx) > Math.max(45, Math.abs(dy)*1.5))
            select(Math.max(0, Math.min(visitStops.length-1, step + (dx < 0 ? 1 : -1))));
        }}>
        {step < 2 && failed ? <div className={styles.fallback}>
          <p>Aerial view unavailable</p>
          <button onClick={() => { setRetry(retry + 1); setFailed(false); }}>Reload map</button>
        </div> : step < 2 ? <>
          <svg key={retry} viewBox="0 0 660 540" role="img" aria-label={current.alt} className={styles.map}>
            <g className={styles.camera}>
              {plazaTiles.map((url, i) => (
                <image key={url} href={url} x={i % 3 * 256} y={Math.floor(i / 3) * 256}
                  width="256.5" height="256.5" onError={() => { setPlaying(false); setFailed(true); }} />
              ))}
              <path className={styles.shadow} d="M610 489 H530 Q501 489 501 460 V392 Q501 375 479 375 H393" />
              <path className={styles.route} pathLength="1" d="M610 489 H530 Q501 489 501 460 V392 Q501 375 479 375 H393" />
              <circle cx="393" cy="375" r="10" fill="#073347" stroke="#fff3ce" strokeWidth="5" />
              <g className={styles.marker} transform={step ? "translate(398 293)" : "translate(229 120)"}>
                <circle r="28" fill="#083448" stroke="white" strokeWidth="3" />
                {step ? <text fill="white" textAnchor="middle" y="11" fontSize="32" fontWeight="700">P</text> :
                  <MapPin x="-16" y="-16" width="32" height="32" color="white" />}
              </g>
            </g>
          </svg>
          <small>© The City of Calgary · Aerial imagery</small>
        </> : <Image key={step} src={step === 2 ? "/photos/hbic-entrance.jpg" : "/photos/prayer-hall.png"}
          alt={current.alt} fill sizes="(max-width: 860px) 100vw, 680px" />}
        {(step >= 2 || !failed) && <button className={styles.zoom} aria-pressed={zoom}
          onClick={() => { setPlaying(false); setZoom(!zoom); }}>{zoom ? "Reset view" : "Zoom in"}</button>}
      </div>
      <div className={styles.track} role="group" aria-label="Tour stops">
        {visitStops.map(({ label }, i) => <button key={label} aria-pressed={step === i} onClick={() => select(i)}>{label}</button>)}
      </div>
    </div>
    <div className={styles.copy}>
      <h1>Visit Masjid Bilal</h1>
      <p>{address}</p>
      <div className={styles.story} aria-live="polite" aria-atomic="true">
        <div key={step}>
          <h2>{current.title}</h2>
          <p>{current.hint}</p>
        </div>
      </div>
      <div className={styles.controls}>
        <button onClick={() => { setZoom(false); if (last && !playing) setStep(0); setPlaying(!playing); }}>
          {playing ? <Pause size={17} /> : <Play size={17} />}{playing ? "Pause" : last ? "Replay tour" : "Play tour"}
        </button>
        <button onClick={() => select(last ? 0 : step + 1)}>
          {last ? "Start over" : visitStops[step + 1].label}{last ? <RotateCcw size={17} /> : <ArrowRight size={18} />}
        </button>
      </div>
      <div className={styles.links}>
        <a href={google} target="_blank" rel="noreferrer">Google Maps</a>
        <a href={apple} target="_blank" rel="noreferrer">Apple Maps</a>
        <a href={`tel:${phone}`}>Call HBIC</a>
      </div>
    </div>
  </section>;
}
