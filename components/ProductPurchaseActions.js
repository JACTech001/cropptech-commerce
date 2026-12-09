"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowUpRight, ShoppingBag } from "lucide-react";
import Link from "next/link";
import { useCart } from "./CartProvider";
import { ProductPrice } from "./CurrencyProvider";

export default function ProductPurchaseActions({ product, customizeHref }) {
  const router = useRouter();
  const { addItem } = useCart();
  const variants = useMemo(() => (product.variants || []).filter(variant => variant.isActive && (!product.supportsReadyMade || Number(variant.stockQuantity) > 0)), [product.variants, product.supportsReadyMade]);
  const colours = useMemo(() => [...new Set(variants.map(variant => variant.colour))], [variants]);
  const [colour, setColour] = useState(colours[0] || "");
  const [size, setSize] = useState(variants.find(variant => variant.colour === (colours[0] || ""))?.size || "");
  const [added, setAdded] = useState(false);
  const sizesForColour = variants.filter(variant => variant.colour === colour);
  const selectedVariant = variants.find(variant => variant.colour === colour && variant.size === size);

  function addToCart() {
    if (!selectedVariant) return;
    addItem(product, selectedVariant.size, selectedVariant.colour, null, selectedVariant.id, selectedVariant.price);
    setAdded(true);
    router.push("/cart");
  }

  return (
    <div className="product-tailor-panel">
      <p className="eyebrow">YOUR ORDER</p>
      <h2>Make this design yours.</h2>
      <p>{product.supportsReadyMade ? "Choose an available size and colour, then add this piece to your bag." : "Choose your size and colour. You can add measurements and other design details from your cart before checkout."}</p>
      <div className="custom-form-fields product-purchase-options">
        {colours.length > 1 && <label className="custom-product-option">COLOUR<select value={colour} onChange={event => { setColour(event.target.value); setSize(variants.find(variant => variant.colour === event.target.value)?.size || ""); setAdded(false); }}>{colours.map(value => <option key={value} value={value}>{value}</option>)}</select></label>}
        <label className="custom-product-option">SIZE<select value={size} onChange={event => { setSize(event.target.value); setAdded(false); }} required>{sizesForColour.map(variant => <option key={variant.id} value={variant.size}>{variant.size}</option>)}</select></label>
      </div>
      {selectedVariant && <p className="product-purchase-availability">Price · <strong><ProductPrice amount={selectedVariant.price}/></strong></p>}
      <div className="product-purchase-actions">
        {!product.supportsReadyMade && <Link href={customizeHref + "?size=" + encodeURIComponent(size) + "&colour=" + encodeURIComponent(colour)} className="product-tailor-link">CUSTOMIZE <ArrowUpRight size={16}/></Link>}
        <button type="button" className="product-tailor-link product-add-to-cart" onClick={addToCart} disabled={!selectedVariant}><ShoppingBag size={17}/> {product.supportsReadyMade ? "ADD TO BAG" : "ADD TO CART"}</button>
      </div>
      {added && <p className="product-tailor-extra" role="status">Added to your cart.</p>}
      {!product.supportsReadyMade && <p className="product-tailor-extra">Looking for a design beyond this piece? <Link href="/contact">Make a custom design request</Link>.</p>}
    </div>
  );
}
