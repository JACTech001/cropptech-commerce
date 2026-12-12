"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, ChevronLeft, ChevronRight } from "lucide-react";

export default function HeroCarousel({ homepageMedia = {}, products = [] }) {
  const slides = useMemo(() => {
    const primary = (homepageMedia.hero_main?.url || homepageMedia.hero_main?.videoUrl) ? [homepageMedia.hero_main] : [];
    const extras = Array.isArray(homepageMedia.hero_slides)
      ? homepageMedia.hero_slides.filter((slide) => slide?.url && slide.active !== false)
      : [];
    return [...primary, ...extras];
  }, [homepageMedia]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);

  useEffect(() => {
    if (slides.length < 2 || paused) return undefined;
    const timer = window.setInterval(() => setActiveIndex((current) => (current + 1) % slides.length), 6000);
    return () => window.clearInterval(timer);
  }, [slides.length, paused]);

  useEffect(() => {
    setActiveIndex((current) => Math.min(current, Math.max(0, slides.length - 1)));
  }, [slides.length]);

  const activeSlide = slides[activeIndex] || slides[0] || {};
  const hasVideo = Boolean(activeSlide.videoUrl && !videoFailed);
  const hasImage = Boolean(activeSlide.url || activeSlide.desktopUrl);
  const hasMedia = hasVideo || hasImage;
  const linkedProduct = products.find((product) => product.id === activeSlide.productId && product.slug);
  const desktopImage = activeSlide.desktopUrl || activeSlide.url;
  const mobileImage = activeSlide.url || activeSlide.desktopUrl;
  const imageStyle = hasImage ? {
    "--hero-image-desktop": `url("${desktopImage}")`,
    "--hero-image-mobile": `url("${mobileImage}")`,
    "--hero-image-position": activeIndex === 0 ? (activeSlide.positionDesktop || "center 38%") : "center 38%",
    "--hero-image-position-mobile": activeIndex === 0 ? (activeSlide.positionMobile || "58% center") : "58% center",
  } : undefined;

  useEffect(() => { setVideoFailed(false); }, [activeIndex]);

  function goTo(index) {
    setActiveIndex((index + slides.length) % slides.length);
  }

  return (
    <section className={`hero${hasMedia ? "" : " has-no-image"}${hasVideo ? " has-video" : ""}` } onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)} onFocus={() => setPaused(true)} onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setPaused(false); }}>
      {hasImage && !hasVideo && <div key={activeIndex} className="hero-image hero-image-carousel" style={imageStyle} />}
      {hasVideo && <video key={activeSlide.videoUrl} className="hero-video" src={activeSlide.videoUrl} autoPlay muted loop playsInline preload="metadata" onError={() => setVideoFailed(true)} aria-label="CroppTech Welcome Banner fashion video" style={{ aspectRatio: activeSlide.videoWidth && activeSlide.videoHeight ? `${activeSlide.videoWidth} / ${activeSlide.videoHeight}` : "16 / 9" }} />}
      {hasMedia && <div className="hero-shade" />}
      <div className="hero-content">
        <p className="eyebrow hero-eyebrow">CROPPTECH FASHION</p>
        <h1>Fashion, made to<br /><em>reflect you.</em></h1>
        <p className="hero-copy">Discover distinctive designs. Choose your style, personalise the details and make each look your own.</p>
        <Link className="light-button" href={linkedProduct ? "/shop/" + linkedProduct.slug : "/shop"}>{linkedProduct ? "VIEW THIS DESIGN" : "EXPLORE COLLECTIONS"} <ArrowUpRight size={16} /></Link>
      </div>
      <p className="hero-side-note">DESIGNED AROUND YOUR STYLE</p>
      {slides.length > 1 && <>
        <div className="hero-carousel-controls" aria-label="Hero image navigation">
          <button type="button" onClick={() => goTo(activeIndex - 1)} aria-label="Previous hero image"><ChevronLeft size={19} /></button>
          <div className="hero-carousel-dots">{slides.map((slide, index) => <button key={slide.id || index} type="button" className={index === activeIndex ? "active" : ""} onClick={() => goTo(index)} aria-label={`Show hero image ${index + 1}`} aria-current={index === activeIndex ? "true" : undefined} />)}</div>
          <button type="button" onClick={() => goTo(activeIndex + 1)} aria-label="Next hero image"><ChevronRight size={19} /></button>
        </div>
      </>}
    </section>
  );
}
