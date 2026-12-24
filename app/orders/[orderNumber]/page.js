import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, CheckCircle2, Truck } from "lucide-react";
import { getCurrentAppUser } from "../../../lib/auth/user";
import { prisma } from "../../../lib/db";
import { decryptBankAccountNumber } from "../../../lib/security/bank-account-encryption";
import { redirectAdminFromCustomerPages } from "../../../lib/auth/customer-access";
import CancelUnpaidOrderButton from "../../../components/CancelUnpaidOrderButton";
import PaymentSubmissionForm from "../../../components/PaymentSubmissionForm";
import PaystackPaymentButton from "../../../components/PaystackPaymentButton";
import { canCustomerCancelOrder } from "../../../lib/order-cancellation.js";
import CustomerPageHeader from "../../../components/CustomerPageHeader";

export const dynamic = "force-dynamic";

const money = (value) => new Intl.NumberFormat("en-NG", {
  style: "currency", currency: "NGN", maximumFractionDigits: 2,
}).format(Number(value));

const orderStatusLabels = {
  AWAITING_PAYMENT: "Awaiting payment",
  PAYMENT_UNDER_REVIEW: "Payment under review",
  CONFIRMED: "Payment confirmed",
  PROCESSING: "Processing",
  SHIPPED: "Shipped",
  DELIVERED: "Delivered",
  CANCELLED: "Cancelled",
  EXPIRED: "Expired",
};

