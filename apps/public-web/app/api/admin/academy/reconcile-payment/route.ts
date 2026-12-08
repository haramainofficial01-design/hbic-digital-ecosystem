import { academyAdmin, AcademyError } from "../../../../../lib/academyStore";
import { reconcileAcademyPaidInvoice } from "../../../../../lib/academyStripe";
import { dispatchAcademyEmails } from "../../../../../lib/academyEmail";
import { jsonResponse, optionsResponse } from "../../../../../lib/api";
import { after } from "next/server";

export const dynamic = "force-dynamic";
export function OPTIONS() { return optionsResponse(); }

export async function POST(request: Request) {
  try {
    const actor = await academyAdmin(request);
    if (!["superAdmin", "director"].includes(actor.role)) throw new AcademyError("Only a director or super administrator can reconcile card payments.", 403);
    const body = await request.json() as { familyId?: unknown; period?: unknown };
    const familyId = String(body.familyId ?? ""), period = String(body.period ?? "");
    if (!/^[A-Za-z0-9_-]{1,128}$/.test(familyId) || !/^\d{4}-\d{2}$/.test(period)) throw new AcademyError("Choose a valid Academy family and tuition month.");
    const reconciliation = await reconcileAcademyPaidInvoice(familyId, period, actor);
    after(() => dispatchAcademyEmails(1).then(() => undefined).catch(() => undefined));
    return jsonResponse({ ok: true, reconciliation }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return jsonResponse({ ok: false, error: error instanceof Error ? error.message : "Could not reconcile the Stripe payment." },
      { status: error instanceof AcademyError ? error.status : 500 });
  }
}
