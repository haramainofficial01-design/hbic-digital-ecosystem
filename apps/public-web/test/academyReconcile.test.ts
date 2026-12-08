import assert from "node:assert/strict";
import test from "node:test";
import { academyInvoiceBillingPeriod, academyInvoiceTuitionPeriod, findUniquePaidAcademyInvoice, type AcademyPaidInvoiceCandidate } from "../lib/academyReconcile";

const expected = { invoicePeriod: "2026-12", amountCents: 5000, livemode: true, customerId: "cus_match", subscriptionId: "sub_match" };
const paid: AcademyPaidInvoiceCandidate = { invoiceId: "in_paid", status: "paid", livemode: true, currency: "cad",
  amountPaidCents: 5000, customerId: "cus_match", subscriptionId: "sub_match", adjustment: false,
  periodStarts: [Math.floor(Date.parse("2026-12-04T00:00:00-07:00") / 1000)] };

test("invoice billing month comes from Stripe's service period rather than the original registration month", () => {
  const periodStart = Math.floor(Date.parse("2026-12-04T00:00:00Z") / 1000);
  assert.equal(academyInvoiceBillingPeriod(periodStart), "2026-12");
  assert.equal(academyInvoiceTuitionPeriod({ periodStart }), "2026-12");
  assert.equal(academyInvoiceBillingPeriod(0), null);
  assert.equal(academyInvoiceTuitionPeriod({ periodStart, adjustmentPeriod: "2026-10" }), "2026-10");
});

test("selects only a uniquely paid, exact-amount invoice linked to the family subscription and Calgary month", () => {
  assert.equal(findUniquePaidAcademyInvoice([paid], expected)?.invoiceId, "in_paid");
  assert.equal(findUniquePaidAcademyInvoice([{ ...paid, status: "open" }], expected), null);
  assert.equal(findUniquePaidAcademyInvoice([{ ...paid, livemode: false }], expected), null);
  assert.equal(findUniquePaidAcademyInvoice([{ ...paid, amountPaidCents: 4999 }], expected), null);
  assert.equal(findUniquePaidAcademyInvoice([{ ...paid, customerId: "cus_other" }], expected), null);
  assert.equal(findUniquePaidAcademyInvoice([{ ...paid, subscriptionId: "sub_other" }], expected), null);
  assert.equal(findUniquePaidAcademyInvoice([{ ...paid, adjustment: true }], expected), null);
  assert.equal(findUniquePaidAcademyInvoice([{ ...paid, periodStarts: [Math.floor(Date.parse("2026-11-04T00:00:00-07:00") / 1000)] }], expected), null);
});

test("refuses ambiguity when Stripe has multiple paid invoices for the same Academy month", () => {
  assert.equal(findUniquePaidAcademyInvoice([paid, { ...paid, invoiceId: "in_duplicate" }], expected), null);
});
