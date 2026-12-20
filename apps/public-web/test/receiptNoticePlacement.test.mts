import assert from "node:assert/strict";
import test from "node:test";
import { build } from "esbuild";
import { createRequire } from "node:module";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";

// The 2026 receipt request must sit directly under the prayer times and moon
// calendar, and the website must not offer the poster as a download.
const root = path.resolve(import.meta.dirname, "../../..");
const web = path.join(root, "apps/public-web");

async function render(initialNow: string) {
  const result = await build({
    bundle: true, write: false, platform: "node", format: "cjs", jsx: "automatic",
    external: ["react", "react-dom/server", "next/image"], loader: { ".css": "local-css" }, outdir: "out",
    stdin: { resolveDir: root, loader: "tsx", contents: `import React from'react';import{renderToStaticMarkup}from'react-dom/server';
import{HomeSequence}from'./apps/public-web/components/HomeSequence';import{ReceiptNotice}from'./apps/public-web/components/ReceiptNotice';
export const notice=renderToStaticMarkup(<ReceiptNotice/>);
export const sequence=renderToStaticMarkup(<HomeSequence initialNow=${JSON.stringify(initialNow)} settings={{}} event={<aside data-marker="breakfast"/>}>
<ReceiptNotice/><nav data-marker="destinations"/></HomeSequence>);` },
    plugins: [{ name: "moon-marker", setup(b) {
      b.onResolve({ filter: /\/MoonCalendar$/ }, () => ({ path: "moon", namespace: "marker" }));
      b.onLoad({ filter: /.*/, namespace: "marker" }, () => ({ loader: "tsx", contents: "export const MoonCalendar=()=><section data-marker=\"moon\"/>" }));
    } }]
  });
  const js = result.outputFiles.find(file => file.path.endsWith(".js"))!;
  const output = { exports: {} as { notice: string; sequence: string } };
  new Function("require", "module", "exports", js.text)(createRequire(import.meta.url), output, output.exports);
  return output.exports;
}

function order(html: string) {
  return [...html.matchAll(/data-marker="(\w+)"|id="(tax-receipts)"/g)].map(m => m[1] ?? m[2]);
}

test("receipt notice renders directly after the moon calendar in and out of the featured breakfast window", async () => {
  // Calgary times: Friday noon (breakfast featured), Sunday noon (season, not featured), November (off season).
  const cases: Array<[string, string[]]> = [
    ["2026-12-18T19:00:00Z", ["breakfast", "moon", "tax-receipts", "destinations"]],
    ["2026-12-20T19:00:00Z", ["moon", "tax-receipts", "destinations", "breakfast"]],
    ["2026-11-20T19:00:00Z", ["moon", "tax-receipts", "destinations"]]
  ];
  for (const [now, expected] of cases) {
    const { sequence } = await render(now);
    assert.deepEqual(order(sequence), expected, now);
  }
});

test("home page places the receipt notice first inside the moon sequence, after the prayer hero, and only once", () => {
  const page = readFileSync(path.join(web, "app/page.tsx"), "utf8");
  assert.equal(page.split("<ReceiptNotice").length - 1, 1, "ReceiptNotice should be rendered once");
  const hero = page.indexOf("<PrayerTable");
  const sequenceOpen = page.indexOf("<HomeSequence");
  const childrenStart = page.indexOf("}>", page.indexOf("</section> : null", sequenceOpen));
  const receipt = page.indexOf("<ReceiptNotice");
  const nav = page.indexOf('<nav className="home-destinations"');
  assert.ok(hero > 0 && hero < sequenceOpen, "prayer times stay above the moon sequence");
  assert.ok(childrenStart > sequenceOpen && receipt > childrenStart, "receipt is a child of HomeSequence (after MoonCalendar)");
  assert.equal(page.slice(childrenStart + 2, receipt).trim(), "", "nothing renders between the moon calendar and the receipt notice");
  assert.ok(receipt < nav, "receipt precedes the quick-access links");
  assert.ok(receipt < page.indexOf("<JumuahTimingNotice"), "receipt is no longer below the Jumu'ah notice");
});

test("website offers no poster download and ships no receipt poster file", async () => {
  const { notice } = await render("2026-12-20T19:00:00Z");
  assert.doesNotMatch(notice, /\sdownload(=|\s|>)/i, "no download attribute");
  assert.doesNotMatch(notice, /poster/i, "no poster wording");
  assert.doesNotMatch(notice, /href="[^"]+\.(png|jpe?g|pdf|webp)"/i, "no direct image or PDF link");
  assert.deepEqual([...notice.matchAll(/<a\s[^>]*href="([^"]+)"/g)].map(m => m[1]), ["/download"], "only the app download link remains");
  assert.match(notice, /Request your <em>2026 tax receipt<\/em>/);

  const brand = readdirSync(path.join(web, "public/brand"));
  assert.ok(!existsSync(path.join(web, "public/brand/tax-receipts-2026.png")), "poster PNG removed from public assets");
  assert.deepEqual(brand.filter(name => /receipt/i.test(name)), ["receipt-envelope-2026.webp"], "only the envelope illustration is public");
  const sources = ["app", "components", "lib", "middleware.ts"].flatMap(function walk(entry): string[] {
    const full = path.join(web, entry);
    if (!existsSync(full)) return [];
    if (statSync(full).isDirectory()) return readdirSync(full).flatMap(name => walk(path.join(entry, name)));
    return /\.(tsx?|css|json)$/.test(full) ? [full] : [];
  });
  for (const file of sources) assert.doesNotMatch(readFileSync(file, "utf8"), /tax-receipts-2026|Download poster/i, file);
});
