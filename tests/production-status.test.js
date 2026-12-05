import test from "node:test";
import assert from "node:assert/strict";
import { canTransitionProductionStatus, PRODUCTION_STATUS_TRANSITIONS } from "../lib/production-status.js";

test("allows the standard review-to-production path", () => {
  assert.equal(canTransitionProductionStatus("AWAITING_REVIEW", "AWAITING_QUOTE"), true);
  assert.equal(canTransitionProductionStatus("AWAITING_QUOTE", "AWAITING_CUSTOMER_APPROVAL"), true);
  assert.equal(canTransitionProductionStatus("AWAITING_CUSTOMER_APPROVAL", "CONFIRMED"), true);
  assert.equal(canTransitionProductionStatus("CONFIRMED", "IN_PROGRESS"), true);
});

test("allows quality control to return work to production", () => {
  assert.equal(canTransitionProductionStatus("QUALITY_CHECK", "IN_PROGRESS"), true);
  assert.equal(canTransitionProductionStatus("QUALITY_CHECK", "READY_FOR_DISPATCH"), true);
});

test("allows cancellation before dispatch but not after dispatch", () => {
  assert.equal(canTransitionProductionStatus("AWAITING_REVIEW", "CANCELLED"), true);
  assert.equal(canTransitionProductionStatus("IN_PROGRESS", "CANCELLED"), true);
  assert.equal(canTransitionProductionStatus("READY_FOR_DISPATCH", "CANCELLED"), true);
  assert.equal(canTransitionProductionStatus("DISPATCHED", "CANCELLED"), false);
});

test("treats delivered and cancelled as terminal states", () => {
  for (const status of ["AWAITING_REVIEW", "IN_PROGRESS", "DISPATCHED", "CANCELLED"]) {
    assert.equal(canTransitionProductionStatus("DELIVERED", status), false);
  }
  for (const status of ["AWAITING_REVIEW", "IN_PROGRESS", "DELIVERED"]) {
    assert.equal(canTransitionProductionStatus("CANCELLED", status), false);
  }
});

test("allows saving notes without changing the current stage", () => {
  for (const status of Object.keys(PRODUCTION_STATUS_TRANSITIONS)) {
    assert.equal(canTransitionProductionStatus(status, status), true);
  }
});

test("rejects skipped, reversed, and unknown stages", () => {
  assert.equal(canTransitionProductionStatus("AWAITING_REVIEW", "IN_PROGRESS"), false);
  assert.equal(canTransitionProductionStatus("DISPATCHED", "READY_FOR_DISPATCH"), false);
  assert.equal(canTransitionProductionStatus("UNKNOWN", "DELIVERED"), false);
  assert.equal(canTransitionProductionStatus("__proto__", "DELIVERED"), false);
  assert.equal(canTransitionProductionStatus("constructor", "constructor"), false);
});
