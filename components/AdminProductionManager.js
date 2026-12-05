"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Save } from "lucide-react";

const transitions = {
  AWAITING_REVIEW: ["AWAITING_QUOTE", "CONFIRMED", "CANCELLED"],
  AWAITING_QUOTE: ["AWAITING_CUSTOMER_APPROVAL", "CANCELLED"],
  AWAITING_CUSTOMER_APPROVAL: ["CONFIRMED", "CANCELLED"],
  CONFIRMED: ["IN_PROGRESS", "CANCELLED"],
  IN_PROGRESS: ["QUALITY_CHECK", "CANCELLED"],
  QUALITY_CHECK: ["IN_PROGRESS", "READY_FOR_DISPATCH", "CANCELLED"],
  READY_FOR_DISPATCH: ["DISPATCHED", "CANCELLED"],
  DISPATCHED: ["DELIVERED"],
  DELIVERED: [],
  CANCELLED: [],
};
const label = value => value.toLowerCase().replaceAll("_", " ").replace(/\b\w/g, letter => letter.toUpperCase());
const allStatuses = Object.keys(transitions);

export default function AdminProductionManager({ initialJobs = [] }) {
  const [jobs, setJobs] = useState(initialJobs);
  const [filter, setFilter] = useState("ALL");
  const [drafts, setDrafts] = useState({});
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const visible = useMemo(() => jobs.filter(job => filter === "ALL" || job.productionStatus === filter), [jobs, filter]);
  const updateDraft = (id, key, value) => setDrafts(current => ({ ...current, [id]: { ...(current[id] || {}), [key]: value } }));

  async function save(job) {
    setBusy(job.id); setError("");
    const draft = drafts[job.id] || {};
    try {
      const response = await fetch("/api/admin/production", {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: job.id,
          expectedStatus: job.productionStatus,
          expectedUpdatedAt: job.updatedAt,
          productionStatus: draft.productionStatus || job.productionStatus,
          internalNotes: draft.internalNotes ?? job.internalNotes ?? "",
          targetCompletionAt: draft.targetCompletionAt ?? (job.targetCompletionAt ? job.targetCompletionAt.slice(0, 10) : ""),
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Production update failed.");
      setJobs(current => current.map(row => row.id === job.id ? { ...row, ...data.job } : row));
      setDrafts(current => { const next = { ...current }; delete next[job.id]; return next; });
    } catch (cause) { setError(cause.message || "Production update failed."); }
    finally { setBusy(""); }
  }

  return <section className="admin-production">
    <div className="admin-production-toolbar"><strong>{jobs.length} production job(s)</strong><select value={filter} onChange={event => setFilter(event.target.value)} aria-label="Filter production status"><option value="ALL">All statuses</option>{allStatuses.map(status => <option key={status} value={status}>{label(status)}</option>)}</select></div>
    {error && <p className="checkout-error" role="alert">{error}</p>}
    {!visible.length ? <div className="admin-empty-state"><h2>No production jobs yet</h2><p>Customer orders placed with bespoke measurements and design choices appear here for production review.</p></div> :
      <div className="admin-production-list">{visible.map(job => {
        const order = job.orderItem.order;
        const product = job.orderItem.product;
        const draft = drafts[job.id] || {};
        const availableStatuses = [job.productionStatus, ...(transitions[job.productionStatus] || [])];
        return <article className="admin-production-card" key={job.id}>
          <div className="admin-production-product">
            {product?.images?.[0]?.secureUrl && <img src={product.images[0].secureUrl} alt={product.name}/>}
            <div><p className="eyebrow">{order.orderNumber} · {job.method.replaceAll("_", " ")}</p><h2>{product?.name || job.orderItem.productName}</h2><p>{order.customer.fullName || order.customer.email} · {order.customer.phone || "No phone on file"}</p><p>Order payment: {order.paymentStatus.replaceAll("_", " ")}</p><Link href={"/orders/" + encodeURIComponent(order.orderNumber)}>OPEN ORDER <ArrowUpRight size={13}/></Link></div>
            <span className={"admin-custom-status status-" + job.productionStatus.toLowerCase()}>{label(job.productionStatus)}</span>
          </div>
          <div className="admin-production-details">
            <div><strong>Customer selections</strong><pre>{JSON.stringify(job.customizationSnapshot || {}, null, 2)}</pre></div>
            {job.measurementSnapshot && <div><strong>Measurements (private)</strong><pre>{JSON.stringify(job.measurementSnapshot, null, 2)}</pre></div>}
            {job.customerRequest && <div><strong>Customer request</strong><p>{job.customerRequest}</p></div>}
            {job.quoteNote && <div><strong>Quotation details</strong><p>{job.quoteNote}</p></div>}
          </div>
          <div className="admin-production-edit">
            <label>Production status<select value={draft.productionStatus || job.productionStatus} onChange={event => updateDraft(job.id, "productionStatus", event.target.value)}>{availableStatuses.map(status => <option key={status} value={status}>{label(status)}</option>)}</select></label>
            <label>Target completion date<input type="date" value={draft.targetCompletionAt ?? (job.targetCompletionAt ? job.targetCompletionAt.slice(0, 10) : "")} onChange={event => updateDraft(job.id, "targetCompletionAt", event.target.value)}/></label>
            <label className="admin-production-notes">Internal production notes<textarea rows={2} value={draft.internalNotes ?? job.internalNotes ?? ""} onChange={event => updateDraft(job.id, "internalNotes", event.target.value)} placeholder="Notes for the CroppTech production team"/></label>
            <button type="button" onClick={() => save(job)} disabled={busy === job.id}><Save size={15}/>{busy === job.id ? "SAVING…" : "SAVE PRODUCTION UPDATE"}</button>
          </div>
        </article>;
      })}</div>}
  </section>;
}
