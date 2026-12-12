// Fixed, north-up 3×3 viewport of Saddle Ridge Plaza, independent of the
// coordinates used for Calgary prayer calculations. Display from the City's
// public tile service directly, without redistributing aerial assets.
const tiles = "https://tiles.arcgis.com/tiles/AVP60cs0Q9PEA8rH/arcgis/rest/services/CurrentOrthophoto_WMASP/MapServer/tile/19";
export const plazaTiles = Array.from({ length: 9 }, (_, i) =>
  `${tiles}/${175219 + Math.floor(i / 3)}/${96222 + i % 3}`
);

export const visitStops = [
  {
    label: "Plaza", title: "Saddle Ridge Plaza",
    hint: "Look for the L-shaped building near the roundabout. The driveway opens into the lot beside the building.",
    alt: "Aerial view of the plaza, with a driveway at the bottom right of the lot."
  },
  {
    label: "Parking", title: "Inside the lot",
    hint: "Follow the posted signs and volunteer directions. Leave driveways and reserved spaces clear.",
    alt: "The parking rows in the centre of the plaza, seen from above."
  },
  {
    label: "Doors", title: "Look for HBIC",
    hint: "Inside the building, look for the double doors marked Hazrat Bilal Islamic Centre. Call the office if you need help finding us.",
    alt: "HBIC’s brown double doors beside the corridor windows. Notices may change."
  },
  {
    label: "Hall", title: "The prayer hall",
    hint: "Leave your shoes outside the prayer area. Follow the carpet rows to line up for salah.",
    alt: "Inside the prayer hall, with green carpet laid out in rows."
  }
] as const;

export function visitDirections(address: string) {
  const destination = encodeURIComponent(address);
  return {
    google: `https://www.google.com/maps/dir/?api=1&destination=${destination}`,
    apple: `https://maps.apple.com/?daddr=${destination}`
  };
}
