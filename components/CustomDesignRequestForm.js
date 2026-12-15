"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, ArrowUpRight, ShoppingBag } from "lucide-react";
import { useCart } from "./CartProvider";
import { ProductPrice } from "./CurrencyProvider";
import { getMeasurementFields } from "../lib/measurement-profiles";
import { getProductPrice } from "../lib/product-pricing";

export default function CustomDesignRequestForm({ product, customerSignedIn }) {
  const variants = useMemo(() => (product.variants || []).filter(variant => variant.isActive), [product.variants]);
  const colours = useMemo(() => [...new Set(variants.map(variant => variant.colour))], [variants]);
  const [colour, setColour] = useState(colours[0] || "");
  const sizesForColour = variants.filter(variant => variant.colour === colour);
  const [size, setSize] = useState(sizesForColour[0]?.size || "");
  const selectedVariant = variants.find(variant => variant.colour === colour && variant.size === size);
  const [unit, setUnit] = useState("IN");
  const [measurements, setMeasurements] = useState({});
  const [customValues, setCustomValues] = useState(product.productType === "SETS" ? { setBottom: "TROUSERS" } : {});
  const fields = getMeasurementFields(product.productType, product.audience, { ...product.measurementConfig, setBottom: customValues.setBottom });
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const router = useRouter();
  const searchParams = useSearchParams();
  const editKey = searchParams.get("edit");
  const { items, addItem, updateItem, ready } = useCart();
  const editingItem = items.find(item => item.key === editKey);

  const requestedSize = searchParams.get("size");
  const requestedColour = searchParams.get("colour");

  useEffect(() => {
    if (!ready || !editingItem) return;
    setColour(editingItem.tone || colours[0] || "");
    setSize(editingItem.size || "");
    setUnit(editingItem.customization?.measurementUnit || "IN");
    setMeasurements(editingItem.customization?.measurements || {});
    setCustomValues(product.productType === "SETS" ? { setBottom: "TROUSERS", ...(editingItem.customization?.selectedOptions || {}) } : (editingItem.customization?.selectedOptions || {}));
    setNote(editingItem.customization?.customerNote || "");
  }, [ready, editKey, editingItem, colours, product.productType]);

  useEffect(() => {
    if (editKey || (!requestedSize && !requestedColour)) return;
    const match = variants.find(variant =>
      (!requestedColour || variant.colour.toLowerCase() === requestedColour.toLowerCase()) &&
      (!requestedSize || variant.size.toLowerCase() === requestedSize.toLowerCase())
    );
    if (match) {
      setColour(match.colour);
      setSize(match.size);
    }
  }, [editKey, requestedSize, requestedColour, variants]);

  const missingRequiredOption = product.customizationOptions.some(option => {
    const value = customValues[option.key];
    return option.isRequired && (value === undefined || value === "" || (Array.isArray(value) && value.length === 0));
  });
  const providedMeasurementKeys = fields
    .filter(([key]) => measurements[key] !== undefined && String(measurements[key]).trim() !== "" && Number(measurements[key]) > 0)
    .map(([key]) => key);
  const hasDesignDetails = providedMeasurementKeys.length > 0 || Boolean(note.trim());
  const canAdd = Boolean(customerSignedIn && selectedVariant && !missingRequiredOption && hasDesignDetails);

  function changeColour(value) {
    setColour(value);
    setSize(variants.find(variant => variant.colour === value)?.size || "");
  }

  function submit(event) {
    event.preventDefault();
    setError("");
    if (!customerSignedIn) {
      setError("Sign in to add your bespoke design to the cart.");
      return;
    }
    if (!selectedVariant) {
      setError("Choose an available design size and colour.");
      return;
    }
    if (missingRequiredOption) {
      setError("Complete every required design option.");
      return;
    }
    if (!hasDesignDetails) {
      setError("Enter at least one measurement or describe the change you want made to this design.");
      return;
    }
    const customization = {
      selectedOptions: Object.fromEntries(Object.entries(customValues).filter(([, value]) => Array.isArray(value) ? value.length : String(value ?? "").trim())),
      measurements: Object.fromEntries(fields
        .filter(([key]) => providedMeasurementKeys.includes(key))
        .map(([key]) => [key, Number(measurements[key])])),
      measurementUnit: unit,
      measurementProfile: { productType: product.productType, audience: product.audience, configuration: { ...(product.measurementConfig || {}), setBottom: customValues.setBottom }, fields: fields.filter(([key]) => providedMeasurementKeys.includes(key)).map(([key, label]) => ({ key, label })) },
      customerNote: note.trim(),
    };
    if (editKey && editingItem) {
      updateItem(editKey, product, selectedVariant.size, selectedVariant.colour, customization, selectedVariant.id, getProductPrice(product.productType, selectedVariant.price, customValues));
      router.push("/cart");
      return;
    }
    addItem(product, selectedVariant.size, selectedVariant.colour, customization, selectedVariant.id, getProductPrice(product.productType, selectedVariant.price, customValues));
    router.push("/checkout");
  }

  return (
    <form className="custom-design-form" onSubmit={submit}>
      <div className="custom-design-selected">
        <div><p className="eyebrow">{editKey ? "EDIT CART ITEM" : "YOUR SELECTED DESIGN"}</p><h2>{product.name}</h2><p>{product.category} · {product.audience}</p></div>
      </div>

      <section className="custom-form-section">
        <p className="eyebrow">DESIGN OPTIONS</p>
        <h3>Choose your design details.</h3>
        <div className="custom-form-fields">
          {product.productType === "SETS" && <label className="custom-product-option">BOTTOM<select value={customValues.setBottom || "TROUSERS"} onChange={event => setCustomValues(current => ({ ...current, setBottom: event.target.value }))}><option value="TROUSERS">Shirt + trousers</option><option value="SHORTS">Shirt + shorts</option></select></label>}
          {colours.length > 1 && <label className="custom-product-option">COLOUR<select value={colour} onChange={event => changeColour(event.target.value)} required>{colours.map(value => <option key={value} value={value}>{value}</option>)}</select></label>}
          <label className="custom-product-option">SIZE<select value={size} onChange={event => { setSize(event.target.value); }} required>{sizesForColour.map(variant => <option key={variant.id} value={variant.size}>{variant.size}</option>)}</select></label>
        </div>
        {selectedVariant && <p className="product-purchase-availability">Price · <strong><ProductPrice amount={getProductPrice(product.productType, selectedVariant.price, customValues)}/></strong></p>}
        {product.customizationOptions?.length > 0 && <div className="custom-form-fields">
          {product.customizationOptions.map(option => <div key={option.id} className="custom-product-option">
            <span className="custom-product-option-label">{option.label}{option.isRequired && <span> · REQUIRED</span>}</span>
            {option.type === "SINGLE_SELECT" ? <select aria-label={option.label} required={option.isRequired} value={customValues[option.key] || ""} onChange={event => setCustomValues(current => ({...current,[option.key]:event.target.value}))}><option value="">Choose an option</option>{(option.configuration?.choices || []).map(choice => <option key={choice} value={choice}>{choice}</option>)}</select> :
             option.type === "MULTI_SELECT" ? <div className="custom-multi-choice">{(option.configuration?.choices || []).map(choice => <label key={choice}><input type="checkbox" checked={(customValues[option.key] || []).includes(choice)} onChange={event => setCustomValues(current => ({...current,[option.key]:event.target.checked ? [...(current[option.key] || []),choice] : (current[option.key] || []).filter(value => value !== choice)}))}/>{choice}</label>)}</div> :
             <input aria-label={option.label} required={option.isRequired} type={option.type === "NUMBER" ? "number" : "text"} value={customValues[option.key] ?? ""} onChange={event => setCustomValues(current => ({...current,[option.key]:event.target.value}))} placeholder={option.type === "NUMBER" ? "Enter a number" : "Enter your preference"}/>}
          </div>)}
        </div>}
      </section>

      <section className="custom-form-section">
        <div className="custom-measurement-heading"><div><p className="eyebrow">MEASUREMENTS</p><h3>Choose the measurements to provide.</h3><p>Only fill in the measurements relevant to your requested design. Leave the rest blank.</p></div>
          <select value={unit} onChange={event => setUnit(event.target.value)} aria-label="Measurement unit"><option value="IN">Inches</option><option value="CM">Centimetres</option></select>
        </div>
        <div className="custom-form-fields custom-measurement-grid">
          {fields.map(([key,label]) => <label key={key}>{label} <span>OPTIONAL</span><input type="number" min="1" max="500" step="0.1" value={measurements[key] || ""} onChange={event => setMeasurements(current => ({...current,[key]:event.target.value}))} placeholder={unit}/></label>)}
        </div>
        <p className="custom-private-note">Fill in only the measurements that apply to your requested changes. Your measurements and design instructions are saved with this cart item.</p>
      </section>

      <section className="custom-form-section">
        <p className="eyebrow">DESIGN CHANGES</p>
        <label className="custom-field-wide">What would you like changed from the pictured design? <span className="checkout-optional">OPTIONAL</span><textarea value={note} onChange={event => setNote(event.target.value)} rows={4} maxLength={2000} placeholder="For example: change the short sleeves to long sleeves, make the trousers wide-leg, or adjust the garment length."/></label>
      </section>

      {!customerSignedIn && <p className="custom-signin-note">Please <Link href={"/auth/sign-in?redirectTo=" + encodeURIComponent("/shop/" + product.slug + "/tailor" + (editKey ? "?edit=" + editKey : ""))}>sign in</Link> before adding your bespoke design to the cart.</p>}
      {error && <p className="checkout-error" role="alert">{error}</p>}
      <button className="checkout-primary custom-submit" type="submit" disabled={!canAdd}><ShoppingBag size={17}/> {editKey ? "SAVE CUSTOMIZATION" : "ADD DESIGN TO CART & PROCEED TO PAYMENT"} <ArrowUpRight size={17}/></button>
      <Link href={"/shop/" + product.slug} className="product-back-link"><ArrowLeft size={14}/> BACK TO SELECTED DESIGN</Link>
    </form>
  );
}
