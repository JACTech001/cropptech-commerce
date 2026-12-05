"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { Check, ChevronDown, ChevronUp, Copy, ImagePlus, LoaderCircle, Plus, RotateCcw, Save, Trash2, Upload, WandSparkles } from "lucide-react";
import CloudinaryMediaLibraryPicker from "./CloudinaryMediaLibraryPicker";

const MATCH_STOP_WORDS = new Set(["the", "and", "for", "with", "wear", "wears", "linen", "bespoke", "cropptech", "fashion", "collection", "design", "men", "women", "unisex", "shirt", "shirts", "trouser", "trousers", "set", "sets", "dress", "dresses", "style"]);

function studioMatchTokens(value) {
  return String(value || "").toLowerCase().replace(/\\.[a-z0-9]{2,5}$/i, " ").replace(/[^a-z0-9]+/g, " ").split(/\\s+/).filter((token) => token.length > 2 && !MATCH_STOP_WORDS.has(token));
}

function findStudioProductMatch(item, products) {
  if (!item?.url || !Array.isArray(products) || !products.length) return null;
  const exact = products.find((product) => (product.images || []).some((image) => image.url === item.url));
  if (exact && exact.hasValidActiveVariantPrice && Number(exact.price) > 0) return exact;
  const sourceTokens = new Set(studioMatchTokens([item.altText, item.publicId, item.url].join(" ")));
  if (sourceTokens.size < 2) return null;
  const ranked = products.filter((product) => product.hasValidActiveVariantPrice && Number(product.price) > 0).map((product) => {
    const productTokens = new Set(studioMatchTokens([product.name, product.slug, product.description, ...(product.images || []).map((image) => image.altText)].join(" ")));
    const overlap = [...sourceTokens].filter((token) => productTokens.has(token)).length;
    const score = overlap / Math.max(2, Math.min(sourceTokens.size, productTokens.size));
    return { product, score, overlap };
  }).sort((a, b) => b.score - a.score || b.overlap - a.overlap);
  const best = ranked[0];
  const second = ranked[1];
  return best && best.overlap >= 2 && best.score >= 0.72 && (!second || best.score - second.score >= 0.2) ? best.product : null;
}

const SLOTS = [
  { key: "hero_main", title: "Main homepage hero", location: "The large first image at the very top of the homepage. Adjust its focal point separately for desktop and mobile.", ratio: "Landscape · 16:9", frame: "16 / 9", fallback: "No image assigned" },
  { key: "collection_men", title: "Men's collection card", location: "First image in the fashion collections section.", ratio: "Portrait · 3:4", frame: "3 / 4", fallback: "No image assigned" },
  { key: "collection_women", title: "Women's collection card", location: "Second image in the fashion collections section.", ratio: "Portrait · 3:4", frame: "3 / 4", fallback: "No image assigned" },
  { key: "collection_unisex", title: "Unisex collection card", location: "Third image in the fashion collections section.", ratio: "Portrait · 3:4", frame: "3 / 4", fallback: "No image assigned" },
  { key: "linen_feature", title: "Bespoke linen feature image", location: "Large image beside the Bespoke Linen Wear feature.", ratio: "Landscape · 4:3", frame: "4 / 3", fallback: "No image assigned" },
  { key: "moodboard_men", title: "Moodboard – men's look", location: "First tall image in the “Natural texture” visual grid.", ratio: "Portrait · 4:5", frame: "4 / 5", fallback: "No image assigned" },
  { key: "moodboard_women", title: "Moodboard – women's look", location: "Second image in the “Natural texture” visual grid.", ratio: "Square · 1:1", frame: "1 / 1", fallback: "No image assigned" },
  { key: "moodboard_details", title: "Moodboard – garment details", location: "Third image in the “Natural texture” visual grid.", ratio: "Square · 1:1", frame: "1 / 1", fallback: "No image assigned" },
  { key: "moodboard_everyday", title: "Moodboard – everyday style", location: "Fourth image in the “Natural texture” visual grid.", ratio: "Square · 1:1", frame: "1 / 1", fallback: "No image assigned" },
  { key: "category_linen_wear", title: "Category – Linen Wear", location: "First card under “More ways to wear linen”.", ratio: "Portrait · 3:4", frame: "3 / 4", fallback: "No image assigned" },
  { key: "category_linen_sets", title: "Category – Linen Sets", location: "Second card under “More ways to wear linen”.", ratio: "Portrait · 3:4", frame: "3 / 4", fallback: "No image assigned" },
  { key: "category_linen_dresses", title: "Category – Linen Trousers", location: "Third card under “More ways to wear linen”.", ratio: "Portrait · 3:4", frame: "3 / 4", fallback: "No image assigned" },
];

