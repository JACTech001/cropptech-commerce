"use client";

import { useMemo, useState } from "react";
import { Check, Clock3, Image as ImageIcon, Send, X } from "lucide-react";

const money = (value) => new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN", maximumFractionDigits: 0 }).format(Number(value || 0));

export default function AdminCustomFashionRequests({ initialRequests }) {
  const [requests, setRequests] = useState(initialRequests || []);
  const [filter, setFilter] = useState("ALL");
  const [drafts, setDrafts] = useState({});
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const visible = useMemo(() => requests.filter(item => filter === "ALL" || item.status === filter), [requests, filter]);

  function draft(id, key, value) {
    setDrafts(current => ({ ...current, [id]: { ...(current[id] || {}), [key]: value } }));
  }

  async function act(item, action) {
    setBusy(item.id);
    setError("");
    const values = drafts[item.id] || {};
    try {
      const response = await fetch("/api/admin/custom-fashion-requests", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: item.id, action, quoteAmount: values.quoteAmount, quoteNote: values.quoteNote }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Could not update this request.");
      setRequests(current => current.map(row => row.id === item.id ? { ...row, ...data.request } : row));
    } catch (err) {
      setError(err.message || "Could not update this request.");
    } finally {
      setBusy("");
    }
  }

  return <section className="admin-custom-requests">
    <div className="admin-custom-request-toolbar">
      <div><strong>{requests.length}</strong><span> custom design requests</span></div>
      <select value={filter} onChange={e => setFilter(e.target.value)} aria-label="Filter requests">
        <option value="ALL">All requests</option><option value="PENDING_REVIEW">Awaiting review</option><option value="QUOTED">Quoted</option><option value="ACCEPTED">Accepted</option><option value="DECLINED">Declined</option>
      </select>
    </div>
    {error && <p className="checkout-error" role="alert">{error}</p>}
    {!visible.length ? <div className="admin-empty-state"><h2>No requests here yet.</h2><p>New Tailor This Design submissions will appear here for review.</p></div> : <div className="admin-custom-request-list">
      {visible.map(item => {
        const image = item.product.images?.[0]?.secureUrl;
        return <article className="admin-custom-request-card" key={item.id}>
          <div className="admin-custom-request-product">
            {image ? <img src={image} alt={item.product.name}/> : <span><ImageIcon/></span>}
            <div><p className="eyebrow">{item.requestNumber} · {item.method === "MADE_TO_MEASURE" ? "MADE TO MEASURE" : item.method === "MADE_TO_ORDER" ? "MADE TO ORDER" : "BESPOKE REQUEST"}</p><h2>{item.product.name}</h2><p>{item.customer.fullName || "Customer"} · {item.customer.email}</p><small>{new Date(item.createdAt).toLocaleString()}</small></div>
            <span className={"admin-custom-status status-" + item.status.toLowerCase()}>{item.status.replaceAll("_", " ")}</span>
          </div>
          <div className="admin-custom-request-details">
            <div><strong>Requested options</strong><pre>{JSON.stringify(item.selectedOptions || {}, null, 2)}</pre></div>
            {item.measurementData && <div><strong>Measurements ({item.measurementUnit || "CM"})</strong><pre>{JSON.stringify(item.measurementData, null, 2)}</pre></div>}
            {item.customerNote && <div><strong>Customer note</strong><p>{item.customerNote}</p></div>}
            {item.quoteAmount && <div><strong>Quotation issued</strong><p>{money(item.quoteAmount)} {item.quoteNote ? "· " + item.quoteNote : ""}</p></div>}
          </div>
          {(item.status === "PENDING_REVIEW" || item.status === "QUOTED") && <div className="admin-custom-request-actions">
            <label>Quotation amount (NGN)<input type="number" min="1" step="1" value={drafts[item.id]?.quoteAmount ?? item.quoteAmount ?? ""} onChange={e => draft(item.id, "quoteAmount", e.target.value)} placeholder="Enter final price"/></label>
            <label>Quote note / production details<textarea rows={2} value={drafts[item.id]?.quoteNote ?? item.quoteNote ?? ""} onChange={e => draft(item.id, "quoteNote", e.target.value)} placeholder="Explain what is included, timing or any conditions"/></label>
            <div className="admin-custom-action-buttons">
              <button type="button" disabled={busy === item.id} onClick={() => act(item, "ISSUE_QUOTE")}><Send size={15}/> {busy === item.id ? "SAVING…" : "ISSUE / UPDATE QUOTE"}</button>
              <button type="button" className="admin-custom-decline" disabled={busy === item.id} onClick={() => act(item, "DECLINE")}><X size={15}/> DECLINE</button>
            </div>
          </div>}
        </article>;
      })}
    </div>}
  </section>;
}
