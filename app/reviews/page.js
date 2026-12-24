import Link from "next/link";
import StoreNavigation from "../../components/StoreNavigation";
import Image from "next/image";
import { ArrowLeft, UserRound } from "lucide-react";
import CustomerReviews from "../../components/CustomerReviews";
import { CartLink } from "../../components/CartProvider";
import { CurrencySelector } from "../../components/CurrencyProvider";

export const dynamic = "force-dynamic";

export default function StoreReviewsPage() {
  return <main className="product-detail-page">
    <StoreNavigation fallbackHref="/shop" fallbackLabel="BACK TO SHOP"/>
    <div className="store-reviews-page"><p className="eyebrow">CROPPTECH / CUSTOMER EXPERIENCES</p><h1>Real experiences.<br/><em>Made personal.</em></h1><p>Feedback from customers who have received their bespoke CroppTech orders.</p><CustomerReviews type="STORE"/></div>
    <footer className="shop-footer"><span>© {new Date().getFullYear()} CROPPTECH COMMERCE STORE</span><Link href="/reviews">CUSTOMER REVIEWS</Link><Link href="/contact">CONTACT</Link></footer>
  </main>;
}
