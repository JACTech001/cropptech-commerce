"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Star, ShieldCheck } from "lucide-react";

const dateLabel = (value) => new Intl.DateTimeFormat("en-NG", { dateStyle: "medium" }).format(new Date(value));

function ReviewList({ reviews }) {
  if (!reviews.length) return <p className="review-empty">No published reviews yet. Your experience can help the next customer.</p>;
  return <div className="customer-review-list">{reviews.map((review) => <article className="customer-review-card" key={review.id}>
    <div className="customer-review-card-top"><div className="review-stars" aria-label={review.rating + " out of 5 stars"}>{Array.from({ length: 5 }, (_, i) => <Star key={i} size={14} fill={i < review.rating ? "currentColor" : "none"} />)}</div><time>{dateLabel(review.date)}</time></div>
    {review.title && <h3>{review.title}</h3>}<p>{review.comment}</p>
    <div className="customer-review-author"><strong>{review.customerName}</strong><span><ShieldCheck size={13}/> Verified purchase</span></div>
  </article>)}</div>;
}

export default function CustomerReviews({ type = "PRODUCT", productId = "", productName = "" }) {
  const [data, setData] = useState({ reviews: [], averageRating: 0, reviewCount: 0 });
  const [rating, setRating] = useState(5);
  const [orderNumber, setOrderNumber] = useState("");
  const [title, setTitle] = useState("");
  const [comment, setComment] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function loadReviews() {
    const params = new URLSearchParams({ type });
    if (productId) params.set("productId", productId);
    const response = await fetch("/api/reviews?" + params.toString(), { cache: "no-store" });
    if (response.ok) setData(await response.json());
  }
  useEffect(() => { loadReviews().catch(() => {}); }, [type, productId]);

  async function submit(event) {
    event.preventDefault(); setBusy(true); setError(""); setMessage("");
    try {
      const response = await fetch("/api/reviews", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ type, productId, orderNumber, rating, title, comment }) });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || "Review could not be submitted.");
      setMessage(result.message || "Your review has been submitted for moderation.");
      setOrderNumber(""); setTitle(""); setComment(""); setRating(5);
    } catch (cause) { setError(cause.message); }
    finally { setBusy(false); }
  }

  return <section className="customer-reviews-section">
    <div className="customer-reviews-heading">
      <div><p className="eyebrow">{type === "STORE" ? "CUSTOMER EXPERIENCES" : "DESIGN FEEDBACK"}</p><h2>{type === "STORE" ? "What customers say" : "Customer reviews"}</h2></div>
      <div className="customer-reviews-summary"><strong>{data.averageRating ? data.averageRating.toFixed(1) : "—"} <span> / 5</span></strong><div className="review-stars"><Star size={14} fill="currentColor"/><Star size={14} fill="currentColor"/><Star size={14} fill="currentColor"/><Star size={14} fill="currentColor"/><Star size={14} fill="currentColor"/></div><small>{data.reviewCount} {data.reviewCount === 1 ? "review" : "reviews"}</small></div>
    </div>
    <ReviewList reviews={data.reviews}/>
    <div className="customer-review-form-wrap">
      <div><p className="eyebrow">SHARE YOUR EXPERIENCE</p><h3>{type === "STORE" ? "Review your CroppTech experience" : "Review this design"}</h3><p>Only customers with a delivered order can submit a verified review. Reviews are checked before publication.</p></div>
      <form className="customer-review-form" onSubmit={submit}>
        <label>Delivered order number<input value={orderNumber} onChange={(event) => setOrderNumber(event.target.value)} placeholder="CTS-YYYYMMDD-XXXXXXXX" required /></label>
        <fieldset><legend>Your rating</legend><div className="review-rating-picker">{[1,2,3,4,5].map((value) => <button type="button" key={value} aria-label={value + " stars"} aria-pressed={rating === value} onClick={() => setRating(value)}><Star size={24} fill={value <= rating ? "currentColor" : "none"}/></button>)}</div></fieldset>
        <label>Review title <span>(optional)</span><input value={title} onChange={(event) => setTitle(event.target.value)} maxLength={100} placeholder="Sum up your experience" /></label>
        <label>Your review<textarea value={comment} onChange={(event) => setComment(event.target.value)} minLength={10} maxLength={2000} required placeholder={type === "STORE" ? "Tell us about ordering, delivery and customer service..." : "Tell us about the fit, fabric and finish..."} rows={4}/></label>
        {error && <p className="review-form-error">{error}</p>}{message && <p className="review-form-success">{message}</p>}
        <button type="submit" disabled={busy}>{busy ? "SUBMITTING..." : "SUBMIT REVIEW"}</button>
        <small>Need an account? <Link href="/auth/sign-in">Sign in to submit your review.</Link></small>
      </form>
    </div>
  </section>;
}
