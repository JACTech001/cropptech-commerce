"use client";

import { startTransition, useCallback, useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Copy, ImagePlus, Plus, Save, Search, Trash2 } from "lucide-react";
import CsvExportButton from "./CsvExportButton";
import CloudinaryMediaLibraryPicker from "./CloudinaryMediaLibraryPicker";
import { BESPOKE_PRODUCT_TYPES, getFixedGarmentPrice } from "../lib/product-pricing";

const blankProduct = () => ({
  id: "",
  name: "",
  slug: "",
  description: "",
  category: "MEN",
  productType: "SHIRTS",
  measurementConfig: { sleeveStyle: "LONG", topSleeveStyle: "LONG", getReadyWithMeDisplayMode: "PRODUCT" },
  status: "DRAFT",
  isFeatured: false,
  supportsReadyMade: false,
  supportsMadeToOrder: false,
  supportsMadeToMeasure: false,
  supportsBespoke: true,
  quoteRequiredForCustomRequest: true,
  productionLeadTimeMinDays: "",
  productionLeadTimeMaxDays: "",
  variants: [],
  customizationOptions: [],
  images: [],
});

const blankVariant = () => ({ id: "", sku: "", size: "", colour: "", price: "", stockQuantity: "0", isActive: true });
const blankCustomizationOption = () => ({ id: "", key: "", label: "", type: "SINGLE_SELECT", choices: "", isRequired: false, isActive: true });

