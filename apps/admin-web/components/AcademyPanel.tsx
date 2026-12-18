"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { academyAttendanceDateOpen, academyAttendanceGroup, academyRecurringClasses, resolvedMasjidTimeZone, type AcademyPublicFamily } from "@hbic/shared";
import { familyHasTuition, tuitionFamilies, tuitionChildren, tuitionPaymentBreakdown, tuitionReportCents, tuitionPaidStudents } from "../lib/academyOrganization";
import { parseAcademyPassLookup } from "../lib/academyPassLookup";

import { StudentAttendanceHistory } from "./StudentAttendanceHistory";

type AdminRequest = (path: string, init?: RequestInit) => Promise<Record<string, any>>;
type AcademyClass = { id: string; name: string; teacher: string; dayOfWeek: number; startTime: string; endTime: string; room: string; level: "qaida" | "quran" | "mixed"; capacity: number; enrolledCount?: number; active: boolean };
type AcademyCalendar = { id: string; title: string; date: string; type: string; note?: string; classIds?: string[] };
type AcademyAnnouncement = { id: string; title: string; message: string; priority: string };
type FamilyHistory = { payments: { period: string; method: string; status: string; amountCents: number | null; underchargeOriginalPaidCents?: number | null; underchargeCorrectionCents?: number | null; underchargeCorrectionPendingCents?: number | null; underchargeCorrectionStatus?: string | null; paidAt: string | null }[]; receipts: { number: string; period: string; amountCents: number; receivedAt: string }[]; audit: { id: string; action: string; at: string }[]; warnings?: string[] };
const days = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const sections = ["Overview", "Families", "Students", "Attendance", "Registrations", "Tuition exemptions", "Classes", "Calendar", "Announcements", "Payments", "Scan Pass", "Programs", "Settings"] as const;
type AcademySection = typeof sections[number];

function activeChildrenForExemptions(families: AcademyPublicFamily[]) {
  return families.flatMap(family => family.children.filter(child => child.tuitionExempt === true && (!child.cancelEffectiveAt || Date.parse(child.cancelEffectiveAt) > Date.now())));
}

function amount(cents: number | null) {
  return cents === null ? "Tuition pending" : new Intl.NumberFormat("en-CA", { style: "currency", currency: "CAD" }).format(cents / 100);
}

