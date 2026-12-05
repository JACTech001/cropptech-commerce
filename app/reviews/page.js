import Link from "next/link";
import Image from "next/image";
import { ArrowLeft, UserRound } from "lucide-react";
import StorePageShell from "../../components/StorePageShell";
import CustomerReviews from "../../components/CustomerReviews";
import { CartLink } from "../../components/CartProvider";
import { CurrencySelector } from "../../components/CurrencyProvider";

export const dynamic = "force-dynamic";

export default function StoreReviewsPage() {
  return <main className="product-detail-page">
    <header className="shop-topbar">
      <Link href="/" className="shop-back"><ArrowLeft size={16}/> HOME</Link>
      <Link href="/" className="brand-lockup shop-brand-wordmark" aria-label="CROPPTECH COMMERCE home"><Image src="/brand/cropplogotextcommerce-transparent.png" alt="CroppTech Commerce" width={210} height={60} priority className="brand-text-logo"/></Link>
      <div className="shop-header-actions"><Link href="/account" className="shop-back shop-account-link" aria-label="My account"><UserRound size={19}/></Link><CurrencySelector/><CartLink className="shop-cart-link"/></div>
    </header>
    <div className="store-reviews-page"><p className="eyebrow">CROPPTECH / CUSTOMER EXPERIENCES</p><h1>Real experiences.<br/><em>Made personal.</em></h1><p>Feedback from customers who have received their bespoke CroppTech orders.</p><CustomerReviews type="STORE"/></div>
    <footer className="shop-footer"><span>© {new Date().getFullYear()} CROPPTECH COMMERCE STORE</span><Link href="/contact">CONTACT</Link></footer>
  </main>;
}
