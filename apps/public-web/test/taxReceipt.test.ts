import { test } from "node:test";
import assert from "node:assert/strict";
import { methodsForReceipt, parseReceipt, receiptProblem, receiptText } from "@hbic/shared";
import { POST } from "../app/api/tax-receipt/route";

const fields = {
  name: "Example Donor", address: "1 Example Street", email: "example@example.invalid",
  phone: "4035550100", amount: "75.50", year: "2026", other: "", digits: ""
};

test("all non-empty combinations have one total and only relevant details", () => {
  for (let mask = 1; mask < 2 ** methodsForReceipt.length; mask++) {
    const methods = methodsForReceipt.filter((_, i) => mask & (1 << i));
    const data = {...fields, methods, digits:"0012, 1234", other:"Bank draft"};
    assert.equal(receiptProblem(data), "");
    const body = receiptText(data);
    assert.equal(body.includes("0012, 1234"), methods.includes("Card"));
    assert.equal(body.includes("Bank draft"), methods.includes("Other"));
    assert.equal(body.match(/75\.50/g)?.length, 1);
  }
});

test("missing details, duplicate selections and unsafe card numbers fail validation", () => {
  for (const methods of [[], ["Other"], ["Card"], ["Cash","Card"], ["Cash","Other"], ["Cash","Cash"], ["Unknown"], "Card", null]) {
    const data = parseReceipt({...fields, methods});
    assert.ok(!data || receiptProblem(data));
  }
  assert.equal(parseReceipt({...fields, methods:["Card"], digits:"0000 0000 0000 0000"}), null);
  assert.equal(parseReceipt({...fields, method:"Cash", methods:["Cheque"]}), null);
});

test("both client versions send one message to the donation team, including the fallback details", async t => {
  const oldKey = process.env.DONATION_RESEND_API_KEY, oldSender = process.env.DONATION_EMAIL_FROM;
  t.after(() => {
    if (oldKey === undefined) delete process.env.DONATION_RESEND_API_KEY;
    else process.env.DONATION_RESEND_API_KEY = oldKey;
    if (oldSender === undefined) delete process.env.DONATION_EMAIL_FROM;
    else process.env.DONATION_EMAIL_FROM = oldSender;
  });
  const messages: string[] = [];
  t.mock.method(globalThis, "fetch", async (_url: string, init: RequestInit) => {
    const mail = JSON.parse(String(init.body));
    assert.deepEqual(mail.to, ["donation@hbic.ca"]);
    messages.push(mail.text);
    return Response.json({id:"mock"});
  });
  const send = (params: object) => POST(new Request("https://example.invalid/api/tax-receipt", {
    method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify({...fields,...params})
  }));
  process.env.DONATION_RESEND_API_KEY = "re_test";
  process.env.DONATION_EMAIL_FROM = "test@hbic.ca";
  assert.equal((await send({method:"Card",digits:"0012"})).status,200);
  assert.match(messages[0], /Debit \/ credit card\nCard endings: 0012/);
  const multi = {methods:["Other","Card","Cash"],digits:"0012, 3456",other:"Bank draft"};
  assert.equal((await send(multi)).status,200);
  assert.match(messages[1], /Cash, Debit \/ credit card, Other \(Bank draft\)/);
  assert.equal((await send({methods:["Cash","Card"]})).status,400);
  delete process.env.DONATION_RESEND_API_KEY;
  assert.equal((await send(multi)).status,503);
  assert.equal(messages.length,2);
});
