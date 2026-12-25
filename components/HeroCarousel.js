"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, ChevronLeft, ChevronRight } from "lucide-react";

const LAST_HERO_VIDEO_KEY = "cropptech-last-hero-video";

export default function HeroCarousel({ homepageMedia = {}, products = [] }) {
  const slides = useMemo(() => {
    const videos = Array.isArray(homepageMedia.hero_videos)
      ? homepageMedia.hero_videos.filter((video) => video?.videoUrl && video.active !== false)
      : [];

    // When Welcome Banner videos exist, rotate through that playlist only.
    // Keep configured banner images as the image-only fallback when no videos exist.
    if (videos.length) return videos;

    const primary = homepageMedia.hero_main?.url && !homepageMedia.hero_main?.videoUrl
      ? [homepageMedia.hero_main]
      : [];
    const extras = Array.isArray(homepageMedia.hero_slides)
      ? homepageMedia.hero_slides.filter((slide) => slide?.url && !slide?.videoUrl && slide.active !== false)
      : [];

    return [...primary, ...extras];
  }, [homepageMedia]);

  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);
  const activeSlide = slides[activeIndex] || slides[0] || {};
  const hasVideo = Boolean(activeSlide.videoUrl && !videoFailed);
  const hasImage = Boolean(activeSlide.url || activeSlide.desktopUrl);
  const hasMedia = hasVideo || hasImage;
  const nextSlide = slides.length > 1 ? slides[(activeIndex + 1) % slides.length] : null;
  const linkedProduct = products.find((product) => product.id === activeSlide.productId && product.slug);
  const desktopImage = activeSlide.desktopUrl || activeSlide.url;
  const mobileImage = activeSlide.url || activeSlide.desktopUrl;
  const imageStyle = hasImage ? {
    "--hero-image-desktop": `url("${desktopImage}")`,
    "--hero-image-mobile": `url("${mobileImage}")`,
    "--hero-image-position": activeIndex === 0 ? (activeSlide.positionDesktop || "center 38%") : "center 38%",
    "--hero-image-position-mobile": activeIndex === 0 ? (activeSlide.positionMobile || "58% center") : "58% center",
  } : undefined;

  useEffect(() => {
    if (slides.length < 2) return;
    const videoIndexes = slides.map((slide, index) => slide.videoUrl ? index : -1).filter((index) => index >= 0);
    if (!videoIndexes.length) return;
    try {
      const previous = window.sessionStorage.getItem(LAST_HERO_VIDEO_KEY);
      const candidates = videoIndexes.filter((index) => String(index) !== previous);
      const selected = candidates[Math.floor(Math.random() * candidates.length)] ?? videoIndexes[0];
      setActiveIndex(selected);
      window.sessionStorage.setItem(LAST_HERO_VIDEO_KEY, String(selected));
    } catch {
      const selected = videoIndexes[Math.floor(Math.random() * videoIndexes.length)];
      setActiveIndex(selected);
    }
  }, [slides]);

  useEffect(() => {
    if (slides.length < 2 || paused || hasVideo) return undefined;
    const timer = window.setTimeout(() => setActiveIndex((current) => (current + 1) % slides.length), 6000);
    return () => window.clearTimeout(timer);
  }, [activeIndex, slides.length, paused, hasVideo]);

  useEffect(() => { setVideoFailed(false); }, [activeIndex, activeSlide.videoUrl]);

  function goTo(index) {
    setActiveIndex((index + slides.length) % slides.length);
  }

  function advanceVideo() {
    if (slides.length > 1) goTo(activeIndex + 1);
  }

  return (
    <section className={`hero${hasMedia ? "" : " has-no-image"}${hasVideo ? " has-video" : ""}`} onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)} onFocus={() => setPaused(true)} onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setPaused(false); }}>
      {hasImage && !hasVideo && <div key={activeIndex} className="hero-image hero-image-carousel" style={imageStyle} />}
      {hasVideo && <video key={activeSlide.videoUrl} className="hero-video" src={activeSlide.videoUrl} autoPlay muted playsInline preload="metadata" onEnded={advanceVideo} onError={() => { setVideoFailed(true); if (slides.length > 1) goTo(activeIndex + 1); }} aria-label="CroppTech Welcome Banner fashion video" style={{ aspectRatio: activeSlide.videoWidth && activeSlide.videoHeight ? `${activeSlide.videoWidth} / ${activeSlide.videoHeight}` : "16 / 9" }} />}
      {nextSlide?.videoUrl && <video key={`preload-${nextSlide.videoUrl}`} src={nextSlide.videoUrl} preload="metadata" muted playsInline aria-hidden="true" tabIndex={-1} style={{ display: "none" }} />}
      {hasMedia && <div className="hero-shade" />}
      <div className="hero-content">
        <p className="eyebrow hero-eyebrow">THE BESPOKE COLLECTION</p>
        <h1><strong>Bespoke Linen,<br />Tailored for you.</strong></h1>
        <div className="hero-supporting-copy">
          <p className="hero-copy hero-copy-primary">Timeless Linen Design.</p>
          <p className="hero-copy hero-copy-secondary">Personal Expression.</p>
          <p className="hero-copy hero-copy-secondary">Distinctive designs, shaped around your style.</p>
        </div>
        <div className="hero-actions">
          <Link className="light-button hero-button-primary" href="/shop?collection=women">SHOP WOMEN <ArrowUpRight size={15} /></Link>
          <Link className="light-button hero-button-secondary" href="/shop?collection=men">SHOP MEN <ArrowUpRight size={15} /></Link>
        </div>
      </div>
      {slides.length > 1 && (
        <div className="hero-carousel-controls" aria-label="Hero media navigation">
          <button type="button" onClick={() => goTo(activeIndex - 1)} aria-label="Previous hero slide"><ChevronLeft size={19} strokeWidth={1.7} /></button>
          <button type="button" onClick={() => goTo(activeIndex + 1)} aria-label="Next hero slide"><ChevronRight size={19} strokeWidth={1.7} /></button>
        </div>
      )}
    </section>
  );
}
