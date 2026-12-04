import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { Activity, ArrowUpRight, CircleDollarSign, ClipboardList, Headset, Users } from "lucide-react";
import { getCurrentAppUser } from "../../../lib/auth/user";
import { prisma } from "../../../lib/db";
import AdminShell from "../../../components/AdminShell";

export const dynamic = "force-dynamic";

const money = (value) => new Intl.NumberFormat("en-NG", {
  style: "currency", currency: "NGN", maximumFractionDigits: 2,
}).format(Number(value || 0));

const dateLabel = (value) => new Intl.DateTimeFormat("en-NG", {
  dateStyle: "medium", timeStyle: "short",
}).format(new Date(value));

export default async function AdminAnalyticsPage() {
  const user = await getCurrentAppUser();
  if (!user) redirect("/auth/sign-in?redirectTo=%2Fadmin%2Fanalytics");
  if (!user.isActive || !["ADMIN", "SUPER_ADMIN"].includes(user.role)) notFound();

  const now = new Date();
  const since = new Date(now);
  since.setDate(since.getDate() - 30);
  since.setHours(0, 0, 0, 0);
  const [orders, newCustomers, customerCount, openTickets, pendingRequests, recentCustomers, recentTickets] = await Promise.all([
    prisma.order.findMany({
      where: { createdAt: { gte: since } },
      orderBy: { createdAt: "desc" },
      take: 1000,
      select: {
        id: true, orderNumber: true, createdAt: true, paymentStatus: true, total: true,
        payment: { select: { amountPaid: true } },
        customer: { select: { id: true, fullName: true, email: true } },
        items: { select: { productName: true, quantity: true, lineTotal: true } },
      },
    }),
    prisma.user.count({ where: { role: "CUSTOMER", createdAt: { gte: since } } }),
    prisma.user.count({ where: { role: "CUSTOMER" } }),
    prisma.customerSupportTicket.count({ where: { status: { in: ["OPEN", "IN_PROGRESS", "WAITING_FOR_CUSTOMER"] } } }),
    prisma.customFashionRequest.count({ where: { status: "PENDING_REVIEW" } }),
    prisma.user.findMany({
      where: { role: "CUSTOMER" }, orderBy: { createdAt: "desc" }, take: 6,
      select: { id: true, fullName: true, email: true, createdAt: true },
    }),
    prisma.customerSupportTicket.findMany({
      orderBy: { lastMessageAt: "desc" }, take: 6,
      select: { id: true, ticketNumber: true, subject: true, status: true, lastMessageAt: true, customer: { select: { fullName: true, email: true } } },
    }),
  ]);

  const paidOrders = orders.filter((order) => order.paymentStatus === "PAID");
  const revenue = paidOrders.reduce((sum, order) => sum + Number(order.payment?.amountPaid || 0), 0);
  const unitsSold = paidOrders.reduce((sum, order) => sum + order.items.reduce((total, item) => total + item.quantity, 0), 0);
  const productTotals = new Map();
  for (const order of paidOrders) {
    for (const item of order.items) {
      const current = productTotals.get(item.productName) || { quantity: 0, revenue: 0 };
      current.quantity += item.quantity;
      current.revenue += Number(item.lineTotal || 0);
      productTotals.set(item.productName, current);
    }
  }
  const topProducts = [...productTotals.entries()]
    .map(([name, value]) => ({ name, ...value }))
    .sort((a, b) => b.quantity - a.quantity)
    .slice(0, 6);

  const days = Array.from({ length: 14 }, (_, index) => {
    const date = new Date(now);
    date.setHours(0, 0, 0, 0);
    date.setDate(date.getDate() - (13 - index));
    const next = new Date(date);
    next.setDate(next.getDate() + 1);
    const dayOrders = orders.filter((order) => order.createdAt >= date && order.createdAt < next);
    const dayPaid = dayOrders.filter((order) => order.paymentStatus === "PAID");
    return {
      label: new Intl.DateTimeFormat("en-NG", { day: "numeric", month: "short" }).format(date),
      orders: dayOrders.length,
      revenue: dayPaid.reduce((sum, order) => sum + Number(order.payment?.amountPaid || 0), 0),
    };
  });
  const maxOrders = Math.max(1, ...days.map((day) => day.orders));
  const activity = [
    ...orders.slice(0, 6).map((order) => ({
      key: "order-" + order.id, title: "Order " + order.orderNumber,
      detail: (order.customer.fullName || order.customer.email) + " · " + money(order.total),
      date: order.createdAt, href: "/admin/orders",
    })),
    ...recentCustomers.slice(0, 6).map((customer) => ({
      key: "customer-" + customer.id, title: "New customer account",
      detail: customer.fullName || customer.email, date: customer.createdAt, href: "/admin/orders",
    })),
    ...recentTickets.map((ticket) => ({
      key: "ticket-" + ticket.id, title: "Support " + ticket.ticketNumber,
      detail: (ticket.customer.fullName || ticket.customer.email) + " · " + ticket.subject,
      date: ticket.lastMessageAt, href: "/admin/support/" + ticket.id,
    })),
  ].sort((a, b) => new Date(b.date) - new Date(a.date)).slice(0, 10);

  return (
    <AdminShell email={user.email} adminName={user.fullName || [user.firstName, user.lastName].filter(Boolean).join(" ") || user.email.split("@")[0]} isSuperAdmin={user.role === "SUPER_ADMIN"}>
      <main className="admin-page admin-route-page">
        <div className="admin-wrap">
          <div className="admin-heading">
            <p className="eyebrow">STORE MANAGEMENT / ANALYTICS</p>
            <h1>Store <em>analytics.</em></h1>
            <p>Customer growth, verified sales, product performance and recent store activity over the last 30 days.</p>
          </div>

          <section className="admin-report-metrics">
            <article><CircleDollarSign size={19}/><span>VERIFIED REVENUE</span><strong>{money(revenue)}</strong><small>{paidOrders.length} paid order(s) · last 30 days</small></article>
            <article><ClipboardList size={19}/><span>ORDERS RECEIVED</span><strong>{orders.length}</strong><small>Last 30 days · latest 1,000</small></article>
            <article><Users size={19}/><span>CUSTOMER ACCOUNTS</span><strong>{customerCount.toLocaleString("en-NG")}</strong><small>{newCustomers} new in the last 30 days</small></article>
            <article><Headset size={19}/><span>OPEN CUSTOMER REQUESTS</span><strong>{openTickets + pendingRequests}</strong><small>{openTickets} support tickets · {pendingRequests} design requests</small></article>
          </section>

          <section className="admin-report-panel">
            <div className="admin-report-heading">
              <div><p className="eyebrow">ORDER ACTIVITY</p><h2>Last 14 days</h2></div>
              <span>{unitsSold} units sold from verified orders</span>
            </div>
            <div className="admin-report-chart">
              {days.map((day) => <div key={day.label}>
                <strong>{day.orders || ""}</strong>
                <i><b style={{ height: (day.orders / maxOrders * 100) + "%" }}/></i>
                <small>{day.label}</small>
              </div>)}
            </div>
            <p className="admin-report-footnote">Bars show orders received per day. Revenue is calculated only from payments marked as paid.</p>
          </section>

          <section className="admin-report-panel">
            <div className="admin-report-heading"><div><p className="eyebrow">PRODUCT PERFORMANCE</p><h2>Popular products</h2></div><span>Ranked by units sold · paid orders only</span></div>
            {topProducts.length ? <div className="admin-report-table-wrap">
              <table className="admin-report-table"><thead><tr><th>PRODUCT</th><th>UNITS SOLD</th><th>ITEM REVENUE</th></tr></thead>
                <tbody>{topProducts.map((item) => <tr key={item.name}><td>{item.name}</td><td>{item.quantity}</td><td>{money(item.revenue)}</td></tr>)}</tbody>
              </table>
            </div> : <p className="admin-setting-status">No verified product sales were recorded in the last 30 days.</p>}
          </section>

          <section className="admin-report-panel">
            <div className="admin-report-heading"><div><p className="eyebrow">CUSTOMER & STORE ACTIVITY</p><h2>Recent activity</h2></div><span>{activity.length} latest events</span></div>
            {activity.length ? <div className="admin-activity-list">
              {activity.map((item) => <Link href={item.href} key={item.key} className="admin-activity-row">
                <span><Activity size={16}/></span><div><strong>{item.title}</strong><p>{item.detail}</p></div><time>{dateLabel(item.date)}</time><ArrowUpRight size={14}/>
              </Link>)}
            </div> : <p className="admin-setting-status">No recent customer activity to display.</p>}
          </section>

          <section className="admin-report-panel">
            <div className="admin-report-heading"><div><p className="eyebrow">WEBSITE TRAFFIC</p><h2>Visitor analytics</h2></div><span>Vercel Web Analytics</span></div>
            <p className="admin-report-footnote">Website visitors, page views, countries, devices and referrers are collected by Vercel Web Analytics. Open the Vercel traffic dashboard for those live metrics.</p>
            <a className="admin-receipt-link" href="https://vercel.com/abel-john-chiemeries-projects/cropptech-stores/analytics" target="_blank" rel="noreferrer">OPEN WEBSITE TRAFFIC ANALYTICS <ArrowUpRight size={14}/></a>
          </section>
        </div>
      </main>
    </AdminShell>
  );
}
