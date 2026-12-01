import assert from "node:assert/strict";
import test from "node:test";

import { isFreeAccess } from "../src/index.js";
import {
  findPlan,
  formatPaymentTable,
  money,
  payeeName,
  paymentCaption,
  methodLabel,
  paymentKeyboard,
  paymentPage,
  plans,
  qrImage,
} from "../src/payment.js";

const env = {};

test("by default there is a single KPay amount", () => {
  const list = plans(env);
  assert.equal(list.length, 1);
  assert.equal(list[0].id, "std");
  assert.equal(list[0].amount, 5000);
  assert.equal(list[0].months, 1);
  assert.equal(findPlan(env, "std").amount, 5000);
  assert.equal(findPlan(env, "nope"), null);
});

test("the amount and method come from env", () => {
  const custom = { PAYMENT_AMOUNT: "15000", PAYMENT_MONTHS: "3", PAYMENT_METHOD: "KPay" };
  const [plan] = plans(custom);
  assert.equal(plan.amount, 15000);
  assert.equal(plan.months, 3);
  assert.equal(plan.label, "KPay");
  assert.equal(methodLabel({}), "KPay");
});

test("plans can be overridden with JSON", () => {
  const custom = { PAYMENT_PLANS: JSON.stringify([{ id: "w", label: "week", months: 1, amount: 1500 }]) };
  assert.deepEqual(plans(custom).map((plan) => plan.id), ["w"]);
  assert.deepEqual(plans({ PAYMENT_PLANS: "not json" }).map((plan) => plan.id), ["std"]);
});

test("amounts are grouped with thousands separators", () => {
  assert.equal(money(5000), "5,000 MMK");
  assert.equal(money(40000), "40,000 MMK");
  assert.equal(money(0), "0 MMK");
});

test("the QR defaults to the bundled KPay image", () => {
  assert.equal(qrImage({}), "/payment/kpay/kpay.png");
  assert.equal(qrImage({}, "https://tts.example.workers.dev"), "https://tts.example.workers.dev/payment/kpay/kpay.png");
});

test("the QR comes from a url or from a payload", () => {
  assert.equal(qrImage({ PAYMENT_QR_URL: "https://x/qr.png" }), "https://x/qr.png");
  assert.equal(qrImage({ PAYMENT_QR_URL: "/local.png" }, "https://a.dev"), "https://a.dev/local.png");
  const generated = qrImage({ PAYMENT_QR_DATA: "000201010212" });
  assert.match(generated, /^https:\/\/api\.qrserver\.com\/.*data=000201010212$/);
});

test("the caption names the payer, gmail, amount and payee", () => {
  const text = paymentCaption({
    user: { email: "aung@gmail.com", telegram_username: "aung" },
    plan: { id: "1m", label: "၁ လ", amount: 5000 },
    payee: payeeName({}),
  });
  assert.match(text, /Username : @aung/);
  assert.match(text, /Gmail    : aung@gmail\.com/);
  assert.match(text, /ပမာဏ     : 5,000 MMK/);
  assert.match(text, /နည်းလမ်း   : KPay/);
  assert.match(text, /U AUNG MYO KYAW/);
});

test("the confirm keyboard carries both decisions", () => {
  const actions = paymentKeyboard("p1").inline_keyboard[0].map((button) => button.callback_data);
  assert.deepEqual(actions, ["pay:ok:p1", "pay:no:p1"]);
});

test("pending payments render as a table", () => {
  const rows = [{ email: "aung@gmail.com", amount: 5000, status: "pending", created_at: 1_800_000_000 }];
  const table = formatPaymentTable("💳 Pending", rows);
  assert.match(table, /<pre>/);
  assert.match(table, /aung@gmail\.com/);
  assert.match(table, /5,000 MMK/);
  assert.match(formatPaymentTable("💳 Pending", []), /တောင်းဆိုမှု မရှိပါ/);
});

test("the payee defaults to the configured name", () => {
  assert.equal(payeeName({}), "U AUNG MYO KYAW");
  assert.equal(payeeName({ PAYMENT_NAME: "Ko Aung" }), "Ko Aung");
});

test("admins and paid users both have free access", () => {
  const now = 1_800_000_000;
  assert.equal(isFreeAccess({ role: "admin" }, now), true);
  assert.equal(isFreeAccess({ role: "user", paid_until: now + 10 }, now), true);
  assert.equal(isFreeAccess({ role: "user", paid_until: now - 10 }, now), false);
  assert.equal(isFreeAccess({ role: "user" }, now), false);
  assert.equal(isFreeAccess(null, now), false);
});

test("the admin page shows the free badge instead of the QR", () => {
  const page = paymentPage({
    user: { email: "aung@gmail.com", role: "admin" },
    planList: plans({}),
    payee: payeeName({}),
    qr: "/payment/kpay/kpay.png",
    payments: [],
    free: true,
  });
  assert.match(page, /✅ Admin/);
  assert.match(page, /အခမဲ့/);
  assert.ok(!page.includes("/payment/kpay/kpay.png"));
  assert.ok(!page.includes('id="submit"'));
});

test("a paying user still gets the QR and the submit button", () => {
  const page = paymentPage({
    user: { email: "aung@gmail.com", role: "user" },
    planList: plans({}),
    payee: payeeName({}),
    qr: "/payment/kpay/kpay.png",
    payments: [],
  });
  assert.ok(page.includes("/payment/kpay/kpay.png"));
  assert.ok(page.includes('id="submit"'));
  assert.ok(!page.includes("✅ Admin"));
});