export default function AdminProductsManager() {
  const [products, setProducts] = useState([]);
  const [activeView, setActiveView] = useState("catalogue");
  const [draft, setDraft] = useState(blankProduct);
  const [filter, setFilter] = useState("ALL");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState("");
  const [copiedProductId, setCopiedProductId] = useState("");
  const [error, setError] = useState("");
  const [removedVariantIds, setRemovedVariantIds] = useState([]);
  const [removedImageIds, setRemovedImageIds] = useState([]);

  const loadProducts = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch("/api/admin/products", { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not load products.");
      setProducts(data.products || []);
    } catch (cause) { setError(cause.message); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { startTransition(() => { void loadProducts(); }); }, [loadProducts]);

  const visibleProducts = useMemo(() => products.filter((product) => {
    const availability = product.status;
    const matchesStatus = filter === "ALL" || availability === filter;
    const term = search.trim().toLowerCase();
    const matchesSearch = !term || [product.name, product.slug, product.category].some((value) => String(value || "").toLowerCase().includes(term));
    return matchesStatus && matchesSearch;
  }), [products, filter, search]);

  const exportRows = visibleProducts.flatMap((product) => {
    const availability = product.status;
    const variants = product.variants.length ? product.variants : [null];
    return variants.map((variant) => ({
      product: product.name,
      slug: product.slug,
      category: product.category,
      type: product.productType || "OTHER",
      status: availability,
      featured: product.isFeatured ? "Yes" : "No",
      sku: variant?.sku || "",
      size: variant?.size || "",
      colour: variant?.colour || "",
      priceNgn: getFixedGarmentPrice(product.productType) ?? variant?.price ?? "",
      images: product.images.length,
    }));
  });

  const startNew = () => { setDraft(blankProduct()); setRemovedVariantIds([]); setRemovedImageIds([]); setMessage(""); setError(""); setActiveView("editor"); };
  const editProduct = (product) => {
    setRemovedVariantIds([]); setRemovedImageIds([]);
    setDraft({
      id: product.id,
      name: product.name,
      slug: product.slug,
      description: product.description,
      category: product.category,
      productType: product.productType || "OTHER",
      measurementConfig: product.measurementConfig || { sleeveStyle: "LONG", topSleeveStyle: "LONG", getReadyWithMeDisplayMode: "PRODUCT" },
      status: product.status,
      isFeatured: product.isFeatured,
      supportsReadyMade: product.supportsReadyMade === true,
      supportsMadeToOrder: false,
      supportsMadeToMeasure: false,
      supportsBespoke: product.supportsBespoke !== false,
      quoteRequiredForCustomRequest: product.quoteRequiredForCustomRequest !== false,
      productionLeadTimeMinDays: product.productionLeadTimeMinDays ?? "",
      productionLeadTimeMaxDays: product.productionLeadTimeMaxDays ?? "",
      variants: product.variants.map((variant) => ({ ...variant, price: String(variant.price), stockQuantity: String(variant.stockQuantity), isActive: true })),
      customizationOptions: (product.customizationOptions || []).map(option => ({ ...option, choices: (option.configuration?.choices || []).join(", ") })),
      images: product.images.map((image) => ({ ...image })),
    });
    setMessage(""); setError(""); setActiveView("editor");
  };

  async function copyProductLink(product) {
    try {
      await navigator.clipboard.writeText(new URL("/shop/" + encodeURIComponent(product.slug), window.location.origin).toString());
      setCopiedProductId(product.id);
      window.setTimeout(() => setCopiedProductId((current) => current === product.id ? "" : current), 1800);
    } catch {
      setError("Could not copy the product link. Please copy the product URL from the storefront.");
    }
  }

  const update = (key, value) => setDraft((current) => ({ ...current, [key]: value }));
  const updateVariant = (index, key, value) => setDraft((current) => ({
    ...current,
    variants: current.variants.map((variant, i) => i === index ? { ...variant, [key]: value } : variant),
  }));
  const addVariant = () => update("variants", [...draft.variants, blankVariant()]);
  const updateCustomizationOption = (index, key, value) => update("customizationOptions", draft.customizationOptions.map((option, i) => i === index ? { ...option, [key]: value } : option));
  const addCustomizationOption = () => update("customizationOptions", [...draft.customizationOptions, blankCustomizationOption()]);
  const removeCustomizationOption = index => update("customizationOptions", draft.customizationOptions.filter((_, i) => i !== index));
  const removeVariant = (index) => {
    const variant = draft.variants[index];
    if (variant?.id) setRemovedVariantIds((current) => [...current, variant.id]);
    update("variants", draft.variants.filter((_, i) => i !== index));
  };

  async function uploadImages(event) {
    const files = Array.from(event.target.files || []);
    event.target.value = "";
    if (!files.length) return;
    if (draft.images.length + files.length > 30) { setError("A product can have up to 30 gallery items."); return; }
    setUploading(true); setError(""); setMessage("");
    try {
      const signResponse = await fetch("/api/admin/products/upload-signature", { method: "POST" });
      const signed = await signResponse.json();
      if (!signResponse.ok) throw new Error(signed.error || "Image upload is not available.");
      const uploaded = [];
      for (const file of files) {
        const isImage = file.type.startsWith("image/");
        const isVideo = file.type.startsWith("video/") && /\.(mp4|mov|webm)$/i.test(file.name);
        const maxBytes = isVideo ? 50 * 1024 * 1024 : 10 * 1024 * 1024;
        if ((!isImage && !isVideo) || file.size > maxBytes) {
          throw new Error("Choose JPG, PNG or WebP photos (up to 10 MB), or MP4, MOV or WebM clips (up to 50 MB).");
        }
        const form = new FormData();
        form.append("file", file);
        form.append("api_key", signed.apiKey);
        form.append("timestamp", String(signed.timestamp));
        form.append("folder", signed.folder);
        form.append("allowed_formats", signed.allowed_formats);
        form.append("signature", signed.signature);
        const resourceType = isVideo ? "video" : "image";
        const response = await fetch("https://api.cloudinary.com/v1_1/" + encodeURIComponent(signed.cloudName) + "/" + resourceType + "/upload", { method: "POST", body: form });
        const asset = await response.json();
        if (!response.ok) throw new Error(asset.error?.message || "Cloudinary could not upload an image.");
        uploaded.push({
          cloudinaryPublicId: asset.public_id,
          secureUrl: asset.secure_url,
          altText: draft.name || "CroppTech fashion product",
          width: asset.width,
          height: asset.height,
          format: asset.format,
          resourceType,
        });
      }
      update("images", [...draft.images, ...uploaded]);
      setMessage(uploaded.length + " product media item(s) uploaded. Save the design to attach them to its gallery.");
    } catch (cause) { setError(cause.message); }
    finally { setUploading(false); }
  }

  function addCloudinaryImages(assets) {
    const existingIds = new Set(draft.images.map((image) => image.cloudinaryPublicId));
    const uniqueAssets = assets.filter((image) => !existingIds.has(image.cloudinaryPublicId));
    const availableSlots = Math.max(0, 30 - draft.images.length);
    const selected = uniqueAssets.slice(0, availableSlots);
    if (!selected.length) {
      setError("These media items are already in the gallery, or the 30-item limit has been reached.");
      return;
    }
    update("images", [...draft.images, ...selected]);
    setError("");
    setMessage(selected.length + " image(s) selected from Cloudinary. Save the design to attach them to its gallery.");
    if (selected.length < assets.length) {
      setError("Some images were skipped because they were duplicates or the 30-image gallery limit was reached.");
    }
  }

  async function saveProduct(event) {
    event.preventDefault();
    setSaving(true); setError(""); setMessage("");
    try {
      const payload = {
        ...draft,
        removeVariantIds: removedVariantIds,
        removeImageIds: removedImageIds,
        variants: draft.variants.map((variant) => ({ ...variant, price: variant.price, stockQuantity: Number(variant.stockQuantity) })),
        customizationOptions: draft.customizationOptions.map(option => ({ ...option, key: option.key || option.label.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, ""), configuration: { choices: option.choices.split(",").map(value => value.trim()).filter(Boolean) } })),
      };
      const response = await fetch("/api/admin/products", {
        method: draft.id ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Product could not be saved.");
      setMessage("Product saved. It remains " + data.product.status.toLowerCase() + ".");
      await loadProducts();
      editProduct(data.product);
    } catch (cause) { setError(cause.message); }
    finally { setSaving(false); }
  }

  async function archiveProduct(product) {
    if (!window.confirm("Archive “" + product.name + "”? It will no longer be available for new purchases.")) return;
    const payload = {
      id: product.id, name: product.name, slug: product.slug, description: product.description,
      category: product.category, productType: product.productType || "OTHER", status: "ARCHIVED", isFeatured: false,
      supportsReadyMade: false,
      supportsMadeToOrder: false,
      supportsMadeToMeasure: false,
      supportsBespoke: true,
      quoteRequiredForCustomRequest: product.quoteRequiredForCustomRequest !== false,
      productionLeadTimeMinDays: product.productionLeadTimeMinDays,
      productionLeadTimeMaxDays: product.productionLeadTimeMaxDays,
      variants: product.variants.map((variant) => ({ ...variant, price: String(variant.price), stockQuantity: variant.stockQuantity })),
      customizationOptions: product.customizationOptions || [],
      images: product.images,
    };
    setError(""); setMessage("");
    try {
      const response = await fetch("/api/admin/products", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Product could not be archived.");
      await loadProducts();
      if (draft.id === product.id) setDraft(blankProduct());
      setMessage("Product archived.");
    } catch (cause) { setError(cause.message); }
  }

  return (
    <main className="admin-page admin-catalogue-page">
      <div className="admin-wrap admin-catalogue-wrap">
        <div className="admin-heading">
          <p className="eyebrow">STORE MANAGEMENT / CATALOGUE</p>
          <h1>Product <em>catalogue.</em></h1>
          <p>Manage the designs customers can personalise and have made specifically for them.</p>
          <p>Manage bespoke designs, measurements and production details. Prices are assigned automatically according to the garment type.</p>
        </div>

        <nav className="admin-home-media-tabs admin-workspace-tabs" aria-label="Product management sections">
          <button type="button" className={activeView === "catalogue" ? "is-active" : ""} aria-pressed={activeView === "catalogue"} onClick={() => setActiveView("catalogue")}><Search size={15}/> PRODUCT CATALOGUE</button>
          <button type="button" className={activeView === "editor" ? "is-active" : ""} aria-pressed={activeView === "editor"} onClick={() => setActiveView("editor")}><Plus size={15}/> ADD / EDIT PRODUCT</button>
        </nav>

        {activeView === "catalogue" && <>
        <div className="admin-catalogue-toolbar">
          <label className="admin-catalogue-search"><Search size={16}/><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search products" /></label>
          <select value={filter} onChange={(event) => setFilter(event.target.value)} aria-label="Filter products">
            <option value="ALL">All products</option><option value="DRAFT">Draft</option><option value="ACTIVE">Active</option><option value="ARCHIVED">Archived</option>
          </select>
          <CsvExportButton filename="cropptech-bespoke-catalogue" label="EXPORT CSV" columns={[{ key: "product", label: "Product" }, { key: "slug", label: "Slug" }, { key: "category", label: "Category" }, { key: "type", label: "Product type" }, { key: "status", label: "Status" }, { key: "featured", label: "Featured" }, { key: "sku", label: "SKU" }, { key: "size", label: "Size" }, { key: "colour", label: "Colour" }, { key: "priceNgn", label: "Price (NGN)" }, { key: "images", label: "Image count" }]} rows={exportRows} disabled={loading || !exportRows.length}/>
          <Link href="/admin/products/bulk-import" className="admin-outline-button admin-bulk-import-link"><ImagePlus size={15}/> BULK IMPORT</Link>
        </div>
        <section className="admin-catalogue-list">
            <div className="admin-section-heading"><h2>Catalogue <span>({visibleProducts.length})</span></h2></div>
            {loading ? <p className="admin-muted">Loading catalogue…</p> : visibleProducts.length === 0 ? <p className="admin-muted">No products match this filter.</p> : visibleProducts.map((product) => (
              <article className={"admin-catalogue-item " + (draft.id === product.id ? "selected" : "")} key={product.id}>
                <button type="button" className="admin-catalogue-item-main" onClick={() => editProduct(product)}>
                  <span className="admin-catalogue-thumb">{product.images[0] ? (product.images[0].secureUrl.includes("/video/upload/") ? <video src={product.images[0].secureUrl} muted playsInline preload="metadata"/> : <Image src={product.images[0].secureUrl} alt="" fill sizes="64px" />) : <ImagePlus size={20}/>}</span>
                  <span className="admin-catalogue-item-copy"><strong>{product.name}</strong><small>{product.category} · {product.variants.length} design option(s)</small><small>{product.images.length} media item(s) · {product.status}</small></span>
                </button>
                <div className="admin-catalogue-item-actions">{product.status === "ACTIVE" && !(product.supportsReadyMade && product.measurementConfig?.getReadyWithMeDisplayMode === "VIDEO_ONLY") && <button type="button" className="admin-catalogue-share" onClick={() => copyProductLink(product)} aria-label={"Copy share link for " + product.name}><Copy size={13}/>{copiedProductId === product.id ? "COPIED" : "COPY LINK"}</button>}<button type="button" className="admin-catalogue-edit" onClick={() => editProduct(product)}>EDIT</button></div>
              </article>
            ))}
        </section>
        </>}

        {activeView === "editor" && <form className="admin-product-editor" onSubmit={saveProduct}>
            <div className="admin-section-heading"><div><p className="eyebrow">{draft.id ? "EDIT PRODUCT" : "NEW PRODUCT"}</p><h2>{draft.name || "Product details"}</h2></div><span className={"admin-status-pill " + draft.status.toLowerCase()}>{draft.status}</span></div>
            <div className="admin-product-fields">
              <label>Product name<input required maxLength={160} value={draft.name} onChange={(event) => update("name", event.target.value)} placeholder="e.g. Relaxed linen shirt or woven tote bag"/></label>
              <label>URL slug<input value={draft.slug} onChange={(event) => update("slug", event.target.value)} placeholder="Generated from product name if blank"/></label>
              <label>Collection<select value={draft.category} onChange={(event) => update("category", event.target.value)}><option value="MEN">Men</option><option value="WOMEN">Women</option><option value="UNISEX">Unisex</option></select></label>
              <label>Product type<select value={draft.productType} onChange={(event) => update("productType", event.target.value)}>{BESPOKE_PRODUCT_TYPES.map((type) => <option key={type} value={type}>{type === "SHIRTS" ? "Shirts / Tops" : type === "SETS" ? "Full set (Top + Bottom)" : type.charAt(0) + type.slice(1).toLowerCase()}</option>)}</select></label>
              <label>Publication status<select value={draft.status} onChange={(event) => update("status", event.target.value)}><option value="DRAFT">Draft — not for sale</option><option value="ACTIVE">Active — publish</option><option value="ARCHIVED">Archived</option></select></label>
              <label className="admin-product-description">Description<textarea required rows={4} maxLength={5000} value={draft.description} onChange={(event) => update("description", event.target.value)} placeholder="Describe the product, materials, finish, fit or other relevant details."/></label>
              <section className="admin-product-mode-panel" aria-labelledby="admin-product-mode-title">
                <div className="admin-product-mode-heading"><div><p className="eyebrow">SALES CHANNEL</p><h3 id="admin-product-mode-title">Shopping experience</h3><p>Choose how customers can shop this design.</p></div><span className="admin-product-mode-current">{draft.supportsReadyMade ? "GET READY WITH ME VIDEO" : "BESPOKE"}</span></div>
                <fieldset className="admin-product-mode-options"><legend className="sr-only">Choose shopping experience</legend>
                  <label className={"admin-product-mode-option " + (draft.supportsReadyMade ? "is-selected" : "")}>
                    <input type="radio" name="productMode" checked={draft.supportsReadyMade} onChange={() => { update("supportsReadyMade", true); update("supportsBespoke", false); }}/>
                    <span className="admin-product-mode-option-copy"><strong>Get Ready With Me Video</strong><small>Upload one outfit video for the Get Ready With Me section in Shop.</small></span>
                    <span className="admin-product-mode-indicator" aria-hidden="true"/>
                  </label>
                  <label className={"admin-product-mode-option " + (!draft.supportsReadyMade ? "is-selected" : "")}>
                    <input type="radio" name="productMode" checked={!draft.supportsReadyMade} onChange={() => { update("supportsReadyMade", false); update("supportsBespoke", true); }}/>
                    <span className="admin-product-mode-option-copy"><strong>Bespoke</strong><small>Let customers personalise the design and submit measurements.</small></span>
                    <span className="admin-product-mode-indicator" aria-hidden="true"/>
                  </label>
                </fieldset>
                {draft.supportsReadyMade && <div className="admin-product-fields">
                  <label>How should this video appear in the Shop?<select value={draft.measurementConfig?.getReadyWithMeDisplayMode || "PRODUCT"} onChange={(event) => update("measurementConfig", { ...draft.measurementConfig, getReadyWithMeDisplayMode: event.target.value })}><option value="VIDEO_ONLY">Video only — no price or ordering</option><option value="PRODUCT">Display as a product — show price and ordering</option></select></label>
                  <p className="admin-muted">{draft.measurementConfig?.getReadyWithMeDisplayMode === "VIDEO_ONLY" ? "Customers can watch this video in the Get Ready With Me section. It will not show a price or purchase link." : "Customers can view the video, see the product price and open the product to order."}</p>
                </div>}
              </section>
              <label className={"admin-featured-product-card " + (draft.isFeatured ? "is-featured" : "")}>
                <span className="admin-featured-product-icon" aria-hidden="true"><span>✦</span></span>
                <span className="admin-featured-product-copy"><strong>Feature on storefront</strong><small>Give this design featured placement on the storefront.</small></span>
                <input type="checkbox" checked={draft.isFeatured} onChange={(event) => update("isFeatured", event.target.checked)}/>
                <span className="admin-featured-product-switch" aria-hidden="true"/>
              </label>
            </div>

            <div className="admin-editor-section">
              <div className="admin-editor-section-head"><div><p className="eyebrow">GARMENT & MEASUREMENT CONFIGURATION</p><h3>Measurement profile</h3></div></div>
              <p className="admin-muted">Choose the garment construction here. The customer form automatically requests the right measurements and adapts labels for Men, Women or Unisex. These internal tags are never shown on the storefront.</p>
              <div className="admin-product-fields">
                {(draft.productType === "SHIRTS" || draft.productType === "JACKETS" || draft.productType === "DRESSES") && <label>Sleeve type<select value={draft.measurementConfig?.sleeveStyle || "LONG"} onChange={(event) => update("measurementConfig", { ...draft.measurementConfig, sleeveStyle: event.target.value })}><option value="SHORT">Short sleeve</option><option value="LONG">Long sleeve</option><option value="SLEEVELESS">Sleeveless</option></select></label>}
                {draft.productType === "SETS" && <label>Top sleeve type<select value={draft.measurementConfig?.topSleeveStyle || "LONG"} onChange={(event) => update("measurementConfig", { ...draft.measurementConfig, topSleeveStyle: event.target.value })}><option value="SHORT">Short sleeve</option><option value="LONG">Long sleeve</option><option value="SLEEVELESS">Sleeveless</option></select></label>}
                {!["SHIRTS","JACKETS","DRESSES","SETS"].includes(draft.productType) && <p className="admin-muted">This garment uses its standard measurement profile. No additional construction tag is required.</p>}
              </div>
            </div>

            <div className="admin-editor-section">
              <div className="admin-editor-section-head"><div><p className="eyebrow">BESPOKE PRODUCTION</p><h3>How this design is made</h3></div></div>
              <p className="admin-muted">Every CroppTech design is made around the customer’s preferences and measurements. Set the quotation and production details for this design.</p>
              <div className="admin-product-fields">
                <label className="admin-feature-toggle"><input type="checkbox" checked={draft.quoteRequiredForCustomRequest} onChange={(event) => update("quoteRequiredForCustomRequest", event.target.checked)}/> Confirm a quotation before production</label>
                <label>Minimum production lead time (days)<input type="number" min="0" step="1" value={draft.productionLeadTimeMinDays} onChange={(event) => update("productionLeadTimeMinDays", event.target.value)}/></label>
                <label>Maximum production lead time (days)<input type="number" min="0" step="1" value={draft.productionLeadTimeMaxDays} onChange={(event) => update("productionLeadTimeMaxDays", event.target.value)}/></label>
              </div>
              <p className="admin-muted">Customers will personalise the design and provide their measurements as part of the bespoke request.</p>
            </div>

            <div className="admin-editor-section">
              <div className="admin-editor-section-head"><div><p className="eyebrow">DESIGN PERSONALISATION</p><h3>Customise this design</h3></div><button type="button" className="admin-outline-button" onClick={addCustomizationOption}><Plus size={14}/> ADD DESIGN OPTION</button></div>
              <p className="admin-muted">Add the choices customers can select for this design, such as fabric, colour, fit, length, sleeve style or finishing details. Each design has its own personalisation options.</p>
              {!draft.customizationOptions.length && <p className="admin-muted">No additional design options yet. Customers can still describe their preferences in their bespoke request.</p>}
              {draft.customizationOptions.map((option, index) => <div className="admin-custom-option-row" key={option.id || "custom-" + index}>
                <label>Option name<input value={option.label} onChange={event => updateCustomizationOption(index, "label", event.target.value)} placeholder="e.g. Fabric choice"/></label>
                <label>Input type<select value={option.type} onChange={event => updateCustomizationOption(index, "type", event.target.value)}><option value="SINGLE_SELECT">Choose one</option><option value="MULTI_SELECT">Choose multiple</option><option value="TEXT">Short answer</option><option value="NUMBER">Number</option></select></label>
                {(option.type === "SINGLE_SELECT" || option.type === "MULTI_SELECT") && <label className="admin-custom-option-choices">Choices (comma separated)<input value={option.choices || ""} onChange={event => updateCustomizationOption(index, "choices", event.target.value)} placeholder="Natural, Black, Olive"/></label>}
                <label className="admin-feature-toggle"><input type="checkbox" checked={option.isRequired} onChange={event => updateCustomizationOption(index, "isRequired", event.target.checked)}/> Required</label>
                <button type="button" className="admin-remove-variant" aria-label="Remove custom option" onClick={() => removeCustomizationOption(index)}><Trash2 size={15}/></button>
              </div>)}
            </div>

            {!(draft.supportsReadyMade && draft.measurementConfig?.getReadyWithMeDisplayMode === "VIDEO_ONLY") && <div className="admin-editor-section">
              <div className="admin-editor-section-head"><div><p className="eyebrow">DESIGN OPTIONS</p><h3>Sizes & colours</h3></div><button type="button" className="admin-outline-button" onClick={addVariant}><Plus size={14}/> ADD OPTION</button></div>
              {draft.variants.length === 0 && <p className="admin-muted">Add the available size and colour combinations for this design. Use “Standard” when a design has no size or colour choices.</p>}
              {draft.variants.map((variant, index) => (
                <div className="admin-variant-row" key={variant.id || "new-" + index}>
                  <label>SKU (optional)<input value={variant.sku} onChange={(event) => updateVariant(index, "sku", event.target.value)} placeholder="Generated automatically if left blank"/></label>
                  <label>Size<input value={variant.size} onChange={(event) => updateVariant(index, "size", event.target.value)} placeholder="M / One size"/></label>
                  <label>Colour<input value={variant.colour} onChange={(event) => updateVariant(index, "colour", event.target.value)} placeholder="Natural / Standard"/></label>
                  {getFixedGarmentPrice(draft.productType) === null && <label>Price (NGN)<input type="number" min="1" step="1" required value={variant.price} onChange={(event) => updateVariant(index, "price", event.target.value)} placeholder="e.g. 55000"/></label>}
                  <button type="button" className="admin-remove-variant" aria-label="Remove variant from this edit" onClick={() => removeVariant(index)}><Trash2 size={15}/></button>
                </div>
              ))}
              <p className="admin-muted">Prices: Shirts / Tops ₦40,000 · Shorts ₦40,000 · Trousers ₦40,000 · Full set (Top + Bottom) ₦80,000. These prices are assigned automatically. For other garment types, enter a price for each size and colour option.</p>
            </div>}
            {draft.supportsReadyMade && draft.measurementConfig?.getReadyWithMeDisplayMode === "VIDEO_ONLY" && <div className="admin-editor-section"><p className="admin-muted">Video-only display is enabled. No product price or size/colour options are needed.</p></div>}

            <div className="admin-editor-section">
              <div className="admin-editor-section-head"><div><p className="eyebrow">CLOUDINARY</p><h3>{draft.supportsReadyMade ? "Get Ready With Me Video" : "Design photos"}</h3></div><div className="admin-editor-image-actions"><CloudinaryMediaLibraryPicker onSelect={addCloudinaryImages} onError={setError} disabled={uploading || saving} remaining={30 - draft.images.length}/><label className="admin-outline-button admin-upload-label"><ImagePlus size={14}/> {uploading ? "UPLOADING…" : draft.supportsReadyMade ? "UPLOAD GET READY WITH ME VIDEO / PHOTOS" : "UPLOAD PHOTOS / CLIPS"}<input type="file" accept="image/*,video/mp4,video/quicktime,video/webm" multiple disabled={uploading || saving || draft.images.length >= 30} onChange={uploadImages}/></label></div></div>
              <p className="admin-muted">{draft.supportsReadyMade ? "Upload the Get Ready With Me video for this complete outfit, then add supporting photos if needed. The video is shown in the Get Ready With Me Shop section. Photos: up to 10 MB. Video clips: up to 50 MB. Up to 30 media items per design." : "Choose product photos from Cloudinary, or upload photos and short video clips from your computer. Photos: up to 10 MB. Video clips: up to 50 MB. Add front, back and detail views. The first item is the main storefront preview. You can add up to 30 media items per design."}</p>
              <div className="admin-product-image-grid">
                {draft.images.map((image, index) => <div className="admin-product-image-tile" key={image.cloudinaryPublicId}>
                  {image.resourceType === "video" || /\/video\/upload\//.test(image.secureUrl) ? <video src={image.secureUrl} muted playsInline preload="metadata"/> : <Image src={image.secureUrl} alt={image.altText || "Product gallery image"} fill sizes="120px"/>}
                  <span>{index === 0 ? "MAIN PREVIEW" : (image.resourceType === "video" || /\/video\/upload\//.test(image.secureUrl) ? "VIDEO CLIP " : "PHOTO ") + (index + 1)}</span>
                  <button type="button" aria-label="Remove image from this draft" onClick={() => { if (image.id) setRemovedImageIds((current) => [...current, image.id]); update("images", draft.images.filter((_, i) => i !== index)); }}><Trash2 size={13}/></button>
                </div>)}
                {!draft.images.length && <div className="admin-gallery-empty"><ImagePlus size={22}/><span>No design photos or clips added</span></div>}
              </div>
            </div>

            {error && <p className="admin-form-error" role="alert">{error}</p>}
            {message && <p className="admin-form-success" role="status">{message}</p>}
            <div className="admin-editor-actions"><button type="submit" className="admin-primary-button" disabled={saving || uploading}><Save size={15}/>{saving ? "SAVING…" : "SAVE PRODUCT"}</button>{draft.id && <button type="button" className="admin-outline-button" onClick={() => archiveProduct(products.find((product) => product.id === draft.id))}>ARCHIVE</button>}</div>
        </form>}
      </div>
    </main>
  );
}
