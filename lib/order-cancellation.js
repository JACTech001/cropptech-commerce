export function canCustomerCancelOrder(order) {
  return Boolean(
    order &&
    order.status === "AWAITING_PAYMENT" &&
    order.paymentStatus === "UNPAID" &&
    order.payment?.status === "UNPAID" &&
    Array.isArray(order.payment?.submissions) &&
    order.payment.submissions.length === 0
  );
}
