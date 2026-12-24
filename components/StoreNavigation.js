"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowUpRight, Menu, X, UserRound } from "lucide-react";
import { CartLink } from "./CartProvider";
import { CurrencySelector } from "./CurrencyProvider";

const links = [
  ["/shop", "SHOP ALL"],
  ["/shop?collection=men", "MEN"],
  ["/shop?collection=women", "WOMEN"],
  ["/shop?collection=unisex", "UNISEX"],
  ["/shop?collection=linen", "LINEN WEAR"],
  ["/about", "OUR STORY"],
  ["/contact", "CONTACT"],
  ["/account", "MY ACCOUNT"],
];

export default function StoreNavigation({ fallbackHref = "/shop", fallbackLabel = "BACK", showCurrency = true, showAccount = true }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  function goBack() {
    if (window.history.length > 1 && document.referrer && new URL(document.referrer).origin === window.location.origin) router.back();
    else router.push(fallbackHref);
  }
  return (
    <>
      <header className="shop-topbar unified-store-topbar">
        <button type="button" className="shop-back unified-back-button" onClick={goBack}><ArrowLeft size={16}/><span>{fallbackLabel}</span></button>
        <Link href="/" className="brand-lockup shop-brand-wordmark" aria-label="CROPPTECH COMMERCE home">
          <Image src="/brand/cropplogotextcommerce-transparent.png" alt="CroppTech Commerce" width={210} height={60} priority className="brand-text-logo"/>
        </Link>
        <div className="unified-store-actions">
          {showAccount && <Link href="/account" className="shop-account-link" aria-label="My account" title="My account"><UserRound size={19}/></Link>}
          {showCurrency && <CurrencySelector/>}
          <CartLink className="shop-cart-link"/>
          <button type="button" className="unified-menu-trigger" aria-label={open ? "Close navigation" : "Open navigation"} aria-expanded={open} onClick={() => setOpen(value => !value)}>{open ? <X size={21}/> : <Menu size={21}/>}</button>
        </div>
      </header>
      {open && <div className="unified-menu-backdrop" onClick={() => setOpen(false)} />}
      <nav className={"unified-store-menu" + (open ? " is-open" : "")} aria-label="Main navigation" aria-hidden={!open}>
        <div className="unified-store-menu-heading"><span>EXPLORE CROPPTECH</span><button type="button" onClick={() => setOpen(false)} aria-label="Close navigation"><X size={20}/></button></div>
        {links.map(([href, label]) => <Link key={href} href={href} onClick={() => setOpen(false)}>{label}<ArrowUpRight size={15}/></Link>)}
        <p>BUSINESS MOVES WITH COMMERCE.</p>
      </nav>
    </>
  );
}
