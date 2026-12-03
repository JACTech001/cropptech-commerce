"use client";

import { startTransition, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowLeft, ArrowUpRight, Search, SlidersHorizontal, UserRound } from "lucide-react";
import ProductImageViewer from "../../components/ProductImageViewer";
import { CartLink } from "../../components/CartProvider";
import { productSlug } from "../../data/products";
import { CurrencySelector, ProductPrice } from "../../components/CurrencyProvider";
import { ProductGridSkeleton } from "../../components/PageSkeleton";

const audiences = ["All", "Men", "Women", "Unisex"];

export default function ShopPage() {
  const [audience, setAudience] = useState("All");
  const [collectionMode, setCollectionMode] = useState("all");
  const [category, setCategory] = useState("All categories");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState("featured");
  const [products, setProducts] = useState([]);
  const [catalogueLoading, setCatalogueLoading] = useState(true);
  const [studioMedia, setStudioMedia] = useState({});
  const [studioLoading, setStudioLoading] = useState(true);
  const categories = useMemo(() => ["All categories", ...new Set(products.map((product) => product.category).filter(Boolean).sort())], [products]);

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
    fetch("/api/homepage-media", { cache: "no-store" })
      .then((response) => { if (!response.ok) throw new Error("Studio images unavailable"); return response.json(); })
      .then((data) => { if (active) setStudioMedia(data.media || {}); })
      .catch(() => { if (active) setStudioMedia({}); })
      .finally(() => { if (active) setStudioLoading(false); });
    return () => { active = false; };
  }, []);

  const studioImages = useMemo(() => {
    const slotKeys = [
      "hero_main", "collection_men", "collection_women", "collection_unisex",
      "linen_feature", "moodboard_men", "moodboard_women", "moodboard_details",
      "moodboard_everyday", "category_linen_wear", "category_linen_sets", "category_linen_dresses",
    ];
    const slots = slotKeys
      .map((key) => ({ ...studioMedia[key], id: key, title: studioMedia[key]?.altText || key.replaceAll("_", " ") }))
      .filter((item) => item.url);
    const slides = (Array.isArray(studioMedia.hero_slides) ? studioMedia.hero_slides : [])
      .filter((slide) => slide?.url && slide.active !== false)
      .map((slide, index) => ({ ...slide, id: slide.id || `hero-slide-${index + 1}`, title: slide.altText || `Homepage hero image ${index + 1}` }));
    const seen = new Set();
    return [...slots, ...slides].filter((item) => {
      const identity = item.publicId || item.url;
      if (seen.has(identity)) return false;
      seen.add(identity);
      return true;
    });
  }, [studioMedia]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const collection = (params.get("collection") || "all").toLowerCase();
    if (collection === "linen") startTransition(() => { setCollectionMode("linen"); setAudience("All"); });
    else if (["men", "women", "unisex"].includes(collection)) startTransition(() => { setCollectionMode("all"); setAudience(collection.charAt(0).toUpperCase() + collection.slice(1)); });
    const selectedCategory = params.get("category");
    if (selectedCategory) startTransition(() => setCategory(selectedCategory));
    const initialSearch = params.get("search");
    if (initialSearch) startTransition(() => setSearch(initialSearch));
  }, []);

  const visibleProducts = useMemo(() => {
    let list = products.filter((product) => {
      const searchable = [product.name, product.description, product.tone, product.category].filter(Boolean).join(" ").toLowerCase();
      const collectionMatch = collectionMode === "linen"
        ? /\blinen\b/.test(searchable)
        : audience === "All" || product.audience === audience;
      const categoryMatch = category === "All categories" || product.category === category;
      const searchMatch = !search.trim() || searchable.includes(search.toLowerCase());
      return collectionMatch && categoryMatch && searchMatch;
    });
    if (sort === "name") list = [...list].sort((a, b) => a.name.localeCompare(b.name));
    if (sort === "audience") list = [...list].sort((a, b) => a.audience.localeCompare(b.audience));
    return list;
  }, [products, audience, collectionMode, category, search, sort]);

  const studioProduct = (item) => products.find((product) => product.id === item.productId);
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
          <p className="eyebrow">{collectionMode === "linen" ? "CROPPTECH / BESPOKE LINEN" : "CROPPTECH / BESPOKE FASHION"}</p>
          <h1>{collectionMode === "linen" ? <>Bespoke linen.<br /><em>Made personal.</em></> : <>Your style.<br /><em>Your design.</em> Made for you.</>}</h1>
          <p>{collectionMode === "linen" ? "Explore linen designs. Customise your look. Wear it your way." : "Explore designs. Customise your look. Wear it your way."}</p>
        </div>
      </section>
      {!studioLoading && studioImages.length > 0 && (
        <section className="shop-studio-gallery" aria-label="Store Front Studio collection images" style={{ padding: "48px 5%", borderBottom: "1px solid #dedede" }}>
          <div className="shop-studio-heading" style={{ maxWidth: 680, marginBottom: 24 }}>
            <p className="eyebrow">CROPPTECH / THE EDIT</p>
            <h2>Explore the <em>collection.</em></h2>
            <p>Discover the looks and visual stories curated for our storefront.</p>
          </div>
          <div className="shop-studio-grid" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 220px), 1fr))", gap: 18 }}>
            {studioImages.map((item) => {
              const linked = studioProduct(item);
              const href = linked?.slug ? `/shop/${linked.slug}` : "/shop";
              return (
                <article className="shop-studio-card" key={item.id} style={{ border: "1px solid #d8d8d8", borderRadius: 8, overflow: "hidden", background: "#fff" }}>
                  <Link href={href} className="shop-studio-image" aria-label={linked ? `View ${linked.name}` : `Explore ${item.title}`} style={{ display: "block", position: "relative", aspectRatio: "3 / 4", overflow: "hidden" }}>
                    <Image src={item.url} alt={item.altText || item.title} fill sizes="(max-width: 640px) 50vw, (max-width: 900px) 33vw, 25vw" style={{ objectFit: "cover" }} />
                    <span className="shop-studio-view-label">VIEW COLLECTION</span>
                  </Link>
                  <div className="shop-studio-card-info" style={{ display: "grid", gap: 10, padding: 14 }}>
                    <h3>{linked ? linked.name : item.title}</h3>
                    {linked ? (
                      <div className="shop-product-price-row"><span className="shop-product-price-label">FROM</span>{Number(linked.price) > 0 ? <ProductPrice amount={linked.price} className="product-price-note" /> : <span className="product-price-note">PRICE ON REQUEST</span>}</div>
                    ) : <span className="shop-studio-editorial-label">STOREFRONT EDITORIAL</span>}
                    <Link href={href} className="shop-tailor-link">{linked ? "VIEW DESIGN" : "EXPLORE SHOP"} <ArrowUpRight size={14}/></Link>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}
      <section className="shop-catalogue">
        <div className="shop-controls">
          <div className="audience-tabs" aria-label="Filter by collection">
            {audiences.map((item) => <button key={item} className={audience === item ? "active" : ""} onClick={() => chooseAudience(item)}>{item.toUpperCase()}</button>)}
          </div>
          <div className="catalogue-selects">
            <label><SlidersHorizontal size={15} /><select value={category} onChange={(event) => setCategory(event.target.value)} aria-label="Filter by category">{categories.map((item) => <option key={item}>{item}</option>)}</select></label>
            <label className="sort-label"><span>SORT</span><select value={sort} onChange={(event) => setSort(event.target.value)} aria-label="Sort products"><option value="featured">Featured</option><option value="name">Name A–Z</option><option value="audience">Audience</option></select></label>
          </div>
          <label className="shop-search"><Search size={17} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search designs" aria-label="Search designs" /></label>
        </div>
        <div className="shop-product-grid">
          {catalogueLoading ? <ProductGridSkeleton count={8} /> : visibleProducts.map((product) => (
            <article className="shop-product-card" key={product.id}>
              <ProductImageViewer
                src={product.image}
                alt={product.name}
                className="shop-product-image"
                sizes="(max-width: 640px) 50vw, (max-width: 900px) 33vw, 25vw"
                tag={product.hasVideo ? "VIDEO AVAILABLE" : product.tag}
                productHref={`/shop/${product.slug || productSlug(product.name)}`}
                customizeHref={`/shop/${product.slug || productSlug(product.name)}/tailor`}
              />
              <div className="shop-product-info">
                <p className="shop-product-category">{product.audience} / {product.category}</p>
                <h3><Link href={`/shop/${product.slug || productSlug(product.name)}`}>{product.name}</Link></h3>
                <span className="shop-product-tone">{product.tone} · Bespoke design</span>
                <div className="shop-product-price-row"><span className="shop-product-price-label">FROM</span>{Number(product.price) > 0 ? <ProductPrice amount={product.price} className="product-price-note" /> : <span className="product-price-note">PRICE ON REQUEST</span>}</div>
              </div>
              <Link className="shop-tailor-link" href={`/shop/${product.slug || productSlug(product.name)}/tailor`}>CUSTOMISE & ORDER <ArrowUpRight size={14}/></Link>

            </article>
          ))}
          {!catalogueLoading && visibleProducts.length === 0 && <div className="shop-empty"><h3>No styles found.</h3><p>Try another search or clear your filters.</p><button onClick={() => { setAudience("All"); setCollectionMode("all"); setCategory("All categories"); setSearch(""); window.history.replaceState({}, "", "/shop"); }}>EXPLORE ALL DESIGNS</button></div>}
        </div>
      </section>
      <footer className="shop-footer"><span>© {new Date().getFullYear()} CROPPTECH COMMERCE STORE</span><Link href="/contact">CONTACT</Link></footer>
    </main>
  );
}
