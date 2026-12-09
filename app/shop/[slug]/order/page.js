import Link from "next/link";
import Image from "next/image";
import { ArrowLeft, UserRound } from "lucide-react";
import StorePageShell from "../../../../components/StorePageShell";
import ProductPurchaseActions from "../../../../components/ProductPurchaseActions";
import { CartLink } from "../../../../components/CartProvider";
import { CurrencySelector } from "../../../../components/CurrencyProvider";
import { prisma } from "../../../../lib/db";
import { getProductPrice } from "../../../../lib/product-pricing";

export const dynamic = "force-dynamic";

export default async function ReadyToWearOrderPage({ params }) {
  const { slug } = await params;
  const record = await prisma.product.findFirst({
    where: { slug, status: "ACTIVE", supportsReadyMade: true },
    include: {
      variants: { where: { isActive: true, stockQuantity: { gt: 0 } }, orderBy: [{ colour: "asc" }, { size: "asc" }] },
      images: { orderBy: { sortOrder: "asc" } },
    },
  });

  if (!record || !record.images.length || !record.variants.length) {
    return (
      <StorePageShell eyebrow="CROPPTECH / READY TO WEAR" title={<>Piece not <em>available.</em></>} intro="This piece is no longer available to order.">
        <Link href="/shop?mode=ready-to-wear" className="text-link">BACK TO READY TO WEAR</Link>
      </StorePageShell>
    );
  }

  const product = {
    id: record.id,
    productType: record.productType,
    name: record.name,
    slug: record.slug,
    description: record.description,
    audience: record.category === "MEN" ? "Men" : record.category === "WOMEN" ? "Women" : "Unisex",
    category: record.productType,
    supportsReadyMade: true,
    supportsMadeToMeasure: false,
    supportsBespoke: false,
    supportsMadeToOrder: false,
    image: record.images[0].secureUrl,
    images: record.images,
    price: getProductPrice(record.productType, record.variants.reduce((lowest, variant) => {
      const amount = Number(variant.price);
      return Number.isFinite(amount) && amount > 0 ? (lowest === null ? amount : Math.min(lowest, amount)) : lowest;
    }, null)),
    variants: record.variants.map((variant) => ({
      id: variant.id,
      sku: variant.sku,
      size: variant.size,
      colour: variant.colour,
      price: getProductPrice(record.productType, variant.price),
      stockQuantity: variant.stockQuantity,
      isActive: variant.isActive,
    })),
  };

  return (
    <main className="product-detail-page ready-order-page">
      <header className="shop-topbar">
        <Link href="/shop?mode=ready-to-wear" className="shop-back"><ArrowLeft size={16} /> BACK TO READY TO WEAR</Link>
        <Link href="/" className="brand-lockup shop-brand-wordmark" aria-label="CROPPTECH COMMERCE home">
          <Image src="/brand/cropplogotextcommerce-transparent.png" alt="CroppTech Commerce" width={210} height={60} priority className="brand-text-logo" />
        </Link>
        <div className="shop-header-actions">
          <Link href="/account" className="shop-back shop-account-link" aria-label="My account" title="My account"><UserRound size={19} strokeWidth={1.7} /></Link>
          <CurrencySelector />
          <CartLink className="shop-cart-link" />
        </div>
      </header>
      <div className="product-detail-wrap ready-order-wrap">
        <div className="ready-order-image">
          <Image src={record.images[0].secureUrl} alt={record.images[0].altText || record.name} fill priority sizes="(max-width: 760px) 100vw, 50vw" style={{ objectFit: "cover" }} unoptimized />
        </div>
        <section className="product-detail-copy ready-order-copy">
          <p className="eyebrow">CROPPTECH / READY TO WEAR / {product.audience.toUpperCase()}</p>
          <p className="product-detail-kicker">ORDER THIS LOOK</p>
          <h1>{product.name}</h1>
          <p className="product-detail-description">{product.description}</p>
          <ProductPurchaseActions product={product} customizeHref={"/shop/" + product.slug + "/tailor"} />
          <Link href="/shop?mode=ready-to-wear" className="product-back-link"><ArrowLeft size={14}/> CONTINUE SHOPPING</Link>
        </section>
      </div>
      <footer className="shop-footer"><span>© {new Date().getFullYear()} CROPPTECH COMMERCE STORE</span><Link href="/reviews">CUSTOMER REVIEWS</Link><Link href="/contact">CONTACT</Link></footer>
    </main>
  );
}
