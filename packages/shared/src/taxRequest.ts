export const methodsForReceipt = ["Cash", "Card", "Cheque", "E-transfer", "Other"] as const;
export type ReceiptMethod = typeof methodsForReceipt[number];
export const receiptMethodLabel = (method: ReceiptMethod) => method === "Card" ? "Debit / credit card" : method;

type ReceiptFields = Record<"name"|"address"|"email"|"phone"|"amount"|"digits"|"other"|"year", string>;
export type TaxRequest = ReceiptFields & { methods: ReceiptMethod[] };
// Released clients send one method. Reject ambiguous or unrecognized payloads.
export function parseReceipt(data: unknown): TaxRequest | null {
  if (!data || typeof data !== "object" || Array.isArray(data)) return null;
  const raw = data as Record<string, unknown>;
  if ("methods" in raw && "method" in raw) return null;
  const selected = "methods" in raw ? raw.methods : [raw.method];
  if (!Array.isArray(selected) || selected.length > methodsForReceipt.length) return null;
  const methods = methodsForReceipt.filter(method => selected.includes(method));
  if (methods.length !== selected.length) return null;
  const {name,address,email,phone,amount,digits,other,year} = raw;
  if ([name,address,email,phone,amount,digits,other,year].some(v =>
    typeof v !== "string" || v.length > 250 || /[\x00-\x1f]/.test(v) || /(?:\d[ -]*){13}/.test(v))) return null;
  return {name,address,email,phone,amount,digits,other,year,methods} as TaxRequest;
}

export function receiptProblem(d: TaxRequest) {
  if (!parseReceipt(d)) return "Check your entries. Never enter a full card number.";
  if (!d.name.trim() || d.address.trim().length < 8) return "Enter your legal name and full mailing address.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email)) return "Check your email address.";
  if (!/^\+?[\d ().-]+$/.test(d.phone) || d.phone.replace(/\D/g,"").length < 10) return "Check your phone number.";
  if (!/^20\d{2}$/.test(d.year) || +d.year > new Date().getUTCFullYear()) return "Check the donation year.";
  if (!/^\d{1,8}(\.\d{1,2})?$/.test(d.amount) || +d.amount <= 0) return "Enter a positive amount in CAD, like 50.00.";
  if (!d.methods.length) return "Select at least one payment method.";
  if (d.methods.includes("Card") && !/^\d{4}(, *\d{4}){0,9}$/.test(d.digits)) return "Use four digits per card, separated by commas.";
  if (d.methods.includes("Other") && !d.other.trim()) return "Enter the other payment method.";
  return "";
}

export function receiptText(d: TaxRequest) {
  const labels = d.methods.map(method => method === "Other" ? "Other (" + d.other.trim() + ")" : receiptMethodLabel(method));
  return [
    "Legal name: "+d.name, "Address: "+d.address, "Email: "+d.email, "Phone: "+d.phone,
    "Donation year: "+d.year, "Total amount (CAD): "+Number(d.amount).toFixed(2),
    "Payment methods: "+labels.join(", "),
    ...(d.methods.includes("Card") ? ["Card endings: "+d.digits] : [])
  ].join("\n");
}
