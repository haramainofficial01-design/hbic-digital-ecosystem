import { createHmac } from "node:crypto";
import { receiptProblem, type TaxRequest } from "@hbic/shared";
import { createQuranRateLimit } from "../../../lib/quranRateLimit";
import { academyEmailConfigured } from "../../../lib/academyEmail";

const allow = createQuranRateLimit(5, 600000);
const globalLimit = createQuranRateLimit(100);
export async function POST(req: Request) {
  const fail = (status:number) => Response.json({ok:false},{status});
  if (!req.headers.get("content-type")?.startsWith("application/json") || Number(req.headers.get("content-length")) > 4096) return fail(400);
  const ip = req.headers.get("x-vercel-forwarded-for") || req.headers.get("x-real-ip") || "local";
  if (!allow(ip).allowed || !globalLimit("all").allowed) return fail(429);
  const d: TaxRequest = await req.json().catch(()=>null);
  if (receiptProblem(d)) return fail(400);
  if (!academyEmailConfigured()) return fail(503);
  const key = process.env.ACADEMY_RESEND_API_KEY!;
  const text = [
    "Legal name: "+d.name, "Address: "+d.address, "Email: "+d.email, "Phone: "+d.phone,
    "Donation year: "+d.year, "Amount (CAD): "+Number(d.amount).toFixed(2),
    "Method: "+(d.method === "Other" ? d.other : d.method),
    ...(d.method === "Card" ? ["Card endings: "+d.digits] : [])
  ].join("\n");
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method:"POST", signal:AbortSignal.timeout(8000),
      headers:{"Content-Type":"application/json", Authorization:"Bearer "+key,
        "Idempotency-Key":"tax-"+createHmac("sha256", key).update(text).digest("hex")},
      body:JSON.stringify({from:"Masjid Bilal <"+process.env.ACADEMY_EMAIL_FROM+">",
        to:["donation@hbic.ca"],subject:"Donation tax receipt request • "+d.year,text})
    });
    if (response.ok && (await response.json()).id) return Response.json({ok:true});
  } catch { /* Never log donor information. */ }
  return fail(502);
}
