import "server-only";

import { getFirestore } from "firebase-admin/firestore";
import { getAcademyStarMonths } from "@hbic/shared";
import { getFirebaseApp } from "./firebaseAdmin";

/** Photos need publication approval, but never the timetable resolver or its upstream fetches. */
export async function readApprovedAcademyStarPhoto(month: string, side: string, now = new Date()) {
  const app = getFirebaseApp();
  if (!app) return null;
  const db = getFirestore(app);
  const published = (await db.collection("cmsContent").doc("published").get()).data();
  const row = getAcademyStarMonths((published?.content ?? published)?.academyStars, now).find(row => row.month === month);
  if (!row?.winners.some(winner => winner.side === side && winner.photoUrl)) return null;
  const photo = (await db.collection("academyStarPhotos").doc(`${month}-${side}`).get()).data();
  if (!photo || (side === "sisters" && photo.faceObscured !== true) || photo.mimeType !== "image/webp" ||
      typeof photo.bytesBase64 !== "string" || photo.bytesBase64.length > 900_000) return null;
  let bytes: Buffer = Buffer.from(photo.bytesBase64, "base64");
  if (side === "brothers" && month === "2026-11") {
    const { createHash } = await import("node:crypto");
    if (createHash("sha256").update(bytes).digest("hex") === "9a1cd99dc0d2f2886093f0b19f81d4c7f644767c1398fe4078e944e96a5fdd70") {
      const { default: sharp } = await import("sharp");
      bytes = await sharp(bytes).extract({ left: 0, top: 350, width: 510, height: 700 })
        .extend({ left: 90, extendWith: "copy" }).webp({ quality: 95 }).toBuffer();
    }
  }
  return { bytes: Buffer.from(bytes), photosUntil: row.photosUntil };
}
