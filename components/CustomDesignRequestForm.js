"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowLeft, ArrowUpRight, ShoppingBag } from "lucide-react";
import { useCart } from "./CartProvider";
import { ProductPrice } from "./CurrencyProvider";

function getMeasurementFields(product) {
  const type = product.productType;
  const audience = product.audience;
  const isWomen = audience === "Women";
  const chestLabel = isWomen ? "Bust" : audience === "Unisex" ? "Chest / bust" : "Chest";
  const sleeveStyle = product.measurementConfig?.sleeveStyle || "LONG";
  const topSleeveStyle = product.measurementConfig?.topSleeveStyle || "LONG";
  const topFields = (style, lengthKey = "shirtLength", lengthLabel = "Shirt length") => {
    const fields = [["chest", chestLabel], ["waist", "Waist"], ["shoulder", "Shoulder width"]];
    if (style === "LONG") fields.push(["sleeve", "Long sleeve length"], ["upperArm", "Upper arm"], ["wrist", "Wrist / cuff"]);
    else if (style === "SHORT") fields.push(["sleeve", "Short sleeve length"], ["upperArm", "Upper arm"]);
    else fields.push(["armhole", "Armhole"]);
    fields.push([lengthKey, lengthLabel], ["neck", "Neck"]);
    return fields;
  };
  const bottomFields = [["waist", "Waist"], ["hip", isWomen ? "Hip" : "Hip"], ["thigh", "Thigh"], ["trouserLength", "Trouser length"], ["inseam", "Inside leg"], ["legOpening", "Leg opening"]];
  switch (type) {
    case "SHIRTS": return topFields(sleeveStyle);
    case "JACKETS": return topFields(sleeveStyle, "shirtLength", "Jacket length");
    case "TROUSERS": return bottomFields;
    case "SHORTS": return [["waist", "Waist"], ["hip", "Hip"], ["thigh", "Thigh"], ["trouserLength", "Shorts length"], ["legOpening", "Leg opening"]];
    case "SETS": return [...topFields(topSleeveStyle, "shirtLength", "Top length"), ...bottomFields.filter(([key]) => key !== "waist")];
    case "DRESSES": {
      const fields = [["chest", isWomen ? "Bust" : chestLabel], ["waist", "Waist"], ["hip", "Hip"], ["shoulder", "Shoulder width"]];
      if (sleeveStyle === "LONG") fields.push(["sleeve", "Long sleeve length"], ["upperArm", "Upper arm"], ["wrist", "Wrist / cuff"]);
      else if (sleeveStyle === "SHORT") fields.push(["sleeve", "Short sleeve length"], ["upperArm", "Upper arm"]);
      else fields.push(["armhole", "Armhole"]);
      fields.push(["shirtLength", "Dress length"]);
      return fields;
    }
    case "SKIRTS": return [["waist", "Waist"], ["hip", "Hip"], ["trouserLength", "Skirt length"]];
    case "BAGS": return [["bagHeight", "Bag height"], ["bagWidth", "Bag width"], ["bagDepth", "Bag depth"], ["strapLength", "Strap length"]];
    case "SCARVES": return [["length", "Scarf length"], ["width", "Scarf width"]];
    case "HATS": return [["headCircumference", "Head circumference"]];
    case "BELTS": return [["waist", "Waist"], ["length", "Belt length"]];
    case "JEWELLERY": return [["length", "Item length"]];
    default: return [["length", "Item length"], ["width", "Item width"]];
  }
}