export default async function OrderDetailsPage({ params }) {
  const { orderNumber } = await params;
  await redirectAdminFromCustomerPages();
  const user = await getCurrentAppUser();
  if (!user) redirect("/auth/sign-in?redirectTo=" + encodeURIComponent("/orders/" + orderNumber));

  const order = await prisma.order.findFirst({
    where: { orderNumber, customerId: user.id },
    include: {
      items: { orderBy: { createdAt: "asc" } },
      payment: {
        include: {
          submissions: { orderBy: { submittedAt: "desc" }, include: { verifications: { orderBy: { verifiedAt: "desc" }, select: { decision: true, note: true, verifiedAt: true } } } },
        },
      },
      statusHistory: { orderBy: { createdAt: "desc" }, take: 8 },
    },
  });
  if (!order) notFound();

  let accountNumber = null;
  let paymentSetupError = false;
  if (order.payment && order.payment.gatewayProvider !== "PAYSTACK" && order.payment.status !== "PAID") {
    try { accountNumber = decryptBankAccountNumber(order.payment.accountNumberSnapshotEncrypted); }
    catch { paymentSetupError = true; }
  }
  const hasPendingSubmission = order.payment?.submissions.some((submission) => submission.status === "PENDING");
  const canSubmitPayment = order.payment && order.payment.gatewayProvider !== "PAYSTACK" &&
    order.payment.status !== "PAID" && !hasPendingSubmission &&
    !["CANCELLED", "EXPIRED", "DELIVERED"].includes(order.status);
  const canCancelOrder = canCustomerCancelOrder(order);
  const orderActivity = order.statusHistory.filter((entry, index) => !(index === 0 && entry.toStatus === order.status));

  return (
    <main className="checkout-page order-details-page">
      <CustomerPageHeader />

      <div className="checkout-wrap">
        <div className="checkout-heading">
          <p className="eyebrow">CROPPTECH COMMERCE STORE / ORDER CONFIRMATION</p>
          <h1>Order <em>received.</em></h1>
          <p>Your order has been saved. Secure Paystack payment is available below. Your order is confirmed after successful server-side verification.</p>
        </div>

        <section className="order-confirmation-card">
          <div className="order-confirmation-top">
            <div><p className="eyebrow">ORDER REFERENCE</p><h2>{order.orderNumber}</h2></div>
            <span className={"order-status-pill order-status-" + order.status.toLowerCase()}>{orderStatusLabels[order.status] || order.status}</span>
          </div>
          <div className="order-confirmation-grid">
            <div><span>ORDER TOTAL</span><strong>{money(order.total)}</strong></div>
            <div><span>PLACED</span><strong>{new Intl.DateTimeFormat("en-NG", { dateStyle: "medium", timeStyle: "short" }).format(order.placedAt)}</strong></div>
          </div>
        </section>

        <div className="order-details-layout">
          <div className="order-details-main">
            <section className="checkout-form-section">
              <p className="eyebrow">ORDER ITEMS</p>
              <div className="order-line-list">
                {order.items.map((item) => (
                  <article className="order-line" key={item.id}>
                    <div><h3>{item.productName}</h3><p>Size {item.size} · {item.colour} · Quantity {item.quantity}</p><small>{item.sku}</small></div>
                    <strong>{money(item.lineTotal)}</strong>
                  </article>
                ))}
              </div>
              <div className="checkout-summary-foot"><span>SUBTOTAL</span><strong>{money(order.subtotal)}</strong></div>
              <div className="checkout-summary-foot"><span>DELIVERY</span><strong>{Number(order.shippingFee) === 0 ? "Free" : money(order.shippingFee)}</strong></div>
              <div className="order-total-row"><span>TOTAL DUE</span><strong>{money(order.total)}</strong></div>
            </section>

            <section className="checkout-form-section">
              <p className="eyebrow">DELIVERY DETAILS</p>
              <div className="order-address">
                <strong>{order.recipientName}</strong>
                <span>{order.recipientPhone}</span>
                <span>{order.deliveryAddress}</span>
                <span>{[order.deliveryLocality, order.deliveryCity, order.deliveryState, "Nigeria"].filter(Boolean).join(", ")}</span>
                {order.deliveryLandmark && <span>Landmark: {order.deliveryLandmark}</span>}
              </div>
            </section>
          </div>

          <aside className="order-payment-panel">
            <p className="eyebrow">PAYMENT</p>
            {canCancelOrder && <CancelUnpaidOrderButton orderNumber={order.orderNumber}/>}
            {order.status === "CANCELLED" && <div className="order-payment-state"><h3>Order cancelled</h3><p>This order is no longer awaiting payment.</p></div>}
            {order.payment?.status === "PAID" ? (
              <><div className="order-payment-state"><CheckCircle2 size={28}/><h3>Payment confirmed</h3><p>Your Paystack payment has been verified. We will update your order as it moves through production and delivery.</p></div>
              <a href={"/api/orders/" + encodeURIComponent(order.orderNumber) + "/receipt"} target="_blank" rel="noreferrer" className="checkout-edit-link">VIEW OFFICIAL PAYMENT RECEIPT <ArrowLeft size={14}/></a></>
            ) : order.payment?.gatewayProvider === "PAYSTACK" && !["CANCELLED", "EXPIRED", "DELIVERED"].includes(order.status) ? (
              <PaystackPaymentButton orderNumber={order.orderNumber}/>
            ) : order.payment?.gatewayProvider !== "PAYSTACK" && order.payment && order.payment.status === "SUBMITTED" ? (
              <div className="order-payment-state"><h3>Payment under review</h3><p>Your previously submitted transfer is awaiting store verification.</p></div>
            ) : order.payment?.gatewayProvider !== "PAYSTACK" && order.payment && accountNumber ? (
              <>
                <p className="order-payment-intro">This order was created before Paystack checkout was enabled. You can complete its original bank-transfer payment below.</p>
                <div className="order-bank-details">
                  <div><span>BANK</span><strong>{order.payment.bankNameSnapshot}</strong></div>
                  <div><span>ACCOUNT NAME</span><strong>{order.payment.accountNameSnapshot}</strong></div>
                  <div><span>ACCOUNT NUMBER</span><strong className="order-account-number">{accountNumber}</strong></div>
                  <div><span>AMOUNT TO TRANSFER</span><strong className="order-amount">{money(order.payment.amountDue)}</strong></div>
                </div>
                {order.payment.paymentInstructionsSnapshot && <p className="order-payment-intro">{order.payment.paymentInstructionsSnapshot}</p>}
                {canSubmitPayment && <PaymentSubmissionForm orderNumber={order.orderNumber} amountDue={order.payment.amountDue.toString()}/>}
              </>
            ) : paymentSetupError ? (
              <div className="checkout-error">The original payment account details are temporarily unavailable. Please contact the store and quote your order reference.</div>
        ) : order.status === "CANCELLED" || order.status === "EXPIRED" ? (
              <div className="order-payment-state"><h3>Payment unavailable</h3><p>This order is no longer awaiting payment.</p></div>
            ) : (
              <p className="checkout-error">Secure payment is not available for this order. Please contact the store and quote your order reference.</p>
            )}
            <Link href="/shop" className="checkout-edit-link"><ArrowLeft size={14}/> RETURN TO SHOP</Link>
          </aside>
        </div>

        {orderActivity.length > 0 && <section className="checkout-form-section order-history-section">
          <p className="eyebrow">ORDER ACTIVITY</p>
          <div className="order-history-list">
            {orderActivity.map((entry) => (
              <div className="order-history-item" key={entry.id}>
                <Truck size={16}/>
                <div><strong>{orderStatusLabels[entry.toStatus] || entry.toStatus}</strong><span>{entry.note || "Order status updated"}</span><small>{new Intl.DateTimeFormat("en-NG", { dateStyle: "medium", timeStyle: "short" }).format(entry.createdAt)}</small></div>
              </div>
            ))}
          </div>
        </section>}
      </div>
      <footer className="shop-footer"><span>© {new Date().getFullYear()} CROPPTECH COMMERCE STORE</span><span>BUSINESS MOVES WITH COMMERCE.</span><Link href="/contact">CONTACT</Link></footer>
    </main>
  );
}
