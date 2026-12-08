import assert from "node:assert/strict";
import test from "node:test";
import { build } from "esbuild";
import path from "node:path";

test("paid-invoice reconciliation is staff-only and calls the no-charge reconciliation path", async () => {
  const result = await build({ bundle: true, write: false, platform: "node", format: "esm",
    stdin: { loader: "ts", resolveDir: path.resolve(import.meta.dirname, "../../.."), contents: `export{POST}from'./apps/public-web/app/api/admin/academy/reconcile-payment/route';export{state}from'fixture-state';` },
    plugins: [{ name: "isolated-academy-reconciliation-boundary", setup(b) {
      b.onResolve({ filter: /fixture-state$|lib\/academyStore$|lib\/academyStripe$|lib\/academyEmail$|lib\/api$|next\/server$/ }, a => ({ path: a.path.endsWith("academyStore") ? "store" : a.path.endsWith("academyStripe") ? "stripe" : a.path.endsWith("academyEmail") ? "email" : a.path.endsWith("/api") ? "api" : a.path.endsWith("next/server") ? "next" : "state", namespace: "fixture" }));
      b.onLoad({ filter: /.*/, namespace: "fixture" }, a => ({ loader: "ts", contents: {
        state: `export const state={role:'director',authenticated:true,calls:[]};`,
        store: `import{state}from'fixture-state';export class AcademyError extends Error{constructor(message,status=400){super(message);this.status=status}};export async function academyAdmin(){if(!state.authenticated)throw new AcademyError('Sign in',401);return{uid:'staff-fixture',email:'director@example.invalid',role:state.role}};`,
        stripe: `import{state}from'fixture-state';export async function reconcileAcademyPaidInvoice(family,period,actor){state.calls.push({family,period,actor});return{period,amountCents:5000,invoiceId:'in_paid_fixture',alreadyReconciled:false}}`,
        email: `export async function dispatchAcademyEmails(){return{sent:0}};`,
        api: `export const jsonResponse=(value,init)=>new Response(JSON.stringify(value),{...init,headers:{'Content-Type':'application/json',...init?.headers}});export const optionsResponse=()=>new Response(null,{status:204});`,
        next: `export const after=()=>{};`
      }[a.path]! }));
    } }] });
  const { POST, state } = await import(`data:text/javascript;base64,${Buffer.from(result.outputFiles[0].text).toString("base64")}`);
  const request = (familyId = "family-fixture") => new Request("https://fixture.invalid/api/admin/academy/reconcile-payment", {
    method: "POST", body: JSON.stringify({ familyId, period: "2026-12" }) });
  state.authenticated = false; assert.equal((await POST(request())).status, 401);
  state.authenticated = true;
  for (const role of ["editor", "caretaker"]) { state.role = role; assert.equal((await POST(request())).status, 403); }
  state.role = "director"; assert.equal((await POST(request("invalid/path"))).status, 400);
  assert.equal(state.calls.length, 0);
  state.role = "superAdmin"; const response = await POST(request());
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.deepEqual(state.calls[0], { family: "family-fixture", period: "2026-12", actor: { uid: "staff-fixture", email: "director@example.invalid", role: "superAdmin" } });
});
