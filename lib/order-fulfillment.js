export const ORDER_FULFILLMENT_TRANSITIONS = Object.freeze({
  CONFIRMED: "PROCESSING",
  PROCESSING: "SHIPPED",
  SHIPPED: "DELIVERED",
});

export function getNextFulfillmentStatus(status) {
  return Object.hasOwn(ORDER_FULFILLMENT_TRANSITIONS, status) ? ORDER_FULFILLMENT_TRANSITIONS[status] : null;
}

export function canMarkShipmentDelivered(status) {
  return status === "SHIPPED" || status === "IN_TRANSIT";
}
