"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowLeft, ArrowUpRight, Ruler } from "lucide-react";

const measurementFields = [
  ["chest", "Chest / bust"], ["waist", "Waist"], ["hip", "Hip"],
  ["shoulder", "Shoulder width"], ["sleeve", "Sleeve length"],
  ["shirtLength", "Top length"], ["trouserLength", "Trouser length"],
  ["inseam", "Inside leg"], ["neck", "Neck"],
];

export default function CustomDesignRequestForm({ product, customerSignedIn }) {
  const method = "BESPOKE_REQUEST";
  const [unit, setUnit] = useState("CM");
  const [measurements, setMeasurements] = useState({});
  const [customValues, setCustomValues] = useState({});
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [submitted, setSubmitted] = useState(null);

  async function submit(event) {
    event.preventDefault();
    if (!customerSignedIn) return;
    setSubmitting(true);
    setError("");
    const selectedOptions = Object.fromEntries(Object.entries(customValues).filter(([, value]) => Array.isArray(value) ? value.length : String(value ?? "").trim()));
    const cleanMeasurements = Object.fromEntries(Object.entries(measurements).filter(([, value]) => value !== ""));
    try {
      const response = await fetch("/api/custom-fashion-requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId: product.id,
          method,
          selectedOptions,
          measurements: Object.keys(cleanMeasurements).length ? cleanMeasurements : undefined,
          measurementUnit: unit,
          customerNote: note,
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Your request could not be submitted.");
      setSubmitted(data.request);
    } catch (err) {
      setError(err.message || "Your request could not be submitted.");
    } finally {
      setSubmitting(false);
    }
  }

  if (submitted) return (
    <section className="custom-request-success">
      <p className="eyebrow">REQUEST RECEIVED</p>
      <h2>Let’s make this <em>yours.</em></h2>
      <p>Your request for {product.name} has been sent to the CroppTech team.</p>
      <strong>{submitted.requestNumber}</strong>
      <p>We’ll review your choices and contact you with the next steps and a quotation where needed. No payment has been taken.</p>
      <Link href="/account" className="checkout-primary">GO TO MY ACCOUNT <ArrowUpRight size={16}/></Link>
    </section>
  );

  return (
    <form className="custom-design-form" onSubmit={submit}>
      <div className="custom-design-selected">
        <div><p className="eyebrow">YOUR SELECTED DESIGN</p><h2>{product.name}</h2><p>{product.category} · {product.audience}</p></div>
        <span>DESIGN KEPT</span>
      </div>

      <section className="custom-form-section">
        <p className="eyebrow">YOUR BESPOKE REQUEST</p>
        <h3>Make this design your own.</h3>
        <p>Choose the details you prefer, add your measurements if you have them, and tell us anything else you would like us to consider.</p>
      </section>

      {product.customizationOptions?.length > 0 && <section className="custom-form-section">
        <p className="eyebrow">PERSONALISE THIS DESIGN</p>
        <div className="custom-form-fields">
          {product.customizationOptions.map(option => <div key={option.id} className="custom-product-option">
            <span className="custom-product-option-label">{option.label}{option.isRequired && <span> · REQUIRED</span>}</span>
            {option.type === "SINGLE_SELECT" ? <select aria-label={option.label} required={option.isRequired} value={customValues[option.key] || ""} onChange={event => setCustomValues(current => ({ ...current, [option.key]: event.target.value }))}><option value="">Choose an option</option>{(option.configuration?.choices || []).map(choice => <option key={choice} value={choice}>{choice}</option>)}</select> :
             option.type === "MULTI_SELECT" ? <div className="custom-multi-choice">{(option.configuration?.choices || []).map(choice => <label key={choice}><input type="checkbox" checked={(customValues[option.key] || []).includes(choice)} onChange={event => setCustomValues(current => ({ ...current, [option.key]: event.target.checked ? [...(current[option.key] || []), choice] : (current[option.key] || []).filter(value => value !== choice) }))}/>{choice}</label>)}</div> :
             <input aria-label={option.label} required={option.isRequired} type={option.type === "NUMBER" ? "number" : "text"} value={customValues[option.key] ?? ""} onChange={event => setCustomValues(current => ({ ...current, [option.key]: event.target.value }))} placeholder={option.type === "NUMBER" ? "Enter a number" : "Enter your preference"}/>}
          </div>)}
        </div>
      </section>}
      {<section className="custom-form-section">
        <div className="custom-measurement-heading"><div><p className="eyebrow">YOUR MEASUREMENTS · OPTIONAL</p><h3>A fit that feels like yours.</h3><p>Add any measurements you know. You can also submit your request without them and our team will guide you.</p></div>
          <select value={unit} onChange={e => setUnit(e.target.value)} aria-label="Measurement unit"><option value="CM">Centimetres</option><option value="IN">Inches</option></select>
        </div>
        <div className="custom-form-fields custom-measurement-grid">
          {measurementFields.map(([key, label]) => <label key={key}>{label}<input type="number" min="1" max="500" step="0.1" value={measurements[key] || ""} onChange={e => setMeasurements(current => ({ ...current, [key]: e.target.value }))} placeholder={unit}/></label>)}
        </div>
        <p className="custom-private-note">Measurements are only shared with authorised CroppTech staff involved in fulfilling this request.</p>
      </section>}

      <section className="custom-form-section">
        <p className="eyebrow">YOUR DESIGN NOTES</p>
        <label className="custom-field-wide">Tell us how you want your design.<textarea value={note} onChange={e => setNote(e.target.value)} rows={4} placeholder="Share the details you would like us to keep, change or create."/></label>
      </section>

      {!customerSignedIn && <p className="custom-signin-note">Please <Link href={"/auth/sign-in?redirectTo=" + encodeURIComponent("/shop/" + product.slug + "/tailor")}>sign in</Link> to submit your request. Your selected design will remain linked to this form.</p>}
      {error && <p className="checkout-error" role="alert">{error}</p>}
      <button className="checkout-primary custom-submit" type="submit" disabled={submitting || !customerSignedIn}>{submitting ? "SENDING REQUEST…" : "SEND DESIGN REQUEST"} <ArrowUpRight size={17}/></button>
      <p className="custom-request-disclaimer">Your request is not an order and no payment is taken now. We will review your choices and confirm availability, pricing and production timing before you decide whether to proceed.</p>
      <Link href={"/shop/" + product.slug} className="product-back-link"><ArrowLeft size={14}/> BACK TO SELECTED DESIGN</Link>
    </form>
  );
}
