"use client";

import { startTransition, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowLeft, ArrowUpRight, Copy, Search, SlidersHorizontal, UserRound } from "lucide-react";
import ProductImageViewer from "../../components/ProductImageViewer";
import { CartLink } from "../../components/CartProvider";
import { productSlug } from "../../data/products";
import { CurrencySelector, ProductPrice } from "../../components/CurrencyProvider";
import { ProductGridSkeleton } from "../../components/PageSkeleton";

const audiences = ["Featured", "All", "Men", "Women", "Unisex"];

export default function ShopPage() {
  const [shopMode, setShopMode] = useState("bespoke");
  const [audience, setAudience] = useState("All");
  const [collectionMode, setCollectionMode] = useState("all");
  const [category, setCategory] = useState("All categories");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState("default");
  const [products, setProducts] = useState([]);
  const [catalogueLoading, setCatalogueLoading] = useState(true);
  const [copiedVideoProductId, setCopiedVideoProductId] = useState("");
  async function copyVideoProductLink(product) {
    try {
      const url = new URL(`/shop/${product.slug || productSlug(product.name)}`, window.location.origin).toString();
      await navigator.clipboard.writeText(url);
      setCopiedVideoProductId(product.id);
      window.setTimeout(() => setCopiedVideoProductId((current) => current === product.id ? "" : current), 1800);
    } catch {
      setCopiedVideoProductId("");
    }
  }

  const modeProducts = useMemo(() => products.filter((product) => shopMode === "ready-to-wear" ? product.supportsReadyMade && product.images?.some((media) => media.resourceType === "video" || /\/video\/upload\//.test(media.url || "")) : product.supportsBespoke), [products, shopMode]);
  const categories = useMemo(() => ["All categories", ...new Set(modeProducts.map((product) => product.category).filter(Boolean).sort())], [modeProducts]);

  useEffect(() => {
    let active = true;
    fetch("/api/products", { cache: "no-store" })
      .then((response) => { if (!response.ok) throw new Error("Catalogue unavailable"); return response.json(); })
      .then((data) => { if (active) setProducts(data.products || []); })
      .catch(() => { if (active) setProducts([]); })
      .finally(() => { if (active) setCatalogueLoading(false); });
    return () => { active = false; };
  }, []);


  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const mode = (params.get("mode") || "bespoke").toLowerCase();
    if (mode === "ready-to-wear" || mode === "bespoke") startTransition(() => setShopMode(mode));
    const collection = (params.get("collection") || "all").toLowerCase();
    if (collection === "linen") startTransition(() => { setCollectionMode("linen"); setAudience("All"); });
    else if (collection === "featured") startTransition(() => { setCollectionMode("all"); setAudience("Featured"); });
    else if (["men", "women", "unisex"].includes(collection)) startTransition(() => { setCollectionMode("all"); setAudience(collection.charAt(0).toUpperCase() + collection.slice(1)); });
    const selectedCategory = params.get("category");
    if (selectedCategory) startTransition(() => setCategory(selectedCategory));
    const initialSearch = params.get("search");
    if (initialSearch) startTransition(() => setSearch(initialSearch));
  }, []);

  const visibleProducts = useMemo(() => {
    let list = modeProducts.filter((product) => {
      const searchable = [product.name, product.description, product.tone, product.category].filter(Boolean).join(" ").toLowerCase();
      const collectionMatch = collectionMode === "linen"
        ? /\blinen\b/.test(searchable)
        : audience === "Featured"
          ? product.featured === true
          : audience === "All" || product.audience === audience;
      const categoryMatch = category === "All categories" || product.category === category;
      const searchMatch = !search.trim() || searchable.includes(search.toLowerCase());
      return collectionMatch && categoryMatch && searchMatch;
    });
    if (sort === "name") list = [...list].sort((a, b) => a.name.localeCompare(b.name));
    if (sort === "audience") list = [...list].sort((a, b) => a.audience.localeCompare(b.audience));
    return list;
  }, [modeProducts, audience, collectionMode, category, search, sort]);

  const chooseShopMode = (value) => {
    setShopMode(value); setAudience("All"); setCollectionMode("all"); setCategory("All categories");
    const url = new URL(window.location.href); url.searchParams.set("mode", value);
    url.searchParams.delete("collection"); url.searchParams.delete("category"); window.history.replaceState({}, "", url);
  };

  const chooseAudience = (value) => {
    setAudience(value);
    setCollectionMode("all");
    const url = new URL(window.location.href);
    if (value === "All") url.searchParams.delete("collection");
    else url.searchParams.set("collection", value.toLowerCase());
    window.history.replaceState({}, "", url);
  };

  return (
    <main className="shop-page">
      <header className="shop-topbar">
        <Link href="/" className="shop-back"><ArrowLeft size={16} /> HOME</Link>
        <Link href="/" className="brand-lockup shop-brand-wordmark" aria-label="CROPPTECH COMMERCE home">
          <Image src="/brand/cropplogotextcommerce-transparent.png" alt="CroppTech Commerce" width={210} height={60} priority className="brand-text-logo" />
        </Link>
        <div className="shop-header-actions">
          <Link href="/account" className="shop-back shop-account-link" aria-label="My account" title="My account"><UserRound size={19} strokeWidth={1.7} /></Link>
          <CurrencySelector />
          <CartLink className="shop-cart-link" />
        </div>
      </header>
      <section className="shop-hero">
        <div>
          <p className="eyebrow">CROPPTECH / THE COLLECTION</p>
          <h1>{shopMode === "ready-to-wear" ? <>Get Ready<br /><em>With Me.</em></> : <>Your style.<br /><em>Your design.</em> Made for you.</>}</h1>
          <p>{shopMode === "ready-to-wear" ? "Explore the collection in motion." : "Explore designs. Customise your look. Wear it your way."}</p>
        </div>
      </section>
      <section className="shop-catalogue">
        <div className="shop-mode-switch" role="group" aria-label="Choose your shopping experience">
          <button type="button" className={shopMode === "ready-to-wear" ? "active" : ""} aria-pressed={shopMode === "ready-to-wear"} onClick={() => chooseShopMode("ready-to-wear")}><strong>GET READY WITH ME</strong><span>Watch the collection in motion</span></button>
          <button type="button" className={shopMode === "bespoke" ? "active" : ""} aria-pressed={shopMode === "bespoke"} onClick={() => chooseShopMode("bespoke")}><strong>BESPOKE</strong><span>Customize your design</span></button>
        </div>
        <div className="shop-controls">
          <div className="audience-tabs" aria-label="Filter by collection">
            {audiences.map((item) => <button key={item} className={audience === item ? "active" : ""} onClick={() => chooseAudience(item)}>{item.toUpperCase()}</button>)}
          </div>
          <div className="catalogue-selects">
            <label><SlidersHorizontal size={15} /><select value={category} onChange={(event) => setCategory(event.target.value)} aria-label="Filter by category">{categories.map((item) => <option key={item}>{item}</option>)}</select></label>
            <label className="sort-label"><span>SORT</span><select value={sort} onChange={(event) => setSort(event.target.value)} aria-label="Sort products"><option value="default">Default order</option><option value="name">Name A–Z</option><option value="audience">Audience</option></select></label>
          </div>
          <label className="shop-search"><Search size={17} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search designs" aria-label="Search designs" /></label>
        </div>
        <div className="shop-product-grid">
          {catalogueLoading ? <ProductGridSkeleton count={8} /> : visibleProducts.map((product) => {
            const video = product.images?.find((media) => media.resourceType === "video" || /\/video\/upload\//.test(media.url || ""));
            if (shopMode === "ready-to-wear" && product.getReadyWithMeDisplayMode === "VIDEO_ONLY") {
              return <div className="shop-ready-video-only" key={product.id} style={{ position: "relative" }}>
                <video src={video?.url} muted autoPlay loop playsInline preload="metadata" aria-label={`${product.name} video`} style={{ display: "block", width: "100%", aspectRatio: "3 / 4", objectFit: "cover" }} />
                <button type="button" className="product-image-card-copy" onClick={() => void copyVideoProductLink(product)} aria-label={`Copy link for ${product.name}`}><Copy size={13}/>{copiedVideoProductId === product.id ? "COPIED" : "COPY LINK"}</button>
              </div>;
            }
            return (
            <article className={`shop-product-card ${shopMode === "ready-to-wear" ? "shop-ready-video-card" : ""}`} key={product.id}>
              {!(shopMode === "ready-to-wear" && product.getReadyWithMeDisplayMode === "VIDEO_ONLY") && <div className="product-card-price-top"><span>PRICE</span>{Number(product.price) > 0 ? <ProductPrice amount={product.price} className="product-card-price-value" /> : <strong>PRICE ON REQUEST</strong>}</div>}
              {shopMode === "ready-to-wear" ? (() => {
                const video = product.images?.find((media) => media.resourceType === "video" || /\/video\/upload\//.test(media.url || ""));
                return product.getReadyWithMeDisplayMode === "VIDEO_ONLY" ? <div className="shop-ready-video-frame"><video src={video?.url} muted autoPlay loop playsInline preload="metadata" aria-label={`${product.name} video`} /></div> : <Link href={`/shop/${product.slug || productSlug(product.name)}`} className="shop-ready-video-frame" aria-label={`View and order ${product.name}`}>
                  <video src={video?.url} muted autoPlay loop playsInline preload="metadata" aria-label={`${product.name} video`} />
                  <span>WATCH DESIGN <ArrowUpRight size={13} /></span>
                </Link>;
              })() : <ProductImageViewer
                src={product.image}
                alt={product.name}
                className="shop-product-image"
                sizes="(max-width: 640px) 50vw, (max-width: 900px) 33vw, 25vw"
                tag={product.hasVideo ? "VIDEO AVAILABLE" : product.tag}
                productHref={`/shop/${product.slug || productSlug(product.name)}`}
                customizeHref={`/shop/${product.slug || productSlug(product.name)}/tailor`}
              /> }
              <div className="shop-product-info">
                <p className="shop-product-category">{product.audience} / {product.category}</p>
                <h3>{shopMode === "ready-to-wear" && product.getReadyWithMeDisplayMode === "VIDEO_ONLY" ? product.name : <Link href={`/shop/${product.slug || productSlug(product.name)}`}>{product.name}</Link>}</h3>
                <span className="shop-product-tone">{shopMode === "ready-to-wear" ? `${product.tone} · Get Ready With Me` : `${product.tone} · Bespoke design`}</span>
              </div>
              {!(shopMode === "ready-to-wear" && product.getReadyWithMeDisplayMode === "VIDEO_ONLY") && <Link className="shop-tailor-link" href={shopMode === "ready-to-wear" ? `/shop/${product.slug || productSlug(product.name)}` : `/shop/${product.slug || productSlug(product.name)}/tailor`}>{shopMode === "ready-to-wear" ? "VIEW & ORDER" : "CUSTOMISE & ORDER"} <ArrowUpRight size={14}/></Link>}
            </article>
            );
          })}
          {!catalogueLoading && visibleProducts.length === 0 && <div className="shop-empty"><h3>{shopMode === "ready-to-wear" ? "No Get Ready With Me videos yet." : "No bespoke designs found."}</h3><p>{shopMode === "ready-to-wear" ? "Add a video clip to a Get Ready With Me product in Product Catalogue to feature it here." : "Try another search or clear your filters."}</p><button onClick={() => { setAudience("All"); setCollectionMode("all"); setCategory("All categories"); setSearch(""); window.history.replaceState({}, "", `/shop?mode=${shopMode}`); }}>EXPLORE THIS COLLECTION</button></div>}
        </div>
      </section>
      <footer className="shop-footer"><span>© {new Date().getFullYear()} CROPPTECH COMMERCE STORE</span><Link href="/reviews">CUSTOMER REVIEWS</Link><Link href="/contact">CONTACT</Link></footer>
    </main>
  );
}
