import Link from "next/link";
import Image from "next/image";
import { ArrowLeft, ArrowUpRight, Check, Info, UserRound } from "lucide-react";
import StorePageShell from "../../../components/StorePageShell";
import ProductGallery from "../../../components/ProductGallery";
import { CartLink } from "../../../components/CartProvider";
import { CurrencySelector, ProductPrice } from "../../../components/CurrencyProvider";
import { prisma } from "../../../lib/db";
import { BESPOKE_PRODUCT_TYPES, getProductPrice } from "../../../lib/product-pricing";

export const dynamic = "force-dynamic";

const titleCase = (value) => value === "SETS" ? "Full set" : value.charAt(0) + value.slice(1).toLowerCase();

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const product = await prisma.product.findFirst({
    where: { slug, status: "ACTIVE", productType: { in: BESPOKE_PRODUCT_TYPES } },
    select: { name: true, description: true, images: { orderBy: { sortOrder: "asc" }, take: 1, select: { secureUrl: true, altText: true } } },
  });
  if (!product) return { title: "Design not found | CroppTech Commerce" };
  const url = `/shop/${encodeURIComponent(slug)}`;
  const image = product.images[0];
  const title = `${product.name} | CroppTech Commerce`;
  const description = (product.description || `Explore and customise ${product.name} at CroppTech Commerce.`).slice(0, 300);
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      type: "website", url, title, description, siteName: "CroppTech Commerce",
      images: image?.secureUrl ? [{ url: image.secureUrl, alt: image.altText || product.name }] : [],
    },
    twitter: {
      card: image?.secureUrl ? "summary_large_image" : "summary",
      title, description,
      images: image?.secureUrl ? [{ url: image.secureUrl, alt: image.altText || product.name }] : [],
    },
  };
}

export default async function ProductDetailPage({ params }) {
  const { slug } = await params;
  const record = await prisma.product.findFirst({
    where: { slug, status: "ACTIVE", productType: { in: BESPOKE_PRODUCT_TYPES } },
    include: {
      variants: { where: { isActive: true }, orderBy: [{ colour: "asc" }, { size: "asc" }] },
      images: { orderBy: { sortOrder: "asc" } },
    },
  });

  const hasReadyMadeVariant = false;
  const hasCustomRoute = Boolean(record);
  if (!record || !record.images.length || (!hasReadyMadeVariant && !hasCustomRoute)) {
    return (
      <StorePageShell eyebrow="CROPPTECH FASHION / DESIGN" title={<>Piece not <em>found.</em></>} intro="This design may have moved or is no longer available.">
        <Link href="/shop" className="text-link">RETURN TO SHOP <ArrowUpRight size={16} /></Link>
      </StorePageShell>
    );
  }

  const allColours = [...new Set(record.variants.map((variant) => variant.colour))];
  const colours = allColours.filter((value) => value !== "Standard");
  const product = {
    id: record.id,
    name: record.name,
    slug: record.slug,
    description: record.description,
    audience: record.category === "MEN" ? "Men" : record.category === "WOMEN" ? "Women" : "Unisex",
    category: titleCase(record.productType),
    supportsReadyMade: false,
    supportsMadeToMeasure: false,
    supportsBespoke: true,
    supportsMadeToOrder: false,
    tone: colours[0] || "Natural",
    image: record.images[0].secureUrl,
    images: record.images,
    tag: record.isFeatured ? "FEATURED" : "FASHION COLLECTION",
    price: getProductPrice(record.productType, record.variants.reduce((lowest, variant) => {
      const amount = Number(variant.price);
      return Number.isFinite(amount) && amount > 0 ? (lowest === null ? amount : Math.min(lowest, amount)) : lowest;
    }, null)),
    colours,
    availableSizes: [...new Set(record.variants.map((variant) => variant.size))],
    variants: record.variants.map((variant) => ({
      id: variant.id, sku: variant.sku, size: variant.size, colour: variant.colour,
      price: getProductPrice(record.productType, variant.price), stockQuantity: variant.stockQuantity, isActive: variant.isActive,
    })),
  };

  return (
    <main className="product-detail-page">
      <header className="shop-topbar">
        <Link href="/shop" className="shop-back"><ArrowLeft size={16} /> BACK TO SHOP</Link>
        <Link href="/" className="brand-lockup shop-brand-wordmark" aria-label="CROPPTECH COMMERCE home">
          <Image src="/brand/cropplogotextcommerce-transparent.png" alt="CroppTech Commerce" width={210} height={60} priority className="brand-text-logo" />
        </Link>
        <div className="shop-header-actions">
          <Link href="/account" className="shop-back shop-account-link" aria-label="My account" title="My account"><UserRound size={19} strokeWidth={1.7} /></Link>
          <CurrencySelector />
          <CartLink className="shop-cart-link" />
        </div>
      </header>

      <div className="product-detail-wrap">
        <ProductGallery images={product.images} name={product.name} tag={product.tag} productHref={"/shop/" + product.slug} customizeHref={"/shop/" + product.slug + "/tailor"} />
        <section className="product-detail-copy">
          <p className="eyebrow">CROPPTECH FASHION / {product.audience.toUpperCase()} / {product.category.toUpperCase()}</p>
          <p className="product-detail-kicker">THE BESPOKE COLLECTION</p>
          <h1>{product.name}</h1>
          {product.colours.length > 0 && <p className="product-detail-tone">{product.colours.join(" · ")} colour options</p>}
          {product.price !== null ? <><p className="product-detail-price"><ProductPrice amount={product.price} /></p><p className="product-price-note">Fixed garment price · select your size and colour in the order form</p></> : <p className="product-detail-price">PRICE ON REQUEST</p>}
          <div className="product-detail-rule" />
          <div className="product-tailor-panel"><p className="eyebrow">BESPOKE ORDER</p><h2>Make this design yours.</h2><p>Choose your design details and enter your measurements before adding it to your cart. Your selected price and bespoke specifications will be carried into checkout.</p><Link href={"/shop/" + product.slug + "/tailor"} className="product-tailor-link">CUSTOMISE & ORDER <ArrowUpRight size={16}/></Link><p className="product-tailor-extra">Looking for a design beyond this piece? <Link href="/contact">Make a custom design request</Link>.</p></div>

          <div className="product-detail-description-block">
            <p className="eyebrow">ABOUT THIS DESIGN</p>
            <p className="product-detail-description">{product.description}</p>
          </div>

          <div className="product-detail-specs">
            <div><span>COLLECTION</span><strong>{product.audience} fashion</strong></div>
            <div><span>PRODUCT TYPE</span><strong>{product.category}</strong></div>
            <div><span>AVAILABLE SIZES</span><strong>{product.availableSizes.filter((value) => value !== "Standard").join(" · ") || "Not size-specific"}</strong></div>
          </div>

          


          <p className="product-detail-note"><Check size={15} /> A bespoke design, made around you.</p>
          
          <Link href="/shop" className="product-back-link"><ArrowLeft size={14} /> CONTINUE SHOPPING</Link>
        </section>
      </div>
      <footer className="shop-footer"><span>© {new Date().getFullYear()} CROPPTECH COMMERCE STORE</span><span>BUSINESS MOVES WITH COMMERCE.</span><Link href="/contact">CONTACT</Link></footer>
    </main>
  );
}
