"use client";

import { useState } from "react";
import Image from "next/image";
import ProductImageViewer from "./ProductImageViewer";

export default function ProductGallery({ images, name, tag, productHref = "", customizeHref = "" }) {
  const [active, setActive] = useState(0);
  const selected = images[active] || images[0];
  if (!selected) return null;

  return (
    <div className="product-gallery">
      <div className="product-gallery-heading"><span>{tag || "BESPOKE DESIGN"}</span><span>{String(active + 1).padStart(2, "0")} <i>/</i> {String(images.length).padStart(2, "0")}</span></div>
      <ProductImageViewer
        src={selected.secureUrl}
        alt={selected.altText || name}
        className="product-detail-image product-gallery-main"
        sizes="(max-width: 760px) 100vw, 55vw"
        tag={tag}
        productHref={productHref}
        imageFit="contain"
        customizeHref={customizeHref}
      />
      {images.length > 1 && <div className="product-gallery-thumbnails" aria-label="Product gallery">
        {images.map((image, index) => <button type="button" key={image.id || image.secureUrl} className={active === index ? "active" : ""} onClick={() => setActive(index)} aria-label={"View product media " + (index + 1)} aria-pressed={active === index}>
          {image.resourceType === "video" || /\/video\/upload\//.test(image.secureUrl) ? <><video src={image.secureUrl} muted playsInline preload="metadata"/><span className="product-gallery-video-mark">VIDEO</span></> : <Image src={image.secureUrl} alt={image.altText || name + " view " + (index + 1)} fill sizes="90px" />}
          <span className="product-gallery-thumb-number">{String(index + 1).padStart(2, "0")}</span>
        </button>)}
      </div>}
    </div>
  );
}
