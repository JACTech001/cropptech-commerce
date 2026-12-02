"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { Maximize2, X } from "lucide-react";

export default function ProductImageViewer({ src, alt, className = "", sizes = "100vw", tag, customisableLabel, metaLabel }) {
  const [open, setOpen] = useState(false);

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

  return (
    <>
      <div className={`product-image-viewer ${className}`}>
        <button type="button" className="product-image-trigger" onClick={() => setOpen(true)} aria-label={`View full image of ${alt}`}>
          <Image src={src} alt={alt} fill sizes={sizes} style={{ objectFit: "cover" }} />
          {tag && <span className="product-image-tag">{tag}</span>}
          {customisableLabel && <span className="product-image-custom-label">{customisableLabel}</span>}
          {metaLabel && <span className="product-image-meta-label">{metaLabel}</span>}
          <span className="product-image-view-label"><Maximize2 size={13}/> VIEW FULL IMAGE</span>
        </button>
      </div>
      {open && <div className="product-image-lightbox" role="dialog" aria-modal="true" aria-label={`Full image of ${alt}`} onClick={() => setOpen(false)}>
        <button type="button" className="product-image-lightbox-close" onClick={() => setOpen(false)} aria-label="Close full image"><X size={22}/></button>
        <div className="product-image-lightbox-stage" onClick={(event) => event.stopPropagation()}>
          <Image src={src} alt={alt} fill sizes="100vw" priority style={{ objectFit: "contain" }} />
        </div>
        <p>{alt}</p>
      </div>}
    </>
  );
}
