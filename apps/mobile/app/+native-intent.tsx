// Assistant supplies the matched inventory ID. Never route arbitrary speech or URLs.
const features = new Map<string, string>([
  ["prayer", "/prayer"], ["iqamah", "/prayer"], ["sunrise", "/prayer"],
  ["friday", "/prayer"], ["hijri", "/hijri-calendar"], ["events", "/events"],
  ["qibla", "/qibla"], ["quran", "/quran"], ["academy", "/quran-academy"],
]);
for (const prayer of ["fajr", "dhuhr", "asr", "maghrib", "isha"]) {
  features.set(prayer, "/prayer?prayer=" + prayer);
}

export function redirectSystemPath({ path }: { path: string; initial: boolean }): string {
  if (!/^hbiccalgary:\/\/assistant\/?(?:\?|$)/.test(path)) return path;
  try {
    const feature = new URL(path).searchParams.get("feature");
    return features.get(feature ?? "") ?? "/prayer";
  } catch {
    return "/prayer";
  }
}
