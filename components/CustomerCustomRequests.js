"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Check, Clock3, Scissors } from "lucide-react";

const money = value => new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN", maximumFractionDigits: 0 }).format(Number(value || 0));
const labels = { PENDING_REVIEW: "Under review", QUOTED: "Quotation ready", ACCEPTED: "Quote accepted", DECLINED: "Closed", CONVERTED_TO_ORDER: "Converted to order" };

export default function CustomerCustomRequests({ initialRequests = [] }) {
  const [requests, setRequests] = useState(initialRequests);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");

  async function respond(item, action) {
    setBusy(item.id); setError("");
    try {
      const response = await fetch("/api/custom-fashion-requests", {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: item.id, action }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Your response could not be saved.");
      setRequests(current => current.map(row => row.id === item.id ? { ...row, ...data.request, orderNumber: data.order?.orderNumber || row.orderNumber } : row));
    } catch (err) { setError(err.message || "Your response could not be saved."); }
    finally { setBusy(""); }
  }

  return <div className="customer-custom-requests">
    {error && <p className="checkout-error" role="alert">{error}</p>}
    {!requests.length ? <div className="account-empty-orders"><Scissors size={24}/><h3>No custom design requests yet</h3><p>When you send us a design request, its progress and any quotation will appear here.</p><Link href="/shop" className="text-link">EXPLORE DESIGNS <ArrowUpRight size={15}/></Link></div> :
      requests.map(item => <article className="customer-custom-request-card" key={item.id}>
        <div className="customer-custom-request-main">
          {item.product.images?.[0]?.secureUrl && <img src={item.product.images[0].secureUrl} alt={item.product.name}/>}
          <div><span>{item.requestNumber}</span><h3>{item.product.name}</h3><p>{item.method === "MADE_TO_MEASURE" ? "Made to measure" : item.method === "MADE_TO_ORDER" ? "Made to order" : "Bespoke request"} · {new Date(item.createdAt).toLocaleDateString()}</p><b>{labels[item.status] || item.status}</b></div>
        </div>
        {item.status === "QUOTED" && <div className="customer-custom-quote">
          <p className="eyebrow">YOUR QUOTATION</p><strong>{money(item.quoteAmount)}</strong>
          {item.quoteNote && <p>{item.quoteNote}</p>}
          <div><button type="button" disabled={busy === item.id} onClick={() => respond(item, "ACCEPT_QUOTE")}><Check size={15}/> ACCEPT QUOTE</button><button type="button" disabled={busy === item.id} onClick={() => respond(item, "DECLINE_QUOTE")}>DECLINE</button></div>
          <small>Once accepted, your order is created and appears in Order history, ready for bank-transfer payment. No payment is taken automatically.</small>
        </div>}
        {item.status === "ACCEPTED" && <div className="customer-custom-followup"><Clock3 size={15}/> Your quotation has been accepted. {item.orderNumber ? <Link href={"/orders/" + encodeURIComponent(item.orderNumber)}>View order {item.orderNumber}</Link> : "Your order is in your order history."}</div>}
      </article>)
    }
  </div>;
}
