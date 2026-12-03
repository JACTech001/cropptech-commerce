"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Check, ShoppingBag } from "lucide-react";
import { useCart } from "./CartProvider";
import { ProductPrice } from "./CurrencyProvider";

export default function ProductPurchasePanel({ product }) {
  const availableVariants = useMemo(() => (product.variants || []).filter((variant) => variant.isActive && Number(variant.stockQuantity) > 0), [product.variants]);
  const colours = useMemo(() => [...new Set(availableVariants.map((variant) => variant.colour))], [availableVariants]);
  const [colour, setColour] = useState(colours[0] || "");
  const sizesForColour = availableVariants.filter((variant) => variant.colour === colour);
  const [size, setSize] = useState(sizesForColour[0]?.size || "");
  const selectedVariant = availableVariants.find((variant) => variant.colour === colour && variant.size === size);
  const { addItem, count } = useCart();
  const [added, setAdded] = useState(false);

  function chooseColour(value) {
    setColour(value);
    setSize(availableVariants.find((variant) => variant.colour === value)?.size || "");
    setAdded(false);
  }

  function addToBag() {
    if (!selectedVariant) return;
    addItem(product, selectedVariant.size, selectedVariant.colour);
    setAdded(true);
  }

  return (
    <div className="product-purchase-panel">
      <p className="eyebrow">ORDER THIS DESIGN</p>
      {availableVariants.length ? <>
        <div className="product-purchase-options">
          {colours.length > 1 && <label className="product-purchase-field">COLOUR
            <select value={colour} onChange={(event) => chooseColour(event.target.value)}>{colours.map((item) => <option key={item} value={item}>{item}</option>)}</select>
          </label>}
          <label className="product-purchase-field">SIZE
            <select value={size} onChange={(event) => { setSize(event.target.value); setAdded(false); }}>{sizesForColour.map((variant) => <option key={variant.id} value={variant.size}>{variant.size}</option>)}</select>
          </label>
        </div>
        {selectedVariant && <p className="product-purchase-availability">Available · {selectedVariant.stockQuantity} in stock · <strong><ProductPrice amount={selectedVariant.price} /></strong></p>}
        <button type="button" className="product-purchase-add" onClick={addToBag} disabled={!selectedVariant}><ShoppingBag size={17}/> ADD TO BAG</button>
        {added && <><p className="product-purchase-feedback"><Check size={14} /> Added to your bag.</p><Link className="product-purchase-cart-link" href="/cart">VIEW BAG ({count}) AND CHECK OUT</Link></>}
      </> : <p className="product-purchase-availability">This design is currently unavailable to order online. You can still send a custom request.</p>}
    </div>
  );
}
