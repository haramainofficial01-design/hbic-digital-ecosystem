const { withAndroidManifest, withDangerousMod, AndroidConfig } = require("@expo/config-plugins");
const fs = require("node:fs");
const path = require("node:path");

const features = {
  prayer: ["Prayer times", "Next prayer", "Adhan times", "Salah times"],
  iqamah: ["Iqamah", "Next iqamah", "Iqama times", "Congregation times"],
  fajr: ["Fajr", "Fajr prayer", "Fajr iqamah"],
  dhuhr: ["Dhuhr", "Zuhr", "Dhuhr iqamah"],
  asr: ["Asr", "Asr prayer", "Asr iqamah"],
  maghrib: ["Maghrib", "Maghrib prayer", "Maghrib iqamah"],
  isha: ["Isha", "Isha prayer", "Isha iqamah"],
  friday: ["Friday prayers", "Jummah", "Jumuah", "Khutbah times"],
  sunrise: ["Sunrise", "Sunrise time"],
  hijri: ["Hijri calendar", "Hijri date", "Islamic calendar"],
  events: ["Events", "Upcoming events", "Community events"],
  qibla: ["Qibla", "Qibla compass", "Prayer direction"],
  quran: ["Quran", "Quran reader"],
  academy: ["Quran Academy", "Quran classes"],
};

function writeResources(res) {
  const write = (file, xml) => {
    const target = path.join(res, file);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, xml);
  };
  const entries = Object.entries(features);
  write("values/bilal_features.xml", `<resources>
${entries.map(([id, names]) => `  <string name="bilal_${id}">${names[0]}</string>
  <string-array name="bilal_${id}_names">${names.map(n => `<item>${n}</item>`).join("")}</string-array>`).join("\n")}
</resources>`);
  write("xml/shortcuts.xml", `<shortcuts xmlns:android="http://schemas.android.com/apk/res/android">
  <capability android:name="actions.intent.OPEN_APP_FEATURE">
    <intent>
      <url-template android:value="hbiccalgary://assistant{?feature}" />
      <parameter android:name="feature" android:key="feature" />
    </intent>
  </capability>
${entries.map(([id]) => `  <shortcut android:shortcutId="${id}" android:shortcutShortLabel="@string/bilal_${id}">
    <capability-binding android:key="actions.intent.OPEN_APP_FEATURE">
      <parameter-binding android:key="feature" android:value="@array/bilal_${id}_names" />
    </capability-binding>
  </shortcut>`).join("\n")}
</shortcuts>`);
}

module.exports = config => {
  config = withAndroidManifest(config, mod => {
    const main = AndroidConfig.Manifest.getMainActivityOrThrow(mod.modResults);
    const metadata = main["meta-data"] ??= [];
    const key = "android.app.shortcuts";
    if (!metadata.some(item => item.$["android:name"] === key)) {
      metadata.push({ $: { "android:name": key, "android:resource": "@xml/shortcuts" } });
    }
    return mod;
  });
  return withDangerousMod(config, ["android", mod => {
    writeResources(path.join(mod.modRequest.platformProjectRoot, "app/src/main/res"));
    return mod;
  }]);
};
module.exports.writeResources = writeResources;
