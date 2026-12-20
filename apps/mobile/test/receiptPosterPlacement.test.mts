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
export const Pressable=({children,onPress,accessibilityLabel,style})=>{globalThis.presses[accessibilityLabel]=onPress;
  return <div role="button" aria-label={accessibilityLabel} data-style={JSON.stringify(typeof style==='function'?style({pressed:false}):style)}>{children}</div>};
export const StyleSheet={create:x=>x,absoluteFill:{},absoluteFillObject:{}};
export const useWindowDimensions=()=>globalThis.dims;
class Value{constructor(v){this.v=v}interpolate(){return this}}
export const Animated={Value,View:({children})=><div>{children}</div>};
export const AccessibilityInfo={isReduceMotionEnabled:async()=>true,addEventListener:()=>({remove(){}})};`;
const marker = (name: string) => `export const ${name}=()=><i data-marker="${name}"/>;`;
const stubs: Record<string, string> = {
  "react-native": native,
  "expo-linear-gradient": "export const LinearGradient=({children,style})=>{const s=Array.isArray(style)?Object.assign({},...style.filter(Boolean)):style;return <div data-gradient data-dir={s&&s.flexDirection}>{children}</div>}",
  "expo-router": "export const useRouter=()=>({push:to=>globalThis.routes.push(to)})",
  "@hbic/shared": "export const inFajrSeason=()=>globalThis.season;export const featureFajrBreakfast=()=>globalThis.featured;export const getPublicEvents=()=>globalThis.events;export const isVisibleItem=()=>true;",
  "src/components/AppViewport": "export const useAppViewport=()=>({fontScale:1})",
  "src/components/HomeMoon": marker("HomeMoon"),
  "src/theme/display": "export const displayFace='serif'",
  "src/i18n/LocalizedText": "export{Text,Image}from'react-native'",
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
  "src/theme/theme": "export const spacing={sm:8,md:16}",
  "src/theme/ThemeProvider": "export const useAppTheme=()=>({theme:{colors:{}}})",
  "src/rating/RatingCampaignHost": marker("RatingCampaignHost"),
  "src/rating/homeActivity": "export const noteRatingHomeInteraction=()=>{}"
};

let bundled: Promise<{ home: () => string; poster: () => string; wide: (w: number, s: number) => boolean }> | undefined;
function load() {
  return bundled ??= build({
    bundle: true, write: false, platform: "node", format: "cjs", jsx: "automatic", outdir: "out",
    external: ["react", "react-dom/server"], loader: { ".png": "empty" },
    stdin: { resolveDir: root, loader: "tsx", contents: `import React from'react';import{renderToStaticMarkup}from'react-dom/server';
import Home from'./apps/mobile/app/(tabs)/index';import{ReceiptPoster,receiptPosterWide}from'./apps/mobile/src/components/ReceiptPoster';export const wide=receiptPosterWide;
export const home=()=>renderToStaticMarkup(<Home/>);export const poster=()=>renderToStaticMarkup(<ReceiptPoster onPress={()=>globalThis.routes.push('poster')}/>);` },
    plugins: [{ name: "home-markers", setup(b) {
      b.onResolve({ filter: /.*/ }, args => {
        const key = Object.keys(stubs).find(k => args.path === k || args.path.endsWith("/" + k) || (k.startsWith("src/") && args.path.endsWith(k.slice(3))));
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
  Object.assign(g, { presses: {}, routes: [], featured, season, dims: { width: 390, height: 844, fontScale: 1 },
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

test("in-app poster keeps the artwork, offers no download/save/share, and stacks at large text", async () => {
  const { poster } = await load();
  reset(false);
  const html = poster();
  assert.match(html, /Request your <span>2026 tax receipt<\/span>/);
  assert.match(html, /<img\/>/, "poster artwork is shown in the app");
  assert.doesNotMatch(html, /download|save|share|poster/i);
  assert.ok(existsSync(path.join(mobile, "assets/brand/receipt-2026.png")));
  const source = readFileSync(path.join(mobile, "src/components/ReceiptPoster.tsx"), "utf8");
  assert.doesNotMatch(source, /expo-(media-library|sharing|file-system)|Share\b|Linking/, "no download/share plumbing");

  // Before layout is measured the poster renders stacked, so phones never flash a row layout.
  g.dims = { width: 1440, height: 900, fontScale: 1 };
  assert.doesNotMatch(poster(), /data-gradient="true" data-dir="row"/, "first render is stacked");
  assert.match(source, /onLayout=\{event => setPosterWidth\(/, "layout follows the poster's own width");
});

test("poster goes side-by-side only when its own width allows, including Mac two-column home", async () => {
  const { wide } = await load();
  // Phone (~358pt), Mac column at a 960–1120pt pane (~460–530pt), iPad portrait (~736pt), large text.
  assert.equal(wide(358, 1), false);
  assert.equal(wide(460, 1), false);
  assert.equal(wide(530, 1), false);
  assert.equal(wide(736, 1), true);
  assert.equal(wide(736, 1.25), true);
  assert.equal(wide(736, 1.6), false);
});
