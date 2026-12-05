import test from "node:test";
import assert from "node:assert/strict";
import { canMarkShipmentDelivered, getNextFulfillmentStatus, ORDER_FULFILLMENT_TRANSITIONS } from "../lib/order-fulfillment.js";

test("allows only the normal paid-order fulfilment sequence", () => {
  assert.equal(getNextFulfillmentStatus("CONFIRMED"), "PROCESSING");
  assert.equal(getNextFulfillmentStatus("PROCESSING"), "SHIPPED");
  assert.equal(getNextFulfillmentStatus("SHIPPED"), "DELIVERED");
});

test("does not allow payment, cancelled, expired or delivered orders to advance", () => {
  for (const status of ["AWAITING_PAYMENT", "PAYMENT_UNDER_REVIEW", "CANCELLED", "EXPIRED", "DELIVERED", "UNKNOWN", "__proto__", "constructor", "toString"]) {
    assert.equal(getNextFulfillmentStatus(status), null);
  }
});

test("keeps the fulfilment transition map limited to three explicit stages", () => {
  assert.deepEqual(Object.keys(ORDER_FULFILLMENT_TRANSITIONS), ["CONFIRMED", "PROCESSING", "SHIPPED"]);
});

test("only shipped or in-transit shipments can be marked delivered", () => {
  assert.equal(canMarkShipmentDelivered("SHIPPED"), true);
  assert.equal(canMarkShipmentDelivered("IN_TRANSIT"), true);
  for (const status of ["PREPARING", "FAILED", "RETURNED", "DELIVERED", null]) {
    assert.equal(canMarkShipmentDelivered(status), false);
  }
});
