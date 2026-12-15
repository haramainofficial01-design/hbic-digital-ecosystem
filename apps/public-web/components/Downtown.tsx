import styles from "./HomePrayer.module.css";

// A compact west-facing silhouette, drawn on a 420-unit horizon.
const blocks = [[0,16,10],[18,19,15],[38,12,23],[52,9,17],[65,24,28],[91,11,14],[105,16,37],[123,22,24],[149,15,43],[166,12,51],[180,14,30],[197,20,36],[218,11,16],[244,18,24],[295,17,31],[315,16,23],[334,9,28],[346,17,17],[365,14,22],[382,19,13],[403,17,9]];
export function Downtown({ light }: { light: number }) {
  return <svg className={styles.city} viewBox="0 0 420 78" preserveAspectRatio="none" aria-hidden="true">
    <path fill="#96b7bd" opacity=".4" d="M0 54L33 43 49 47 77 33 94 40 113 31 135 42 157 38 230 50 285 37 316 45 354 34 365 38 378 36 420 51V78H0Z"/>
    <g fill="#0a293d">
      {blocks.map(([x,w,h]) => <rect key={x} x={x} y={78-h} width={w} height={h}/>)}
      <path d="M128 78V26L132 20H144V78M199 78V17L203 12H222V78M263 78V23Q280 12 293 24V78"/>
      <path d="M230 78L234 34L228 30V23H231V20H241V23H244V30L238 34L242 78Z"/>
      <path stroke="#e36b4b" strokeWidth="2" d="M236 20V6M228 24H244M228 29H244"/>
      <path stroke="#b2d2d4" opacity=".55" fill="none" d="M264 24L292 52 266 77M292 24L264 52 290 77M278 19L264 34 292 63 278 77M278 19L292 34 264 63 278 77M203 16V62M218 16V62M136 23V60"/>
    </g>
    <g opacity={1-light} fill="#ffe5a4">
      {blocks.map(([x,w,h]) => <path key={x} stroke="#ffe5a4" strokeWidth="1.6" strokeDasharray="2 4 1 3" d={`M${x+2} ${82-h}h${w-4}m0 5h-${w-4}`}/>)}
      <path d="M230 26h12v2h-12zM204 18h13v2h-13zM131 28h10v2h-10z"/>
      <circle cx="236" cy="6" r="1.5"/>
    </g>
  </svg>;
}
