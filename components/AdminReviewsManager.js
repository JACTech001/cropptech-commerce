"use client";

import { useEffect, useState } from "react";
import { Check, EyeOff, Star, Trash2 } from "lucide-react";

const moneyDate = (value) => new Intl.DateTimeFormat("en-NG", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));

export default function AdminReviewsManager() {
  const [reviews, setReviews] = useState([]);
  const [filter, setFilter] = useState("PENDING");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  async function load() {
    const response = await fetch("/api/admin/reviews", { cache: "no-store" });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "Could not load reviews.");
    setReviews(data.reviews || []);
  }
  useEffect(() => { load().catch((cause) => setError(cause.message)); }, []);
  async function moderate(id, status) {
    setBusy(id); setError("");
    try {
      const response = await fetch("/api/admin/reviews", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, status }) });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Review could not be updated.");
      await load();
    } catch (cause) { setError(cause.message); }
    finally { setBusy(""); }
  }
  async function removeReview(id) {\n    if (!window.confirm("Permanently remove this review? This cannot be undone.")) return;\n    setBusy(id); setError("");\n    try { const response = await fetch("/api/admin/reviews", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id }) }); const data = await response.json().catch(() => ({})); if (!response.ok) throw new Error(data.error || "Review could not be removed."); await load(); } catch (cause) { setError(cause.message); } finally { setBusy(""); }\n  }\n  const visible = reviews.filter((item) => filter === "ALL" || item.status === filter);
  const counts = { PENDING: reviews.filter((item) => item.status === "PENDING").length, PUBLISHED: reviews.filter((item) => item.status === "PUBLISHED").length, HIDDEN: reviews.filter((item) => item.status === "HIDDEN").length };
  return <main className="admin-page admin-route-page"><div className="admin-wrap">
    <div className="admin-heading"><div><p className="eyebrow">CUSTOMER EXPERIENCE / MODERATION</p><h1>Customer <em>reviews</em></h1><p>Review customer feedback before it appears on the storefront.</p></div></div>
    <div className="admin-overview"><div><span>AWAITING REVIEW</span><strong>{counts.PENDING}</strong></div><div><span>PUBLISHED</span><strong>{counts.PUBLISHED}</strong></div><div><span>HIDDEN</span><strong>{counts.HIDDEN}</strong></div></div>
    <div className="admin-reviews-toolbar"><div>{["PENDING","PUBLISHED","HIDDEN","ALL"].map((value) => <button type="button" key={value} className={filter === value ? "active" : ""} onClick={() => setFilter(value)}>{value === "ALL" ? "ALL REVIEWS" : value.replace("_"," ")}</button>)}</div><button type="button" onClick={() => load().catch((cause) => setError(cause.message))}>REFRESH</button></div>
    {error && <p className="review-form-error">{error}</p>}
    <div className="admin-review-list">{visible.map((review) => <article className="admin-review-card" key={review.id}>
      <div className="admin-review-card-heading"><div><span className={"admin-review-type "+(review.reviewType === "STORE" ? "store" : "")}>{review.reviewType === "STORE" ? "STORE REVIEW" : "PRODUCT REVIEW"}</span><h3>{review.product?.name || "CroppTech store"}</h3></div><span className={"admin-review-status "+review.status.toLowerCase()}>{review.status.replace("_"," ")}</span></div>
      <div className="review-stars">{Array.from({length:5},(_,i)=><Star key={i} size={14} fill={i<review.rating?"currentColor":"none"}/>)}</div>
      {review.title && <h4>{review.title}</h4>}<p className="admin-review-comment">{review.comment}</p>
      <div className="admin-review-meta"><span>{review.customer?.fullName || review.customer?.email || "Customer"} · {review.customer?.email}</span><span>Order {review.order?.orderNumber}</span><time>{moneyDate(review.createdAt)}</time></div>
      <div className="admin-review-actions">{review.status !== "PUBLISHED" && <button disabled={busy===review.id} onClick={()=>moderate(review.id,"PUBLISHED")}><Check size={15}/> PUBLISH</button>}{review.status !== "HIDDEN" && <button className="secondary" disabled={busy===review.id} onClick={()=>moderate(review.id,"HIDDEN")}><EyeOff size={15}/> HIDE</button>}<button className="secondary" disabled={busy===review.id} onClick={()=>removeReview(review.id)}><Trash2 size={15}/> REMOVE</button></div>
    </article>)}
    {!visible.length && <div className="admin-empty"><h3>No reviews in this view</h3><p>New customer reviews will appear here for moderation.</p></div>}</div>
  </div></main>;
}
