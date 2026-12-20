import assert from "node:assert/strict";
import test from "node:test";
import { build } from "esbuild";
import { createRequire } from "node:module";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

// Renders the real Home screen and ReceiptPoster through a small DOM adapter.
// Neighbouring components are markers so the test checks order and wiring,
// not physical-device pixels.
const root = path.resolve(import.meta.dirname, "../../..");
const mobile = path.join(root, "apps/mobile");
const g = globalThis as any;

const native = `import React from'react';
const flat=s=>Array.isArray(s)?Object.assign({},...s.map(flat)):s||{};
export const View=({children,style})=><div data-dir={flat(style).flexDirection}>{children}</div>;
export const Text=({children,style})=><span data-dir={flat(style).flexDirection}>{children}</span>;
export const Image=()=><img/>;
export const Pressable=({children,onPress,accessibilityLabel,accessibilityHint,style})=>{globalThis.presses[accessibilityLabel]=onPress;
  return <div role="button" aria-label={accessibilityLabel} aria-description={accessibilityHint} data-style={JSON.stringify(typeof style==='function'?style({pressed:false}):style)}>{children}</div>};
export const StyleSheet={create:x=>x,absoluteFill:{},absoluteFillObject:{}};
export const useWindowDimensions=()=>globalThis.dims;
class Value{constructor(v){this.v=v}interpolate(){return this}}
export const Animated={Value,View:({children})=><div>{children}</div>};
export const TextInput=()=>null;export const Alert={alert(){}};
export const AccessibilityInfo={isReduceMotionEnabled:async()=>true,addEventListener:()=>({remove(){}})};`;
const marker = (name: string) => `export const ${name}=()=><i data-marker="${name}"/>;`;
const stubs: Record<string, string> = {
  "react-native": native,
  "expo-linear-gradient": "export const LinearGradient=({children,style})=>{const s=Array.isArray(style)?Object.assign({},...style.filter(Boolean)):style;return <div data-gradient data-dir={s&&s.flexDirection}>{children}</div>}",
  "expo-router": "export const useRouter=()=>({push:to=>globalThis.routes.push(to)})",
  "@hbic/shared": `export const inFajrSeason=()=>globalThis.season;export const featureFajrBreakfast=()=>globalThis.featured;export const getPublicEvents=()=>globalThis.events;export const isVisibleItem=()=>true;export{translateUi}from'${root}/packages/shared/src/i18n/ui';`,
  "src/components/AppViewport": "export const useAppViewport=()=>globalThis.dims",
  "src/quran/macRuntime": "export const isMacQuranHost=false",
  "src/components/HomeMoon": marker("HomeMoon"),
  "src/theme/display": "export const displayFace='serif'",
  // Real LocalizedText + real translateUi; only the language choice is injected.
  "src/i18n/LanguageProvider": `import{translateUi}from'${root}/packages/shared/src/i18n/ui';export const useAppLanguage=()=>({language:globalThis.lang,isRtl:globalThis.lang!=='en',translate:x=>translateUi(globalThis.lang,x)})`,
  "src/i18n/dialogLanguage": "export const getDialogLanguage=()=>globalThis.lang",
  "src/services/useVisibleClock": "export const useVisibleClock=()=>new Date('2026-12-19T19:00:00Z')",
  "src/components/AppButton": "export const AppButton=({label,onPress})=>{globalThis.presses[label]=onPress;return <i data-marker=\"button\" data-label={label}/>}",
  "src/companion/BilalCompanion": marker("BilalLauncher"),
  "src/components/AppScreen": "export const AppScreen=({children})=><main>{children}</main>",
  "src/components/EventCard": "export const EventCard=({event})=><i data-marker=\"EventCard\" data-id={event.id}/>",
  "src/components/GlassCard": "export const GlassCard=({children})=><section>{children}</section>",
  "src/components/PrayerHero": marker("PrayerHero"),
  "src/components/AcademyStars": marker("AcademyStars"),
  "src/components/DesktopColumns": "export const DesktopColumns=({children})=><div data-columns>{children}</div>",
  "src/config/releaseFeatures": "export const academyEnabled=false,quranReaderAvailable=true",
  "src/components/WhiteDaysNotice": marker("WhiteDaysNotice"),
  "src/components/SectionHeader": marker("SectionHeader"),
  "src/constants/assets": "export const photoAssets={}",
  "src/services/content": "export const usePublishedContent=()=>({content:{announcements:[],donationCategories:[],mediaItems:[],hijriSettings:{}}})",
  "src/theme/theme": "export const spacing={sm:8,md:16,lg:24}",
  "src/theme/ThemeProvider": "export const useAppTheme=()=>({theme:{colors:{}}})",
  "src/rating/RatingCampaignHost": marker("RatingCampaignHost"),
  "src/rating/homeActivity": "export const noteRatingHomeInteraction=()=>{}"
};