export default function CustomDesignRequestForm({ product, customerSignedIn }) {
  const fields = getMeasurementFields(product);
  const isGarment = ["SHIRTS","TROUSERS","SHORTS","SETS","JACKETS","DRESSES","SKIRTS"].includes(product.productType);
  const variants = useMemo(() => (product.variants || []).filter(variant => variant.isActive), [product.variants]);
  const colours = useMemo(() => [...new Set(variants.map(variant => variant.colour))], [variants]);
  const [colour, setColour] = useState(colours[0] || "");
  const sizesForColour = variants.filter(variant => variant.colour === colour);
  const [size, setSize] = useState(sizesForColour[0]?.size || "");
  const selectedVariant = variants.find(variant => variant.colour === colour && variant.size === size);
  const [unit, setUnit] = useState("IN");
  const [measurements, setMeasurements] = useState({});
  const [customValues, setCustomValues] = useState({});
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [added, setAdded] = useState(false);
  const { addItem, count } = useCart();

  const missingRequiredOption = product.customizationOptions.some(option => {
    const value = customValues[option.key];
    return option.isRequired && (value === undefined || value === "" || (Array.isArray(value) && value.length === 0));
  });
  const missingMeasurement = fields.some(([key]) => !measurements[key] || Number(measurements[key]) <= 0);
  const canAdd = Boolean(customerSignedIn && selectedVariant && !missingRequiredOption && !missingMeasurement);

  function changeColour(value) {
    setColour(value);
    setSize(variants.find(variant => variant.colour === value)?.size || "");
    setAdded(false);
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
    if (missingMeasurement) {
      setError("Enter all measurements requested for this garment.");
      return;
    }
    const customization = {
      selectedOptions: Object.fromEntries(Object.entries(customValues).filter(([, value]) => Array.isArray(value) ? value.length : String(value ?? "").trim())),
      measurements: Object.fromEntries(fields.map(([key]) => [key, Number(measurements[key])])),
      measurementUnit: unit,
      measurementProfile: { productType: product.productType, audience: product.audience, configuration: product.measurementConfig || {}, fields: fields.map(([key, label]) => ({ key, label })) },
      customerNote: note.trim(),
    };
    addItem(product, selectedVariant.size, selectedVariant.colour, customization, selectedVariant.id, selectedVariant.price);
    setAdded(true);
  }

  return (
    <form className="custom-design-form" onSubmit={submit}>
      <div className="custom-design-selected">
        <div><p className="eyebrow">YOUR SELECTED DESIGN</p><h2>{product.name}</h2><p>{product.category} · {product.audience}</p></div>
        <div className="custom-design-price">{product.price !== null ? <><span>PRICE</span><strong><ProductPrice amount={product.price}/></strong></> : <span>PRICE UNAVAILABLE</span>}</div>
      </div>

      <section className="custom-form-section">
        <p className="eyebrow">DESIGN OPTIONS</p>
        <h3>Choose your design details.</h3>
        <div className="custom-form-fields">
          {colours.length > 1 && <label className="custom-product-option">COLOUR<select value={colour} onChange={event => changeColour(event.target.value)} required>{colours.map(value => <option key={value} value={value}>{value}</option>)}</select></label>}
          <label className="custom-product-option">SIZE<select value={size} onChange={event => { setSize(event.target.value); setAdded(false); }} required>{sizesForColour.map(variant => <option key={variant.id} value={variant.size}>{variant.size}</option>)}</select></label>
        </div>
        {selectedVariant && <p className="product-purchase-availability">Price · <strong><ProductPrice amount={selectedVariant.price}/></strong></p>}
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
        <div className="custom-measurement-heading"><div><p className="eyebrow">REQUIRED MEASUREMENTS</p><h3>{isGarment ? "Made to your measurements." : "Made to your specifications."}</h3><p>Enter the required {isGarment ? "body and garment measurements" : "product dimensions"} so our team can prepare your bespoke order accurately.</p></div>
          <select value={unit} onChange={event => setUnit(event.target.value)} aria-label="Measurement unit"><option value="IN">Inches</option><option value="CM">Centimetres</option></select>
        </div>
        <div className="custom-form-fields custom-measurement-grid">
          {fields.map(([key,label]) => <label key={key}>{label} <span>REQUIRED</span><input type="number" min="1" max="500" step="0.1" required value={measurements[key] || ""} onChange={event => setMeasurements(current => ({...current,[key]:event.target.value}))} placeholder={unit}/></label>)}
        </div>
        <p className="custom-private-note">Your measurements are attached to this order and shared only with authorised CroppTech staff fulfilling it.</p>
      </section>

      <section className="custom-form-section">
        <p className="eyebrow">ADDITIONAL DESIGN NOTES</p>
        <label className="custom-field-wide">Any other details for this design? <span className="checkout-optional">OPTIONAL</span><textarea value={note} onChange={event => setNote(event.target.value)} rows={4} maxLength={2000} placeholder="Share any additional preferences for your bespoke piece."/></label>
      </section>

      {!customerSignedIn && <p className="custom-signin-note">Please <Link href={"/auth/sign-in?redirectTo=" + encodeURIComponent("/shop/" + product.slug + "/tailor")}>sign in</Link> before adding your bespoke design to the cart.</p>}
      {error && <p className="checkout-error" role="alert">{error}</p>}
      <button className="checkout-primary custom-submit" type="submit" disabled={!canAdd}><ShoppingBag size={17}/> ADD BESPOKE DESIGN TO CART <ArrowUpRight size={17}/></button>
      {added && <div className="custom-request-success"><p className="eyebrow">ADDED TO YOUR CART</p><h2>Your bespoke design is in your <em>cart.</em></h2><p>Your measurements and design choices have been saved with this cart item.</p><Link href="/cart" className="checkout-primary">VIEW CART ({count}) <ArrowUpRight size={16}/></Link></div>}
      <Link href={"/shop/" + product.slug} className="product-back-link"><ArrowLeft size={14}/> BACK TO SELECTED DESIGN</Link>
    </form>
  );
}
