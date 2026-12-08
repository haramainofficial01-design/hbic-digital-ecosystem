import { calgaryBillingPeriod } from "@hbic/shared";

export type AcademyPaidInvoiceCandidate = {
  invoiceId: string;
  status: string | null;
  livemode: boolean;
  currency: string;
  amountPaidCents: number;
  customerId: string;
  subscriptionId: string;
  adjustment: boolean;
  periodStarts: number[];
};

/** The month Stripe actually billed, based on the invoice line's period start. */
export function academyInvoiceBillingPeriod(periodStart: number): string | null {
  if (!Number.isSafeInteger(periodStart) || periodStart <= 0) return null;
  return calgaryBillingPeriod(new Date(periodStart * 1000));
}

/** Adjustments are explicitly pinned to their original month; all other invoices use their billed service period. */
export function academyInvoiceTuitionPeriod(input: { periodStart: number; adjustmentPeriod?: string }): string | null {
  if (input.adjustmentPeriod && /^\d{4}-\d{2}$/.test(input.adjustmentPeriod)) return input.adjustmentPeriod;
  return academyInvoiceBillingPeriod(input.periodStart);
}

export function findUniquePaidAcademyInvoice(candidates: AcademyPaidInvoiceCandidate[], expected: {
  invoicePeriod: string;
  amountCents: number;
  livemode: boolean;
  customerId: string;
  subscriptionId: string;
}): AcademyPaidInvoiceCandidate | null {
  const matching = candidates.filter((candidate) => candidate.status === "paid" &&
    candidate.livemode === expected.livemode && candidate.currency === "cad" &&
    candidate.amountPaidCents === expected.amountCents && !candidate.adjustment &&
    candidate.customerId === expected.customerId && candidate.subscriptionId === expected.subscriptionId &&
    candidate.periodStarts.some((start) => academyInvoiceBillingPeriod(start) === expected.invoicePeriod));
  return matching.length === 1 ? matching[0] : null;
}