let bundled: Promise<{ home: () => string; poster: () => string; wide: (w: number, s: number) => boolean; estimate: (w: number, s: number, mac: boolean) => number; art: (w: number, wide: boolean) => number }> | undefined;
function load() {
  return bundled ??= build({
    bundle: true, write: false, platform: "node", format: "cjs", jsx: "automatic", outdir: "out",
    external: ["react", "react-dom/server"], loader: { ".png": "empty" },
    stdin: { resolveDir: root, loader: "tsx", contents: `import React from'react';import{renderToStaticMarkup}from'react-dom/server';
import Home from'./apps/mobile/app/(tabs)/index';import{ReceiptPoster,receiptPosterWide,estimatedPosterWidth,receiptPosterArtWidth}from'./apps/mobile/src/components/ReceiptPoster';export const wide=receiptPosterWide;export const estimate=estimatedPosterWidth;export const art=receiptPosterArtWidth;
export const home=()=>renderToStaticMarkup(<Home/>);export const poster=()=>renderToStaticMarkup(<ReceiptPoster onPress={()=>globalThis.routes.push('poster')}/>);` },
    plugins: [{ name: "home-markers", setup(b) {
      b.onResolve({ filter: /.*/ }, args => {
        const absolute = args.path.startsWith(".") ? path.join(args.resolveDir, args.path) : args.path;
        const key = Object.keys(stubs).find(k => k.startsWith("src/") ? absolute === path.join(mobile, k) : args.path === k);
        return key ? { path: key, namespace: "stub" } : undefined;
      });
      b.onLoad({ filter: /.*/, namespace: "stub" }, args => ({ loader: "tsx", contents: `import React from'react';${stubs[args.path]}`, resolveDir: root }));
    } }]
  }).then(result => {
    const js = result.outputFiles.find(file => file.path.endsWith(".js"))!;
    const output = { exports: {} as any };
    new Function("require", "module", "exports", js.text)(createRequire(import.meta.url), output, output.exports);
    return output.exports;
  });
}

