"use client";

import { startTransition, useCallback, useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ImagePlus, Plus, Save, Search, Trash2 } from "lucide-react";
import CsvExportButton from "./CsvExportButton";
import CloudinaryMediaLibraryPicker from "./CloudinaryMediaLibraryPicker";

const blankProduct = () => ({
  id: "",
  name: "",
  slug: "",
  description: "",
  category: "MEN",
  productType: "OTHER",
  status: "DRAFT",
  isFeatured: false,
  supportsReadyMade: true,
  supportsMadeToOrder: false,
  supportsMadeToMeasure: false,
  supportsBespoke: false,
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
    const availability = product.status === "ACTIVE" && product.supportsReadyMade !== false && !product.variants.some((variant) => variant.isActive && variant.stockQuantity > 0)
      ? "OUT_OF_STOCK"
      : product.status;
    const matchesStatus = filter === "ALL" || availability === filter;
    const term = search.trim().toLowerCase();
    const matchesSearch = !term || [product.name, product.slug, product.category].some((value) => String(value || "").toLowerCase().includes(term));
    return matchesStatus && matchesSearch;
  }), [products, filter, search]);

  const exportRows = visibleProducts.flatMap((product) => {
    const availability = product.status === "ACTIVE" && !product.variants.some((variant) => variant.isActive && variant.stockQuantity > 0) ? "OUT_OF_STOCK" : product.status;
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
      priceNgn: variant?.price ?? "",
      stock: variant?.stockQuantity ?? "",
      sellable: variant ? (variant.isActive ? "Yes" : "No") : "N/A",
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
      status: product.status,
      isFeatured: product.isFeatured,
      supportsReadyMade: product.supportsReadyMade !== false,
      supportsMadeToOrder: product.supportsMadeToOrder === true,
      supportsMadeToMeasure: product.supportsMadeToMeasure === true,
      supportsBespoke: product.supportsBespoke === true,
      quoteRequiredForCustomRequest: product.quoteRequiredForCustomRequest !== false,
      productionLeadTimeMinDays: product.productionLeadTimeMinDays ?? "",
      productionLeadTimeMaxDays: product.productionLeadTimeMaxDays ?? "",
      variants: product.variants.map((variant) => ({ ...variant, price: String(variant.price), stockQuantity: String(variant.stockQuantity) })),
      customizationOptions: (product.customizationOptions || []).map(option => ({ ...option, choices: (option.configuration?.choices || []).join(", ") })),
      images: product.images.map((image) => ({ ...image })),
    });
    setMessage(""); setError(""); setActiveView("editor");
  };

  const update = (key, value) => setDraft((current) => ({ ...current, [key]: value }));
  const updateVariant = (index, key, value) => setDraft((current) => ({
    ...current,
    variants: current.variants.map((variant, i) => i === index ? { ...variant, [key]: value } : variant),
  }));
  const addVariant = () => update("variants", [...draft.variants, blankVariant()]);
  const updateCustomizationOption = (index, key, value) => update("customizationOptions", draft.customizationOptions.map((option, i) => i === index ? { ...option, [key]: value } : option));
  const addCustomizationOption = () => update("customizationOptions", [...draft.customizationOptions, blankCustomizationOption()]);
  const removeCustomizationOption = index => update("customizationOptions", draft.customizationOptions.filter((_, i) => i !== index));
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
    if (draft.images.length + files.length > 30) { setError("A product can have up to 30 gallery images."); return; }
    setUploading(true); setError(""); setMessage("");
    try {
      const signResponse = await fetch("/api/admin/products/upload-signature", { method: "POST" });
      const signed = await signResponse.json();
      if (!signResponse.ok) throw new Error(signed.error || "Image upload is not available.");
      const uploaded = [];
      for (const file of files) {
        if (!file.type.startsWith("image/") || file.size > 10 * 1024 * 1024) {
          throw new Error("Choose image files no larger than 10 MB each.");
        }
        const form = new FormData();
        form.append("file", file);
        form.append("api_key", signed.apiKey);
        form.append("timestamp", String(signed.timestamp));
        form.append("folder", signed.folder);
        form.append("allowed_formats", signed.allowed_formats);
        form.append("signature", signed.signature);
        const response = await fetch("https://api.cloudinary.com/v1_1/" + encodeURIComponent(signed.cloudName) + "/image/upload", { method: "POST", body: form });
        const asset = await response.json();
        if (!response.ok) throw new Error(asset.error?.message || "Cloudinary could not upload an image.");
        uploaded.push({
          cloudinaryPublicId: asset.public_id,
          secureUrl: asset.secure_url,
          altText: draft.name || "CroppTech fashion product",
          width: asset.width,
          height: asset.height,
          format: asset.format,
        });
      }
      update("images", [...draft.images, ...uploaded]);
      setMessage(uploaded.length + " image(s) uploaded. Save the product to attach them to its gallery.");
    } catch (cause) { setError(cause.message); }
    finally { setUploading(false); }
  }

  function addCloudinaryImages(assets) {
    const existingIds = new Set(draft.images.map((image) => image.cloudinaryPublicId));
    const uniqueAssets = assets.filter((image) => !existingIds.has(image.cloudinaryPublicId));
    const availableSlots = Math.max(0, 30 - draft.images.length);
    const selected = uniqueAssets.slice(0, availableSlots);
    if (!selected.length) {
      setError("These images are already in the gallery, or the 30-image limit has been reached.");
      return;
    }
    update("images", [...draft.images, ...selected]);
    setError("");
    setMessage(selected.length + " image(s) selected from Cloudinary. Save the product to attach them to its gallery.");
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
      supportsReadyMade: product.supportsReadyMade !== false,
      supportsMadeToOrder: product.supportsMadeToOrder === true,
      supportsMadeToMeasure: product.supportsMadeToMeasure === true,
      supportsBespoke: product.supportsBespoke === true,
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
          <p>Create products, organise variants and stock, and manage the Cloudinary image gallery. Products stay unpublished until you choose to activate them.</p>
        </div>

        <nav className="admin-home-media-tabs admin-workspace-tabs" aria-label="Product management sections">
          <button type="button" className={activeView === "catalogue" ? "is-active" : ""} aria-pressed={activeView === "catalogue"} onClick={() => setActiveView("catalogue")}><Search size={15}/> PRODUCT CATALOGUE</button>
          <button type="button" className={activeView === "editor" ? "is-active" : ""} aria-pressed={activeView === "editor"} onClick={() => setActiveView("editor")}><Plus size={15}/> ADD / EDIT PRODUCT</button>
        </nav>

        {activeView === "catalogue" && <>
        <div className="admin-catalogue-toolbar">
          <label className="admin-catalogue-search"><Search size={16}/><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search products" /></label>
          <select value={filter} onChange={(event) => setFilter(event.target.value)} aria-label="Filter products">
            <option value="ALL">All products</option><option value="DRAFT">Draft</option><option value="ACTIVE">Active</option><option value="OUT_OF_STOCK">Out of stock</option><option value="ARCHIVED">Archived</option>
          </select>
          <CsvExportButton filename="cropptech-products-inventory" label="EXPORT CSV" columns={[{ key: "product", label: "Product" }, { key: "slug", label: "Slug" }, { key: "category", label: "Category" }, { key: "type", label: "Product type" }, { key: "status", label: "Status" }, { key: "featured", label: "Featured" }, { key: "sku", label: "SKU" }, { key: "size", label: "Size" }, { key: "colour", label: "Colour" }, { key: "priceNgn", label: "Price (NGN)" }, { key: "stock", label: "Stock quantity" }, { key: "sellable", label: "Sellable" }, { key: "images", label: "Image count" }]} rows={exportRows} disabled={loading || !exportRows.length}/>
          <Link href="/admin/products/bulk-import" className="admin-outline-button admin-bulk-import-link"><ImagePlus size={15}/> BULK IMPORT</Link>
        </div>
        <section className="admin-catalogue-list">
            <div className="admin-section-heading"><h2>Catalogue <span>({visibleProducts.length})</span></h2></div>
            {loading ? <p className="admin-muted">Loading catalogue…</p> : visibleProducts.length === 0 ? <p className="admin-muted">No products match this filter.</p> : visibleProducts.map((product) => (
              <article className={"admin-catalogue-item " + (draft.id === product.id ? "selected" : "")} key={product.id}>
                <button type="button" className="admin-catalogue-item-main" onClick={() => editProduct(product)}>
                  <span className="admin-catalogue-thumb">{product.images[0] ? <Image src={product.images[0].secureUrl} alt="" fill sizes="64px" /> : <ImagePlus size={20}/>}</span>
                  <span className="admin-catalogue-item-copy"><strong>{product.name}</strong><small>{product.category} · {product.variants.length} variant(s)</small><small>{product.images.length} image(s) · {product.status === "ACTIVE" && !product.variants.some((variant) => variant.isActive && variant.stockQuantity > 0) ? "OUT OF STOCK" : product.status}</small></span>
                </button>
                <button type="button" className="admin-catalogue-edit" onClick={() => editProduct(product)}>EDIT</button>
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
              <label>Product type<select value={draft.productType} onChange={(event) => update("productType", event.target.value)}><option value="SHIRTS">Shirts</option><option value="TROUSERS">Trousers</option><option value="SHORTS">Shorts</option><option value="SETS">Co-ord sets</option><option value="DRESSES">Dresses</option><option value="SKIRTS">Skirts</option><option value="JACKETS">Jackets</option><option value="BAGS">Bags</option><option value="SCARVES">Scarves</option><option value="HATS">Hats</option><option value="BELTS">Belts</option><option value="JEWELLERY">Jewellery</option><option value="ACCESSORIES">Other accessories</option><option value="OTHER">Other fashion</option></select></label>
              <label>Publication status<select value={draft.status} onChange={(event) => update("status", event.target.value)}><option value="DRAFT">Draft — not for sale</option><option value="ACTIVE">Active — publish</option><option value="ARCHIVED">Archived</option></select></label>
              <label className="admin-product-description">Description<textarea required rows={4} maxLength={5000} value={draft.description} onChange={(event) => update("description", event.target.value)} placeholder="Describe the product, materials, finish, fit or other relevant details."/></label>
              <label className="admin-feature-toggle"><input type="checkbox" checked={draft.isFeatured} onChange={(event) => update("isFeatured", event.target.checked)}/> Feature this product on the storefront</label>
            </div>

            <div className="admin-editor-section">
              <div className="admin-editor-section-head"><div><p className="eyebrow">ORDERING & FULFILMENT</p><h3>How customers can order this product</h3></div></div>
              <div className="admin-product-fields">
                <label className="admin-feature-toggle"><input type="checkbox" checked={draft.supportsReadyMade} onChange={(event) => update("supportsReadyMade", event.target.checked)}/> Ready-made / stocked</label>
                <label className="admin-feature-toggle"><input type="checkbox" checked={draft.supportsMadeToOrder} onChange={(event) => update("supportsMadeToOrder", event.target.checked)}/> Made-to-order</label>
                <label className="admin-feature-toggle"><input type="checkbox" checked={draft.supportsMadeToMeasure} onChange={(event) => update("supportsMadeToMeasure", event.target.checked)}/> Made-to-measure (measurements)</label>
                <label className="admin-feature-toggle"><input type="checkbox" checked={draft.supportsBespoke} onChange={(event) => update("supportsBespoke", event.target.checked)}/> Bespoke / custom request</label>
                <label className="admin-feature-toggle"><input type="checkbox" checked={draft.quoteRequiredForCustomRequest} onChange={(event) => update("quoteRequiredForCustomRequest", event.target.checked)}/> Require a quote for custom requests</label>
                <label>Minimum production lead time (days)<input type="number" min="0" step="1" value={draft.productionLeadTimeMinDays} onChange={(event) => update("productionLeadTimeMinDays", event.target.value)}/></label>
                <label>Maximum production lead time (days)<input type="number" min="0" step="1" value={draft.productionLeadTimeMaxDays} onChange={(event) => update("productionLeadTimeMaxDays", event.target.value)}/></label>
              </div>
              <p className="admin-muted">Measurements are only requested for products configured for made-to-measure. Accessories can use product-specific options without body measurements.</p>
            </div>

            <div className="admin-editor-section">
              <div className="admin-editor-section-head"><div><p className="eyebrow">TAILOR-ON-DEMAND OPTIONS</p><h3>Customise this specific design</h3></div><button type="button" className="admin-outline-button" onClick={addCustomizationOption}><Plus size={14}/> ADD CUSTOM OPTION</button></div>
              <p className="admin-muted">Add the choices customers should see when they select “Tailor This Design”. Examples include fabric, colour, fit, length, sleeve style, finish or accessory details. Options are saved against this product only.</p>
              {!draft.customizationOptions.length && <p className="admin-muted">No additional custom options configured. Customers can still describe their preferences in the request form.</p>}
              {draft.customizationOptions.map((option, index) => <div className="admin-custom-option-row" key={option.id || "custom-" + index}>
                <label>Option name<input value={option.label} onChange={event => updateCustomizationOption(index, "label", event.target.value)} placeholder="e.g. Fabric choice"/></label>
                <label>Input type<select value={option.type} onChange={event => updateCustomizationOption(index, "type", event.target.value)}><option value="SINGLE_SELECT">Choose one</option><option value="MULTI_SELECT">Choose multiple</option><option value="TEXT">Short answer</option><option value="NUMBER">Number</option></select></label>
                {(option.type === "SINGLE_SELECT" || option.type === "MULTI_SELECT") && <label className="admin-custom-option-choices">Choices (comma separated)<input value={option.choices || ""} onChange={event => updateCustomizationOption(index, "choices", event.target.value)} placeholder="Natural, Black, Olive"/></label>}
                <label className="admin-feature-toggle"><input type="checkbox" checked={option.isRequired} onChange={event => updateCustomizationOption(index, "isRequired", event.target.checked)}/> Required</label>
                <button type="button" className="admin-remove-variant" aria-label="Remove custom option" onClick={() => removeCustomizationOption(index)}><Trash2 size={15}/></button>
              </div>)}
            </div>

            <div className="admin-editor-section">
              <div className="admin-editor-section-head"><div><p className="eyebrow">PRODUCT OPTIONS</p><h3>Sizes, colours, prices & stock</h3></div><button type="button" className="admin-outline-button" onClick={addVariant}><Plus size={14}/> ADD VARIANT</button></div>
              {draft.variants.length === 0 && <p className="admin-muted">No variants yet. Add each sellable option with its own SKU, price and stock. Use “Standard” for products without size or colour choices.</p>}
              {draft.variants.map((variant, index) => (
                <div className="admin-variant-row" key={variant.id || "new-" + index}>
                  <label>SKU<input required value={variant.sku} onChange={(event) => updateVariant(index, "sku", event.target.value)} placeholder="CT-M-SAND-M"/></label>
                  <label>Size<input value={variant.size} onChange={(event) => updateVariant(index, "size", event.target.value)} placeholder="M / One size"/></label>
                  <label>Colour<input value={variant.colour} onChange={(event) => updateVariant(index, "colour", event.target.value)} placeholder="Natural / Standard"/></label>
                  <label>Price (₦)<input required type="number" min="1" step="0.01" value={variant.price} onChange={(event) => updateVariant(index, "price", event.target.value)} placeholder="40000"/></label>
                  <label>Stock<input required type="number" min="0" step="1" value={variant.stockQuantity} onChange={(event) => updateVariant(index, "stockQuantity", event.target.value)}/></label>
                  <label className="admin-variant-active">Sellable<input type="checkbox" checked={variant.isActive !== false} onChange={(event) => updateVariant(index, "isActive", event.target.checked)}/></label>
                  <button type="button" className="admin-remove-variant" aria-label="Remove variant from this edit" onClick={() => removeVariant(index)}><Trash2 size={15}/></button>
                </div>
              ))}
              <p className="admin-muted">Removing a saved variant from this form does not delete it from order history or the database. Existing variants remain unchanged unless edited.</p>
            </div>

            <div className="admin-editor-section">
              <div className="admin-editor-section-head"><div><p className="eyebrow">CLOUDINARY</p><h3>Product image gallery</h3></div><div className="admin-editor-image-actions"><CloudinaryMediaLibraryPicker onSelect={addCloudinaryImages} onError={setError} disabled={uploading || saving} remaining={30 - draft.images.length}/><label className="admin-outline-button admin-upload-label"><ImagePlus size={14}/> {uploading ? "UPLOADING…" : "UPLOAD FROM COMPUTER"}<input type="file" accept="image/*" multiple disabled={uploading || saving || draft.images.length >= 30} onChange={uploadImages}/></label></div></div>
              <p className="admin-muted">Choose existing images directly from your Cloudinary Media Library or upload new images from your computer (up to 10 MB each). Add different angles of the product. The first image is used as the primary image. You can add up to 30 images per product.</p>
              <div className="admin-product-image-grid">
                {draft.images.map((image, index) => <div className="admin-product-image-tile" key={image.cloudinaryPublicId}>
                  <Image src={image.secureUrl} alt={image.altText || "Product gallery image"} fill sizes="120px"/>
                  <span>{index === 0 ? "PRIMARY" : "GALLERY " + (index + 1)}</span>
                  <button type="button" aria-label="Remove image from this draft" onClick={() => { if (image.id) setRemovedImageIds((current) => [...current, image.id]); update("images", draft.images.filter((_, i) => i !== index)); }}><Trash2 size={13}/></button>
                </div>)}
                {!draft.images.length && <div className="admin-gallery-empty"><ImagePlus size={22}/><span>No product images added</span></div>}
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
