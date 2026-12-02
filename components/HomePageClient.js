"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  Menu,
  Search,
  Headset,
  X,
  Music2,
} from "lucide-react";
import ProductImageViewer from "../components/ProductImageViewer";
import { CartLink } from "../components/CartProvider";
import { CurrencySelector } from "../components/CurrencyProvider";
import AuthAccountControl from "../components/AuthAccountControl";
import HeroCarousel from "./HeroCarousel";

const collections = [
  { title: "The Men's Edit", description: "Distinctive styles and considered details.", href: "/shop?collection=men" },
  { title: "The Women's Edit", description: "Expressive designs, made to feel like you.", href: "/shop?collection=women" },
  { title: "The Unisex Edit", description: "Versatile designs, styled your way.", href: "/shop?collection=unisex" },
];

const categories = [
  { name: "Linen Wear", detail: "Linen designs, made personal", href: "/shop?collection=linen" },
  { name: "Linen Sets", detail: "A considered matching look", href: "/shop?collection=linen&category=Co-ord%20sets" },
  { name: "Linen Dresses", detail: "Easy, expressive linen shapes", href: "/shop?collection=linen&category=Dresses" }
];


function homepageBackgroundStyle(item) {
  if (!item?.url) return undefined;
  return {
    backgroundImage: `url("${item.url}")`,
    backgroundSize: item.fitMode === "contain" ? "contain" : "cover",
    backgroundPosition: item.position || "center center",
    backgroundRepeat: "no-repeat",
  };
}

