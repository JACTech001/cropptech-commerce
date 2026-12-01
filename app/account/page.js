import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowUpRight, Truck, ShoppingBag, UserRound, Headset, Scissors } from "lucide-react";
import { getCurrentAppUser } from "../../lib/auth/user";
import { prisma } from "../../lib/db";
import AccountSignOutButton from "../../components/AccountSignOutButton";
import CustomerPageHeader from "../../components/CustomerPageHeader";
import CustomerThemeControl from "../../components/CustomerThemeControl";
import CustomerCustomRequests from "../../components/CustomerCustomRequests";
import { redirectAdminFromCustomerPages } from "../../lib/auth/customer-access";

export const dynamic = "force-dynamic";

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

const paymentStatusLabels = {
  UNPAID: "Unpaid",
  SUBMITTED: "Submitted",
  UNDER_REVIEW: "Under review",
  PAID: "Paid",
  REJECTED: "Rejected",
  EXPIRED: "Expired",
  PARTIALLY_REFUNDED: "Partially refunded",
  REFUNDED: "Refunded",
};

const money = (value) => new Intl.NumberFormat("en-NG", {
  style: "currency",
  currency: "NGN",
  maximumFractionDigits: 2,
}).format(Number(value));

const date = (value) => new Intl.DateTimeFormat("en-NG", {
  dateStyle: "medium",
}).format(value);

