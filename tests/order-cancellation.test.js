import test from "node:test";
import assert from "node:assert/strict";
import { canCustomerCancelOrder } from "../lib/order-cancellation.js";

const eligible = {
  status: "AWAITING_PAYMENT",
  paymentStatus: "UNPAID",
  payment: { status: "UNPAID", submissions: [] },
};

test("allows cancellation only for an unpaid order with no payment evidence", () => {
  assert.equal(canCustomerCancelOrder(eligible), true);
});

test("blocks cancellation after a payment submission, even while pending", () => {
  assert.equal(canCustomerCancelOrder({
    ...eligible,
    payment: { ...eligible.payment, submissions: [{ id: "submission-1", status: "PENDING" }] },
  }), false);
});

test("blocks cancellation after rejected payment evidence too", () => {
  assert.equal(canCustomerCancelOrder({
    ...eligible,
    paymentStatus: "REJECTED",
    payment: { status: "REJECTED", submissions: [{ id: "submission-1", status: "REJECTED" }] },
  }), false);
});

test("blocks cancellation after payment or order status advances", () => {
  assert.equal(canCustomerCancelOrder({ ...eligible, paymentStatus: "PAID" }), false);
  assert.equal(canCustomerCancelOrder({ ...eligible, status: "PAYMENT_UNDER_REVIEW" }), false);
  assert.equal(canCustomerCancelOrder({ ...eligible, status: "CONFIRMED" }), false);
});

test("blocks cancellation when payment or submission history is unavailable", () => {
  assert.equal(canCustomerCancelOrder({ ...eligible, payment: null }), false);
  assert.equal(canCustomerCancelOrder({ ...eligible, payment: { status: "UNPAID" } }), false);
});

test("rejects malformed values", () => {
  assert.equal(canCustomerCancelOrder(null), false);
  assert.equal(canCustomerCancelOrder({ status: "AWAITING_PAYMENT" }), false);
});
