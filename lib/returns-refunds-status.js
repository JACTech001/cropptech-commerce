export const RETURN_REQUEST_TRANSITIONS = Object.freeze({
  SUBMITTED: Object.freeze({ UNDER_REVIEW: "UNDER_REVIEW", APPROVE: "APPROVED", REJECT: "REJECTED" }),
  UNDER_REVIEW: Object.freeze({ APPROVE: "APPROVED", REJECT: "REJECTED" }),
  APPROVED: Object.freeze({ COMPLETE: "COMPLETED" }),
  REJECTED: Object.freeze({}),
  COMPLETED: Object.freeze({}),
});

export const REFUND_STATUS_TRANSITIONS = Object.freeze({
  REQUESTED: Object.freeze({ UNDER_REVIEW: "UNDER_REVIEW", APPROVE: "APPROVED", REJECT: "REJECTED" }),
  UNDER_REVIEW: Object.freeze({ APPROVE: "APPROVED", REJECT: "REJECTED" }),
  APPROVED: Object.freeze({ PROCESS: "PROCESSING", REJECT: "REJECTED" }),
  PROCESSING: Object.freeze({ COMPLETE: "COMPLETED", FAIL: "FAILED" }),
  FAILED: Object.freeze({ RETRY: "PROCESSING" }),
  REJECTED: Object.freeze({}),
  COMPLETED: Object.freeze({}),
});

function getTransition(map, current, action) {
  if (typeof current !== "string" || typeof action !== "string") return null;
  if (!Object.hasOwn(map, current)) return null;
  const actions = map[current];
  return Object.hasOwn(actions, action) ? actions[action] : null;
}

export function getNextReturnStatus(current, action) {
  return getTransition(RETURN_REQUEST_TRANSITIONS, current, action);
}

export function getNextRefundStatus(current, action) {
  return getTransition(REFUND_STATUS_TRANSITIONS, current, action);
}
