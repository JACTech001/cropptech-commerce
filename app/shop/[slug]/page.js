import Link from "next/link";
import Image from "next/image";
import { ArrowLeft, ArrowUpRight, Check, Info, UserRound } from "lucide-react";
import StorePageShell from "../../../components/StorePageShell";
import ProductAddButton from "../../../components/ProductAddButton";
import ProductGallery from "../../../components/ProductGallery";
import { CartLink } from "../../../components/CartProvider";
import { CurrencySelector, ProductPrice } from "../../../components/CurrencyProvider";
import { prisma } from "../../../lib/db";

export const dynamic = "force-dynamic";

const titleCase = (value) => value === "SETS" ? "Sets" : value.charAt(0) + value.slice(1).toLowerCase();

export default async function ProductDetailPage({ params }) {
  const { slug } = await params;
  const record = await prisma.product.findFirst({
    where: { slug, status: "ACTIVE" },
    include: {
      variants: { where: { isActive: true }, orderBy: [{ colour: "asc" }, { size: "asc" }] },
      images: { orderBy: { sortOrder: "asc" } },
    },
  });

  const hasReadyMadeVariant = Boolean(record?.supportsReadyMade && record?.variants?.some(variant => variant.stockQuantity > 0));
  const hasCustomRoute = Boolean(record?.supportsMadeToOrder || record?.supportsMadeToMeasure || record?.supportsBespoke);
  if (!record || !record.images.length || (!hasReadyMadeVariant && !hasCustomRoute)) {
    return (
      <StorePageShell eyebrow="CROPPTECH COMMERCE STORE / PRODUCT" title={<>Piece not <em>found.</em></>} intro="This product may have moved or is no longer in this collection.">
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
    supportsReadyMade: record.supportsReadyMade,
    supportsMadeToMeasure: record.supportsMadeToMeasure,
    supportsBespoke: record.supportsBespoke,
    supportsMadeToOrder: record.supportsMadeToOrder,
    tone: colours[0] || "Natural",
    image: record.images[0].secureUrl,
    images: record.images,
    tag: record.isFeatured ? "FEATURED" : "FASHION COLLECTION",
    price: record.supportsReadyMade && record.variants.length ? Math.min(...record.variants.map((variant) => Number(variant.price))) : null,
    colours,
    availableSizes: [...new Set(record.variants.map((variant) => variant.size))],
    variants: record.variants.map((variant) => ({
      id: variant.id, sku: variant.sku, size: variant.size, colour: variant.colour,
      price: Number(variant.price), stockQuantity: variant.stockQuantity, isActive: variant.isActive,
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
        <ProductGallery images={product.images} name={product.name} tag={product.tag} />
        <section className="product-detail-copy">
          <p className="eyebrow">CROPPTECH FASHION / {product.audience.toUpperCase()} / {product.category.toUpperCase()}</p>
          <h1>{product.name}</h1>
          {product.colours.length > 0 && <p className="product-detail-tone">{product.colours.join(" · ")} colour options</p>}
          {product.price !== null ? <ProductPrice amount={product.price} className="product-detail-price" /> : <p className="product-detail-price">PRICE ON REQUEST</p>}
          <div className="product-detail-rule" />

          <div className="product-detail-description-block">
            <p className="eyebrow">THE DETAILS</p>
            <p className="product-detail-description">{product.description}</p>
          </div>

          <div className="product-detail-specs">
            <div><span>COLLECTION</span><strong>{product.audience} fashion</strong></div>
            <div><span>PRODUCT TYPE</span><strong>{product.category}</strong></div>
            <div><span>AVAILABLE SIZES</span><strong>{product.availableSizes.filter((value) => value !== "Standard").join(" · ") || "Not size-specific"}</strong></div>
          </div>

          {product.supportsReadyMade && product.variants.length > 0 && <ProductAddButton compact product={product} />}
          {(product.supportsMadeToOrder || product.supportsMadeToMeasure || product.supportsBespoke) && <div className="product-tailor-panel"><p className="eyebrow">MAKE THIS DESIGN YOURS</p><p>{product.supportsMadeToMeasure ? "Choose your preferred details and add your measurements for a made-to-measure fit." : product.supportsMadeToOrder ? "Choose the available details and have this design made for you." : "Have a variation in mind? Send us your bespoke request."}</p><Link href={"/shop/" + product.slug + "/tailor"} className="product-tailor-link">PERSONALISE THIS DESIGN <ArrowUpRight size={16}/></Link><small>Any required quotation is shared for your approval before production.</small></div>}

          <p className="product-detail-note"><Check size={15} /> {product.supportsReadyMade && product.variants.length ? "Available to shop now" : "Made for your request"}{(product.supportsMadeToOrder || product.supportsMadeToMeasure || product.supportsBespoke) ? " · Personalisation available" : ""}</p>
          
          <Link href="/shop" className="product-back-link"><ArrowLeft size={14} /> CONTINUE SHOPPING</Link>
        </section>
      </div>
      <footer className="shop-footer"><span>© {new Date().getFullYear()} CROPPTECH COMMERCE STORE</span><span>BUSINESS MOVES WITH COMMERCE.</span><Link href="/contact">CONTACT</Link></footer>
    </main>
  );
}
