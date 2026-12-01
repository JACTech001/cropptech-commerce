"use client";

import { startTransition, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowLeft, ArrowUpRight, Search, SlidersHorizontal, UserRound } from "lucide-react";
import ProductAddButton from "../../components/ProductAddButton";
import { CartLink } from "../../components/CartProvider";
import { productSlug } from "../../data/products";
import { CurrencySelector, ProductPrice } from "../../components/CurrencyProvider";
import { ProductGridSkeleton } from "../../components/PageSkeleton";

const audiences = ["All", "Men", "Women", "Unisex"];

export default function ShopPage() {
  const [audience, setAudience] = useState("All");
  const [category, setCategory] = useState("All categories");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState("featured");
  const [products, setProducts] = useState([]);
  const [catalogueLoading, setCatalogueLoading] = useState(true);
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
    const params = new URLSearchParams(window.location.search);
    const collection = (params.get("collection") || "all").toLowerCase();
    if (["men", "women", "unisex"].includes(collection)) startTransition(() => setAudience(collection.charAt(0).toUpperCase() + collection.slice(1)));
    const selectedCategory = params.get("category");
    if (selectedCategory && categories.includes(selectedCategory)) startTransition(() => setCategory(selectedCategory));
    const initialSearch = params.get("search");
    if (initialSearch) startTransition(() => setSearch(initialSearch));
  }, []);

  const visibleProducts = useMemo(() => {
    let list = products.filter((product) => {
      const collectionMatch = audience === "All" || product.audience === audience;
      const categoryMatch = category === "All categories" || product.category === category;
      const searchMatch = [product.name, product.tone, product.category].some((value) => value.toLowerCase().includes(search.toLowerCase()));
      return collectionMatch && categoryMatch && searchMatch;
    });
    if (sort === "name") list = [...list].sort((a, b) => a.name.localeCompare(b.name));
    if (sort === "audience") list = [...list].sort((a, b) => a.audience.localeCompare(b.audience));
    return list;
  }, [products, audience, category, search, sort]);

  const chooseAudience = (value) => {
    setAudience(value);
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
          <p className="eyebrow">CROPPTECH COMMERCE STORE / COLLECTIONS</p>
          <h1>{audience === "All" ? <>Discover<br /><em>your style.</em></> : <>{audience === "Unisex" ? "Unisex" : "The " + audience.toLowerCase() + "'s"}<br /><em>fashion edit.</em></>}</h1>
          <p>Explore clothing and accessories across our collections. Some designs are also available through Tailor-on-Demand, giving you a chance to personalise selected details or request made-to-measure options.</p>
        </div>
        <span className="shop-hero-index">CLOTHING / ACCESSORIES / PERSONALISATION</span>
      </section>
      <section className="shop-catalogue">
        <div className="catalogue-heading">
          <div><p className="eyebrow">THE CROPPTECH CATALOGUE</p><h2>{audience === "All" ? "Shop fashion" : "Shop " + audience.toLowerCase()} <span>({visibleProducts.length})</span></h2></div>
          <label className="shop-search"><Search size={17} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search products, styles or colours" aria-label="Search products, styles or colours" /></label>
        </div>
        <div className="shop-controls">
          <div className="audience-tabs" aria-label="Filter by collection">
            {audiences.map((item) => <button key={item} className={audience === item ? "active" : ""} onClick={() => chooseAudience(item)}>{item.toUpperCase()}</button>)}
          </div>
          <div className="catalogue-selects">
            <label><SlidersHorizontal size={15} /><select value={category} onChange={(event) => setCategory(event.target.value)} aria-label="Filter by category">{categories.map((item) => <option key={item}>{item}</option>)}</select></label>
            <label className="sort-label"><span>SORT</span><select value={sort} onChange={(event) => setSort(event.target.value)} aria-label="Sort products"><option value="featured">Featured</option><option value="name">Name A–Z</option><option value="audience">Audience</option></select></label>
          </div>
        </div>
        <div className="shop-product-grid">
          {catalogueLoading ? <ProductGridSkeleton count={8} /> : visibleProducts.map((product) => (
            <article className="shop-product-card" key={product.id}>
              <div className="shop-product-image">
                <Image src={product.image} alt={product.name} fill sizes="(max-width: 640px) 50vw, (max-width: 900px) 33vw, 25vw" style={{ objectFit: "cover" }} />
                <span className="shop-product-tag">{product.tag}</span>
                {(product.supportsMadeToOrder || product.supportsMadeToMeasure || product.supportsBespoke) && <span className="shop-customisable-tag">CUSTOMISATION AVAILABLE</span>}
                <span className="shop-product-view">{product.audience.toUpperCase()} / {product.category.toUpperCase()} <ArrowUpRight size={14} /></span>
              </div>
              <div className="shop-product-info">
                <p className="shop-product-category">{product.audience} / {product.category}</p>
                <h3><Link href={`/shop/${product.slug || productSlug(product.name)}`}>{product.name}</Link></h3>
                <span className="shop-product-tone">{product.tone} colour direction</span>
                <div className="shop-product-price-row"><span className="shop-product-price-label">PRICE</span><ProductPrice amount={product.price} className="product-price-note" /></div>
              </div>
              {product.supportsReadyMade !== false && product.variants?.length > 0 && <ProductAddButton product={{ ...product, slug: product.slug || productSlug(product.name) }} />}
              {(product.supportsMadeToOrder || product.supportsMadeToMeasure || product.supportsBespoke) && <Link className="shop-tailor-link" href={`/shop/${product.slug || productSlug(product.name)}`}>EXPLORE PERSONALISATION <ArrowUpRight size={14}/></Link>}

            </article>
          ))}
          {!catalogueLoading && visibleProducts.length === 0 && <div className="shop-empty"><h3>No styles found.</h3><p>Try another search or clear your filters.</p><button onClick={() => { setAudience("All"); setCategory("All categories"); setSearch(""); }}>CLEAR FILTERS</button></div>}
        </div>
        <p className="catalogue-disclaimer">Product options vary by design. Ready-to-wear availability is shown where offered; selected designs also support Tailor-on-Demand personalisation or made-to-measure requests.</p>
      </section>
      <section className="shop-bottom-cta"><p className="eyebrow">TAILOR-ON-DEMAND / MAKE IT YOURS</p><h2>Found a design?<br /><em>Make it your own.</em></h2><p>Open an eligible product to see its personalisation options. You can request specific changes and provide measurements where the design requires them.</p><Link href="/#tailor-on-demand" className="text-link">HOW IT WORKS <ArrowUpRight size={16} /></Link></section>
      <footer className="shop-footer"><span>© {new Date().getFullYear()} CROPPTECH COMMERCE STORE</span><Link href="/contact">CONTACT</Link></footer>
    </main>
  );
}
