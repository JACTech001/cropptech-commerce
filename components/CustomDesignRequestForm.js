"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowLeft, ArrowUpRight, Ruler, Scissors } from "lucide-react";

const measurementFields = [
  ["chest", "Chest / bust"], ["waist", "Waist"], ["hip", "Hip"],
  ["shoulder", "Shoulder width"], ["sleeve", "Sleeve length"],
  ["shirtLength", "Top length"], ["trouserLength", "Trouser length"],
  ["inseam", "Inside leg"], ["neck", "Neck"],
];

export default function CustomDesignRequestForm({ product, customerSignedIn }) {
  const [method, setMethod] = useState(product.supportsMadeToMeasure ? "MADE_TO_MEASURE" : product.supportsMadeToOrder ? "MADE_TO_ORDER" : "BESPOKE_REQUEST");
  const [unit, setUnit] = useState("CM");
  const [measurements, setMeasurements] = useState({});
  const [preferences, setPreferences] = useState({ colour: "", fabric: "", fit: "", changes: "" });
  const [customValues, setCustomValues] = useState({});
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [submitted, setSubmitted] = useState(null);

  function updatePreference(key, value) {
    setPreferences(current => ({ ...current, [key]: value }));
  }

  async function submit(event) {
    event.preventDefault();
    if (!customerSignedIn) return;
    setSubmitting(true);
    setError("");
    const selectedOptions = { ...Object.fromEntries(Object.entries(preferences).filter(([, value]) => value.trim())), ...Object.fromEntries(Object.entries(customValues).filter(([, value]) => Array.isArray(value) ? value.length : String(value ?? "").trim())) };
    const cleanMeasurements = Object.fromEntries(Object.entries(measurements).filter(([, value]) => value !== ""));
    try {
      const response = await fetch("/api/custom-fashion-requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId: product.id,
          method,
          selectedOptions,
          measurements: method === "MADE_TO_MEASURE" && Object.keys(cleanMeasurements).length ? cleanMeasurements : undefined,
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
        <p className="eyebrow">HOW WOULD YOU LIKE IT MADE?</p>
        <div className="custom-method-options">
          {product.supportsMadeToMeasure && <button type="button" className={method === "MADE_TO_MEASURE" ? "selected" : ""} onClick={() => setMethod("MADE_TO_MEASURE")}><Ruler size={18}/><strong>Made to measure</strong><span>Keep this design and adjust the fit to your measurements.</span></button>}
          {product.supportsMadeToOrder && <button type="button" className={method === "MADE_TO_ORDER" ? "selected" : ""} onClick={() => setMethod("MADE_TO_ORDER")}><Scissors size={18}/><strong>Made to order</strong><span>Have this selected design produced after you place your request.</span></button>}
          {product.supportsBespoke && <button type="button" className={method === "BESPOKE_REQUEST" ? "selected" : ""} onClick={() => setMethod("BESPOKE_REQUEST")}><Scissors size={18}/><strong>Bespoke request</strong><span>Request a more individual change or a personalised version.</span></button>}
        </div>
      </section>

      {product.customizationOptions?.length > 0 && <section className="custom-form-section">
        <p className="eyebrow">OPTIONS FOR THIS DESIGN</p>
        <div className="custom-form-fields">
          {product.customizationOptions.map(option => <label key={option.id} className="custom-product-option">
            {option.label}{option.isRequired && <span> · REQUIRED</span>}
            {option.type === "SINGLE_SELECT" ? <select required={option.isRequired} value={customValues[option.key] || ""} onChange={event => setCustomValues(current => ({ ...current, [option.key]: event.target.value }))}><option value="">Choose an option</option>{(option.configuration?.choices || []).map(choice => <option key={choice} value={choice}>{choice}</option>)}</select> :
             option.type === "MULTI_SELECT" ? <div className="custom-multi-choice">{(option.configuration?.choices || []).map(choice => <label key={choice}><input type="checkbox" checked={(customValues[option.key] || []).includes(choice)} onChange={event => setCustomValues(current => ({ ...current, [option.key]: event.target.checked ? [...(current[option.key] || []), choice] : (current[option.key] || []).filter(value => value !== choice) }))}/>{choice}</label>)}</div> :
             <input required={option.isRequired} type={option.type === "NUMBER" ? "number" : "text"} value={customValues[option.key] ?? ""} onChange={event => setCustomValues(current => ({ ...current, [option.key]: event.target.value }))} placeholder={option.type === "NUMBER" ? "Enter a number" : "Enter your preference"}/>}
          </label>)}
        </div>
      </section>}
      <section className="custom-form-section">
        <p className="eyebrow">MAKE THIS DESIGN YOURS</p>
        <div className="custom-form-fields">
          <label>Preferred colour<input value={preferences.colour} onChange={e => updatePreference("colour", e.target.value)} placeholder="e.g. Deep olive, natural, black"/></label>
          <label>Fabric or material preference<input value={preferences.fabric} onChange={e => updatePreference("fabric", e.target.value)} placeholder="e.g. Linen, cotton, preferred texture"/></label>
          <label>Fit or finish preference<input value={preferences.fit} onChange={e => updatePreference("fit", e.target.value)} placeholder="e.g. Relaxed fit, tapered, longer length"/></label>
          <label className="custom-field-wide">Changes to the selected design<textarea value={preferences.changes} onChange={e => updatePreference("changes", e.target.value)} rows={3} placeholder="Describe any design details you would like changed."/></label>
        </div>
      </section>

      {method === "MADE_TO_MEASURE" && <section className="custom-form-section">
        <div className="custom-measurement-heading"><div><p className="eyebrow">OPTIONAL MEASUREMENTS</p><h3>Help us get the fit right.</h3><p>Enter the measurements you know. Our team can guide you if you need help taking them.</p></div>
          <select value={unit} onChange={e => setUnit(e.target.value)} aria-label="Measurement unit"><option value="CM">Centimetres</option><option value="IN">Inches</option></select>
        </div>
        <div className="custom-form-fields custom-measurement-grid">
          {measurementFields.map(([key, label]) => <label key={key}>{label}<input type="number" min="1" max="500" step="0.1" value={measurements[key] || ""} onChange={e => setMeasurements(current => ({ ...current, [key]: e.target.value }))} placeholder={unit}/></label>)}
        </div>
        <p className="custom-private-note">Measurements are only shared with authorised CroppTech staff involved in fulfilling this request.</p>
      </section>}

      <section className="custom-form-section">
        <p className="eyebrow">ANYTHING ELSE?</p>
        <label className="custom-field-wide">Additional details<textarea value={note} onChange={e => setNote(e.target.value)} rows={4} placeholder="Tell us about the occasion, preferred details, or anything else we should consider."/></label>
      </section>

      {!customerSignedIn && <p className="custom-signin-note">Please <Link href={"/auth/sign-in?redirectTo=" + encodeURIComponent("/shop/" + product.slug + "/tailor")}>sign in</Link> to submit your request. Your selected design will remain linked to this form.</p>}
      {error && <p className="checkout-error" role="alert">{error}</p>}
      <button className="checkout-primary custom-submit" type="submit" disabled={submitting || !customerSignedIn}>{submitting ? "SENDING REQUEST…" : "SUBMIT CUSTOM REQUEST"} <ArrowUpRight size={17}/></button>
      <p className="custom-request-disclaimer">Submitting a request does not place an order or take payment. CroppTech will review your requirements and confirm availability, pricing and production timing before you decide whether to proceed.</p>
      <Link href={"/shop/" + product.slug} className="product-back-link"><ArrowLeft size={14}/> BACK TO SELECTED DESIGN</Link>
    </form>
  );
}
