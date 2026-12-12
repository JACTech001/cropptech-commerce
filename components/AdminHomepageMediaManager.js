"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { Check, ImagePlus, LoaderCircle, RotateCcw, Save, Trash2, Upload } from "lucide-react";
import CloudinaryMediaLibraryPicker from "./CloudinaryMediaLibraryPicker";

const SLOTS = [
  { key: "hero_main", title: "Shop page video", location: "Video displayed at the top of the Shop page. This is separate from the homepage editorial showcase.", ratio: "Video · original proportions", frame: "16 / 9", fallback: "No video assigned" },
  { key: "editorial_showcase", title: "Editorial showcase video", location: "Full-width background video behind “Bespoke, shaped around you.” This is separate from the Shop page video and Get Ready With Me videos.", ratio: "Video · original proportions", frame: "16 / 9", fallback: "No editorial video assigned" },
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
  const [media, setMedia] = useState({});
  const [savedMedia, setSavedMedia] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [uploadingKey, setUploadingKey] = useState("");
  const fileRefs = useRef({});
  const shopVideoRef = useRef(null);
  const editorialVideoRef = useRef(null);

  useEffect(() => {
    let active = true;
    fetch("/api/admin/homepage-media", { cache: "no-store" })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Store Front Studio content could not be loaded.");
        if (active) {
          setMedia(data.media || {});
          setSavedMedia(data.media || {});
        }
      })
      .catch((cause) => { if (active) setError(cause.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);


  function assignImage(key, asset) {
    const nextItem = { ...(media[key] || {}), url: asset.secureUrl, publicId: asset.cloudinaryPublicId, altText: asset.altText || "", width: asset.width || 0, height: asset.height || 0, ...(key === "hero_main" ? { desktopUrl: "", desktopPublicId: "", desktopWidth: 0, desktopHeight: 0 } : {}) };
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

  async function uploadShopVideo(file) {
    if (!file) return;
    if (!/^video\/(mp4|quicktime|webm)$/.test(file.type) || file.size > 50 * 1024 * 1024) {
      setError("Choose an MP4, MOV or WebM video up to 50 MB.");
      return;
    }
    setUploadingKey("shop-video"); setError(""); setNotice("");
    try {
      const signatureResponse = await fetch("/api/admin/homepage-media/video-upload-signature", { method: "POST", cache: "no-store" });
      const config = await signatureResponse.json();
      if (!signatureResponse.ok) throw new Error(config.error || "Cloudinary video upload is not available.");
      const form = new FormData();
      form.append("file", file); form.append("api_key", config.apiKey);
      form.append("timestamp", String(config.timestamp)); form.append("folder", config.folder);
      form.append("allowed_formats", config.allowed_formats); form.append("signature", config.signature);
      const uploadResponse = await fetch("https://api.cloudinary.com/v1_1/" + encodeURIComponent(config.cloudName) + "/video/upload", { method: "POST", body: form });
      const asset = await uploadResponse.json();
      if (!uploadResponse.ok || !asset.secure_url || !asset.public_id) throw new Error(asset.error?.message || "Cloudinary could not upload this video.");
      setMedia((current) => ({ ...current, hero_main: { ...(current.hero_main || {}), videoUrl: asset.secure_url, videoPublicId: asset.public_id, videoWidth: asset.width || 0, videoHeight: asset.height || 0 } }));
      setNotice("Shop page video uploaded. Save changes to publish it.");
    } catch (cause) { setError(cause.message || "Shop page video upload failed."); }
    finally { setUploadingKey(""); if (shopVideoRef.current) shopVideoRef.current.value = ""; }
  }

  async function uploadEditorialVideo(file) {
    if (!file) return;
    if (!/^video\/(mp4|quicktime|webm)$/.test(file.type) || file.size > 50 * 1024 * 1024) {
      setError("Choose an MP4, MOV or WebM video up to 50 MB.");
      return;
    }
    setUploadingKey("editorial-video"); setError(""); setNotice("");
    try {
      const signatureResponse = await fetch("/api/admin/homepage-media/editorial-video-upload-signature", { method: "POST", cache: "no-store" });
      const config = await signatureResponse.json();
      if (!signatureResponse.ok) throw new Error(config.error || "Cloudinary video upload is not available.");
      const form = new FormData();
      form.append("file", file); form.append("api_key", config.apiKey);
      form.append("timestamp", String(config.timestamp)); form.append("folder", config.folder);
      form.append("allowed_formats", config.allowed_formats); form.append("signature", config.signature);
      const uploadResponse = await fetch("https://api.cloudinary.com/v1_1/" + encodeURIComponent(config.cloudName) + "/video/upload", { method: "POST", body: form });
      const asset = await uploadResponse.json();
      if (!uploadResponse.ok || !asset.secure_url || !asset.public_id) throw new Error(asset.error?.message || "Cloudinary could not upload this video.");
      setMedia((current) => ({ ...current, editorial_showcase: { ...(current.editorial_showcase || {}), videoUrl: asset.secure_url, videoPublicId: asset.public_id, videoWidth: asset.width || 0, videoHeight: asset.height || 0 } }));
      setNotice("Editorial showcase video uploaded. Save changes to publish it on the homepage and Shop page.");
    } catch (cause) { setError(cause.message || "Editorial showcase video upload failed."); }
    finally { setUploadingKey(""); if (editorialVideoRef.current) editorialVideoRef.current.value = ""; }
  }


  async function saveChanges() {
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/admin/homepage-media", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ media: { ...media, hero_slides: (Array.isArray(media.hero_slides) ? media.hero_slides : []).filter((slide) => slide.url) } }),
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

  const assignedSlotCount = SLOTS.filter((slot) => (slot.key === "hero_main" || slot.key === "editorial_showcase") ? Boolean(media[slot.key]?.videoUrl) : Boolean(media[slot.key]?.url)).length;
  const hasChanges = JSON.stringify(media) !== JSON.stringify(savedMedia);

  if (loading) return <div className="admin-home-media-loading"><LoaderCircle size={18} /> Loading Store Front Studio…</div>;

  return (
    <section className="admin-home-media">
      <div className="admin-home-media-toolbar">
        <div><strong>{assignedSlotCount} of {SLOTS.length} media positions assigned</strong><span>Unassigned positions remain blank until you assign media.</span></div>
        <div className="admin-home-media-actions">
          <button type="button" className="admin-outline-button" onClick={resetChanges} disabled={!hasChanges || saving}><RotateCcw size={14}/> DISCARD</button>
          <button type="button" className="admin-primary-button" onClick={saveChanges} disabled={!hasChanges || saving}>{saving ? <LoaderCircle size={15} className="admin-spin"/> : <Save size={15}/>} SAVE CHANGES</button>
        </div>
      </div>

      {error && <p className="admin-home-media-message is-error" role="alert">{error}</p>}
      {notice && <p className="admin-home-media-message is-success" role="status"><Check size={15}/>{notice}</p>}

      <div className="admin-home-media-grid">
        {SLOTS.map((slot, index) => {
          const item = media[slot.key];
          return (
            <article className="admin-home-media-card" key={slot.key}>
              <div className="admin-home-media-card-heading"><span>{slot.title}</span><small>{slot.ratio}</small></div>
              <div className="admin-home-media-location">{slot.location}</div>
              <div className="admin-home-media-preview">
                {item?.videoUrl && (slot.key === "hero_main" || slot.key === "editorial_showcase") ? <video src={item.videoUrl} muted playsInline controls preload="metadata" style={{ display: "block", width: "100%", height: "auto" }} /> : slot.key !== "hero_main" && item?.url ? <Image src={item.url} alt={item.altText || slot.title} fill sizes="(max-width: 700px) 100vw, 33vw" style={{ objectFit: item.fitMode === "contain" ? "contain" : "cover", objectPosition: item.position || "center center" }} unoptimized /> : <div className="admin-home-media-empty"><ImagePlus size={25}/><span>{slot.key === "hero_main" ? "No Shop page video assigned" : "Not assigned to the homepage yet"}</span><small>{slot.key === "hero_main" ? "Choose or upload a video below." : "Choose an image above to display this position."}</small></div>}
              </div>
              {slot.key === "editorial_showcase" && <div className="admin-home-media-video-controls">
                <div><strong>EDITORIAL SHOWCASE VIDEO</strong><span>Background video behind “Bespoke, shaped around you.” Original proportions are preserved.</span></div>
                <div className="admin-home-media-card-actions">
                  <CloudinaryMediaLibraryPicker remaining={1} resourceType="video" signatureEndpoint="/api/admin/homepage-media/editorial-video-upload-signature" onSelect={(assets) => { const asset = assets[0]; setMedia((current) => ({ ...current, editorial_showcase: { ...(current.editorial_showcase || {}), videoUrl: asset.secureUrl, videoPublicId: asset.cloudinaryPublicId, videoWidth: asset.width || 0, videoHeight: asset.height || 0 } })); setNotice("Editorial showcase video selected. Save changes to publish it."); }} onError={setError}/>
                  <button type="button" className="admin-outline-button" onClick={() => editorialVideoRef.current?.click()} disabled={uploadingKey === "editorial-video"}>{uploadingKey === "editorial-video" ? <LoaderCircle size={14} className="admin-spin"/> : <Upload size={14}/>} UPLOAD VIDEO</button>
                  <input ref={editorialVideoRef} type="file" accept="video/mp4,video/quicktime,video/webm,.mp4,.mov,.webm" hidden onChange={(event) => uploadEditorialVideo(event.target.files?.[0])}/>
                  {item?.videoUrl && <button type="button" className="admin-icon-button" onClick={() => setMedia((current) => ({ ...current, editorial_showcase: { ...(current.editorial_showcase || {}), videoUrl: "", videoPublicId: "", videoWidth: 0, videoHeight: 0 } }))} aria-label="Remove editorial showcase video" title="Remove editorial showcase video"><Trash2 size={15}/></button>}
                </div>
              </div>}
              {slot.key === "hero_main" && <div className="admin-home-media-video-controls">
                <div><strong>SHOP PAGE VIDEO</strong><span>Autoplaying, muted and looping at the top of the Shop page. Original proportions are preserved.</span></div>
                <div className="admin-home-media-card-actions">
                  <CloudinaryMediaLibraryPicker remaining={1} resourceType="video" signatureEndpoint="/api/admin/homepage-media/video-upload-signature" onSelect={(assets) => { const asset = assets[0]; setMedia((current) => ({ ...current, hero_main: { ...(current.hero_main || {}), videoUrl: asset.secureUrl, videoPublicId: asset.cloudinaryPublicId, videoWidth: asset.width || 0, videoHeight: asset.height || 0 } })); setNotice("Shop page video selected. Save changes to publish it."); }} onError={setError}/>
                  <button type="button" className="admin-outline-button" onClick={() => shopVideoRef.current?.click()} disabled={uploadingKey === "shop-video"}>{uploadingKey === "shop-video" ? <LoaderCircle size={14} className="admin-spin"/> : <Upload size={14}/>} UPLOAD VIDEO</button>
                  <input ref={shopVideoRef} type="file" accept="video/mp4,video/quicktime,video/webm,.mp4,.mov,.webm" hidden onChange={(event) => uploadShopVideo(event.target.files?.[0])}/>
                  {item?.videoUrl && <button type="button" className="admin-icon-button" onClick={() => setMedia((current) => ({ ...current, hero_main: { ...(current.hero_main || {}), videoUrl: "", videoPublicId: "", videoWidth: 0, videoHeight: 0 } }))} aria-label="Remove Shop page video" title="Remove Shop page video"><Trash2 size={15}/></button>}
                </div>
              </div>}
              {item?.url && slot.key !== "hero_main" ? <><div className="admin-home-media-current"><Check size={13}/> Custom image selected</div><div className="admin-home-media-display-controls"><label>Image display<select value={item.fitMode || "cover"} onChange={(event) => setMedia((current) => ({ ...current, [slot.key]: { ...current[slot.key], fitMode: event.target.value } }))}><option value="cover">Fill frame · may crop edges</option><option value="contain">Show full image · no cropping</option></select></label><label>Image focus<select value={item.position || "center center"} onChange={(event) => setMedia((current) => ({ ...current, [slot.key]: { ...current[slot.key], position: event.target.value } }))}><option value="center center">Centre</option><option value="center top">Top</option><option value="center bottom">Bottom</option><option value="left center">Left</option><option value="right center">Right</option></select></label></div></> : <div className="admin-home-media-card-meta-placeholder" aria-hidden="true" />}
              {slot.key !== "editorial_showcase" && slot.key !== "hero_main" && <div className="admin-home-media-card-actions">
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
              </div>}
            </article>
          );
        })}
      </div>
      <p className="admin-home-media-footnote">Storefront Studio images are visual showcases only. Prices, product links and checkout remain in the Shop and Product Catalogue. Get Ready With Me videos are managed in their own section.</p>
    </section>
  );
}