export default async function AccountPage() {
  await redirectAdminFromCustomerPages();
  const user = await getCurrentAppUser();

  if (!user) {
    redirect("/auth/sign-in?redirectTo=%2Faccount");
  }

  if (!user.isActive) {
    return (
      <main className="account-page">
        <div className="account-wrap">
          <p className="eyebrow">CROPPTECH COMMERCE STORE / MY ACCOUNT</p>
          <h1>Account <em>unavailable.</em></h1>
          <p className="account-muted">This account has been disabled. Please contact the store for assistance.</p>
          <Link href="/contact" className="text-link">CONTACT THE STORE <ArrowUpRight size={15} /></Link>
        </div>
      </main>
    );
  }

  const firstName = user.firstName?.trim() || user.fullName?.trim().split(/\s+/)[0] || "there";

  // Custom requests were introduced with the Tailor-on-Demand schema migration.
  // Keep the rest of the account page available if that migration is not yet
  // present in the connected database.
  let customRecords = [];
  if (prisma.customFashionRequest?.findMany) {
    try {
      customRecords = await prisma.customFashionRequest.findMany({
        where: { customerId: user.id },
        orderBy: { createdAt: "desc" },
        take: 50,
        include: { product: { select: { name: true, slug: true, images: { orderBy: { sortOrder: "asc" }, take: 1, select: { secureUrl: true } } } } },
      });
    } catch (error) {
      console.error("Unable to load customer Tailor-on-Demand requests:", error);
    }
  }
  const convertedOrders = await prisma.order.findMany({ where: { id: { in: customRecords.map(item => item.convertedOrderId).filter(Boolean) }, customerId: user.id }, select: { id: true, orderNumber: true } });
  const orderNumbers = new Map(convertedOrders.map(order => [order.id, order.orderNumber]));
  const customRequests = customRecords.map(item => ({
    ...item,
    quoteAmount: item.quoteAmount?.toString() || null,
    createdAt: item.createdAt.toISOString(),
    orderNumber: item.convertedOrderId ? orderNumbers.get(item.convertedOrderId) || null : null,
  }));

  const orders = await prisma.order.findMany({
    where: { customerId: user.id },
    orderBy: { placedAt: "desc" },
    take: 20,
    select: {
      id: true,
      orderNumber: true,
      status: true,
      paymentStatus: true,
      total: true,
      placedAt: true,
      _count: { select: { items: true } },
    },
  });

  return (
    <main className="account-page">
      <CustomerPageHeader />

      <div className="account-wrap">
        <div className="account-heading">
          <p className="eyebrow">CROPPTECH COMMERCE STORE / CUSTOMER SPACE</p>
          <h1>Hi, {firstName}<span>.</span></h1>
          <p>Manage your store activity and keep track of your orders in one place.</p>
        </div>

        <div className="account-sections">
          <details className="account-accordion" name="customer-account-sections">
            <summary>
              <span className="account-accordion-icon"><UserRound size={19} /></span>
              <span className="account-accordion-copy"><strong>Account details</strong><small>{user.fullName || "CroppTech customer"} · {user.email}</small></span>
              <span className="account-accordion-hint">PROFILE & SETTINGS</span>
            </summary>
            <div className="account-accordion-content">
              <div className="account-profile-details">
                <p className="eyebrow">YOUR CUSTOMER PROFILE</p>
                <h2>{user.fullName || "CroppTech customer"}</h2>
                <p className="account-email">{user.email}</p>
                <span className="account-member-label">CUSTOMER ACCOUNT</span>
              </div>
              <div className="account-profile-actions">
                <CustomerThemeControl />
                <AccountSignOutButton />
              </div>
            </div>
          </details>

          <details className="account-accordion" name="customer-account-sections">
            <summary>
              <span className="account-accordion-icon"><Headset size={19} /></span>
              <span className="account-accordion-copy"><strong>Customer care & support</strong><small>Ask a question, report an issue or follow your support requests.</small></span>
              <span className="account-accordion-hint">HELP & ENQUIRIES</span>
            </summary>
            <div className="account-accordion-content account-support-content">
              <p>Need help with an order, payment, delivery or product? Open your support space to create a request and follow the conversation with our team.</p>
              <Link href="/support" className="account-support-entry"><span className="account-support-entry-icon"><Headset size={20}/></span><span><strong>Open customer care & support</strong><small>View your requests or send a new message to our team.</small></span><ArrowUpRight size={17}/></Link>
            </div>
          </details>

          <details className="account-accordion" name="customer-account-sections">
            <summary>
              <span className="account-accordion-icon"><Scissors size={19} /></span>
              <span className="account-accordion-copy"><strong>Tailor-on-Demand requests</strong><small>{customRequests.length} {customRequests.length === 1 ? "request" : "requests"} · Follow custom designs and review quotations.</small></span>
              <span className="account-accordion-hint">YOUR CUSTOM DESIGNS</span>
            </summary>
            <div className="account-accordion-content">
              <CustomerCustomRequests initialRequests={customRequests}/>
            </div>
          </details>

          <details className="account-accordion" name="customer-account-sections">
            <summary>
              <span className="account-accordion-icon"><Truck size={19} /></span>
              <span className="account-accordion-copy"><strong>Order history</strong><small>{orders.length} {orders.length === 1 ? "order" : "orders"} · View purchases, payment and delivery status.</small></span>
              <span className="account-accordion-hint">YOUR PURCHASES</span>
            </summary>
            <div className="account-accordion-content">
              <div className="account-section-heading">
                <div>
                  <p className="eyebrow">YOUR PURCHASES</p>
                  <h2>Recent orders <span>({orders.length})</span></h2>
                </div>
                <Link href="/shop" className="account-shop-link">SHOP COLLECTION <ArrowUpRight size={14} /></Link>
              </div>

              {orders.length ? (
                <div className="account-order-list">
                  {orders.map((order) => (
                    <article className="account-order-card" key={order.id}>
                      <div className="account-order-main">
                        <div className="account-order-icon"><Truck size={17} /></div>
                        <div>
                          <span className="account-order-date">{date(order.placedAt)}</span>
                          <h3>{order.orderNumber}</h3>
                          <p>{order._count.items} {order._count.items === 1 ? "item" : "items"} · {paymentStatusLabels[order.paymentStatus] || order.paymentStatus}</p>
                        </div>
                      </div>
                      <div className="account-order-side">
                        <strong>{money(order.total)}</strong>
                        <span className={"account-order-status account-status-" + order.status.toLowerCase()}>{orderStatusLabels[order.status] || order.status}</span>
                        <Link href={"/orders/" + encodeURIComponent(order.orderNumber)}>VIEW ORDER <ArrowUpRight size={13} /></Link>
                      </div>
                    </article>
                  ))}
                </div>
              ) : (
                <div className="account-empty-orders">
                  <ShoppingBag size={25} />
                  <h3>No orders yet</h3>
                  <p>Your purchases will appear here after you place an order.</p>
                  <Link href="/shop" className="text-link">EXPLORE THE COLLECTION <ArrowUpRight size={15} /></Link>
                </div>
              )}
              {orders.length === 20 && <p className="account-muted">Showing your 20 most recent orders.</p>}
            </div>
          </details>
        </div>
      </div>

      <footer className="shop-footer">
        <span>© {new Date().getFullYear()} CROPPTECH COMMERCE STORE</span>
        <span>BUSINESS MOVES WITH COMMERCE.</span>
        <Link href="/contact">CONTACT</Link>
      </footer>
    </main>
  );
}