export default function HomePage({ firstName, initialHomepageMedia = {} }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [email, setEmail] = useState("");
  const [newsletterMessage, setNewsletterMessage] = useState("");
  const [products, setProducts] = useState([]);
  const [featuredSelectionConfigured, setFeaturedSelectionConfigured] = useState(false);
  const [productsLoading, setProductsLoading] = useState(true);
  const [productsError, setProductsError] = useState("");
  const [homepageMedia] = useState(initialHomepageMedia);

  const closeMenu = () => setMenuOpen(false);

  useEffect(() => {
    const controller = new AbortController();
    async function loadStoreProducts() {
      setProductsLoading(true);
      setProductsError("");
      try {
        const response = await fetch("/api/products", { cache: "no-store", signal: controller.signal });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Products could not be loaded.");
        setProducts(Array.isArray(data.products) ? data.products : []);
        setFeaturedSelectionConfigured(data.featuredSelectionConfigured === true);
      } catch (error) {
        if (error.name !== "AbortError") setProductsError("We could not load products right now. Please visit the shop to try again.");
      } finally {
        if (!controller.signal.aborted) setProductsLoading(false);
      }
    }
    loadStoreProducts();
    return () => controller.abort();
  }, []);


  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        closeMenu();
        setSearchOpen(false);
      }
    };
    if (menuOpen) document.body.style.overflow = "hidden";
    else document.body.style.overflow = "";
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [menuOpen]);

  const homepageProducts = featuredSelectionConfigured ? products.filter((product) => product.featured).sort((a, b) => a.featuredOrder - b.featuredOrder).slice(0, 6) : products.slice(0, 6);
  const linkedHomepageProduct = (key) => products.find((product) => product.id === homepageMedia[key]?.productId);
  const homepageSlotHref = (key, fallback) => {
    const linkedProduct = linkedHomepageProduct(key);
    return linkedProduct?.slug ? `/shop/${linkedProduct.slug}` : fallback;
  };

  const searchResults = searchQuery.trim()
    ? products.filter((product) => [product.name, product.category, product.audience, product.tone].some((value) => value.toLowerCase().includes(searchQuery.trim().toLowerCase())))
    : products;

  function requestUpdates(event) {
    event.preventDefault();
    const subject = encodeURIComponent("CroppTech Commerce Store updates");
    const body = encodeURIComponent("Please add this email address to the store updates list when subscriptions are available:\\n\\n" + email);
    window.location.href = "mailto:Cropptechcommercestores@gmail.com?subject=" + subject + "&body=" + body;
    setNewsletterMessage("Your email app should open with your request. Send the email to complete it.");
  }

  return (
    <main>
      <div className="announcement">
        <span>DISCOVER THE LATEST FASHION</span>
        <span className="announcement-divider">/</span>
        <span>EXPLORE THE COLLECTION</span>
        <ArrowUpRight size={13} strokeWidth={1.8} />
      </div>

      <header className="site-header">
        {!menuOpen && (
          <button
            className="icon-button mobile-menu-button"
            aria-label="Open menu"
            aria-expanded={menuOpen}
            aria-controls="mobile-navigation"
            onClick={() => setMenuOpen(true)}
          >
            <Menu size={22} />
          </button>
        )}

        <Link href="/" className="brand-lockup brand-wordmark" aria-label="CROPPTECH COMMERCE home">
          <Image src="/brand/cropplogotextcommerce-transparent.png" alt="CroppTech Commerce" width={170} height={49} priority className="brand-text-logo" />
        </Link>

        <div className="mobile-menu-backdrop" aria-hidden="true" onClick={closeMenu} style={{display:menuOpen ? "block" : "none"}} />
        <nav id="mobile-navigation" className={menuOpen ? "main-nav nav-open" : "main-nav"} aria-label="Main navigation">
          <div className="mobile-menu-heading"><span>EXPLORE CROPPTECH</span><button type="button" className="mobile-menu-close" onClick={closeMenu} aria-label="Close menu"><X size={21} /></button></div>
          <Link href="/shop?collection=men" onClick={closeMenu}>MEN<span className="mobile-nav-arrow"><ArrowUpRight size={15} strokeWidth={1.8} /></span></Link>
          <Link href="/shop?collection=women" onClick={closeMenu}>WOMEN<span className="mobile-nav-arrow"><ArrowUpRight size={15} strokeWidth={1.8} /></span></Link>
          <Link href="/shop?collection=unisex" onClick={closeMenu}>UNISEX<span className="mobile-nav-arrow"><ArrowUpRight size={15} strokeWidth={1.8} /></span></Link>
          <Link href="/shop?collection=linen" onClick={closeMenu}>LINEN WEAR<span className="mobile-nav-arrow"><ArrowUpRight size={15} strokeWidth={1.8} /></span></Link>
          <div className="mobile-menu-divider" />
          <Link href="/about" onClick={closeMenu}>OUR STORY<span className="mobile-nav-arrow"><ArrowUpRight size={15} strokeWidth={1.8} /></span></Link>
          <Link href="/contact" onClick={closeMenu}>CONTACT<span className="mobile-nav-arrow"><ArrowUpRight size={15} strokeWidth={1.8} /></span></Link>
          <Link href="/account" className="mobile-only-account-link" onClick={closeMenu}>MY ACCOUNT<span className="mobile-nav-arrow"><ArrowUpRight size={15} strokeWidth={1.8} /></span></Link>
          <div className="mobile-menu-footer"><span>BUSINESS MOVES WITH COMMERCE.</span><Link href="https://www.tiktok.com/@cropp.tech.commercestore?is_from_webapp=1&sender_device=pc" target="_blank" rel="noopener noreferrer" onClick={closeMenu}>FOLLOW ON TIKTOK</Link></div>
        </nav>

        <div className="header-actions">
          <Link href="/support" className="icon-button support-header-link" aria-label="Customer support" title="Customer support">
            <Headset size={19} strokeWidth={1.7} />
          </Link>
          <button type="button" className="icon-button search-trigger" aria-label="Search fashion products" aria-expanded={searchOpen} onClick={() => { setSearchOpen((open) => !open); setMenuOpen(false); }}>
            <Search size={19} strokeWidth={1.6} />
          </button>
          <CurrencySelector />
          <AuthAccountControl firstName={firstName} />
          <CartLink className="home-cart-link" />
        </div>
      </header>

      {searchOpen && (
        <section className="home-search-panel" aria-label="Product search">
          <div className="home-search-inner">
            <div className="home-search-input-wrap">
              <Search size={19} strokeWidth={1.7} />
              <input autoFocus type="search" value={searchQuery} onChange={(event) => setSearchQuery(event.target.value)} placeholder="Search fashion, categories or colours..." aria-label="Search products" />
              {searchQuery && <button type="button" className="home-search-clear" onClick={() => setSearchQuery("")}>CLEAR</button>}
              <button type="button" className="home-search-close" onClick={() => setSearchOpen(false)} aria-label="Close search"><X size={20} /></button>
            </div>
            <div className="home-search-results" aria-live="polite">
              <div className="home-search-results-heading"><span>{searchQuery.trim() ? "SEARCH RESULTS" : "POPULAR IN THE COLLECTION"}</span><span>{searchResults.length} {searchResults.length === 1 ? "ITEM" : "ITEMS"}</span></div>
              {searchResults.length ? searchResults.map((product) => (
                <Link className="home-search-result" href={"/shop/" + product.slug} key={product.id}>
                  <Image src={product.image} alt="" width={48} height={58} />
                  <span className="home-search-result-copy"><strong>{product.name}</strong><small>{product.audience} / {product.category} · {product.tone}</small></span>
                  <span className="home-search-result-price">{product.price == null ? "Price to be confirmed" : "₦" + product.price.toLocaleString("en-NG")}</span>
                  <ArrowUpRight size={16} />
                </Link>
              )) : <p className="home-search-empty">No products match “{searchQuery}”. Try a different style, category or colour.</p>}
            </div>
          </div>
        </section>
      )}

      <HeroCarousel homepageMedia={homepageMedia} products={products} />

      <section className="intro-strip" id="story">
        <p>BUSINESS MOVES WITH COMMERCE.</p>
        <span>Discover your style. Make it your own.</span>
      </section>

      <nav className="mobile-home-shortcuts" aria-label="Shop shortcuts">
        <Link href="/shop">Shop all</Link>
        <Link href="/shop?collection=men">Men</Link>
        <Link href="/shop?collection=women">Women</Link>
        <Link href="/shop?collection=unisex">Unisex</Link>
        <Link href="/shop?collection=linen&category=Sets">Linen sets</Link>
      </nav>

      <section className="collection-section section-pad">
        <div className="section-heading">
          <div>
            <p className="eyebrow">THE CROPPTECH COLLECTION</p>
            <h2>Fashion, made to reflect you.<br /><em>Find your own expression.</em></h2>
          </div>
          <p className="section-aside">
            Explore bespoke fashion across Men, Women and Unisex. Choose your details, share your measurements and make each design your own.
          </p>
        </div>

        <div className="collection-grid">
          {collections.map((item, index) => (
            <Link className="collection-card" href={homepageSlotHref(["collection_men", "collection_women", "collection_unisex"][index], item.href)} key={item.title}>
              <div className="collection-image">
                {homepageMedia[["collection_men", "collection_women", "collection_unisex"][index]]?.url && (
                  <Image
                    src={homepageMedia[["collection_men", "collection_women", "collection_unisex"][index]].url}
                    alt={homepageMedia[["collection_men", "collection_women", "collection_unisex"][index]].altText || item.title}
                    fill
                    sizes="(max-width: 640px) 100vw, (max-width: 900px) 50vw, 33vw"
                    style={{
                      objectFit: homepageMedia[["collection_men", "collection_women", "collection_unisex"][index]].fitMode === "contain" ? "contain" : "cover",
                      objectPosition: homepageMedia[["collection_men", "collection_women", "collection_unisex"][index]].position || "center center",
                    }}
                    unoptimized
                  />
                )}
                <span className="round-arrow"><ArrowUpRight size={20} /></span>
              </div>
              <div className="collection-card-copy">
                <div>
                  <h3>{item.title}</h3>
                  <p>{item.description}</p>
                </div>
                <ArrowRight size={19} strokeWidth={1.5} />
              </div>
            </Link>
          ))}
        </div>
      </section>

      <section className="linen-section" id="linen">
        <Link href={homepageSlotHref("linen_feature", "/shop?collection=linen")} className="linen-photo" aria-label="View the featured bespoke linen design" style={homepageBackgroundStyle(homepageMedia.linen_feature)} />
        <div className="linen-copy">
          <p className="eyebrow">BESPOKE LINEN WEAR</p>
          <h2>Exclusively tailored<br /><em>to your style.</em></h2>
          <p>Choose a linen design, personalise its details and make it yours. For selected pieces, add your measurements for a more personal fit.</p>
          <Link href={homepageSlotHref("linen_feature", "/shop?collection=linen")} className="text-link">EXPLORE BESPOKE LINEN <ArrowUpRight size={16} /></Link>
          <span className="linen-caption">TEXTURE · MOVEMENT · SIMPLICITY</span>
        </div>
      </section>

      {(!featuredSelectionConfigured || homepageProducts.length > 0 || productsLoading || productsError) && <section className="home-featured-section section-pad" id="featured">
        <div className="section-heading">
          <div><p className="eyebrow">SHOP THE EDIT</p><h2>Designed for you.<br /><em>Styled by you.</em></h2></div>
          <p className="section-aside">Discover the design. Choose how you want it made.</p>
        </div>
        <div className="home-featured-grid">
          {productsLoading ? <p className="home-products-state">Loading products from the store…</p> : productsError ? <p className="home-products-state" role="status">{productsError}</p> : homepageProducts.length === 0 ? <p className="home-products-state">Our products will appear here as soon as they are published in the store.</p> : homepageProducts.map((product) => {
            const slug = product.slug;
            return <article className="home-featured-card" key={product.id}>
              <ProductImageViewer src={product.image} alt={product.name} className="home-featured-image" sizes="(max-width: 800px) 100vw, 33vw" tag={product.tag} customisableLabel="CUSTOMISE THIS DESIGN" />
              <div className="home-featured-meta">
                <p className="home-product-category">{product.audience} / {product.category}</p>
                <h3><Link href={"/shop/" + slug}>{product.name}</Link></h3>
                <span className="home-product-tone">{product.tone} · Bespoke design</span>
                <div className="home-product-price-row"><span>BESPOKE</span><span className="home-price">PRICE ON REQUEST</span></div>
              </div>
              <Link className="home-card-tailor-link" href={"/shop/" + slug + "/tailor"}>CUSTOMISE THIS DESIGN <ArrowUpRight size={14}/></Link>
            </article>;
          })}
        </div>
        <div className="home-featured-footer"><Link href="/shop" className="text-link">VIEW ALL COLLECTIONS <ArrowUpRight size={16} /></Link></div>
      </section>}

      <section className="linen-moodboard section-pad">
        <div className="moodboard-heading">
          <div><p className="eyebrow">A CLOSER LOOK AT LINEN</p><h2>Natural texture.<br /><em>Effortless presence.</em></h2></div>
          <Link href="/shop?collection=linen" className="text-link">EXPLORE LINEN WEAR <ArrowUpRight size={16} /></Link>
        </div>
        <div className="moodboard-grid">
          <Link href={homepageSlotHref("moodboard_men", "/shop?collection=linen")} className={`moodboard-tile moodboard-tile-tall${homepageMedia.moodboard_men?.url ? " has-image" : ""}`}>{homepageMedia.moodboard_men?.url && <Image src={homepageMedia.moodboard_men.url} alt={homepageMedia.moodboard_men.altText || "Men's beige linen outfit"} fill style={{ objectFit: homepageMedia.moodboard_men?.fitMode === "contain" ? "contain" : "cover", objectPosition: homepageMedia.moodboard_men?.position || "center center" }} sizes="(max-width: 640px) 100vw, 40vw" />}<span>THE MEN&apos;S LINEN EDIT</span></Link>
          <Link href={homepageSlotHref("moodboard_women", "/shop?collection=linen")} className={`moodboard-tile${homepageMedia.moodboard_women?.url ? " has-image" : ""}`}>{homepageMedia.moodboard_women?.url && <Image src={homepageMedia.moodboard_women.url} alt={homepageMedia.moodboard_women.altText || "Woman wearing a relaxed linen outfit"} fill style={{ objectFit: homepageMedia.moodboard_women?.fitMode === "contain" ? "contain" : "cover", objectPosition: homepageMedia.moodboard_women?.position || "center center" }} sizes="(max-width: 640px) 50vw, 30vw" />}<span>SOFT, RELAXED SILHOUETTES</span></Link>
          <Link href={homepageSlotHref("moodboard_details", "/shop?collection=linen")} className={`moodboard-tile${homepageMedia.moodboard_details?.url ? " has-image" : ""}`}>{homepageMedia.moodboard_details?.url && <Image src={homepageMedia.moodboard_details.url} alt={homepageMedia.moodboard_details.altText || "Neutral linen garments on wooden hangers"} fill style={{ objectFit: homepageMedia.moodboard_details?.fitMode === "contain" ? "contain" : "cover", objectPosition: homepageMedia.moodboard_details?.position || "center center" }} sizes="(max-width: 640px) 50vw, 30vw" />}<span>THE DETAILS</span></Link>
          <Link href={homepageSlotHref("moodboard_everyday", "/shop?collection=linen")} className={`moodboard-tile${homepageMedia.moodboard_everyday?.url ? " has-image" : ""}`}>{homepageMedia.moodboard_everyday?.url && <Image src={homepageMedia.moodboard_everyday.url} alt={homepageMedia.moodboard_everyday.altText || "Men's white linen outfit"} fill style={{ objectFit: homepageMedia.moodboard_everyday?.fitMode === "contain" ? "contain" : "cover", objectPosition: homepageMedia.moodboard_everyday?.position || "center center" }} sizes="(max-width: 640px) 50vw, 30vw" />}<span>MADE FOR EVERYDAY</span></Link>
        </div>
        <p className="moodboard-note">Select an outfit to view its design, explore the gallery and customise it to your preferences.</p>
      </section>

      <section className="category-section section-pad" id="categories">
        <div className="section-heading category-heading">
          <div>
            <p className="eyebrow">EXPLORE BY CATEGORY</p>
            <h2>Find your next<br /><em>favourite piece.</em></h2>
          </div>
          <Link href="/shop" className="text-link">SHOP ALL COLLECTIONS <ArrowUpRight size={16} /></Link>
        </div>
        <div className="category-grid">
          {categories.map((category, index) => (
            <Link href={homepageSlotHref(["category_linen_wear", "category_linen_sets", "category_linen_dresses"][index], category.href)} className="category-card" key={category.name}>
              <div className="category-image" style={homepageBackgroundStyle(homepageMedia[["category_linen_wear", "category_linen_sets", "category_linen_dresses"][index]])}>
              </div>
              <div className="category-meta">
                <div><h3>{category.name}</h3><p>{category.detail}</p></div>
                <ArrowUpRight size={18} />
              </div>
            </Link>
          ))}
        </div>
      </section>

      


      <section className="brand-note">
        <p className="eyebrow">THE CROPPTECH POINT OF VIEW</p>
        <h2>Less noise.<br /><em>More feeling.</em></h2>
        <p>We bring distinctive fashion and personal design choices together, so your style stays yours.</p>
        <Link href="#story" className="light-button">GET TO KNOW US <ArrowUpRight size={16} /></Link>
      </section>

      <section className="newsletter section-pad">
        <div>
          <p className="eyebrow">A NOTE FROM US</p>
          <h2>Stay in the<br /><em>know.</em></h2>
        </div>
        <form className="newsletter-form" onSubmit={requestUpdates}>
          <label htmlFor="newsletter-email">Be first to hear about new collections, fresh designs and ways to make your style personal. Leave your email to get in touch.</label>
          <div className="email-field">
            <input
              id="newsletter-email"
              type="email"
              placeholder="Your email address"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />
            <button type="submit" aria-label="Subscribe"><ArrowRight size={20} /></button>
          </div>
          <small>No automatic subscription yet. Your email app will open so you can send the request.</small>\n          {newsletterMessage && <small role="status">{newsletterMessage}</small>}
        </form>
      </section>

      <footer className="site-footer">
        <div className="footer-top">
          <Link href="/" className="brand-lockup footer-brand-wordmark" aria-label="CROPPTECH COMMERCE home">
            <Image src="/brand/cropplogotextcommerce-transparent.png" alt="CroppTech Commerce" width={170} height={49} className="brand-text-logo" />
          </Link>
          <p>BUSINESS MOVES WITH COMMERCE.</p>
          <div className="social-links">
            <Link href="https://www.tiktok.com/@cropp.tech.commercestore?is_from_webapp=1&sender_device=pc" target="_blank" rel="noopener noreferrer" aria-label="TikTok"><Music2 size={18} /></Link>
          </div>
        </div>
        <div className="footer-bottom">
          <span>© {new Date().getFullYear()} CROPPTECH COMMERCE STORE. ALL RIGHTS RESERVED.</span>
          <div><Link href="/about">ABOUT</Link><Link href="/contact">CONTACT</Link><Link href="/delivery-returns">DELIVERY & RETURNS</Link><Link href="/privacy">PRIVACY</Link><Link href="/terms">TERMS</Link></div>
          <span>MADE TO MOVE WITH YOU.</span>
        </div>
      </footer>
    </main>
  );
}
