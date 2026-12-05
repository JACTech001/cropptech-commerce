import test from "node:test";
import assert from "node:assert/strict";
import {
  getNextRefundStatus,
  getNextReturnStatus,
  REFUND_STATUS_TRANSITIONS,
  RETURN_REQUEST_TRANSITIONS,
} from "../lib/returns-refunds-status.js";

test("allows only the documented return-request transitions", () => {
  assert.equal(getNextReturnStatus("SUBMITTED", "UNDER_REVIEW"), "UNDER_REVIEW");
  assert.equal(getNextReturnStatus("SUBMITTED", "APPROVE"), "APPROVED");
  assert.equal(getNextReturnStatus("SUBMITTED", "REJECT"), "REJECTED");
  assert.equal(getNextReturnStatus("UNDER_REVIEW", "APPROVE"), "APPROVED");
  assert.equal(getNextReturnStatus("UNDER_REVIEW", "REJECT"), "REJECTED");
  assert.equal(getNextReturnStatus("APPROVED", "COMPLETE"), "COMPLETED");
});

test("return requests cannot leave rejected or completed states", () => {
  for (const status of ["REJECTED", "COMPLETED"]) {
    assert.equal(getNextReturnStatus(status, "APPROVE"), null);
    assert.equal(getNextReturnStatus(status, "COMPLETE"), null);
  }
});

test("allows only the documented refund transitions", () => {
  assert.equal(getNextRefundStatus("REQUESTED", "UNDER_REVIEW"), "UNDER_REVIEW");
  assert.equal(getNextRefundStatus("REQUESTED", "APPROVE"), "APPROVED");
  assert.equal(getNextRefundStatus("REQUESTED", "REJECT"), "REJECTED");
  assert.equal(getNextRefundStatus("UNDER_REVIEW", "APPROVE"), "APPROVED");
  assert.equal(getNextRefundStatus("UNDER_REVIEW", "REJECT"), "REJECTED");
  assert.equal(getNextRefundStatus("APPROVED", "PROCESS"), "PROCESSING");
  assert.equal(getNextRefundStatus("APPROVED", "REJECT"), "REJECTED");
  assert.equal(getNextRefundStatus("PROCESSING", "COMPLETE"), "COMPLETED");
  assert.equal(getNextRefundStatus("PROCESSING", "FAIL"), "FAILED");
  assert.equal(getNextRefundStatus("FAILED", "RETRY"), "PROCESSING");
});

test("refund rejected and completed states are terminal", () => {
  for (const status of ["REJECTED", "COMPLETED"]) {
    assert.equal(getNextRefundStatus(status, "APPROVE"), null);
    assert.equal(getNextRefundStatus(status, "RETRY"), null);
  }
});

test("rejects prototype-like, inherited, malformed and unknown keys", () => {
  for (const value of ["__proto__", "constructor", "toString", "valueOf", "hasOwnProperty", "UNKNOWN", "", null, undefined]) {
    assert.equal(getNextReturnStatus(value, "APPROVE"), null);
    assert.equal(getNextRefundStatus(value, "APPROVE"), null);
    assert.equal(getNextReturnStatus("SUBMITTED", value), null);
    assert.equal(getNextRefundStatus("REQUESTED", value), null);
  }
  assert.deepEqual(Object.keys(RETURN_REQUEST_TRANSITIONS), ["SUBMITTED", "UNDER_REVIEW", "APPROVED", "REJECTED", "COMPLETED"]);
  assert.deepEqual(Object.keys(REFUND_STATUS_TRANSITIONS), ["REQUESTED", "UNDER_REVIEW", "APPROVED", "PROCESSING", "FAILED", "REJECTED", "COMPLETED"]);
});
