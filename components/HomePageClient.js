"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Menu,
  Search,
  Headset,
  X,
  Music2,
  Copy,
  Volume2,
  VolumeX,
} from "lucide-react";
import ProductImageViewer from "../components/ProductImageViewer";
import { CartLink } from "../components/CartProvider";
import { CurrencySelector, ProductPrice } from "../components/CurrencyProvider";
import AuthAccountControl from "../components/AuthAccountControl";
import HeroCarousel from "../components/HeroCarousel";

const collections = [
  { title: "The Men's Edit", description: "Distinctive styles and considered details.", href: "/shop?collection=men" },
  { title: "The Women's Edit", description: "Expressive designs, made to feel like you.", href: "/shop?collection=women" },
  { title: "The Unisex Edit", description: "Versatile designs, styled your way.", href: "/shop?collection=unisex" },
];

const categories = [
  { name: "Linen Wear", detail: "Linen designs, made personal", href: "/shop?collection=linen" },
  { name: "Linen Sets", detail: "A considered matching look", href: "/shop?collection=linen&category=Full%20set" },
  { name: "Linen Trousers", detail: "Tailored linen trousers, made personal", href: "/shop?collection=linen&category=Trousers" }
];


export default function HomePage({ firstName, initialHomepageMedia = {} }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [email, setEmail] = useState("");
  const [newsletterMessage, setNewsletterMessage] = useState("");
  const [products, setProducts] = useState([]);
  const [getReadyVideos, setGetReadyVideos] = useState([]);
  const [preloadedNextVideoSources, setPreloadedNextVideoSources] = useState({});
  const preloadedVideoUrls = useRef(new Map());
  const [activeVideoIndex, setActiveVideoIndex] = useState(0);
  const [getReadySoundEnabled, setGetReadySoundEnabled] = useState(false);
  const [videoPausedByUser, setVideoPausedByUser] = useState(false);
  const [videoStarted, setVideoStarted] = useState(false);
  const [videoCopyStatus, setVideoCopyStatus] = useState({});
  const [getReadyVideoSources, setGetReadyVideoSources] = useState({});
  const [getReadyVideosPreloaded, setGetReadyVideosPreloaded] = useState(false);
  const [featuredSelectionConfigured, setFeaturedSelectionConfigured] = useState(false);
  const [productsLoading, setProductsLoading] = useState(true);
  const [productsError, setProductsError] = useState("");
  const [homepageMedia] = useState(initialHomepageMedia);
  const getReadyVideoRef = useRef(null);
  const getReadyPositionsRef = useRef({});
  const shouldAutoplayNextRef = useRef(false);

  useEffect(() => {
    let active = true;
    fetch("/api/get-ready-with-me", { cache: "no-store" }).then((response) => response.ok ? response.json() : { videos: [] }).then((data) => {
      if (!active) return;
      const videos = [...(data.videos || [])];
      // Shuffle the video list for each fresh page visit before preloading the full files.
      for (let index = videos.length - 1; index > 0; index -= 1) {
        const randomIndex = Math.floor(Math.random() * (index + 1));
        [videos[index], videos[randomIndex]] = [videos[randomIndex], videos[index]];
      }
      setGetReadyVideos(videos);
      setActiveVideoIndex(0);
      getReadyPositionsRef.current = {};
      shouldAutoplayNextRef.current = false;
    }).catch(() => { if (active) setGetReadyVideos([]); });
    return () => { active = false; };
  }, []);


  useEffect(() => {
    if (!getReadyVideos.length) return;
    let active = true;
    const objectUrls = [];
    setGetReadyVideosPreloaded(false);
    setGetReadyVideoSources({});

    // Download every complete video file as soon as the homepage visit loads.
    // Blob URLs keep the downloaded files available when visitors move between videos.
    Promise.all(getReadyVideos.map(async (video) => {
      const response = await fetch(video.secureUrl, { cache: "force-cache" });
      if (!response.ok) throw new Error("A Get Ready With Me video could not be downloaded.");
      const blob = await response.blob();
      const objectUrl = URL.createObjectURL(blob);
      objectUrls.push(objectUrl);
      return [video.id, objectUrl];
    })).then((entries) => {
      if (active) setGetReadyVideoSources(Object.fromEntries(entries));
    }).catch((error) => {
      console.error("Unable to preload all Get Ready With Me videos:", error);
    }).finally(() => {
      if (active) setGetReadyVideosPreloaded(true);
    });

    return () => {
      active = false;
      objectUrls.forEach((objectUrl) => URL.revokeObjectURL(objectUrl));
    };
  }, [getReadyVideos]);

  useEffect(() => {
    if (getReadyVideos.length < 2) return;
    const nextVideo = getReadyVideos.slice(0, 5)[(activeVideoIndex + 1) % Math.min(getReadyVideos.length, 5)];
    if (!nextVideo?.secureUrl || preloadedVideoUrls.current.has(nextVideo.id)) return;
    const controller = new AbortController();
    fetch(nextVideo.secureUrl, { signal: controller.signal, cache: "force-cache" })
      .then((response) => {
        if (!response.ok) throw new Error("Next video could not be preloaded.");
        return response.blob();
      })
      .then((blob) => {
        if (controller.signal.aborted || preloadedVideoUrls.current.has(nextVideo.id)) return;
        const objectUrl = URL.createObjectURL(blob);
        preloadedVideoUrls.current.set(nextVideo.id, objectUrl);
        setPreloadedNextVideoSources((current) => ({ ...current, [nextVideo.id]: objectUrl }));
      })
      .catch((error) => {
        if (error.name !== "AbortError") console.error("Next GRWM video preload failed:", error);
      });
    return () => controller.abort();
  }, [getReadyVideos, activeVideoIndex]);

  useEffect(() => () => {
    preloadedVideoUrls.current.forEach((url) => URL.revokeObjectURL(url));
    preloadedVideoUrls.current.clear();
  }, []);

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

  const eligibleHomepageProducts = products.filter((product) => !product.isVideoOnly && product.getReadyWithMeDisplayMode !== "VIDEO_ONLY" && !/get ready with me/i.test(product.name));
  const homepageProducts = featuredSelectionConfigured ? eligibleHomepageProducts.filter((product) => product.featured).sort((a, b) => a.featuredOrder - b.featuredOrder).slice(0, 6) : eligibleHomepageProducts.slice(0, 6);
  const homepageSlotHref = (_key, fallback) => fallback;
  const showcaseVideos = getReadyVideos.slice(0, 5);
  const activeShowcaseVideo = showcaseVideos[activeVideoIndex] || showcaseVideos[0];

  const searchResults = searchQuery.trim()
    ? eligibleHomepageProducts.filter((product) => [product.name, product.category, product.audience, product.tone].some((value) => value.toLowerCase().includes(searchQuery.trim().toLowerCase())))
    : eligibleHomepageProducts;

  async function copyVideoLink(video) {
    try {
      await navigator.clipboard.writeText(new URL("/videos/" + encodeURIComponent(video.id), window.location.origin).toString());
      setVideoCopyStatus((current) => ({ ...current, [video.id]: "COPIED" }));
    } catch {
      setVideoCopyStatus((current) => ({ ...current, [video.id]: "FAILED" }));
    }
  }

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
        <span>BESPOKE DESIGN</span>
        <span className="announcement-divider">/</span>
        <span>MADE PERSONAL</span>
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

        <Link href="/" className="brand-lockup brand-wordmark" aria-label="CROPPTECH home">
          <span className="brand-wordmark-text"><span className="brand-wordmark-cropp">CROPP</span><span className="brand-wordmark-tech">TECH</span></span>
        </Link>

        <div className="mobile-menu-backdrop" aria-hidden="true" onClick={closeMenu} style={{display:menuOpen ? "block" : "none"}} />
        <nav id="mobile-navigation" className={menuOpen ? "main-nav nav-open" : "main-nav"} aria-label="Main navigation">
          <div className="mobile-menu-heading"><span>EXPLORE CROPPTECH</span><button type="button" className="mobile-menu-close" onClick={closeMenu} aria-label="Close menu"><X size={21} /></button></div>
          <Link href="/shop" onClick={closeMenu}>SHOP ALL<span className="mobile-nav-arrow"><ArrowUpRight size={15} strokeWidth={1.8} /></span></Link>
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
                  <span className="home-search-result-price">{product.price == null ? "PRICE ON REQUEST" : <ProductPrice amount={product.price} />}</span>
                  <ArrowUpRight size={16} />
                </Link>
              )) : <p className="home-search-empty">No products match “{searchQuery}”. Try a different style, category or colour.</p>}
            </div>
          </div>
        </section>
      )}

      <HeroCarousel homepageMedia={homepageMedia} products={products} />

      <section className="home-price-strip" aria-label="Bespoke collection prices">
        <div className="home-price-strip-inner">
          <div className="home-price-item"><strong>₦45,000</strong><span>SHIRTS</span></div>
          <div className="home-price-item"><strong>₦55,000</strong><span>TROUSERS</span></div>
          <div className="home-price-item"><strong>₦40,000</strong><span>SHORTS</span></div>
          <div className="home-price-item"><strong>₦100,000</strong><span>FULL SET</span></div>
        </div>
      </section>

            {activeShowcaseVideo && getReadyVideosPreloaded && (
        <section className="get-ready-section" aria-labelledby="get-ready-heading">
          <div className="get-ready-heading-row">
            <div><p className="eyebrow">GET READY WITH ME</p><h2 id="get-ready-heading">See the style <em>come together.</em></h2></div>
          </div>
          <div className="get-ready-carousel-window">
            <div className="get-ready-showcase-card">
              <div className="get-ready-video-frame">
                {videoStarted ? (
                  <video ref={getReadyVideoRef} data-get-ready-video src={getReadyVideoSources[activeShowcaseVideo.id] || activeShowcaseVideo.secureUrl} muted={!getReadySoundEnabled} autoPlay loop playsInline controls preload="metadata" aria-label="Get Ready With Me video" onTimeUpdate={(event) => { getReadyPositionsRef.current[activeShowcaseVideo.id] = event.currentTarget.currentTime; }} onLoadedMetadata={(event) => { const video = event.currentTarget; const savedTime = getReadyPositionsRef.current[activeShowcaseVideo.id] || 0; if (savedTime > 0 && savedTime < (video.duration || Infinity)) { try { video.currentTime = savedTime; } catch {} } if (shouldAutoplayNextRef.current) { shouldAutoplayNextRef.current = false; video.play().catch(() => {}); } }} onPause={(event) => { getReadyPositionsRef.current[activeShowcaseVideo.id] = event.currentTarget.currentTime; setVideoPausedByUser(true); }} onPlay={() => setVideoPausedByUser(false)} />
                ) : (
                  <button type="button" className="get-ready-load-video" onClick={() => { setVideoPausedByUser(false); setVideoStarted(true); }} aria-label="Load and play Get Ready With Me video">
                    <span className="get-ready-load-video-icon" aria-hidden="true">▶</span>
                    <span>PLAY VIDEO</span>
                  </button>
                )}
                <button type="button" className="get-ready-sound-toggle" aria-label={getReadySoundEnabled ? "Mute video sound" : "Unmute video sound"} title={getReadySoundEnabled ? "Mute sound" : "Unmute sound"} onClick={() => setGetReadySoundEnabled((enabled) => !enabled)}>{getReadySoundEnabled ? <Volume2 size={18} /> : <VolumeX size={18} />}</button>
                <button type="button" className="media-copy-icon" onClick={() => void copyVideoLink(activeShowcaseVideo)} aria-label={videoCopyStatus[activeShowcaseVideo.id] === "COPIED" ? "Video link copied" : "Copy video link"} title={videoCopyStatus[activeShowcaseVideo.id] || "Copy video link"}><Copy size={17}/></button>
                {showcaseVideos.length > 1 && <div className="get-ready-showcase-controls" aria-label="Get Ready With Me video navigation">
                  <button type="button" onClick={() => { const video = getReadyVideoRef.current; if (video && activeShowcaseVideo) getReadyPositionsRef.current[activeShowcaseVideo.id] = video.currentTime || 0; shouldAutoplayNextRef.current = videoStarted; setActiveVideoIndex((current) => (current - 1 + showcaseVideos.length) % showcaseVideos.length); }} aria-label="Previous video"><ArrowLeft size={22} strokeWidth={1.7} /></button>
                  <button type="button" onClick={() => { const video = getReadyVideoRef.current; if (video && activeShowcaseVideo) getReadyPositionsRef.current[activeShowcaseVideo.id] = video.currentTime || 0; shouldAutoplayNextRef.current = videoStarted; setActiveVideoIndex((current) => (current + 1) % showcaseVideos.length); }} aria-label="Next video"><ArrowRight size={22} strokeWidth={1.7} /></button>
                </div>}
              </div>
            </div>
          </div>
        </section>
      )}





      {(!featuredSelectionConfigured || homepageProducts.length > 0 || productsLoading || productsError) && <section className="home-featured-section section-pad" id="featured">
        <div className="section-heading">
          <div><p className="eyebrow">FEATURED PRODUCTS</p><h2>Explore the <em>featured edit.</em></h2></div>
          <p className="section-aside">A considered selection of bespoke designs, ready to make your own.</p>
        </div>
        <div className="home-featured-grid">
          {productsLoading ? <p className="home-products-state">Loading products from the store…</p> : productsError ? <p className="home-products-state" role="status">{productsError}</p> : homepageProducts.length === 0 ? <p className="home-products-state">Our products will appear here as soon as they are published in the store.</p> : homepageProducts.map((product) => {
            const slug = product.slug;
            return <article className="home-featured-card" key={product.id}>
              <div className="product-card-media">
                <ProductImageViewer src={product.image} alt={product.name} className="home-featured-image" sizes="(max-width: 640px) 50vw, 33vw" productHref={"/shop/" + slug} customizeHref={"/shop/" + slug + "/tailor"} />
                <span className="product-card-badge">BESPOKE</span>
              </div>
              <div className="home-featured-meta">
                <p className="home-product-category">{product.audience} / {product.category}</p>
                <h3><Link href={"/shop/" + slug}>{product.name}</Link></h3>
                <span className="home-product-tone">{product.tone || "Exclusively tailored to your style"}</span>
                <div className="home-product-price">{Number(product.price) > 0 ? <ProductPrice amount={product.price} className="product-card-price-value" /> : <strong>PRICE ON REQUEST</strong>}</div>
              </div>
              <Link className="home-card-tailor-link" href={"/shop/" + slug + "/tailor"}>CUSTOMISE THIS DESIGN <ArrowUpRight size={14}/></Link>
            </article>;
          })}
        </div>
        <div className="home-featured-footer"><Link href="/shop" className="text-link">VIEW ALL COLLECTIONS <ArrowUpRight size={16} /></Link></div>
      </section>}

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
          {collections.map((item, index) => {
            const slotKey = ["collection_men", "collection_women", "collection_unisex"][index];
            const media = homepageMedia[slotKey];
            const designHref = homepageSlotHref(slotKey, item.href);
            return (
              <article className="collection-card" key={item.title}>
                <div className="collection-image collection-image-with-editorial">
                  {media?.url && <ProductImageViewer src={media.url} alt={media.altText || item.title} className="homepage-media-viewer" sizes="(max-width: 640px) 100vw, (max-width: 900px) 50vw, 33vw" imageFit={media.fitMode === "contain" ? "contain" : "cover"} productHref="" />}
                  <Link className="round-arrow" href={designHref} aria-label={`View ${item.title}`}><ArrowUpRight size={20} /></Link>
                </div>
                <Link className="collection-card-copy" href={designHref}>
                  <div><h3>{item.title}</h3><p>{item.description}</p></div>
                  <ArrowRight size={19} strokeWidth={1.5} />
                </Link>
              </article>
            );
          })}
        </div>
      </section>

      <section className="linen-section" id="linen">
        <div className="linen-photo-wrap">
        <ProductImageViewer src={homepageMedia.linen_feature?.url} alt={homepageMedia.linen_feature?.altText || "Featured bespoke linen design"} className="linen-photo" sizes="(max-width: 760px) 100vw, 55vw" imageFit={homepageMedia.linen_feature?.fitMode === "contain" ? "contain" : "cover"} productHref="" />
        </div>
        <div className="linen-copy">
          <p className="eyebrow">BESPOKE LINEN WEAR</p>
          <h2>Exclusively tailored<br /><em>to your style.</em></h2>
          <p>Choose a linen design, personalise its details and make it yours. For selected pieces, add your measurements for a more personal fit.</p>
          <Link href={homepageSlotHref("linen_feature", "/shop?collection=linen")} className="text-link">EXPLORE BESPOKE LINEN <ArrowUpRight size={16} /></Link>
          <span className="linen-caption">TEXTURE · MOVEMENT · SIMPLICITY</span>
        </div>
      </section>



      <section className="linen-moodboard section-pad">
        <div className="moodboard-heading">
          <div><p className="eyebrow">A CLOSER LOOK AT LINEN</p><h2>Natural texture.<br /><em>Effortless presence.</em></h2></div>
          <Link href="/shop?collection=linen" className="text-link">EXPLORE LINEN WEAR <ArrowUpRight size={16} /></Link>
        </div>
        <div className="moodboard-grid">
          {[
            { key: "moodboard_men", label: "THE MEN'S LINEN EDIT", alt: "Men's beige linen outfit", tall: true, sizes: "(max-width: 640px) 100vw, 40vw" },
            { key: "moodboard_women", label: "SOFT, RELAXED SILHOUETTES", alt: "Woman wearing a relaxed linen outfit", sizes: "(max-width: 640px) 50vw, 30vw" },
            { key: "moodboard_details", label: "THE DETAILS", alt: "Neutral linen garments on wooden hangers", sizes: "(max-width: 640px) 50vw, 30vw" },
            { key: "moodboard_everyday", label: "MADE FOR EVERYDAY", alt: "Men's white linen outfit", sizes: "(max-width: 640px) 50vw, 30vw" },
          ].map((tile) => {
            const media = homepageMedia[tile.key];
            const designHref = homepageSlotHref(tile.key, "/shop?collection=linen");
            return <div key={tile.key} className={`moodboard-tile${tile.tall ? " moodboard-tile-tall" : ""}${media?.url ? " has-image" : ""}`}>
              {media?.url && <ProductImageViewer src={media.url} alt={media.altText || tile.alt} className="homepage-media-viewer" sizes={tile.sizes} imageFit={media.fitMode === "contain" ? "contain" : "cover"} productHref="" />}
              <Link href={designHref} className="moodboard-tile-link">{tile.label}</Link>
            </div>;
          })}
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
          {categories.map((category, index) => {
            const slotKey = ["category_linen_wear", "category_linen_sets", "category_linen_dresses"][index];
            const media = homepageMedia[slotKey];
            const designHref = homepageSlotHref(slotKey, category.href);
            return <article className="category-card" key={category.name}>
              <div className="category-image">
                {media?.url && <ProductImageViewer src={media.url} alt={media.altText || category.name} className="homepage-media-viewer" sizes="(max-width: 760px) 80vw, 33vw" imageFit={media.fitMode === "contain" ? "contain" : "cover"} productHref="" />}
              </div>
              <Link href={designHref} className="category-meta">
                <div><h3>{category.name}</h3><p>{category.detail}</p></div>
                <ArrowUpRight size={18} />
              </Link>
            </article>;
          })}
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
          <small role={newsletterMessage ? "status" : undefined}>{newsletterMessage || "No automatic subscription yet. Your email app will open so you can send the request."}</small>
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
