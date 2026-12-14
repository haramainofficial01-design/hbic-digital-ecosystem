export const methodsForReceipt = ["Cash", "Card", "Cheque", "E-transfer", "Other"] as const;
export type TaxRequest = Record<"name"|"address"|"email"|"phone"|"amount"|"method"|"digits"|"other"|"year", string>;
export function receiptProblem(d: TaxRequest) {
  if (!d || [d.name,d.address,d.email,d.phone,d.amount,d.method,d.digits,d.other,d.year].some(v =>
    typeof v !== "string" || v.length > 250 || /[\x00-\x1f]/.test(v) || /(?:\d[ -]*){13}/.test(v)))
    return "Check your entries. Never enter a full card number.";
  if (!d.name.trim() || d.address.trim().length < 8) return "Enter your legal name and full mailing address.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email)) return "Check your email address.";
  if (!/^\+?[\d ().-]+$/.test(d.phone) || d.phone.replace(/\D/g,"").length < 10) return "Check your phone number.";
  if (!/^20\d{2}$/.test(d.year) || +d.year > new Date().getUTCFullYear()) return "Check the donation year.";
  if (!/^\d{1,8}(\.\d{1,2})?$/.test(d.amount) || +d.amount <= 0) return "Enter a positive amount in CAD, like 50.00.";
  if (!methodsForReceipt.some(m => m === d.method)) return "Select a payment method.";
  if (d.method === "Card" && !/^\d{4}(, *\d{4}){0,9}$/.test(d.digits)) return "Use four digits per card, separated by commas.";
  if (d.method === "Other" && !d.other.trim()) return "Enter the payment method.";
  return "";
}
