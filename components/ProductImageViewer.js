"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Copy, X } from "lucide-react";
import { ProductPrice } from "./CurrencyProvider";

export default function ProductImageViewer({ src, alt, className = "", sizes = "100vw", imageFit = "cover", productHref = "", customizeHref = "", price = null }) {
  const [open, setOpen] = useState(false);
  const [copyStatus, setCopyStatus] = useState("");

  async function copyProductLink() {
    if (!productHref) return;
    try {
      const shareUrl = new URL(productHref, window.location.origin).toString();
      await navigator.clipboard.writeText(shareUrl);
      setCopyStatus("COPIED");
    } catch {
      setCopyStatus("COPY FAILED");
    }
  }

  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const closeOnEscape = (event) => { if (event.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", closeOnEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [open]);

  if (!src) return null;
  const isVideo = /\/video\/upload\//.test(src) || /\.(mp4|mov|webm)(?:[?#]|$)/i.test(src);

  return (
    <>
      <div className={`product-image-viewer ${className}`}>
        <button type="button" className="product-image-trigger" onClick={() => setOpen(true)} aria-label={`View full image of ${alt}`}>
          {isVideo ? <video src={src} className="product-image-video" muted autoPlay loop playsInline preload="metadata" aria-label={alt}/> : <Image src={src} alt={alt} fill sizes={sizes} style={{ objectFit: imageFit }} />}
          <span className="product-image-view-label" aria-hidden="true">VIEW FULL IMAGE</span>
        </button>
        {productHref && <button type="button" className="product-image-card-copy media-copy-icon" onClick={(event) => { event.stopPropagation(); void copyProductLink(); }} aria-label={copyStatus === "COPIED" ? `Product link copied for ${alt}` : `Copy product link for ${alt}`} title={copyStatus || "Copy product link"}><Copy size={17}/></button>}
      </div>
      {open && <div className="product-image-lightbox" role="dialog" aria-modal="true" aria-label={`Full image of ${alt}`} onClick={() => setOpen(false)}>
        <button type="button" className="product-image-lightbox-close" onClick={() => setOpen(false)} aria-label="Close full image"><X size={22}/></button>
        <div className="product-image-lightbox-stage" onClick={(event) => event.stopPropagation()}>
          {isVideo ? <video src={src} className="product-image-lightbox-video" controls autoPlay playsInline /> : <Image src={src} alt={alt} fill sizes="100vw" priority style={{ objectFit: "contain" }} />}
        </div>
        <p>{alt}</p>
        {Number(price) > 0 && <div className="product-image-lightbox-price"><span>PRICE</span><strong><ProductPrice amount={price}/></strong></div>}
        <div className="product-image-lightbox-actions">
          {productHref && <Link className="product-image-lightbox-action product-image-lightbox-view-action" href={productHref}>VIEW DESIGN</Link>}
          {productHref && <button type="button" className="product-image-lightbox-action product-image-lightbox-copy-action" onClick={copyProductLink}><Copy size={14}/>{copyStatus || "COPY LINK"}</button>}
          {customizeHref && <Link className="product-image-lightbox-action" href={customizeHref}>CUSTOMISE THIS DESIGN</Link>}
        </div>
      </div>}
    </>
  );
}