export default function AdminHomepageMediaManager() {
  const [activeStudioView, setActiveStudioView] = useState("storefront");
  const [media, setMedia] = useState({});
  const [savedMedia, setSavedMedia] = useState({});
  const [catalogueProducts, setCatalogueProducts] = useState([]);
  const validCatalogueProducts = catalogueProducts.filter((product) => product.hasValidActiveVariantPrice && Number(product.price) > 0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [copiedProductKey, setCopiedProductKey] = useState("");
  const [uploadingKey, setUploadingKey] = useState("");
  const [adaptingHero, setAdaptingHero] = useState(false);
  const [adaptingSlideId, setAdaptingSlideId] = useState("");
  const [adaptationMode, setAdaptationMode] = useState("blur");
  const [slideAdaptationModes, setSlideAdaptationModes] = useState({});
  const fileRefs = useRef({});

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch("/api/admin/homepage-media", { cache: "no-store" }),
      fetch("/api/products", { cache: "no-store" }),
    ])
      .then(async ([mediaResponse, productsResponse]) => {
        const [data, catalogue] = await Promise.all([mediaResponse.json(), productsResponse.json()]);
        if (!mediaResponse.ok) throw new Error(data.error || "Store Front Studio content could not be loaded.");
        if (!productsResponse.ok) throw new Error(catalogue.error || "The bespoke catalogue could not be loaded.");
        if (active) {
          const products = Array.isArray(catalogue.products) ? catalogue.products : [];
          const initialMedia = { ...(data.media || {}) };
          for (const slot of SLOTS) {
            const item = initialMedia[slot.key];
            if (slot.key !== "hero_main" && item?.url && !item.productId) {
              const match = findStudioProductMatch(item, products);
              if (match) initialMedia[slot.key] = { ...item, productId: match.id };
            }
          }
          if (Array.isArray(initialMedia.hero_slides)) initialMedia.hero_slides = initialMedia.hero_slides.map((slide) => {
            if (!slide?.url || slide.productId) return slide;
            const match = findStudioProductMatch(slide, products);
            return match ? { ...slide, productId: match.id } : slide;
          });
          setMedia(initialMedia);
          setSavedMedia(data.media || {});
          setCatalogueProducts(products);
        }
      })
      .catch((cause) => { if (active) setError(cause.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  async function copyStudioProductLink(product, key) {
    if (!product?.slug) return;
    try {
      await navigator.clipboard.writeText(new URL("/shop/" + encodeURIComponent(product.slug), window.location.origin).toString());
      setCopiedProductKey(key);
      setNotice("Product link copied.");
      setError("");
    } catch {
      setError("Could not copy this product link. Please try again.");
    }
  }

  function assignImage(key, asset) {
    const nextItem = { ...(media[key] || {}), url: asset.secureUrl, publicId: asset.cloudinaryPublicId, altText: asset.altText || "", width: asset.width || 0, height: asset.height || 0, ...(key === "hero_main" ? { desktopUrl: "", desktopPublicId: "", desktopWidth: 0, desktopHeight: 0 } : {}) };
    if (key !== "hero_main") nextItem.productId = findStudioProductMatch(nextItem, validCatalogueProducts)?.id || "";
    setMedia((current) => ({ ...current, [key]: nextItem }));
    setNotice("");
    setError("");
  }

  async function uploadImage(key, file) {
    if (!file) return;
    if (!file.type.startsWith("image/")) { setError("Choose an image file."); return; }
    setUploadingKey(key);
    setError("");
    setNotice("");
    try {
      const signatureResponse = await fetch("/api/admin/products/upload-signature", { method: "POST", cache: "no-store" });
      const config = await signatureResponse.json();
      if (!signatureResponse.ok) throw new Error(config.error || "Cloudinary upload is not available.");
      const form = new FormData();
      form.append("file", file);
      form.append("api_key", config.apiKey);
      form.append("timestamp", String(config.timestamp));
      form.append("folder", config.folder);
      form.append("allowed_formats", config.allowed_formats);
      form.append("signature", config.signature);
      const uploadResponse = await fetch("https://api.cloudinary.com/v1_1/" + config.cloudName + "/image/upload", { method: "POST", body: form });
      const asset = await uploadResponse.json();
      if (!uploadResponse.ok || !asset.secure_url || !asset.public_id) throw new Error(asset.error?.message || "Cloudinary could not upload this image.");
      assignImage(key, { secureUrl: asset.secure_url, cloudinaryPublicId: asset.public_id, altText: file.name.replace(/\.[^.]+$/, ""), width: asset.width, height: asset.height });
      setNotice("Image uploaded. Save changes to publish it on the homepage.");
    } catch (cause) {
      setError(cause.message || "Image upload failed.");
    } finally {
      setUploadingKey("");
      if (fileRefs.current[key]) fileRefs.current[key].value = "";
    }
  }

  async function createDesktopAdaptation(sourceUrl, mode, filename) {
    const image = await new Promise((resolve, reject) => {
      const element = new window.Image();
      element.crossOrigin = "anonymous";
      element.onload = () => resolve(element);
      element.onerror = () => reject(new Error("The source image could not be loaded for adaptation. Try reselecting it from the Cloudinary library."));
      element.src = sourceUrl;
    });
    const canvas = document.createElement("canvas");
    canvas.width = 1600; canvas.height = 900;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Your browser could not create the image workspace.");
    const coverScale = Math.max(canvas.width / image.width, canvas.height / image.height);
    const coverWidth = image.width * coverScale, coverHeight = image.height * coverScale;
    const coverX = (canvas.width - coverWidth) / 2, coverY = (canvas.height - coverHeight) / 2;
    if (mode === "blur") {
      context.save(); context.filter = "blur(46px) brightness(0.78)";
      context.drawImage(image, coverX - 60, coverY - 60, coverWidth + 120, coverHeight + 120);
      context.restore();
      context.fillStyle = "rgba(20, 17, 15, 0.10)";
      context.fillRect(0, 0, canvas.width, canvas.height);
    } else {
      const gradient = context.createLinearGradient(0, 0, canvas.width, canvas.height);
      if (mode === "warm") { gradient.addColorStop(0, "#d5c2ad"); gradient.addColorStop(1, "#f1e9df"); }
      else if (mode === "dark") { gradient.addColorStop(0, "#34302d"); gradient.addColorStop(1, "#74695e"); }
      else { gradient.addColorStop(0, "#eeeae4"); gradient.addColorStop(1, "#d9d4cc"); }
      context.fillStyle = gradient; context.fillRect(0, 0, canvas.width, canvas.height);
    }
    const containScale = Math.min(1450 / image.width, 860 / image.height);
    const imageWidth = image.width * containScale, imageHeight = image.height * containScale;
    const imageX = (canvas.width - imageWidth) / 2, imageY = (canvas.height - imageHeight) / 2;
    context.save(); context.shadowColor = "rgba(0, 0, 0, 0.18)"; context.shadowBlur = 28; context.shadowOffsetY = 8;
    context.drawImage(image, imageX, imageY, imageWidth, imageHeight); context.restore();
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.92));
    if (!blob) throw new Error("The adapted image could not be exported. Please try again.");
    const signatureResponse = await fetch("/api/admin/products/upload-signature", { method: "POST", cache: "no-store" });
    const config = await signatureResponse.json();
    if (!signatureResponse.ok) throw new Error(config.error || "Cloudinary upload is not available.");
    const form = new FormData();
    form.append("file", blob, filename);
    form.append("api_key", config.apiKey); form.append("timestamp", String(config.timestamp));
    form.append("folder", config.folder); form.append("allowed_formats", config.allowed_formats);
    form.append("signature", config.signature);
    const uploadResponse = await fetch("https://api.cloudinary.com/v1_1/" + config.cloudName + "/image/upload", { method: "POST", body: form });
    const asset = await uploadResponse.json();
    if (!uploadResponse.ok || !asset.secure_url || !asset.public_id) throw new Error(asset.error?.message || "Cloudinary could not upload the adapted desktop image.");
    return { desktopUrl: asset.secure_url, desktopPublicId: asset.public_id, desktopWidth: asset.width || 1600, desktopHeight: asset.height || 900 };
  }

  async function createHeroDesktopAdaptation() {
    const source = media.hero_main;
    if (!source?.url) return;
    setAdaptingHero(true); setError(""); setNotice("");
    try {
      const desktop = await createDesktopAdaptation(source.url, adaptationMode, "cropptech-hero-desktop.jpg");
      setMedia((current) => ({ ...current, hero_main: { ...current.hero_main, ...desktop } }));
      setNotice("Desktop adaptation created and uploaded. Review both previews, then save changes to apply it to the storefront.");
    } catch (cause) { setError(cause.message || "The desktop image could not be adapted."); }
    finally { setAdaptingHero(false); }
  }

  async function createSlideDesktopAdaptation(index, slide) {
    if (!slide?.url || !slide.id) return;
    setAdaptingSlideId(slide.id); setError(""); setNotice("");
    try {
      const mode = slideAdaptationModes[slide.id] || "blur";
      const desktop = await createDesktopAdaptation(slide.url, mode, `cropptech-hero-slide-${index + 2}-desktop.jpg`);
      updateHeroSlide(index, desktop);
      setNotice(`Desktop adaptation for slide ${index + 2} created and uploaded. Review both previews, then save changes.`);
    } catch (cause) { setError(cause.message || "The slide desktop image could not be adapted."); }
    finally { setAdaptingSlideId(""); }
  }

  async function saveChanges() {
    const resolvedMedia = { ...media };
    for (const slot of SLOTS) {
      const item = resolvedMedia[slot.key];
      if (slot.key !== "hero_main" && item?.url && !validCatalogueProducts.some((product) => product.id === item.productId)) {
        const match = findStudioProductMatch(item, validCatalogueProducts);
        if (match) resolvedMedia[slot.key] = { ...item, productId: match.id };
      }
    }
    const resolvedSlides = (Array.isArray(resolvedMedia.hero_slides) ? resolvedMedia.hero_slides : []).map((slide) => {
      if (!slide?.url || validCatalogueProducts.some((product) => product.id === slide.productId)) return slide;
      const match = findStudioProductMatch(slide, validCatalogueProducts);
      return match ? { ...slide, productId: match.id } : slide;
    });
    resolvedMedia.hero_slides = resolvedSlides;
    setMedia(resolvedMedia);
    const missingPriceLinks = [
      ...SLOTS.filter((slot) => slot.key !== "hero_main" && resolvedMedia[slot.key]?.url && !validCatalogueProducts.some((product) => product.id === resolvedMedia[slot.key]?.productId)).map((slot) => slot.title),
      ...resolvedSlides.filter((slide) => slide.url && !validCatalogueProducts.some((product) => product.id === slide.productId)).map((slide, index) => `Additional hero slide ${index + 2}`),
    ];
    if (missingPriceLinks.length) {
      setError(`Link each image to a published design with an active, priced variant before saving: ${missingPriceLinks.join(", ")}. The main hero/banner is excluded.`);
      setNotice("");
      return;
    }
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/admin/homepage-media", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ media: { ...resolvedMedia, hero_slides: resolvedSlides.filter((slide) => slide.url) } }),
      });
      const responseText = await response.text();
      let data = {};
      if (responseText) {
        try { data = JSON.parse(responseText); }
        catch { throw new Error(`The server returned an invalid response while saving Store Front Studio (HTTP ${response.status}). Please try again.`); }
      }
      if (!response.ok) throw new Error(data.error || `Store Front Studio changes could not be saved (HTTP ${response.status}).`);
      if (!responseText) throw new Error(`The server returned an empty response while saving Store Front Studio (HTTP ${response.status}). Please try again.`);
      setMedia(data.media || {});
      setSavedMedia(data.media || {});
      setNotice("Store Front Studio changes saved successfully.");
    } catch (cause) {
      setError(cause.message || "Could not save Store Front Studio changes.");
    } finally {
      setSaving(false);
    }
  }

  function resetChanges() {
    setMedia(savedMedia);
    setError("");
    setNotice("Unsaved changes have been discarded.");
  }

  const heroSlides = Array.isArray(media.hero_slides) ? media.hero_slides : [];

  function updateHeroSlide(index, patch) {
    setMedia((current) => ({
      ...current,
      hero_slides: (Array.isArray(current.hero_slides) ? current.hero_slides : []).map((slide, slideIndex) =>
        slideIndex === index ? { ...slide, ...patch } : slide
      ),
    }));
    setNotice("");
    setError("");
  }

  function addHeroSlide() {
    setMedia((current) => {
      const slides = Array.isArray(current.hero_slides) ? current.hero_slides : [];
      if (slides.length >= 8) return current;
      return { ...current, hero_slides: [...slides, { id: `hero-slide-${Date.now()}`, active: true }] };
    });
    setNotice("");
  }

  function removeHeroSlide(index) {
    setMedia((current) => ({ ...current, hero_slides: (current.hero_slides || []).filter((_, slideIndex) => slideIndex !== index) }));
    setNotice("");
  }

  function moveHeroSlide(index, direction) {
    setMedia((current) => {
      const slides = [...(current.hero_slides || [])];
      const target = index + direction;
      if (target < 0 || target >= slides.length) return current;
      [slides[index], slides[target]] = [slides[target], slides[index]];
      return { ...current, hero_slides: slides };
    });
    setNotice("");
  }

  function selectHeroSlideImage(index, field, asset) {
    if (field === "mobile") {
      const next = { ...heroSlides[index], url: asset.secureUrl, publicId: asset.cloudinaryPublicId, altText: asset.altText || "", width: asset.width || 0, height: asset.height || 0 };
      next.productId = findStudioProductMatch(next, validCatalogueProducts)?.id || "";
      updateHeroSlide(index, { url: next.url, publicId: next.publicId, altText: next.altText, width: next.width, height: next.height, productId: next.productId });
    } else updateHeroSlide(index, { desktopUrl: asset.secureUrl, desktopPublicId: asset.cloudinaryPublicId, desktopWidth: asset.width || 0, desktopHeight: asset.height || 0 });
  }

  const hasIncompleteHeroSlides = heroSlides.some((slide) => !slide.url);
  const assignedSlotCount = SLOTS.filter((slot) => media[slot.key]?.url).length;
  const hasChanges = JSON.stringify(media) !== JSON.stringify(savedMedia);

  if (loading) return <div className="admin-home-media-loading"><LoaderCircle size={18} /> Loading Store Front Studio…</div>;

  return (
    <section className="admin-home-media">
      <div className="admin-home-media-toolbar">
        <div><strong>{assignedSlotCount} of {SLOTS.length} image positions assigned</strong><span>Unassigned positions remain blank until you assign an image.</span></div>
        <div className="admin-home-media-actions">
          <button type="button" className="admin-outline-button" onClick={resetChanges} disabled={!hasChanges || saving}><RotateCcw size={14}/> DISCARD</button>
          <button type="button" className="admin-primary-button" onClick={saveChanges} disabled={!hasChanges || saving || hasIncompleteHeroSlides}>{saving ? <LoaderCircle size={15} className="admin-spin"/> : <Save size={15}/>} SAVE CHANGES</button>
        </div>
      </div>

      {error && <p className="admin-home-media-message is-error" role="alert">{error}</p>}
      {notice && <p className="admin-home-media-message is-success" role="status"><Check size={15}/>{notice}</p>}

      <nav className="admin-home-media-tabs" aria-label="Store Front Studio sections">
        <button type="button" className={activeStudioView === "storefront" ? "is-active" : ""} aria-pressed={activeStudioView === "storefront"} onClick={() => setActiveStudioView("storefront")}>
          <ImagePlus size={15}/> STOREFRONT STUDIO
          <span>Homepage images</span>
        </button>
        <button type="button" className={activeStudioView === "hero" ? "is-active" : ""} aria-pressed={activeStudioView === "hero"} onClick={() => setActiveStudioView("hero")}>
          <WandSparkles size={15}/> HERO SLIDE SETTINGS
          <span>Slider and desktop adaptation</span>
        </button>
      </nav>

      {activeStudioView === "hero" && <>
      <section className="admin-hero-slides">
        <div className="admin-hero-slides-heading">
          <div><strong>Hero image slider</strong><span>The current Main homepage hero remains Slide 1 with all its existing desktop and mobile settings. Add up to 8 more slides below.</span></div>
          <button type="button" className="admin-primary-button" onClick={addHeroSlide} disabled={heroSlides.length >= 8 || saving}><Plus size={15}/> ADD SLIDE</button>
        </div>
        {heroSlides.length === 0 ? <p className="admin-hero-slides-empty">No additional slides yet. Your existing hero will continue to display normally.</p> : (
          <div className="admin-hero-slides-list">
            {heroSlides.map((slide, index) => (
              <article className={`admin-hero-slide-card${slide.active === false ? " is-disabled" : ""}`} key={slide.id || index}>
                <div className="admin-hero-slide-topline">
                  <strong>Additional slide {index + 2}</strong>
                  <div className="admin-hero-slide-tools">
                    <button type="button" className="admin-icon-button" onClick={() => moveHeroSlide(index, -1)} disabled={index === 0} aria-label="Move slide up"><ChevronUp size={16}/></button>
                    <button type="button" className="admin-icon-button" onClick={() => moveHeroSlide(index, 1)} disabled={index === heroSlides.length - 1} aria-label="Move slide down"><ChevronDown size={16}/></button>
                    <button type="button" className="admin-outline-button" onClick={() => updateHeroSlide(index, { active: slide.active === false })}>{slide.active === false ? "ENABLE" : "DISABLE"}</button>
                    <button type="button" className="admin-icon-button" onClick={() => removeHeroSlide(index)} aria-label="Remove slide"><Trash2 size={15}/></button>
                  </div>
                </div>
                <div className="admin-hero-slide-images">
                  <div className="admin-hero-slide-image-field">
                    <span>MOBILE / ORIGINAL IMAGE</span>
                    <div className="admin-hero-slide-preview portrait">
                      {slide.url ? <Image src={slide.url} alt={slide.altText || "Hero slide mobile image"} fill sizes="(max-width: 700px) 45vw, 180px" style={{ objectFit: "cover", objectPosition: "58% center" }} unoptimized/> : <div><ImagePlus size={22}/><small>Select mobile image</small></div>}
                    </div>
                    <CloudinaryMediaLibraryPicker remaining={1} onSelect={(assets) => selectHeroSlideImage(index, "mobile", assets[0])} onError={setError}/>
                  </div>
                  <div className="admin-hero-slide-image-field">
                    <span>DESKTOP IMAGE · OPTIONAL</span>
                    <div className="admin-hero-slide-preview landscape">
                      {slide.desktopUrl ? <Image src={slide.desktopUrl} alt="Hero slide desktop image" fill sizes="(max-width: 700px) 45vw, 280px" style={{ objectFit: "cover", objectPosition: "center center" }} unoptimized/> : slide.url ? <Image src={slide.url} alt="Hero slide desktop fallback" fill sizes="(max-width: 700px) 45vw, 280px" style={{ objectFit: "cover", objectPosition: "center center" }} unoptimized/> : <div><ImagePlus size={22}/><small>Uses mobile image until selected</small></div>}
                    </div>
                    <CloudinaryMediaLibraryPicker remaining={1} onSelect={(assets) => selectHeroSlideImage(index, "desktop", assets[0])} onError={setError}/>
                    {slide.url && <div className="admin-home-ai-tool admin-hero-slide-adaptation">
                      <div className="admin-home-ai-heading"><div><strong>Desktop image adaptation</strong><span>Create a 16:9 desktop version from this slide without changing its original mobile image.</span></div><WandSparkles size={18}/></div>
                      <label className="admin-home-ai-mode">Background treatment
                        <select value={slideAdaptationModes[slide.id] || "blur"} onChange={(event) => setSlideAdaptationModes((current) => ({ ...current, [slide.id]: event.target.value }))} disabled={adaptingSlideId === slide.id}>
                          <option value="blur">Blurred extension of the photo</option><option value="warm">Warm linen gradient</option><option value="light">Soft neutral gradient</option><option value="dark">Deep neutral gradient</option>
                        </select>
                      </label>
                      <button type="button" className="admin-primary-button admin-home-ai-button" onClick={() => createSlideDesktopAdaptation(index, slide)} disabled={adaptingSlideId !== "" || adaptingHero || uploadingKey !== ""}>
                        {adaptingSlideId === slide.id ? <LoaderCircle size={15} className="admin-spin"/> : <WandSparkles size={15}/>}
                        {adaptingSlideId === slide.id ? "CREATING DESKTOP VERSION…" : slide.desktopUrl ? "RECREATE DESKTOP VERSION" : "CREATE DESKTOP VERSION"}
                      </button>
                    </div>}
                    {slide.desktopUrl && <><div className="admin-home-ai-previews">
                      <div><span>DESKTOP · 16:9</span><div className="admin-home-ai-preview landscape"><Image src={slide.desktopUrl} alt={`Adapted desktop preview for slide ${index + 2}`} fill sizes="(max-width: 700px) 100vw, 40vw" style={{ objectFit: "cover", objectPosition: "center center" }} unoptimized /></div></div>
                      <div><span>MOBILE · ORIGINAL</span><div className="admin-home-ai-preview portrait"><Image src={slide.url} alt={`Original mobile preview for slide ${index + 2}`} fill sizes="(max-width: 700px) 100vw, 20vw" style={{ objectFit: "cover", objectPosition: "58% center" }} unoptimized /></div></div>
                    </div><button type="button" className="admin-outline-button" onClick={() => updateHeroSlide(index, { desktopUrl: "", desktopPublicId: "", desktopWidth: 0, desktopHeight: 0 })}>USE MOBILE IMAGE INSTEAD</button></>}
                  </div>
                </div>
                <label className="admin-home-media-product-link">Link this hero outfit to a published design (required)
                  <select required={Boolean(slide.url)} value={slide.productId || ""} onChange={(event) => { updateHeroSlide(index, { productId: event.target.value || "" }); setCopiedProductKey(""); }}>
                    <option value="">Select a published design with a valid price</option>
                    {validCatalogueProducts.map((product) => <option key={product.id} value={product.id}>{product.name} · {product.category} · ₦{Number(product.price || 0).toLocaleString("en-NG")}</option>)}
                  </select>
                  {slide.productId && (() => { const linkedProduct = validCatalogueProducts.find((product) => product.id === slide.productId); return linkedProduct ? <button type="button" className="admin-home-media-copy-link" onClick={() => copyStudioProductLink(linkedProduct, `slide-${slide.id || index}`)}><Copy size={13}/>{copiedProductKey === `slide-${slide.id || index}` ? "COPIED" : "COPY PRODUCT LINK"}</button> : null; })()}
                </label>
                {!slide.url && <p className="admin-hero-slide-warning">Choose the mobile/original image before saving this slide. The desktop image is optional.</p>}
              </article>
            ))}
          </div>
        )}
      </section>

      </>}

      {activeStudioView === "storefront" && <>
      <div className="admin-home-media-grid">
        {SLOTS.map((slot, index) => {
          const item = media[slot.key];
          return (
            <article className="admin-home-media-card" key={slot.key}>
              <div className="admin-home-media-card-heading"><span>{slot.title}</span><small>{slot.ratio}</small></div>
              <div className="admin-home-media-location">{slot.location}</div>
              <label className="admin-home-media-product-link">{slot.key === "hero_main" ? "Link this hero to a design (optional)" : "Link this image to a design (required for price display)"}
                <select required={slot.key !== "hero_main" && Boolean(item?.url)} value={item?.productId || ""} onChange={(event) => { setMedia((current) => ({ ...current, [slot.key]: { ...current[slot.key], productId: event.target.value || "" } })); setCopiedProductKey(""); }}>
                  <option value="">{slot.key === "hero_main" ? "No linked design — explore collections" : "Select a published design to show its price"}</option>
                  {validCatalogueProducts.map((product) => <option key={product.id} value={product.id}>{product.name} · {product.category} · ₦{Number(product.price || 0).toLocaleString("en-NG")}</option>)}
                </select>
                {item?.productId && (() => { const linkedProduct = validCatalogueProducts.find((product) => product.id === item.productId); return linkedProduct ? <button type="button" className="admin-home-media-copy-link" onClick={() => copyStudioProductLink(linkedProduct, slot.key)}><Copy size={13}/>{copiedProductKey === slot.key ? "COPIED" : "COPY PRODUCT LINK"}</button> : null; })()}
              </label>
              <div className="admin-home-media-preview">
                {item?.url ? <Image src={item.url} alt={item.altText || slot.title} fill sizes="(max-width: 700px) 100vw, 33vw" style={{ objectFit: item.fitMode === "contain" ? "contain" : "cover", objectPosition: item.position || (slot.key === "hero_main" ? (item.positionDesktop || "center center") : "center center") }} unoptimized /> : <div className="admin-home-media-empty"><ImagePlus size={25}/><span>Not assigned to the homepage yet</span><small>Choose an image above to display this position.</small></div>}
              </div>
              {slot.key === "hero_main" && item?.url && <details className="admin-home-media-advanced">
                <summary>Image framing &amp; desktop adaptation</summary>
                
                <div className="admin-home-media-position-controls">
                <label>Desktop image position<select value={item.positionDesktop || "center center"} onChange={(event) => setMedia((current) => ({ ...current, hero_main: { ...current.hero_main, positionDesktop: event.target.value } }))}><option value="left top">Top left</option><option value="center top">Top centre</option><option value="right top">Top right</option><option value="left center">Middle left</option><option value="center center">Centre</option><option value="right center">Middle right</option><option value="left bottom">Bottom left</option><option value="center bottom">Bottom centre</option><option value="right bottom">Bottom right</option></select></label>
                <label>Mobile image position<select value={item.positionMobile || "58% center"} onChange={(event) => setMedia((current) => ({ ...current, hero_main: { ...current.hero_main, positionMobile: event.target.value } }))}><option value="left top">Top left</option><option value="center top">Top centre</option><option value="right top">Top right</option><option value="left center">Middle left</option><option value="center center">Centre</option><option value="right center">Middle right</option><option value="left bottom">Bottom left</option><option value="center bottom">Bottom centre</option><option value="right bottom">Bottom right</option><option value="58% center">Original mobile position</option></select></label>
                <p>These controls move the visible area of the same image. They do not stretch it or add side backgrounds.</p>
                
                
                </div>
                <div className="admin-home-ai-tool">
                <div className="admin-home-ai-heading"><div><strong>Desktop image adaptation</strong><span>Create a landscape version without cropping the original portrait.</span></div><WandSparkles size={18}/></div>
                <label className="admin-home-ai-mode">Background treatment
                <select value={adaptationMode} onChange={(event) => setAdaptationMode(event.target.value)} disabled={adaptingHero}>
                <option value="blur">Blurred extension of the photo</option><option value="warm">Warm linen gradient</option><option value="light">Soft neutral gradient</option><option value="dark">Deep neutral gradient</option>
                </select>
                </label>
                <button type="button" className="admin-primary-button admin-home-ai-button" onClick={createHeroDesktopAdaptation} disabled={adaptingHero || uploadingKey !== ""}>
                {adaptingHero ? <LoaderCircle size={15} className="admin-spin"/> : <WandSparkles size={15}/>}
                {adaptingHero ? "CREATING DESKTOP VERSION…" : item.desktopUrl ? "RECREATE DESKTOP VERSION" : "CREATE DESKTOP VERSION"}
                </button>
                {item.desktopUrl && <div className="admin-home-ai-previews">
                <div><span>DESKTOP · 16:9</span><div className="admin-home-ai-preview landscape"><Image src={item.desktopUrl} alt="Adapted landscape desktop hero preview" fill sizes="(max-width: 700px) 100vw, 40vw" unoptimized /></div></div>
                <div><span>MOBILE · ORIGINAL</span><div className="admin-home-ai-preview portrait"><Image src={item.url} alt="Original portrait mobile hero preview" fill sizes="(max-width: 700px) 100vw, 20vw" unoptimized /></div></div>
                </div>}
                <p className="admin-home-ai-note">Upload a clear, high-resolution image, then create and review its desktop version here; your original image remains available for mobile.</p>
                </div>
                
              </details>}
              {item?.url ? <><div className="admin-home-media-current"><Check size={13}/> Custom image selected</div>{slot.key !== "hero_main" && <div className="admin-home-media-display-controls"><label>Image display<select value={item.fitMode || "cover"} onChange={(event) => setMedia((current) => ({ ...current, [slot.key]: { ...current[slot.key], fitMode: event.target.value } }))}><option value="cover">Fill frame · may crop edges</option><option value="contain">Show full image · no cropping</option></select></label><label>Image focus<select value={item.position || "center center"} onChange={(event) => setMedia((current) => ({ ...current, [slot.key]: { ...current[slot.key], position: event.target.value } }))}><option value="center center">Centre</option><option value="center top">Top</option><option value="center bottom">Bottom</option><option value="left center">Left</option><option value="right center">Right</option></select></label></div>}</> : <div className="admin-home-media-card-meta-placeholder" aria-hidden="true" />}
              <div className="admin-home-media-card-actions">
                <CloudinaryMediaLibraryPicker
                  remaining={1}
                  onSelect={(assets) => assignImage(slot.key, assets[0])}
                  onError={setError}
                />
                <button type="button" className="admin-outline-button" onClick={() => fileRefs.current[slot.key]?.click()} disabled={uploadingKey === slot.key}>
                  {uploadingKey === slot.key ? <LoaderCircle size={14} className="admin-spin"/> : <Upload size={14}/>} UPLOAD
                </button>
                <input ref={(node) => { fileRefs.current[slot.key] = node; }} type="file" accept="image/*" hidden onChange={(event) => uploadImage(slot.key, event.target.files?.[0])}/>
                {item?.url && <button type="button" className="admin-icon-button" onClick={() => setMedia((current) => { const next = { ...current }; delete next[slot.key]; return next; })} aria-label={"Use default image for " + slot.title} title="Use default storefront image"><Trash2 size={15}/></button>}
              </div>
            </article>
          );
        })}
      </div>
      </>}
      <p className="admin-home-media-footnote">Link each outfit image to its published bespoke design. Customers can then open the real product gallery and customise that design. Images remain managed here; product details and videos stay in Product Catalogue.</p>
    </section>
  );
}
