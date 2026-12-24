"use client";

import { startTransition, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowLeft, ArrowUpRight, Search, SlidersHorizontal, UserRound, Copy } from "lucide-react";
import ProductImageViewer from "../../components/ProductImageViewer";
import { CartLink } from "../../components/CartProvider";
import { productSlug } from "../../data/products";
import { CurrencySelector, ProductPrice } from "../../components/CurrencyProvider";
import { ProductGridSkeleton } from "../../components/PageSkeleton";

const audiences = ["Featured", "All", "Men", "Women", "Unisex"];

export default function ShopPage() {
  const [audience, setAudience] = useState("All");
  const [activeShopSection, setActiveShopSection] = useState("products");
  const [collectionMode, setCollectionMode] = useState("all");
  const [category, setCategory] = useState("All categories");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState("default");
  const [products, setProducts] = useState([]);
  const [readyVideos, setReadyVideos] = useState([]);
  const [videoCopyStatus, setVideoCopyStatus] = useState({});
  const [readyVideosLoading, setReadyVideosLoading] = useState(true);
  const [catalogueLoading, setCatalogueLoading] = useState(true);
  const modeProducts = useMemo(() => products.filter((product) => product.supportsBespoke), [products]);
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
    let active = true;
    fetch("/api/get-ready-with-me", { cache: "no-store" })
      .then((response) => response.ok ? response.json() : { videos: [] })
      .then((data) => { if (active) setReadyVideos(data.videos || []); })
      .catch(() => { if (active) setReadyVideos([]); })
      .finally(() => { if (active) setReadyVideosLoading(false); });
    return () => { active = false; };
  }, []);



  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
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

  async function copyReadyVideoLink(video) {
    try {
      await navigator.clipboard.writeText(new URL("/videos/" + encodeURIComponent(video.id), window.location.origin).toString());
      setVideoCopyStatus((current) => ({ ...current, [video.id]: "COPIED" }));
    } catch {
      setVideoCopyStatus((current) => ({ ...current, [video.id]: "FAILED" }));
    }
  }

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
          <h1>Your style.<br /><em>Your design.</em> Made for you.</h1>
          <p>Explore designs. Customise your look. Wear it your way.</p>
        </div>
      </section>
      <nav className="shop-section-switcher" aria-label="Choose Shop section" style={{ display: "flex", justifyContent: "center", gap: 10, padding: "24px 5vw 8px", flexWrap: "wrap" }}>
        <button type="button" aria-pressed={activeShopSection === "products"} onClick={() => setActiveShopSection("products")} className={activeShopSection === "products" ? "active" : ""}>BESPOKE COLLECTION</button>
        <button type="button" aria-pressed={activeShopSection === "videos"} onClick={() => setActiveShopSection("videos")} className={activeShopSection === "videos" ? "active" : ""}>GET READY WITH ME</button>
      </nav>
      {activeShopSection === "videos" && (
        <section className="shop-ready-video-library" aria-labelledby="shop-ready-video-heading" style={{ padding: "32px 5vw 48px" }}>
          <div style={{ marginBottom: 22 }}>
            <p className="eyebrow">GET READY WITH ME</p>
            <h2 id="shop-ready-video-heading">Style in motion.</h2>
          </div>
          {readyVideosLoading ? <p>Loading videos…</p> : readyVideos.length > 0 ? (
            <div className="shop-ready-video-library-grid" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 240px), 1fr))", gap: 16 }}>
              {readyVideos.map((video) => (
                <div className="shop-ready-video-only" key={video.id} style={{ minWidth: 0, overflow: "hidden", background: "#080808", position: "relative" }}>
                  <video src={video.secureUrl} muted autoPlay loop playsInline preload="metadata" aria-label="Get Ready With Me video" style={{ display: "block", width: "100%", height: "auto", objectFit: "contain" }} />
                  <button type="button" className="media-copy-icon" onClick={() => void copyReadyVideoLink(video)} aria-label={videoCopyStatus[video.id] === "COPIED" ? "Video link copied" : "Copy video link"} title={videoCopyStatus[video.id] || "Copy video link"}><Copy size={17}/></button>
                </div>
              ))}
            </div>
          ) : <p>No Get Ready With Me videos are available yet.</p>}
        </section>
      )}
      {activeShopSection === "products" && <section className="shop-catalogue">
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
          {catalogueLoading ? <ProductGridSkeleton count={8} /> : visibleProducts.map((product) => (
            <article className="shop-product-card" key={product.id}>
              <div className="product-card-media">
                <ProductImageViewer src={product.image} alt={product.name} className="shop-product-image" sizes="(max-width: 640px) 50vw, (max-width: 900px) 33vw, 25vw" productHref={`/shop/${product.slug || productSlug(product.name)}`} customizeHref={`/shop/${product.slug || productSlug(product.name)}/tailor`} />
                <span className="product-card-badge">BESPOKE</span>
              </div>
              <div className="shop-product-info">
                <p className="shop-product-category">{product.audience} / {product.category}</p>
                <h3><Link href={`/shop/${product.slug || productSlug(product.name)}`}>{product.name}</Link></h3>
                <span className="shop-product-tone">{product.tone || "Exclusively tailored to your style"}</span>
                <div className="shop-product-price">{Number(product.price) > 0 ? <ProductPrice amount={product.price} className="product-card-price-value" /> : <strong>PRICE ON REQUEST</strong>}</div>
              </div>
              <Link className="shop-tailor-link" href={`/shop/${product.slug || productSlug(product.name)}/tailor`}>CUSTOMISE THIS DESIGN <ArrowUpRight size={14}/></Link>
            </article>
          ))}
          {!catalogueLoading && visibleProducts.length === 0 && <div className="shop-empty"><h3>No bespoke designs found.</h3><p>Try another search or clear your filters.</p><button onClick={() => { setAudience("All"); setCollectionMode("all"); setCategory("All categories"); setSearch(""); window.history.replaceState({}, "", "/shop"); }}>EXPLORE THIS COLLECTION</button></div>}
        </div>
      </section>}
      <footer className="shop-footer"><span>© {new Date().getFullYear()} CROPPTECH COMMERCE STORE</span><Link href="/reviews">CUSTOMER REVIEWS</Link><Link href="/contact">CONTACT</Link></footer>
    </main>
  );
}