function reset(featured: boolean, season = true) {
  Object.assign(g, { lang: "en", presses: {}, routes: [], featured, season, dims: { width: 390, height: 844, fontScale: 1 },
    events: [{ id: "event-rijal-al-fajr", title: "Rijal al Fajr" }] });
}
const sequence = (html: string) => [...html.matchAll(/data-marker="(\w+)"(?: data-(?:label|id)="([^"]+)")?|aria-label="(Request your 2026 donation tax receipt)"/g)]
  .map(m => m[3] ? "ReceiptPoster" : m[1] === "button" ? `button:${m[2]}` : m[1]);
const receiptLabel = "Request your 2026 donation tax receipt";

test("home shows the receipt poster immediately after the moon, before every other destination", async () => {
  const { home } = await load();
  for (const featured of [false, true]) {
    reset(featured);
    const order = sequence(home());
    const moon = order.indexOf("HomeMoon");
    assert.equal(order.filter(x => x === "ReceiptPoster").length, 1, "one poster on home");
    assert.equal(order[moon + 1], "ReceiptPoster", `poster follows moon directly (featured=${featured}): ${order.join(" > ")}`);
    assert.deepEqual(order.slice(0, moon), featured ? ["RatingCampaignHost", "PrayerHero", "EventCard"] : ["RatingCampaignHost", "PrayerHero"]);
    assert.equal(order[moon + 2], "button:Full prayer schedule");
    assert.ok(order.indexOf("ReceiptPoster") < order.indexOf("BilalLauncher"));
  }
});

test("tapping the home poster opens the tax receipt form directly", async () => {
  const { home } = await load();
  reset(false);
  home();
  assert.equal(typeof g.presses[receiptLabel], "function");
  g.presses[receiptLabel]();
  assert.deepEqual(g.routes, ["/tax-receipt"]);
  assert.ok(existsSync(path.join(mobile, "app/tax-receipt.tsx")), "form route exists");
});

test("in-app poster keeps the artwork, offers no download/save/share, and picks its first-frame layout", async () => {
  const { poster } = await load();
  reset(false);
  const html = poster();
  assert.match(html, /Request your <span>2026 tax receipt<\/span>/);
  assert.match(html, /<img\/>/, "poster artwork is shown in the app");
  assert.doesNotMatch(html, /download|save|share|poster/i);
  assert.ok(existsSync(path.join(mobile, "assets/brand/receipt-2026.png")));
  const source = readFileSync(path.join(mobile, "src/components/ReceiptPoster.tsx"), "utf8");
  assert.doesNotMatch(source, /expo-(media-library|sharing|file-system)|Share\b|Linking/, "no download/share plumbing");

  // First frame already matches the device: side-by-side on a wide tablet, stacked on phones and at large text.
  for (const [width, fontScale, row] of [[390, 1, false], [820, 1, true], [820, 1.6, false]] as const) {
    g.dims = { width, height: 1180, fontScale };
    assert.equal(/data-gradient="true" data-dir="row"/.test(poster()), row, `${width}pt @${fontScale}x`);
  }
  assert.match(source, /onLayout=\{event => setPosterWidth\(/, "layout then follows the poster's own width");
});

test("poster goes side-by-side only when its own width allows, including Mac two-column home", async () => {
  const { wide, estimate } = await load();
  // Mac panes of 960–1440pt use two ~450–530pt columns, so the first-frame guess is stacked; a narrower Mac pane is one column.
  for (const pane of [960, 1120, 1440]) assert.equal(wide(estimate(pane, 1, true), 1), false, `Mac ${pane}pt`);
  assert.equal(wide(estimate(900, 1, true), 1), true, "Mac single-column pane");
  assert.equal(wide(estimate(768, 1, false), 1), true, "iPad portrait");
  assert.equal(wide(estimate(390, 1, false), 1), false, "phone");
  // Phone (~358pt), Mac column at a 960–1120pt pane (~460–530pt), iPad portrait (~736pt), large text.
  assert.equal(wide(358, 1), false);
  assert.equal(wide(460, 1), false);
  assert.equal(wide(530, 1), false);
  assert.equal(wide(736, 1), true);
  assert.equal(wide(736, 1.25), true);
  assert.equal(wide(736, 1.6), false);
});

test("poster art stays compact: 200pt max when stacked (phone, Mac column), about a third of a wide poster", async () => {
  const { wide, estimate, art } = await load();
  const size = (pane: number, mac: boolean) => { const w = estimate(pane, 1, mac); return art(w, wide(w, 1)); };
  assert.equal(size(390, false), 200, "phone");
  assert.equal(size(320, false), 200, "small phone");
  assert.equal(art(150, false), 110, "never wider than the card's inside");
  for (const pane of [960, 1120, 1440]) assert.equal(size(pane, true), 200, `Mac ${pane}pt column`);
  const ipad = size(820, false);
  assert.ok(ipad > 200 && ipad <= 280, `iPad art ${ipad}`);
  assert.equal(art(1200, true), 280, "capped at 280");
});

test("poster reads fully in Urdu, Dari and Arabic, including its screen-reader label", async () => {
  const { poster } = await load();
  for (const [lang, heading] of [["ur", "اپنی 2026 کی ٹیکس رسید کی درخواست کریں"], ["fa-AF", "رسید مالیاتی 2026 خود را درخواست کنید"], ["ar", "اطلب إيصالك الضريبي لعام 2026"]]) {
    reset(false);
    g.lang = lang;
    const html = poster();
    assert.ok(html.includes(heading), `${lang} heading`);
    assert.doesNotMatch(html.replace(/\(Send\)/g, ""), /[A-Za-z]{3,}(?![^<]*>)/, `${lang}: no untranslated English text`);
    assert.doesNotMatch(html, /aria-(label|description)="[^"]*[A-Za-z]{3,}/, `${lang}: screen-reader label and hint translated`);
  }
});
