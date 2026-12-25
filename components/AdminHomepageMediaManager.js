"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { Check, ImagePlus, LoaderCircle, RotateCcw, Save, Trash2, Upload } from "lucide-react";
import CloudinaryMediaLibraryPicker from "./CloudinaryMediaLibraryPicker";

const SLOTS = [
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
  const videoRef = useRef(null);
  const heroVideoRef = useRef(null);
  const [videoPlacement, setVideoPlacement] = useState("both");
  const [pendingStorefrontVideo, setPendingStorefrontVideo] = useState(null);

  useEffect(() => {
    let active = true;
    fetch("/api/admin/homepage-media", { cache: "no-store" })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Store Front Studio content could not be loaded.");
        if (active) {
          const loadedMedia = data.media || {};
          setMedia(loadedMedia);
          setSavedMedia(loadedMedia);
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

  function addHeroVideoAssets(assets) {
    const additions = (assets || []).filter((asset) => asset?.secureUrl && asset?.cloudinaryPublicId).map((asset) => ({
      id: `hero-video-${asset.cloudinaryPublicId}`,
      videoUrl: asset.secureUrl,
      videoPublicId: asset.cloudinaryPublicId,
      videoWidth: asset.width || 0,
      videoHeight: asset.height || 0,
      active: true,
    }));
    if (!additions.length) return;
    setMedia((current) => {
      const existing = Array.isArray(current.hero_videos) ? current.hero_videos : [];
      const seen = new Set(existing.map((item) => item.videoPublicId));
      return { ...current, hero_videos: [...existing, ...additions.filter((item) => !seen.has(item.videoPublicId))] };
    });
    setNotice(`${additions.length} hero video(s) added. Save changes to publish the playlist.`);
    setError("");
  }

  async function uploadHeroVideo(file) {
    if (!file) return;
    if (!/^video\/(mp4|quicktime|webm)$/.test(file.type) || file.size > 50 * 1024 * 1024) {
      setError("Choose an MP4, MOV or WebM video up to 50 MB.");
      return;
    }
    setUploadingKey("hero-video");
    setError("");
    setNotice("");
    try {
      const signatureResponse = await fetch("/api/admin/homepage-media/video-upload-signature", { method: "POST", cache: "no-store" });
      const config = await signatureResponse.json();
      if (!signatureResponse.ok) throw new Error(config.error || "Cloudinary video upload is not available.");
      const form = new FormData();
      form.append("file", file);
      form.append("api_key", config.apiKey);
      form.append("timestamp", String(config.timestamp));
      form.append("folder", config.folder);
      form.append("allowed_formats", config.allowed_formats);
      form.append("signature", config.signature);
      const uploadResponse = await fetch("https://api.cloudinary.com/v1_1/" + encodeURIComponent(config.cloudName) + "/video/upload", { method: "POST", body: form });
      const asset = await uploadResponse.json();
      if (!uploadResponse.ok || !asset.secure_url || !asset.public_id) throw new Error(asset.error?.message || "Cloudinary could not upload this video.");
      addHeroVideoAssets([{ secureUrl: asset.secure_url, cloudinaryPublicId: asset.public_id, width: asset.width, height: asset.height }]);
    } catch (cause) {
      setError(cause.message || "Hero video upload failed.");
    } finally {
      setUploadingKey("");
      if (heroVideoRef.current) heroVideoRef.current.value = "";
    }
  }

  function moveHeroVideo(index, direction) {
    setMedia((current) => {
      const videos = [...(current.hero_videos || [])];
      const target = index + direction;
      if (target < 0 || target >= videos.length) return current;
      [videos[index], videos[target]] = [videos[target], videos[index]];
      return { ...current, hero_videos: videos };
    });
  }

  function removeHeroVideo(index) {
    const video = media.hero_videos?.[index];
    if (video?.videoPublicId) void removeStorefrontVideo(video.videoPublicId);
  }

  async function removeStorefrontVideo(videoPublicId) {
    if (!videoPublicId || saving) return;
    if (!window.confirm("Permanently delete this video's database record and remove it from every storefront position? The Cloudinary file will be kept.")) return;
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/admin/get-ready-with-me", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        body: JSON.stringify({ cloudinaryPublicId: videoPublicId }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "The video could not be deleted.");
      const next = data.media || {};
      setMedia(next);
      setSavedMedia(next);
      setNotice("Video database record deleted and all storefront references cleared. The Cloudinary file was kept.");
    } catch (cause) {
      setError(cause.message || "The video could not be deleted.");
    } finally {
      setSaving(false);
    }
  }

  async function assignStorefrontVideo(asset, targetPlacement = videoPlacement) {
    if (targetPlacement === "library") {
      setNotice("Video is available in your Cloudinary library and has not been assigned to the storefront.");
      setError("");
      return false;
    }
    if (!asset?.secureUrl || !asset?.cloudinaryPublicId) {
      setError("Cloudinary did not return a complete video asset. Nothing was assigned.");
      setNotice("");
      return false;
    }

    const video = { videoUrl: asset.secureUrl, videoPublicId: asset.cloudinaryPublicId, videoWidth: asset.width || 0, videoHeight: asset.height || 0 };
    const next = { ...media };
    if (targetPlacement === "shop" || targetPlacement === "both") next.hero_main = { ...(next.hero_main || {}), ...video };
    if (targetPlacement === "editorial" || targetPlacement === "both") next.editorial_showcase = { ...(next.editorial_showcase || {}), ...video };
    const expectedSlots = [
      ...(targetPlacement === "shop" || targetPlacement === "both" ? ["hero_main"] : []),
      ...(targetPlacement === "editorial" || targetPlacement === "both" ? ["editorial_showcase"] : []),
    ];

    setPendingStorefrontVideo({ asset, placement: targetPlacement });
    setSaving(true);
    setError("");
    setNotice("Saving video assignment…");
    try {
      const response = await fetch("/api/admin/homepage-media", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        body: JSON.stringify({ media: { ...next, hero_slides: (Array.isArray(next.hero_slides) ? next.hero_slides : []).filter((slide) => slide.url) } }),
      });
      const responseText = await response.text();
      let data = {};
      if (responseText) {
        try { data = JSON.parse(responseText); }
        catch { throw new Error(`The server returned an invalid response while saving the video (HTTP ${response.status}). The video remains available in Cloudinary; retry the assignment.`); }
      }
      if (!response.ok || !data.media) {
        throw new Error(data.error || `The video assignment was not saved (HTTP ${response.status}). The video remains available in Cloudinary; retry the assignment.`);
      }
      for (const slot of expectedSlots) {
        if (data.media?.[slot]?.videoPublicId !== video.videoPublicId) {
          throw new Error("The server did not confirm the video assignment. The video remains in Cloudinary; retry the assignment.");
        }
      }

      // Read the saved record back before reporting success. This catches stale or
      // incomplete responses instead of telling the admin that an unsaved video is live.
      const verifyResponse = await fetch("/api/admin/homepage-media", { cache: "no-store" });
      const verifyText = await verifyResponse.text();
      let verified = {};
      if (verifyText) {
        try { verified = JSON.parse(verifyText); }
        catch { throw new Error("The save response could not be verified. The video remains in Cloudinary; retry the assignment."); }
      }
      if (!verifyResponse.ok || !verified.media || expectedSlots.some((slot) => verified.media?.[slot]?.videoPublicId !== video.videoPublicId)) {
        throw new Error("The video assignment could not be verified in the saved storefront settings. The video remains in Cloudinary; retry the assignment.");
      }

      setMedia(verified.media);
      setSavedMedia(verified.media);
      setPendingStorefrontVideo(null);
      setNotice("Video saved and verified in the selected storefront position(s).");
      setError("");
      return true;
    } catch (cause) {
      setError(cause.message || "The video assignment could not be saved. The video remains in Cloudinary; retry the assignment.");
      setNotice("");
      return false;
    } finally {
      setSaving(false);
    }
  }

  async function uploadStorefrontVideo(file) {
    if (!file) return;
    if (!/^video\/(mp4|quicktime|webm)$/.test(file.type) || file.size > 50 * 1024 * 1024) {
      setError("Choose an MP4, MOV or WebM video up to 50 MB.");
      return;
    }
    setUploadingKey("storefront-video"); setError(""); setNotice("");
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
      await assignStorefrontVideo({ secureUrl: asset.secure_url, cloudinaryPublicId: asset.public_id, width: asset.width, height: asset.height });
    } catch (cause) { setError(cause.message || "Video upload failed."); }
    finally { setUploadingKey(""); if (videoRef.current) videoRef.current.value = ""; }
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

  const assignedSlotCount = SLOTS.filter((slot) => Boolean(media[slot.key]?.url)).length + (media.hero_main?.videoUrl ? 1 : 0) + (media.editorial_showcase?.videoUrl ? 1 : 0);
  const totalMediaPositions = SLOTS.length + 2;
  const hasChanges = JSON.stringify(media) !== JSON.stringify(savedMedia);

  if (loading) return <div className="admin-home-media-loading"><LoaderCircle size={18} /> Loading Store Front Studio…</div>;

  return (
    <section className="admin-home-media">
      <div className="admin-home-media-toolbar">
        <div><strong>{assignedSlotCount} of {totalMediaPositions} media positions assigned</strong><span>Unassigned positions remain blank until you assign media.</span></div>
        <div className="admin-home-media-actions">
          <button type="button" className="admin-outline-button" onClick={resetChanges} disabled={!hasChanges || saving}><RotateCcw size={14}/> DISCARD</button>
          <button type="button" className="admin-primary-button" onClick={saveChanges} disabled={!hasChanges || saving}>{saving ? <LoaderCircle size={15} className="admin-spin"/> : <Save size={15}/>} SAVE CHANGES</button>
        </div>
      </div>

      {error && <p className="admin-home-media-message is-error" role="alert">{error}</p>}
      {notice && <p className="admin-home-media-message is-success" role="status"><Check size={15}/>{notice}</p>}
      {pendingStorefrontVideo && !saving && error && <div className="admin-home-media-message" role="group" aria-label="Retry video assignment"><span>The uploaded video is safe in Cloudinary. You do not need to upload it again.</span><button type="button" className="admin-outline-button" onClick={() => void assignStorefrontVideo(pendingStorefrontVideo.asset, pendingStorefrontVideo.placement)}>RETRY SAVING VIDEO</button></div>}

      <article className="admin-home-media-card admin-storefront-video-manager">
        <div className="admin-home-media-card-heading"><span>Storefront videos</span><small>Video · original proportions</small></div>
        <div className="admin-home-media-location">Upload once, then choose where the video should appear. Existing Cloudinary videos can also be selected.</div>
        <div className="admin-home-media-video-controls">
          <div><strong>VIDEO PLACEMENT</strong><span>Select one or both destinations. Get Ready With Me videos remain in their separate library.</span></div>
          <div className="admin-home-media-card-actions" style={{ flexWrap: "wrap" }}>
            {[
              ["shop", "Shop page"],
              ["editorial", "Homepage editorial showcase"],
              ["both", "Both"],
              ["library", "Save to Cloudinary only"],
            ].map(([value, label]) => <label key={value}><input type="radio" name="storefront-video-placement" value={value} checked={videoPlacement === value} onChange={() => setVideoPlacement(value)}/> {label}</label>)}
            <CloudinaryMediaLibraryPicker remaining={1} resourceType="video" browseAll disabled={saving || uploadingKey === "storefront-video"} signatureEndpoint="/api/admin/homepage-media/video-upload-signature" onSelect={(assets) => void assignStorefrontVideo(assets[0])} onError={setError}/>
            <button type="button" className="admin-outline-button" onClick={() => videoRef.current?.click()} disabled={uploadingKey === "storefront-video" || saving}>{uploadingKey === "storefront-video" ? <LoaderCircle size={14} className="admin-spin"/> : <Upload size={14}/>} UPLOAD VIDEO</button>
            <input ref={videoRef} type="file" accept="video/mp4,video/quicktime,video/webm,.mp4,.mov,.webm" hidden onChange={(event) => uploadStorefrontVideo(event.target.files?.[0])}/>
          </div>
        </div>
        <div className="admin-home-media-video-status">
          <span>Shop page: {media.hero_main?.videoUrl ? "Video assigned" : "No video assigned"}</span>
          {media.hero_main?.videoPublicId && <button type="button" className="admin-outline-button" onClick={() => removeStorefrontVideo(media.hero_main.videoPublicId)} disabled={saving}>REMOVE VIDEO EVERYWHERE</button>}
          <span>Homepage: {media.editorial_showcase?.videoUrl ? "Video assigned" : "No video assigned"}</span>
          {media.editorial_showcase?.videoPublicId && media.editorial_showcase.videoPublicId !== media.hero_main?.videoPublicId && <button type="button" className="admin-outline-button" onClick={() => removeStorefrontVideo(media.editorial_showcase.videoPublicId)} disabled={saving}>REMOVE VIDEO EVERYWHERE</button>}
        </div>
      </article>
      <article className="admin-home-media-card admin-storefront-video-manager">
        <div className="admin-home-media-card-heading"><span>Welcome Banner video playlist</span><small>{(media.hero_videos || []).length} videos</small></div>
        <div className="admin-home-media-location">Add as many videos as you need. The Welcome Banner will play through the active videos automatically, starting at a different video on a fresh visit when possible. Only the current and next video are preloaded.</div>
        <div className="admin-home-media-card-actions" style={{ flexWrap: "wrap" }}>
          <CloudinaryMediaLibraryPicker remaining={50} resourceType="video" browseAll disabled={saving || uploadingKey === "hero-video"} signatureEndpoint="/api/admin/homepage-media/video-upload-signature" onSelect={addHeroVideoAssets} onError={setError}/>
          <button type="button" className="admin-outline-button" onClick={() => heroVideoRef.current?.click()} disabled={saving || uploadingKey === "hero-video"}>{uploadingKey === "hero-video" ? <LoaderCircle size={14} className="admin-spin"/> : <Upload size={14}/>} ADD VIDEO</button>
          <input ref={heroVideoRef} type="file" accept="video/mp4,video/quicktime,video/webm,.mp4,.mov,.webm" hidden onChange={(event) => uploadHeroVideo(event.target.files?.[0])}/>
        </div>
        {(media.hero_videos || []).length > 0 ? (
          <div className="admin-home-media-video-status" style={{ display: "grid", gap: 10 }}>
            {(media.hero_videos || []).map((video, index) => (
              <div key={video.id || video.videoPublicId} style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                <video src={video.videoUrl} muted playsInline controls preload="metadata" style={{ width: 112, maxHeight: 76, objectFit: "cover" }}/>
                <span style={{ flex: "1 1 150px" }}>Video {index + 1}</span>
                <button type="button" className="admin-outline-button" onClick={() => moveHeroVideo(index, -1)} disabled={index === 0 || saving}>UP</button>
                <button type="button" className="admin-outline-button" onClick={() => moveHeroVideo(index, 1)} disabled={index === media.hero_videos.length - 1 || saving}>DOWN</button>
                <button type="button" className="admin-icon-button" onClick={() => removeHeroVideo(index)} disabled={saving} aria-label={`Remove hero video ${index + 1}`} title="Remove video"><Trash2 size={15}/></button>
              </div>
            ))}
          </div>
        ) : <p className="admin-home-media-location">No playlist videos added yet. Your existing Welcome Banner media will continue to work.</p>}
      </article>
      <div className="admin-home-media-grid">
        {SLOTS.map((slot) => {
          const item = media[slot.key];
          return (
            <article className="admin-home-media-card" key={slot.key}>
              <div className="admin-home-media-card-heading"><span>{slot.title}</span><small>{slot.ratio}</small></div>
              <div className="admin-home-media-location">{slot.location}</div>
              <div className="admin-home-media-preview">
                {item?.videoUrl && (slot.key === "hero_main" || slot.key === "editorial_showcase") ? <video src={item.videoUrl} muted playsInline controls preload="metadata" style={{ display: "block", width: "100%", height: "auto" }} /> : slot.key !== "hero_main" && item?.url ? <Image src={item.url} alt={item.altText || slot.title} fill sizes="(max-width: 700px) 100vw, 33vw" style={{ objectFit: item.fitMode === "contain" ? "contain" : "cover", objectPosition: item.position || "center center" }} unoptimized /> : <div className="admin-home-media-empty"><ImagePlus size={25}/><span>No image assigned</span><small>Choose an image from Cloudinary or upload one below.</small></div>}
              </div>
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
