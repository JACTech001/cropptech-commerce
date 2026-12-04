import Link from "next/link";
import Image from "next/image";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import StorePageShell from "../../../../components/StorePageShell";
import CustomDesignRequestForm from "../../../../components/CustomDesignRequestForm";
import { getCurrentAppUser } from "../../../../lib/auth/user";
import { prisma } from "../../../../lib/db";
import { FIXED_GARMENT_PRICES, getProductPrice } from "../../../../lib/product-pricing";

export const dynamic = "force-dynamic";

export default async function TailorProductPage({ params }) {
  const { slug } = await params;
  const [product, user] = await Promise.all([
    prisma.product.findFirst({
      where: { slug, status: "ACTIVE", productType: { in: Object.keys(FIXED_GARMENT_PRICES) } },
      include: {
        images: { orderBy: { sortOrder: "asc" }, take: 1 },
        customizationOptions: { where: { isActive: true }, orderBy: { sortOrder: "asc" } },
        variants: { where: { isActive: true }, orderBy: [{ colour: "asc" }, { size: "asc" }] },
      },
    }),
    getCurrentAppUser(),
  ]);

  if (!product || !product.images.length || !product.variants.length) {
    return <StorePageShell eyebrow="CROPPTECH FASHION / BESPOKE DESIGN" title={<>This design is not available to <em>order.</em></>} intro="You can continue browsing the collection and explore other designs."><Link href="/shop" className="text-link">EXPLORE THE COLLECTION <ArrowUpRight size={16}/></Link></StorePageShell>;
  }

  const customerSignedIn = Boolean(user && user.isActive && user.role === "CUSTOMER");
  const lowestPrice = getProductPrice(product.productType, product.variants.reduce((lowest, variant) => {
    const amount = Number(variant.price);
    return Number.isFinite(amount) && amount > 0 ? (lowest === null ? amount : Math.min(lowest, amount)) : lowest;
  }, null));
  return (
    <main className="custom-design-page">
      <header className="shop-topbar">
        <Link href={"/shop/" + product.slug} className="shop-back"><ArrowLeft size={16}/> BACK TO DESIGN</Link>
        <Link href="/" className="brand-lockup shop-brand-wordmark" aria-label="CROPPTECH COMMERCE home"><Image src="/brand/cropplogotextcommerce-transparent.png" alt="CroppTech Commerce" width={210} height={60} priority className="brand-text-logo"/></Link>
        <Link href="/cart" className="shop-cart-link">YOUR CART</Link>
      </header>
      <div className="custom-design-wrap">
        <div className="custom-design-intro">
          <p className="eyebrow">CROPPTECH / BESPOKE DESIGN</p>
          <h1>Your design.<br/><em>Made for you.</em></h1>
          <p>Choose your design details and provide your measurements. Your selected design and details will travel with your order.</p>
          <div className="custom-design-image"><Image src={product.images[0].secureUrl} alt={product.images[0].altText || product.name} fill sizes="(max-width: 900px) 100vw, 42vw" priority style={{objectFit:"cover"}}/></div>
        </div>
        <CustomDesignRequestForm product={{
          id: product.id,
          name: product.name,
          slug: product.slug,
          productType: product.productType,
          measurementConfig: product.measurementConfig || {},
          category: product.productType === "SETS" ? "Full set" : product.productType.charAt(0) + product.productType.slice(1).toLowerCase(),
          audience: product.category === "MEN" ? "Men" : product.category === "WOMEN" ? "Women" : "Unisex",
          image: product.images[0].secureUrl,
          price: lowestPrice,
          variants: product.variants.map(variant => ({ id: variant.id, sku: variant.sku, size: variant.size, colour: variant.colour, price: getProductPrice(product.productType, variant.price), isActive: variant.isActive })),
          customizationOptions: product.customizationOptions.map(option => ({ id: option.id, key: option.key, label: option.label, type: option.type, configuration: option.configuration, isRequired: option.isRequired })),
        }} customerSignedIn={customerSignedIn}/>
      </div>
      <footer className="shop-footer"><span>© {new Date().getFullYear()} CROPPTECH COMMERCE STORE</span><span>FASHION, MADE TO REFLECT YOU.</span><Link href="/contact">CONTACT</Link></footer>
    </main>
  );
}