export function AcademyPanel({ adminRequest, personalSession }: { adminRequest: AdminRequest; personalSession: boolean }) {
  const [section, setSection] = useState<AcademySection>("Overview");
  const [attendanceStudent, setAttendanceStudent] = useState<{ familyId: string; childId: string; name: string } | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [families, setFamilies] = useState<AcademyPublicFamily[]>([]);
  const [attendanceDate, setAttendanceDate] = useState(() => {
    const today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Edmonton", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
    const withinTerm = today < "2026-10-05" ? "2026-10-05" : today > "2027-02-01" ? "2027-02-01" : today;
    return academyRecurringClasses(withinTerm, 7)[0]?.date ?? withinTerm;
  });
  const [attendanceRecords, setAttendanceRecords] = useState<Record<string, string>>({});
  const [attendanceClass, setAttendanceClass] = useState("all");
  const [attendanceBusy, setAttendanceBusy] = useState(false);
  const [query, setQuery] = useState("");
  const [paymentFilter, setPaymentFilter] = useState<"all" | "paid" | "cash_due" | "past_due" | "card_attention" | "exempt">("all");
  const [scanInput, setScanInput] = useState("");
  const [scanned, setScanned] = useState<AcademyPublicFamily | null>(null);
  const [cancellationTiming, setCancellationTiming] = useState("period-end");
  const [history, setHistory] = useState<FamilyHistory | null>(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [tuitionMode, setTuitionMode] = useState<"per_child" | "per_family">("per_child");
  const [monthlyDollars, setMonthlyDollars] = useState("");
  const [stripePriceId, setStripePriceId] = useState("");
  const [billingMode, setBillingMode] = useState<"test" | "live" | null>(null);
  const [undercharges, setUndercharges] = useState<{ familyId: string; guardianName: string; reference: string; period: string; paidCents: number; expectedCents: number; differenceCents: number; adjustmentStatus: string | null }[]>([]);
  const [classes, setClasses] = useState<AcademyClass[]>([]);
  const [calendar, setCalendar] = useState<AcademyCalendar[]>([]);
  const [announcements, setAnnouncements] = useState<AcademyAnnouncement[]>([]);
  const [classDraft, setClassDraft] = useState({ name: "", teacher: "", dayOfWeek: 1, startTime: "17:30", endTime: "19:00", room: "", level: "qaida", capacity: 20, active: true });
  const [editingClassId, setEditingClassId] = useState<string | null>(null);
  const [calendarDraft, setCalendarDraft] = useState({ title: "", date: "", type: "no_class", classIds: [] as string[], note: "" });
  const [editingCalendarId, setEditingCalendarId] = useState<string | null>(null);
  const [announcementDraft, setAnnouncementDraft] = useState({ title: "", message: "", priority: "normal", classIds: [] as string[], publishedAt: new Date().toISOString(), expiresAt: null as string | null });
  const videoRef = useRef<HTMLVideoElement>(null);
  const scannerRef = useRef<{ stop: () => void } | null>(null);
  const cameraSessionRef = useRef(0);
  const loadingRef = useRef(false);

  const stopCamera = () => {
    cameraSessionRef.current += 1;
    scannerRef.current?.stop();
    scannerRef.current = null;
  };
  useEffect(() => () => stopCamera(), []);
  // Release hidden camera streams when leaving pass lookup.
  useEffect(() => { if (section !== "Scan Pass" || !personalSession) stopCamera(); }, [section, personalSession]);

  const load = useCallback(async (silent = false) => {
    if (silent && loadingRef.current) return;
    loadingRef.current = true;
    if (!silent) { setBusy(true); setMessage(""); }
    try {
      const [data, pricing, academyContent] = await Promise.all([adminRequest("/api/admin/academy"), adminRequest("/api/admin/academy/pricing"), adminRequest("/api/admin/academy/content")]);
      setFamilies(data.families ?? []);
      setClasses(academyContent.content?.classes ?? []);
      setCalendar(academyContent.content?.calendar ?? []);
      setAnnouncements(academyContent.content?.announcements ?? []);
      if (pricing.pricing.tuitionMode) setTuitionMode(pricing.pricing.tuitionMode);
      if (pricing.pricing.monthlyCents) setMonthlyDollars(String(pricing.pricing.monthlyCents / 100));
      setStripePriceId(pricing.pricing.stripePriceId ?? "");
      setBillingMode(pricing.billingMode === "live" ? "live" : "test");
      setLoaded(true);
    }
    catch (error) { if (!silent) { setLoaded(false); setMessage(error instanceof Error ? error.message : "Unable to load Academy records."); } }
    finally { loadingRef.current = false; if (!silent) setBusy(false); }
  }, [adminRequest]);
  useEffect(() => { if (personalSession) void load(); }, [personalSession, load]);
  useEffect(() => {
    if (!personalSession) return;
    let last = performance.now();
    const refresh = () => {
      if (document.visibilityState !== "visible" || performance.now() - last < 15000) return;
      last = performance.now();
      void load(true);
    };
    const timer = window.setInterval(refresh, 180_000);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => { window.clearInterval(timer); window.removeEventListener("focus", refresh); document.removeEventListener("visibilitychange", refresh); };
  }, [personalSession, load]);

  useEffect(() => {
    if (!personalSession || section !== "Attendance") return;
    let live = true;
    setAttendanceRecords({});
    setAttendanceBusy(true);
    void adminRequest(`/api/admin/academy/attendance?date=${encodeURIComponent(attendanceDate)}`)
      .then((data) => { if (live) setAttendanceRecords(Object.fromEntries((data.records ?? []).map((item: { id: string; status: string }) => [item.id, item.status]))); })
      .catch((error) => { if (live) setMessage(error instanceof Error ? error.message : "Could not load attendance."); })
      .finally(() => { if (live) setAttendanceBusy(false); });
    return () => { live = false; };
  }, [adminRequest, attendanceDate, personalSession, section]);

  async function changeAttendanceGroup(familyId: string, childId: string, group: string) {
    setBusy(true); setMessage("");
    try {
      await adminRequest("/api/admin/academy/content", { method: "POST", body: JSON.stringify({ kind: "attendance_group", familyId, childId, group }) });
      await load();
      setMessage("Attendance group saved.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Could not save attendance group."); }
    finally { setBusy(false); }
  }

  async function markAttendance(familyId: string, childId: string, status: "present" | "absent" | "excused") {
    if (!academyAttendanceDateOpen(attendanceDate, calendar)) return setMessage("Choose a Monday, Wednesday or Thursday class date without an HBIC closure.");
    setAttendanceBusy(true); setMessage("");
    try {
      await adminRequest("/api/admin/academy/attendance", { method: "POST", body: JSON.stringify({ date: attendanceDate, familyId, childId, status }) });
      setAttendanceRecords((current) => ({ ...current, [`${familyId}_${childId}`]: status }));
      setMessage(`Attendance saved for ${attendanceDate}.`);
    } catch (error) { setMessage(error instanceof Error ? error.message : "Could not save attendance."); }
    finally { setAttendanceBusy(false); }
  }

  async function scan(value = scanInput) {
    const lookup = parseAcademyPassLookup(value);
    if (!lookup) return setMessage("Enter the full QA- reference or scan/paste the Academy QR link.");
    setBusy(true); setMessage("");
    try {
      const data = await adminRequest("/api/admin/academy/scan", { method: "POST", body: JSON.stringify(lookup) });
      setScanned(data.family);
      setHistory(null);
      stopCamera();
      if (familyHasTuition(data.family)) try {
        const detail = await adminRequest(`/api/admin/academy/family?familyId=${encodeURIComponent(data.family.id)}`);
        setHistory(detail as FamilyHistory);
      } catch { setMessage("Pass verified, but the Academy payment ledger could not be loaded. Refresh the record before recording cash."); }
    } catch (error) { setScanned(null); setHistory(null); setMessage(error instanceof Error ? error.message : "Pass scan failed."); }
    finally { setBusy(false); }
  }

  async function startCamera() {
    if (!navigator.mediaDevices?.getUserMedia || !videoRef.current) return setMessage("Camera scanning is unavailable. Paste the Academy pass link instead.");
    stopCamera();
    const session = cameraSessionRef.current;
    try {
      // ZXing supports browsers without the experimental BarcodeDetector API,
      // including the iOS Safari devices used at the Academy desk.
      const { BrowserQRCodeReader } = await import("@zxing/browser");
      const controls = await new BrowserQRCodeReader().decodeFromConstraints(
        { video: { facingMode: "environment" }, audio: false }, videoRef.current,
        (result, _error, activeControls) => {
          if (!result || session !== cameraSessionRef.current) return;
          activeControls.stop();
          scannerRef.current = null;
          cameraSessionRef.current += 1;
          void scan(result.getText());
        }
      );
      if (session === cameraSessionRef.current) scannerRef.current = controls;
      else controls.stop();
    } catch { stopCamera(); setMessage("Camera access was unavailable. Paste the Academy pass link instead."); }
  }

  async function receiveCash() {
    if (!scanned || scanned.amountCents === null || !["cash_due", "past_due"].includes(scanned.paymentState)) return;
    const currentPeriod = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Edmonton", year: "numeric", month: "2-digit" }).format(new Date()).slice(0, 7);
    if (scanned.billingPeriod !== currentPeriod) {
      setMessage(`${scanned.billingPeriod} tuition can be recorded as received starting that month. The family’s selected start month cannot be changed here.`);
      return;
    }
    if (!window.confirm(`Confirm that ${amount(scanned.amountCents)} cash was received for ${scanned.billingPeriod} from ${scanned.guardianName}?`)) return;
    setBusy(true);
    try {
      const data = await adminRequest("/api/admin/academy/cash", { method: "POST", body: JSON.stringify({ familyId: scanned.id, period: scanned.billingPeriod }) });
      await scan(scanned.passToken);
      await load();
      setMessage(`${data.receipt.billingMode === "test" ? "TEST PAYMENT RECEIPT" : "Cash received"}. Receipt ${data.receipt.number} was recorded. Enrollment check-in remains a separate action.`);
    } catch (error) { setMessage(error instanceof Error ? error.message : "Could not record cash."); }
    finally { setBusy(false); }
  }

  async function reconcileCardPayment() {
    if (!scanned || scanned.paymentChoice !== "card" || scanned.paymentState === "paid" || scanned.noTuitionDue) return;
    if (!window.confirm(`Check Stripe for one already-paid ${scanned.billingPeriod} invoice matching ${scanned.guardianName} and ${amount(scanned.amountCents)}? This only records a payment Stripe confirms as paid; it will not charge or retry the card.`)) return;
    setBusy(true); setMessage("");
    try {
      const data = await adminRequest("/api/admin/academy/reconcile-payment", { method: "POST", body: JSON.stringify({ familyId: scanned.id, period: scanned.billingPeriod }) });
      await scan(scanned.passToken);
      await load();
      setMessage(`Stripe confirms ${amount(data.reconciliation.amountCents)} for ${data.reconciliation.period}; the Academy payment record is reconciled.`);
    } catch (error) { setMessage(error instanceof Error ? error.message : "No payment record was changed; Stripe reconciliation failed."); }
    finally { setBusy(false); }
  }

  async function confirmEnrollment() {
    if (!scanned || scanned.enrollmentState !== "conditional") return;
    if (!window.confirm(`Confirm that ${scanned.guardianName} was physically checked in at HBIC? This changes enrollment to ACTIVE but does not change payment status.`)) return;
    setBusy(true);
    try {
      await adminRequest("/api/admin/academy/check-in", { method: "POST", body: JSON.stringify({ familyId: scanned.id }) });
      await scan(scanned.passToken);
      await load();
      setMessage("Enrollment is ACTIVE. Payment status was not changed.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Could not confirm enrollment."); }
    finally { setBusy(false); }
  }

  async function changeFamilyPayment(method: "card" | "cash") {
    if (!scanned) return;
    const reason = window.prompt("Record the parent's payment-method request for the audit history:", "Parent requested payment method change")?.trim();
    if (!reason) return;
    if (reason.length < 8 || reason.length > 300) return setMessage("Enter a reason between 8 and 300 characters.");
    if (!window.confirm(method === "cash" ? "Switch future unpaid tuition to cash? Paid months remain unchanged and any current card subscription stops at its period end." : "Ask the parent to finish card authorization in their Academy account? Staff cannot authorize or charge their card.")) return;
    setBusy(true); setMessage("");
    try {
      await adminRequest("/api/admin/academy/billing-method", { method: "POST", body: JSON.stringify({ familyId: scanned.id, method, reason }) });
      await scan(scanned.passToken);
      await load();
      setMessage(method === "cash" ? "Cash arrangement updated. Paid months are unchanged; check the scheduled effective month." : "Card setup requested. The parent must authorize tuition and complete Stripe Checkout from their Academy account.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Could not change the payment arrangement."); }
    finally { setBusy(false); }
  }

  async function cancelChildEnrollment(family: AcademyPublicFamily, childId: string, childName: string) {
    const reason = window.prompt(`Reason for cancelling ${childName}'s enrolment:`, "Parent requested cancellation")?.trim();
    const scheduled = family.children.find(child => child.id === childId)?.cancelEffectiveAt;
    const endNow = family.paymentChoice === "cash" && (Boolean(scheduled) || cancellationTiming === "now");
    const otherActiveChildren = family.children.filter(child => child.id !== childId && (!child.cancelEffectiveAt || Date.parse(child.cancelEffectiveAt) > Date.now())).length;
    const tuitionEffect = endNow
      ? otherActiveChildren ? " Unpaid tuition will be recalculated for the remaining enrolled children; paid history stays unchanged."
        : " Any unpaid current-month tuition will be removed; paid history stays unchanged."
      : " Paid receipts stay unchanged.";
    if (!reason || !window.confirm(`Cancel enrolment for ${childName} ${endNow ? "immediately" : "at the end of the current period"}?${tuitionEffect}`)) return;
    setBusy(true); setMessage("");
    try {
      const data = await adminRequest("/api/admin/academy/cancel-child", { method: "POST", body: JSON.stringify({ familyId: family.id, childId, reason, endNow }) });
      setScanned(data.family);
      await load();
      setMessage(`${childName}: enrolment ends ${new Date(data.effectiveAt).toLocaleString("en-CA", { timeZone: resolvedMasjidTimeZone(new Date(data.effectiveAt)) })}. Future renewal stopped for this child.`);
    } catch (error) { setMessage(error instanceof Error ? error.message : "Cancellation was not confirmed."); }
    finally { setBusy(false); }
  }

  async function withdrawRegistration(family: AcademyPublicFamily) {
    if (!["awaiting_checkout", "conditional"].includes(family.enrollmentState)) return;
    const reason = window.prompt(`Why should ${family.guardianName}'s pending registration be withdrawn? This reason is saved in the audit history.`, "Registration entered by mistake")?.trim();
    if (!reason) return;
    if (reason.length < 8 || reason.length > 300) return setMessage("Enter a reason between 8 and 300 characters.");
    if (!window.confirm(`Withdraw ${family.reference}? Their pass will be disabled and future card billing stopped. Existing payments are not refunded. This cannot be undone from this screen.`)) return;
    setBusy(true); setMessage("");
    try {
      await adminRequest("/api/admin/academy/withdraw", { method: "POST", body: JSON.stringify({ familyId: family.id, reason }) });
      setScanned(null); setHistory(null);
      await load();
      setMessage(`${family.reference} withdrawn. The registration and payment history were retained; future card billing was stopped.`);
    } catch (error) { setMessage(error instanceof Error ? error.message : "Could not withdraw the registration. No change was confirmed."); }
    finally { setBusy(false); }
  }

  async function changeTuitionExemption(childId: string, exempt: boolean) {
    if (!scanned || scanned.enrollmentState === "withdrawn") return;
    if (!window.confirm(exempt ? "Approve this student’s tuition exemption? Unpaid tuition and future renewals are waived. Paid history and attendance stay unchanged." : "Remove the exemption? Tuition resumes on the scheduled billing date; there is no immediate card charge.")) return;
    setBusy(true); setMessage("");
    try {
      const data = await adminRequest("/api/admin/academy/tuition-exemption", { method: "POST", body: JSON.stringify({ familyId: scanned.id, childId, exempt }) });
      setScanned(data.family); const refreshed = await adminRequest("/api/admin/academy"); setFamilies(refreshed.families ?? []);
      setMessage(exempt ? "Tuition exemption saved. No payment was invented; existing paid history is preserved." : "Tuition exemption removed. Future tuition resumes on its scheduled billing date.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Could not change tuition exemption."); }
    finally { setBusy(false); }
  }

  async function previewUndercharges() {
    setBusy(true); setMessage("");
    try {
      const data = await adminRequest("/api/admin/academy/undercharges");
      const items = data.corrections ?? [];
      setUndercharges(items);
      const total = items.reduce((sum: number, item: { differenceCents: number }) => sum + item.differenceCents, 0);
      setMessage(items.length ? `${items.length} Stripe undercharge(s) found · ${amount(total)} total remaining.` : "No Stripe tuition undercharges found.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Could not check Stripe tuition corrections."); }
    finally { setBusy(false); }
  }

  async function collectUndercharges() {
    if (!undercharges.length) return;
    const total = undercharges.reduce((sum, item) => sum + item.differenceCents, 0);
    if (!window.confirm(`Charge the exact remaining tuition balance for ${undercharges.length} family/families? Total correction: ${amount(total)}. This creates audited Stripe invoices and cannot double-charge the same family/month.`)) return;
    setBusy(true); setMessage("");
    try {
      const data = await adminRequest("/api/admin/academy/undercharges", { method: "POST", body: JSON.stringify({ confirm: true }) });
      const results = data.results ?? [];
      const submitted = results.filter((item: { status: string }) => item.status === "payment_submitted" || item.status === "paid").length;
      const review = results.filter((item: { status: string }) => !["payment_submitted", "paid", "skipped"].includes(item.status)).length;
      await previewUndercharges();
      await load();
      setMessage(`Tuition correction run finished: ${submitted} submitted successfully${review ? `, ${review} need review` : ""}. Stripe webhooks remain the payment source of truth.`);
    } catch (error) { setMessage(error instanceof Error ? error.message : "Could not run Stripe tuition corrections."); }
    finally { setBusy(false); }
  }

  async function savePricing() {
    const monthlyCents = Math.round(Number(monthlyDollars) * 100);
    if (!Number.isSafeInteger(monthlyCents) || monthlyCents < 100 || !window.confirm(`Set Academy tuition to ${amount(monthlyCents)} per month, ${tuitionMode.replace("_", " ")}? This will affect unpriced current/future months.`)) return;
    setBusy(true);
    try {
      await adminRequest("/api/admin/academy/pricing", { method: "POST", body: JSON.stringify({ tuitionMode, monthlyCents, stripePriceId }) });
      setMessage("Tuition setting saved. Existing paid or previously priced months are unchanged.");
      await load();
    } catch (error) { setMessage(error instanceof Error ? error.message : "Could not save tuition."); }
    finally { setBusy(false); }
  }

  async function replacePass() {
    if (!scanned || !window.confirm(`Replace the Academy pass for ${scanned.guardianName}? Their old QR will stop working.`)) return;
    setBusy(true);
    try {
      await adminRequest("/api/admin/academy/pass", { method: "POST", body: JSON.stringify({ familyId: scanned.id, action: "replace" }) });
      setScanned(null); setMessage("Pass replaced. Ask the parent to refresh their Academy pass.");
      await load();
    } catch (error) { setMessage(error instanceof Error ? error.message : "Could not replace pass."); }
    finally { setBusy(false); }
  }

  async function saveItem(kind: "class" | "calendar" | "announcement", item: unknown, id?: string) {
    setBusy(true);
    try {
      const result = await adminRequest("/api/admin/academy/content", { method: "POST", body: JSON.stringify({ kind, item, id }) });
      await load();
      const saved = `${kind === "class" ? "Class" : kind === "calendar" ? "Calendar item" : "Announcement"} saved.`;
      setMessage(result.notification?.status === "provider_error" ? `${saved} Parent push notification needs attention: ${result.notification.error}` :
        result.notification ? `${saved} Update sent to ${result.notification.successCount ?? 0} Academy device(s).` : saved);
    } catch (error) { setMessage(error instanceof Error ? error.message : "Could not save Academy content."); }
    finally { setBusy(false); }
  }

  async function assignChild(childId: string, classId: string) {
    if (!scanned || !classId) return;
    setBusy(true);
    try {
      await adminRequest("/api/admin/academy/content", { method: "POST", body: JSON.stringify({ kind: "assignment", familyId: scanned.id, childId, classId }) });
      await scan(scanned.passToken);
      await load();
      setMessage("Child assigned to class.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Could not assign class."); }
    finally { setBusy(false); }
  }

  const filtered = useMemo(() => families.filter((family) => {
    if (family.enrollmentState === "withdrawn") return false;
    const haystack = [family.guardianName, family.email, family.phone, family.reference, ...family.children.map((child) => child.name)].join(" ").toLowerCase();
    return haystack.includes(query.trim().toLowerCase()) && (paymentFilter === "all" || paymentFilter === "exempt" ? paymentFilter !== "exempt" || family.children.some(child => child.tuitionExempt === true) : !family.noTuitionDue && tuitionChildren(family).length > 0 && family.paymentState === paymentFilter);
  }), [families, query, paymentFilter]);
  const operationalFamilies = families.filter((family) => family.enrollmentState !== "withdrawn");
  const paymentFamilies = tuitionFamilies(families);
  const cashDue = paymentFamilies.filter((family) => ["cash_due", "past_due"].includes(family.paymentState) && (family.billingMethod ?? family.paymentChoice) === "cash" && family.billingPeriod === new Intl.DateTimeFormat("en-CA", { timeZone: "America/Edmonton", year: "numeric", month: "2-digit" }).format(new Date()).slice(0, 7)).length;
  const currentAcademyPeriod = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Edmonton", year: "numeric", month: "2-digit" }).format(new Date()).slice(0, 7);
  const paymentBreakdown = tuitionPaymentBreakdown(families, currentAcademyPeriod);
  const exemptFamilies = operationalFamilies.filter(family => family.children.some(child => child.tuitionExempt === true));
  const exemptStudents = activeChildrenForExemptions(operationalFamilies);
  const paid = tuitionPaidStudents(families, currentAcademyPeriod);
  const collectedCents = paymentBreakdown.cash.cents + paymentBreakdown.card.cents;
  const outstandingCents = paymentFamilies.reduce((total, family) => total + (["cash_due", "past_due", "card_attention"].includes(family.paymentState) ? tuitionReportCents(family) : 0), 0);
  const activeChildren = operationalFamilies.filter((family) => family.enrollmentState === "active").flatMap((family) => family.children.filter((child) => !child.cancelEffectiveAt || Date.parse(child.cancelEffectiveAt) > Date.now()).map((child) => ({ family, child })));
  const attendanceStudents = families.filter((family) => family.enrollmentState === "active").flatMap((family) => family.children.filter((child) => !child.cancelEffectiveAt || child.cancelEffectiveAt.slice(0, 10) > attendanceDate).map((child) => ({ family, child }))).filter(({ child }) => attendanceClass === "all" || child.classId === attendanceClass).sort((a, b) => a.child.name.localeCompare(b.child.name));
  const attendanceOpen = academyAttendanceDateOpen(attendanceDate, calendar);
  const attendanceDates = academyRecurringClasses("2026-10-05", 150).filter(item => academyAttendanceDateOpen(item.date, calendar));
  const pendingFamilies = operationalFamilies.filter((family) => ["awaiting_checkout", "conditional", "submitted", "approved", "waitlisted"].includes(family.enrollmentState));
  const enrollmentLabel = (family: AcademyPublicFamily) => family.enrollmentState === "awaiting_checkout" ? "Awaiting Stripe Checkout confirmation" : family.enrollmentState;
  const paymentLabel = (family: AcademyPublicFamily) =>
    family.noTuitionDue ? "No tuition due · exempt" : family.enrollmentState === "awaiting_checkout" ? "Card Checkout not completed" : family.paymentState === "paid" ? family.billingMethod === "card" ? "Paid online" : "Paid cash" :
    family.paymentState === "cash_due" ? "Cash due" : family.paymentState === "past_due" ? "Past due" : family.paymentState === "card_attention" ? family.cardPaymentPending ? "Awaiting card confirmation" : "Payment needs attention" :
    family.paymentState === "scheduled" ? "Card scheduled" : family.paymentState === "not_due" ? "No tuition due" : "Awaiting tuition";
  const correctionSummary = (payment: { underchargeOriginalPaidCents?: number | null; underchargeCorrectionCents?: number | null; underchargeCorrectionPendingCents?: number | null; underchargeCorrectionStatus?: string | null }) => {
    if (payment.underchargeCorrectionPendingCents && payment.underchargeCorrectionPendingCents > 0) {
      const status = payment.underchargeCorrectionStatus === "payment_failed" || payment.underchargeCorrectionStatus === "failed" ? "needs attention" : "pending";
      return `Remaining tuition correction: ${amount(payment.underchargeCorrectionPendingCents)} ${status}`;
    }
    if (payment.underchargeOriginalPaidCents && payment.underchargeCorrectionCents) {
      return `Original payment ${amount(payment.underchargeOriginalPaidCents)} + tuition correction ${amount(payment.underchargeCorrectionCents)}`;
    }
    return null;
  };
  const familyRow = (family: AcademyPublicFamily) => <button key={family.id} type="button" onClick={() => { setScanInput(`https://hbic.ca/a/${family.passToken}`); setSection("Scan Pass"); void scan(family.passToken); }}><strong>{family.guardianName}</strong><span>{family.reference} · {family.children.map((child) => child.name).join(" · ")}</span><em>{familyHasTuition(family) ? `${paymentLabel(family)} · ${amount(tuitionReportCents(family))}` : "Tuition exempt"}</em>{familyHasTuition(family) && correctionSummary(family) ? <small>{correctionSummary(family)}</small> : null}</button>;

  if (!personalSession) return <section className="academy-admin"><div className="academy-admin-card" role="status"><h2>Quran Academy records are locked</h2><p>Use an approved personal admin account. Shared access cannot open Academy records.</p><button type="button" className="secondary" onClick={() => document.getElementById("admin-auth")?.scrollIntoView({ behavior: "smooth", block: "start" })}>Go to secure admin sign-in</button></div></section>;

  return <section className="academy-admin">
    <div className="academy-admin-head"><div><h2>Quran Academy</h2>{billingMode === "test" ? <strong className="academy-admin-test-mode">SANDBOX · TEST PAYMENTS ONLY</strong> : null}<p>{busy ? "Loading…" : loaded ? `${operationalFamilies.length} families` : "Records unavailable."}</p></div><button className="secondary" onClick={() => void load()} disabled={busy || !personalSession}>Refresh Academy records</button></div>
    <nav className="academy-admin-tabs" aria-label="Quran Academy areas">{sections.map((item) => <button type="button" key={item} aria-current={section === item ? "page" : undefined} onClick={() => setSection(item)}>{item}</button>)}</nav>
    {attendanceStudent ? <StudentAttendanceHistory student={attendanceStudent} adminRequest={adminRequest} onClose={() => setAttendanceStudent(null)} /> : null}
    {section === "Overview" ? <><div className="academy-admin-stats"><div><strong>{activeChildren.length}</strong><span>Enrolled active students</span></div><div><strong>{pendingFamilies.length}</strong><span>Pending registrations</span></div><div><strong>{cashDue}</strong><span>Cash due / past due · {currentAcademyPeriod}</span></div><div><strong>{paid}</strong><span>Students paid · {currentAcademyPeriod} · non-exempt</span></div><div><strong>{amount(collectedCents)}</strong><span>Paid tuition · {currentAcademyPeriod}</span><em>Cash {amount(paymentBreakdown.cash.cents)} · Card {amount(paymentBreakdown.card.cents)}</em></div><div><strong>{amount(outstandingCents)}</strong><span>Outstanding tuition · {currentAcademyPeriod} · non-exempt</span></div></div><div className="academy-admin-grid"><div className="academy-admin-card"><h3>Upcoming classes & closures</h3>{calendar.filter((item) => item.date >= new Intl.DateTimeFormat("en-CA", { timeZone: "America/Edmonton", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date())).slice(0, 6).map((item) => <p key={item.id}>{item.date} · {item.title}</p>)}</div><div className="academy-admin-card"><h3>Latest announcement</h3>{announcements[0] ? <><strong>{announcements[0].title}</strong><p>{announcements[0].message}</p></> : <p>No announcement published.</p>}</div></div></> : null}
    {section === "Scan Pass" ? <div className="academy-admin-grid"><div className="academy-admin-card"><h3>Scan Academy pass</h3>
      <label>QA reference or QR link<input value={scanInput} onChange={(event) => setScanInput(event.target.value)} placeholder="QA-XXXXXXXXXX" autoCapitalize="characters" /></label>
      <div className="academy-admin-actions"><button className="primary" onClick={() => void scan()} disabled={busy}>Look up pass</button><button className="secondary" onClick={() => void startCamera()} disabled={busy}>Use camera</button><button className="secondary" onClick={stopCamera}>Stop camera</button></div>
      <video ref={videoRef} muted playsInline className="academy-admin-video" aria-label="Academy QR scanner camera" />
      {scanned ? <div className="academy-admin-result"><span className="pill">{scanned.reference}</span><h3>{scanned.guardianName}</h3><p>{scanned.phone} · {scanned.email}</p><p>Registered {new Date(scanned.createdAt).toLocaleString("en-CA")} · Enrollment: {enrollmentLabel(scanned)}</p><div className="academy-admin-actions"><a href={`tel:${scanned.phone.replace(/[^\d+]/g, "")}`}>Call parent</a><a href={`mailto:${encodeURIComponent(scanned.email)}`}>Email parent</a><button className="secondary" type="button" onClick={() => void navigator.clipboard.writeText(scanned.phone).then(() => setMessage("Phone number copied.")).catch(() => setMessage("Could not copy this phone number."))}>Copy phone</button>{scanned.whatsappConsent ? <a href={`https://wa.me/${scanned.phone.replace(/\D/g, "").replace(/^(\d{10})$/, "1$1")}`} target="_blank" rel="noopener noreferrer">Open WhatsApp</a> : null}</div><p>WhatsApp consent: {scanned.whatsappConsent ? "Yes" : "No"}</p>
        {scanned.paymentChoice === "cash" && scanned.enrollmentState !== "withdrawn" ? <label>Cancellation takes effect<select value={cancellationTiming} onChange={event => setCancellationTiming(event.target.value)} disabled={busy}><option value="period-end">End of current period</option><option value="now">Immediately</option></select></label> : null}
        <ul>{scanned.children.map((child) => <li key={child.id}><button type="button" className="secondary" onClick={() => setAttendanceStudent({ familyId: scanned.id, childId: child.id, name: child.name })}>Attendance history</button> {child.name} · Age {child.age} · {child.level.replace("_", " ")}
          <select aria-label={`Class for ${child.name}`} value={child.classId ?? ""} onChange={(event) => void assignChild(child.id, event.target.value)}><option value="">Awaiting class</option>{classes.filter((item) => item.active).map((item) => <option key={item.id} value={item.id}>{item.name} · {days[item.dayOfWeek]} {item.startTime}</option>)}</select>
          <label><input type="checkbox" checked={child.tuitionExempt === true} disabled={busy || scanned.enrollmentState === "withdrawn"} onChange={(event) => void changeTuitionExemption(child.id, event.target.checked)} /> Tuition exempt</label>
          {child.cancelEffectiveAt ? <><span>Enrolment ends {new Date(child.cancelEffectiveAt).toLocaleDateString("en-CA", { timeZone: resolvedMasjidTimeZone(new Date(child.cancelEffectiveAt)) })}</span>{scanned.paymentChoice === "cash" && Date.parse(child.cancelEffectiveAt) > Date.now() && scanned.enrollmentState !== "withdrawn" ? <button type="button" className="secondary" disabled={busy} onClick={() => void cancelChildEnrollment(scanned, child.id, child.name)}>End enrolment now · {child.name}</button> : null}</> : scanned.enrollmentState !== "withdrawn" ? <button type="button" className="secondary" disabled={busy} onClick={() => void cancelChildEnrollment(scanned, child.id, child.name)}>Cancel enrolment · {child.name}</button> : null}
        </li>)}</ul>
        {familyHasTuition(scanned) ? <div className="academy-admin-payment"><strong>{paymentLabel(scanned)}</strong><span>{scanned.billingPeriod} · {amount(tuitionReportCents(scanned))} · {scanned.billingMethod === "card" ? "Card" : "Cash"}</span>{correctionSummary(scanned) ? <span>{correctionSummary(scanned)}</span> : null}<span>Policy: {scanned.policyVersion ?? "not recorded"}{scanned.policyAcceptedAt ? ` · accepted ${new Date(scanned.policyAcceptedAt).toLocaleDateString("en-CA")}` : ""}</span></div> : null}
        {familyHasTuition(scanned) && scanned.paymentChoice === "card" && scanned.paymentState !== "paid" && !scanned.noTuitionDue ? <button className="secondary" disabled={busy} onClick={() => void reconcileCardPayment()}>Reconcile paid Stripe invoice · no charge</button> : null}
        {familyHasTuition(scanned) && scanned.enrollmentState !== "withdrawn" ? <div className="academy-admin-card"><h4>Payment arrangement</h4>{scanned.pendingPaymentChoice === "cash" ? <p>Cash starts {scanned.paymentChangeEffectivePeriod}.</p> : null}<div className="academy-admin-actions"><button className="secondary" disabled={busy} onClick={() => void changeFamilyPayment("cash")}>Arrange cash payment</button><button className="secondary" disabled={busy} onClick={() => void changeFamilyPayment("card")}>Request secure card setup</button></div><small>Card setup requires parent authorization.</small></div> : null}
        {familyHasTuition(scanned) && history ? <><h4>Payment history</h4>{history.payments.length ? history.payments.map((payment) => <p key={payment.period}>{payment.period} · {payment.method} · {payment.status.replaceAll("_", " ")} · {amount(payment.amountCents)}{payment.paidAt ? ` · paid ${new Date(payment.paidAt).toLocaleDateString("en-CA")}` : ""}{correctionSummary(payment) ? ` · ${correctionSummary(payment)}` : ""}</p>) : <p>No payment months recorded yet.</p>}{history.warnings?.map((warning) => <p key={warning} role="status">{warning}</p>)}{history.receipts.length ? <><h4>Cash receipts</h4>{history.receipts.map((receipt) => <p key={receipt.number}>{receipt.number} · {receipt.period} · {amount(receipt.amountCents)}</p>)}</> : null}{history.audit.length ? <><h4>Recent record activity</h4>{history.audit.slice(0, 10).map((entry) => <p key={entry.id}>{entry.at ? new Date(entry.at).toLocaleString("en-CA") : "Date unavailable"} · {entry.action.replaceAll("_", " ")}</p>)}</> : null}</> : null}
        {familyHasTuition(scanned) && scanned.paymentChoice === "cash" && scanned.enrollmentStartPeriod && scanned.enrollmentStartPeriod > currentAcademyPeriod ? <p>Starts {scanned.enrollmentStartPeriod}-01; no tuition due before then.</p> : null}
        {familyHasTuition(scanned) && scanned.billingMethod === "cash" && ["cash_due", "past_due"].includes(scanned.paymentState) ? <><button className="primary" onClick={() => void receiveCash()} disabled={busy || scanned.billingPeriod !== currentAcademyPeriod}>Mark cash received</button>{scanned.billingPeriod !== currentAcademyPeriod ? <small>Cash receipt opens {scanned.billingPeriod}-01.</small> : null}</> : null}
        {scanned.enrollmentState === "conditional" ? <button className="secondary" onClick={() => void confirmEnrollment()} disabled={busy}>Confirm enrollment / check in</button> : null}
        {["awaiting_checkout", "conditional"].includes(scanned.enrollmentState) ? <button className="secondary" onClick={() => void withdrawRegistration(scanned)} disabled={busy}>Withdraw pending enrollment</button> : null}
        <button className="secondary" onClick={() => void replacePass()} disabled={busy}>Replace lost pass</button>
      </div> : null}
    </div></div> : null}
    {section === "Families" ? <div className="academy-admin-card"><h3>Families</h3><label>Search parent, child, phone, email or reference<input value={query} onChange={(event) => setQuery(event.target.value)} /></label><label>Payment status<select value={paymentFilter} onChange={(event) => setPaymentFilter(event.target.value as typeof paymentFilter)}><option value="all">All</option><option value="paid">Paid</option><option value="cash_due">Cash due</option><option value="past_due">Past due</option><option value="card_attention">Payment needs attention</option><option value="exempt">Tuition-exempt students / families</option></select></label><div className="academy-admin-family-list">{filtered.map(familyRow)}</div></div> : null}
    {section === "Tuition exemptions" ? <div className="academy-admin-card"><h3>Tuition-exempt students and families</h3><p>{exemptStudents.length} exempt students · {exemptFamilies.length} families</p><button className="secondary" type="button" onClick={() => setSection("Families")}>Find family</button><div className="academy-admin-family-list">{exemptFamilies.map(family => <button type="button" key={family.id} onClick={() => { setSection("Scan Pass"); void scan(family.passToken); }}><strong>{family.guardianName} · {family.noTuitionDue ? "Entire family exempt" : "Some students exempt"}</strong><span>{family.children.filter(child => child.tuitionExempt === true).map(child => child.name).join(" · ")}</span><em>{enrollmentLabel(family)}</em></button>)}</div>{!exemptFamilies.length ? <p>No staff-approved exemptions are recorded.</p> : null}</div> : null}
    {section === "Students" ? <div className="academy-admin-card"><h3>Students</h3><div className="academy-admin-family-list">{activeChildren.map(({ family, child }) => <div key={`${family.id}-${child.id}`}><button type="button" onClick={() => { setSection("Scan Pass"); void scan(family.passToken); }}><strong>{child.name}</strong><span>Age {child.age} · {child.level.replace("_", " ")} · {classes.find((item) => item.id === child.classId)?.name ?? "Awaiting class"}</span><em>{family.guardianName} · {child.tuitionExempt || !familyHasTuition(family) ? "Tuition exempt" : paymentLabel(family)}</em></button><button type="button" className="secondary" onClick={() => setAttendanceStudent({ familyId: family.id, childId: child.id, name: child.name })}>Attendance history · {child.name}</button></div>)}</div></div> : null}
    {section === "Attendance" ? <div className="academy-admin-card"><h3>Class attendance</h3>
      <div className="academy-admin-actions"><label>Class date<select value={attendanceDate} onChange={event => setAttendanceDate(event.target.value)}>{!attendanceDates.some(item => item.date === attendanceDate) ? <option value={attendanceDate}>{attendanceDate} · No class</option> : null}{attendanceDates.map(item => <option key={item.date} value={item.date}>{item.date} · {days[new Date(`${item.date}T12:00:00Z`).getUTCDay()]}</option>)}</select></label><label>Class<select value={attendanceClass} onChange={event => setAttendanceClass(event.target.value)}><option value="all">All confirmed students</option>{classes.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label></div>
      {!attendanceOpen ? <p role="status">No class on this date.</p> : null}
      <p>{attendanceBusy ? "Loading attendance…" : `${attendanceStudents.length} students · ${attendanceStudents.filter(({ family, child }) => attendanceRecords[`${family.id}_${child.id}`] === "present").length} present`}</p>
      <div className="academy-admin-grid academy-attendance-rosters">{(["boys", "girls", "unassigned"] as const).map(group => {
        const students = attendanceStudents.filter(({ child }) => academyAttendanceGroup(child) === group);
        return <div className="academy-admin-card" key={group}><h4>{group === "boys" ? "Boys" : group === "girls" ? "Girls" : "Choose group"} · {students.length}</h4>{!students.length ? <p>No students in this group.</p> : null}<div className="academy-admin-family-list">{students.map(({ family, child }) => <div key={`${family.id}_${child.id}`}><strong>{child.name} <span>({family.guardianName})</span></strong>
          <button type="button" className="secondary" onClick={() => setAttendanceStudent({ familyId: family.id, childId: child.id, name: child.name })}>Attendance history</button><label><select aria-label={`Group for ${child.name}`} value={academyAttendanceGroup(child)} disabled={busy || attendanceBusy} onChange={event => void changeAttendanceGroup(family.id, child.id, event.target.value)}><option value="unassigned">Choose group</option><option value="boys">Boys</option><option value="girls">Girls</option></select></label>
          {child.tuitionExempt ? <small>Tuition exempt</small> : null}<em>{attendanceRecords[`${family.id}_${child.id}`] ?? "Not marked"}</em>{attendanceOpen && academyAttendanceDateOpen(attendanceDate, calendar, child.classId) ? <div className="academy-admin-actions">{(["present", "absent", "excused"] as const).map(status => <button key={status} className={attendanceRecords[`${family.id}_${child.id}`] === status ? "primary" : "secondary"} type="button" disabled={attendanceBusy || busy} aria-pressed={attendanceRecords[`${family.id}_${child.id}`] === status} onClick={() => void markAttendance(family.id, child.id, status)}>{status[0].toUpperCase() + status.slice(1)}</button>)}</div> : <p>Attendance closed for this date.</p>}</div>)}</div></div>;
      })}</div></div> : null}
    {section === "Registrations" ? <div className="academy-admin-card"><h3>Registrations</h3><div className="academy-admin-family-list">{families.filter((family) => family.enrollmentState !== "withdrawn").map((family) => <div key={family.id}><button type="button" onClick={() => { setSection("Scan Pass"); void scan(family.passToken); }}><strong>{family.reference} · {family.guardianName}</strong><span>{new Date(family.createdAt).toLocaleString("en-CA")} · {family.children.length} child(ren) · {enrollmentLabel(family)}{family.enrollmentStartPeriod ? ` · starts ${family.enrollmentStartPeriod}-01` : ""}</span><em>{familyHasTuition(family) ? `${family.paymentChoice === "card" ? "Card" : "Cash"} · ${paymentLabel(family)}` : "Tuition exempt"}</em></button>{["awaiting_checkout", "conditional"].includes(family.enrollmentState) ? <button className="text-button" type="button" disabled={busy} onClick={() => void withdrawRegistration(family)}>Withdraw pending enrollment</button> : null}</div>)}</div>{families.some((family) => family.enrollmentState === "withdrawn") ? <><h4>Withdrawn history</h4><p>Inactive; payment and audit history retained.</p><div className="academy-admin-family-list">{families.filter((family) => family.enrollmentState === "withdrawn").map((family) => <p key={family.id}>{family.reference} · {family.guardianName} · {new Date(family.createdAt).toLocaleDateString("en-CA")}</p>)}</div></> : null}</div> : null}
    {section === "Payments" ? <div className="academy-admin-card"><h3>Payments</h3>
      <div className="academy-admin-stats" aria-label="Monthly payment breakdown"><div><strong>{amount(collectedCents)}</strong><span>Paid tuition · {currentAcademyPeriod}</span></div><div><strong>{amount(paymentBreakdown.cash.cents)}</strong><span>Cash tuition · {currentAcademyPeriod}</span><em>{paymentBreakdown.cash.count} paid families</em></div><div><strong>{amount(paymentBreakdown.card.cents)}</strong><span>Card tuition · {currentAcademyPeriod}</span><em>{paymentBreakdown.card.count} paid families</em></div></div>
      <div className="academy-admin-card"><h4>Stripe tuition correction</h4><p>Charges only the remaining agreed tuition, once per family/month.</p><div className="academy-admin-actions"><button className="secondary" disabled={busy} onClick={() => void previewUndercharges()}>Preview undercharges</button>{undercharges.some((item) => item.adjustmentStatus === null) ? <button className="primary" disabled={busy} onClick={() => void collectUndercharges()}>Collect exact remaining balance</button> : null}</div>{undercharges.length ? <div className="academy-admin-family-list">{undercharges.map((item) => <p key={item.familyId}>{item.reference} · {item.guardianName} · paid {amount(item.paidCents)} / expected {amount(item.expectedCents)} · remaining {amount(item.differenceCents)}{item.adjustmentStatus ? ` · correction ${item.adjustmentStatus}` : " · no correction recorded"}</p>)}</div> : null}</div>
      <div className="academy-admin-family-list">{paymentFamilies.map((family) => <button key={family.id} type="button" onClick={() => { setSection("Scan Pass"); void scan(family.passToken); }}><strong>{family.guardianName} · {amount(tuitionReportCents(family))}</strong><span>{family.billingPeriod} · {tuitionChildren(family).map(child => child.name).join(" · ")} · {family.billingMethod === "card" ? "Online card" : "Cash"}</span><em>{paymentLabel(family)}</em></button>)}</div></div> : null}
    {section === "Settings" ? <div className="academy-admin-card"><h3>Tuition setup</h3><p>Paid months are unchanged.</p><div className="academy-admin-actions"><label>Model<select value={tuitionMode} onChange={(event) => setTuitionMode(event.target.value as typeof tuitionMode)}><option value="per_child">Per child</option><option value="per_family">Per family</option></select></label><label>Monthly amount (CAD)<input type="number" min="1" max="1000" step="0.01" value={monthlyDollars} onChange={(event) => setMonthlyDollars(event.target.value)} /></label><label>{billingMode === "live" ? "Approved live recurring Price ID" : "Sandbox recurring Price ID"}<input value={stripePriceId} onChange={(event) => setStripePriceId(event.target.value)} placeholder="price_…" /></label><button className="secondary" disabled={busy} onClick={() => void savePricing()}>Save tuition</button></div></div> : null}
    {section === "Classes" || section === "Calendar" ? <div className="academy-admin-grid">
      {section === "Classes" ? <div className="academy-admin-card"><h3>Classes</h3><p>{classes.length} classes</p>{classes.map((item) => <p key={item.id}>{item.name} · {days[item.dayOfWeek]} {item.startTime}–{item.endTime} · {item.room} · {item.enrolledCount ?? 0}/{item.capacity} students · {item.active ? "Active" : "Inactive"} <button className="text-button" type="button" onClick={() => { setEditingClassId(item.id); setClassDraft({ name: item.name, teacher: item.teacher, dayOfWeek: item.dayOfWeek, startTime: item.startTime, endTime: item.endTime, room: item.room, level: item.level, capacity: item.capacity, active: item.active }); }}>Edit</button></p>)}
        <label>Class name<input value={classDraft.name} onChange={(e) => setClassDraft({ ...classDraft, name: e.target.value })} /></label>
        <label>Teacher<input value={classDraft.teacher} onChange={(e) => setClassDraft({ ...classDraft, teacher: e.target.value })} /></label>
        <label>Room<input value={classDraft.room} onChange={(e) => setClassDraft({ ...classDraft, room: e.target.value })} /></label>
        <div className="academy-admin-actions"><label>Day<select value={classDraft.dayOfWeek} onChange={(e) => setClassDraft({ ...classDraft, dayOfWeek: Number(e.target.value) })}>{days.map((day, index) => <option key={day} value={index}>{day}</option>)}</select></label>
          <label>Start<input type="time" value={classDraft.startTime} onChange={(e) => setClassDraft({ ...classDraft, startTime: e.target.value })} /></label><label>End<input type="time" value={classDraft.endTime} onChange={(e) => setClassDraft({ ...classDraft, endTime: e.target.value })} /></label>
          <label>Level<select value={classDraft.level} onChange={(e) => setClassDraft({ ...classDraft, level: e.target.value })}><option value="qaida">Qaida</option><option value="quran">Quran</option><option value="mixed">Mixed</option></select></label>
          <label>Capacity<input type="number" min="1" max="100" value={classDraft.capacity} onChange={(e) => setClassDraft({ ...classDraft, capacity: Number(e.target.value) })} /></label><label>Status<select value={classDraft.active ? "active" : "inactive"} onChange={(e) => setClassDraft({ ...classDraft, active: e.target.value === "active" })}><option value="active">Active</option><option value="inactive">Inactive</option></select></label></div>
        <button className="secondary" disabled={busy} onClick={() => void saveItem("class", classDraft, editingClassId ?? undefined)}>{editingClassId ? "Save class" : "Add class"}</button>{editingClassId ? <button className="text-button" type="button" onClick={() => { setEditingClassId(null); setClassDraft({ name: "", teacher: "", dayOfWeek: 1, startTime: "17:30", endTime: "19:00", room: "", level: "qaida", capacity: 20, active: true }); }}>Cancel edit</button> : null}</div> : null}
      {section === "Calendar" ? <div className="academy-admin-card"><h3>Calendar and closures</h3><p>Saved closures notify opted-in parents.</p>{calendar.slice(0, 80).map((item) => <p key={item.id}>{item.date} · {item.title} ({item.type.replace("_", " ")}) {item.type === "class" && item.id.startsWith("recurring-") ? <button className="text-button" type="button" onClick={() => { setEditingCalendarId(null); setCalendarDraft({ title: "No class — holiday", date: item.date, type: "holiday", classIds: [], note: "Academy is closed on this date." }); }}>Mark holiday</button> : !item.id.startsWith("academy-") && !item.id.startsWith("alberta-") && !item.id.startsWith("recurring-") ? <button className="text-button" type="button" onClick={() => { setEditingCalendarId(item.id); setCalendarDraft({ title: item.title, date: item.date, type: item.type, classIds: item.classIds ?? [], note: item.note ?? "" }); }}>Edit</button> : null}</p>)}
        <label>Title<input value={calendarDraft.title} onChange={(e) => setCalendarDraft({ ...calendarDraft, title: e.target.value })} /></label>
        <div className="academy-admin-actions"><label>Date<input type="date" value={calendarDraft.date} onChange={(e) => setCalendarDraft({ ...calendarDraft, date: e.target.value })} /></label><label>Type<select value={calendarDraft.type} onChange={(e) => setCalendarDraft({ ...calendarDraft, type: e.target.value })}><option value="special_class">Fun Class</option><option value="no_class">No class</option><option value="holiday">Holiday</option><option value="time_changed">Time changed</option><option value="event">Event</option><option value="class">Class</option></select></label></div>
        <label>Note<input value={calendarDraft.note} onChange={(e) => setCalendarDraft({ ...calendarDraft, note: e.target.value })} /></label><div className="academy-admin-actions"><button className="secondary" disabled={busy} onClick={() => void saveItem("calendar", calendarDraft, editingCalendarId ?? undefined)}>{editingCalendarId ? "Save calendar item" : "Add calendar item"}</button><button className="secondary" type="button" disabled={!calendarDraft.date || !calendarDraft.title} onClick={() => void navigator.clipboard.writeText(`${calendarDraft.title}\n${calendarDraft.date}${calendarDraft.note ? `\n${calendarDraft.note}` : ""}`).then(() => setMessage("Calendar update copied. Post it in the WhatsApp group manually.")).catch(() => setMessage("Could not copy the calendar update."))}>Copy for WhatsApp</button><a href="https://chat.whatsapp.com/IZhuemIDjR10DTluYIiSQq?mode=gi_t" target="_blank" rel="noopener noreferrer">Open WhatsApp Group ↗</a></div>{editingCalendarId ? <button className="text-button" type="button" onClick={() => { setEditingCalendarId(null); setCalendarDraft({ title: "", date: "", type: "no_class", classIds: [], note: "" }); }}>Cancel edit</button> : null}</div> : null}
    </div> : null}
      {section === "Announcements" ? <div className="academy-admin-card"><h3>Academy announcements</h3>{announcements.slice(0, 20).map((item) => <p key={item.id}>{item.priority === "high" ? "Important · " : ""}{item.title} <button className="text-button" type="button" onClick={() => void navigator.clipboard.writeText(`${item.title}\n\n${item.message}`).then(() => setMessage("Announcement copied. Open the WhatsApp group and post it manually.")).catch(() => setMessage("Could not copy the announcement."))}>Copy for WhatsApp</button></p>)}<label>Title<input value={announcementDraft.title} onChange={(e) => setAnnouncementDraft({ ...announcementDraft, title: e.target.value })} /></label><label>Message<textarea value={announcementDraft.message} onChange={(e) => setAnnouncementDraft({ ...announcementDraft, message: e.target.value })} /></label><label>Priority<select value={announcementDraft.priority} onChange={(e) => setAnnouncementDraft({ ...announcementDraft, priority: e.target.value })}><option value="normal">Normal</option><option value="high">Important</option></select></label><div className="academy-admin-actions"><button className="secondary" disabled={busy} onClick={() => void saveItem("announcement", { ...announcementDraft, publishedAt: new Date().toISOString() })}>Publish to Academy parents</button><a href="https://chat.whatsapp.com/IZhuemIDjR10DTluYIiSQq?mode=gi_t" target="_blank" rel="noopener noreferrer">Open WhatsApp Group ↗</a></div><p>Notifies opted-in parents. WhatsApp posts are manual.</p></div> : null}
    {section === "Programs" ? <div className="academy-admin-card"><h3>Current term</h3><p>October 5, 2026–February 1, 2027 · Mondays, Wednesdays and Thursdays, 5:30–7:00 p.m.</p><p>No February tuition; February 1 is included in January. Ramadan/Eid break follows; restart date TBD.</p><button className="secondary" type="button" onClick={() => setSection("Calendar")}>Manage dates and closures</button></div> : null}
    {message ? <p role="status">{message}</p> : null}
  </section>;
}
