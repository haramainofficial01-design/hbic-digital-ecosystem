const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");
const dir = fs.mkdtempSync(path.join(require("node:os").tmpdir(), "bilal-actions-"));
const source = fs.readFileSync(path.join(__dirname, "../app/+native-intent.tsx"), "utf8");
fs.writeFileSync(path.join(dir, "routes.cjs"), ts.transpile(source, {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022}));
const {redirectSystemPath} = require(path.join(dir, "routes.cjs"));
require("../plugins/withBilalAssistant").writeResources(dir);
const xml = fs.readFileSync(path.join(dir, "xml/shortcuts.xml"), "utf8");
const ids = Array.from(xml.matchAll(/android:shortcutId="([^"]+)"/g), m => m[1]);
assert.equal(new Set(ids).size, 14);
for (const initial of [true, false]) {
  const route = feature => redirectSystemPath({path: "hbiccalgary://assistant?feature=" + feature, initial});
  for (const id of ids) {
    const expected = {prayer:"prayer", iqamah:"prayer", sunrise:"prayer", friday:"prayer", hijri:"hijri-calendar", academy:"quran-academy", events:"events", quran:"quran", qibla:"qibla"}[id];
    assert.equal(route(id), expected ? "/" + expected : "/prayer?prayer=" + id);
  }
  assert.equal(route("admin-dashboard"), "/prayer");
  for (const input of ["hbiccalgary://prayer", "hbiccalgary://events", "/quran", "https://hbic.ca"]) {
    assert.equal(redirectSystemPath({path:input,initial}), input);
  }
}
console.log(dir);
