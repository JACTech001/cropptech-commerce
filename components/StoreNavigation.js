"use client";

import { Fragment, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowUpRight, Menu, Search, Headset, X } from "lucide-react";
import { CartLink } from "./CartProvider";
import { CurrencySelector } from "./CurrencyProvider";
import AuthAccountControl from "./AuthAccountControl";

const links = [
  ["/shop", "SHOP ALL"],
  ["/shop?collection=men", "MEN"],
  ["/shop?collection=women", "WOMEN"],
  ["/shop?collection=unisex", "UNISEX"],
  ["/shop?collection=linen", "LINEN WEAR"],
  ["/about", "OUR STORY"],
  ["/contact", "CONTACT"],
];

export default function StoreNavigation({ fallbackHref = "/shop", fallbackLabel = "BACK TO SHOP", showBack = true, firstName, onSearchClick }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const closeMenu = () => setMenuOpen(false);

  useEffect(() => {
    const onKeyDown = (event) => { if (event.key === "Escape") closeMenu(); };
    if (menuOpen) document.body.style.overflow = "hidden";
    else document.body.style.overflow = "";
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [menuOpen]);

  function goBack() {
    if (window.history.length > 1 && document.referrer) {
      try {
        if (new URL(document.referrer).origin === window.location.origin) { window.history.back(); return; }
      } catch {}
    }
    window.location.assign(fallbackHref);
  }

  return (
    <>
      <header className="site-header unified-inner-page-header">
        {!menuOpen && <button className="icon-button mobile-menu-button" aria-label="Open menu" aria-expanded={menuOpen} aria-controls="mobile-navigation" onClick={() => setMenuOpen(true)}><Menu size={22}/></button>}
        <Link href="/" className="brand-lockup brand-wordmark" aria-label="CROPPTECH home">
          <span className="brand-wordmark-text"><span className="brand-wordmark-cropp">CROPP</span><span className="brand-wordmark-tech">TECH</span></span>
          <span className="brand-wordmark-commerce">commerce store</span>
        </Link>
        <button type="button" className="mobile-menu-backdrop" aria-label="Close navigation menu" tabIndex={menuOpen ? 0 : -1} onClick={closeMenu} style={{display:menuOpen ? "block" : "none"}}/>
        <nav id="mobile-navigation" className={menuOpen ? "main-nav nav-open" : "main-nav"} aria-label="Main navigation">
          <div className="mobile-menu-heading"><span>EXPLORE CROPPTECH</span><button type="button" className="mobile-menu-close" onClick={closeMenu} aria-label="Close menu"><X size={21}/></button></div>
          {links.map(([href,label], index) => <Fragment key={href}><Link href={href} onClick={closeMenu}>{label}<span className="mobile-nav-arrow"><ArrowUpRight size={15} strokeWidth={1.8}/></span></Link>{index === 4 && <div key="menu-divider" className="mobile-menu-divider"/>}</Fragment>)}
          <Link href="/account" className="mobile-only-account-link" onClick={closeMenu}>MY ACCOUNT<span className="mobile-nav-arrow"><ArrowUpRight size={15} strokeWidth={1.8}/></span></Link>
          <div className="mobile-menu-footer"><span>BUSINESS MOVES WITH COMMERCE.</span><Link href="https://www.tiktok.com/@cropp.tech.commercestore?is_from_webapp=1&sender_device=pc" target="_blank" rel="noopener noreferrer" onClick={closeMenu}>FOLLOW ON TIKTOK</Link></div>
        </nav>
        <div className="header-actions">
          <Link href="/support" className="icon-button support-header-link" aria-label="Customer support" title="Customer support"><Headset size={19} strokeWidth={1.7}/></Link>
          {onSearchClick ? <button type="button" className="icon-button search-trigger" aria-label="Search fashion products" title="Search fashion products" onClick={() => { closeMenu(); onSearchClick(); }}><Search size={19} strokeWidth={1.6}/></button> : <Link href="/shop" className="icon-button search-trigger" aria-label="Search fashion products" title="Search fashion products"><Search size={19} strokeWidth={1.6}/></Link>}
          <CurrencySelector/>
          <AuthAccountControl firstName={firstName}/>
          <CartLink className="home-cart-link"/>
        </div>
      </header>
      {showBack && <div className="store-back-row"><button type="button" onClick={goBack}><ArrowLeft size={15}/><span>{fallbackLabel}</span></button></div>}
    </>
  );
}
