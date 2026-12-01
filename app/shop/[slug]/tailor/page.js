import Link from "next/link";
import Image from "next/image";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import StorePageShell from "../../../../components/StorePageShell";
import CustomDesignRequestForm from "../../../../components/CustomDesignRequestForm";
import { getCurrentAppUser } from "../../../../lib/auth/user";
import { prisma } from "../../../../lib/db";

export const dynamic = "force-dynamic";

export default async function TailorProductPage({ params }) {
  const { slug } = await params;
  const [product, user] = await Promise.all([
    prisma.product.findFirst({
      where: { slug, status: "ACTIVE" },
      include: { images: { orderBy: { sortOrder: "asc" }, take: 1 }, customizationOptions: { where: { isActive: true }, orderBy: { sortOrder: "asc" } } },
    }),
    getCurrentAppUser(),
  ]);

  if (!product || !product.images.length || (!product.supportsMadeToOrder && !product.supportsMadeToMeasure && !product.supportsBespoke)) {
    return <StorePageShell eyebrow="CROPPTECH FASHION / CUSTOM DESIGN" title={<>This design is not available for <em>customisation.</em></>} intro="You can continue browsing the collection and explore other designs."><Link href="/shop" className="text-link">EXPLORE THE COLLECTION <ArrowUpRight size={16}/></Link></StorePageShell>;
  }

  const customerSignedIn = Boolean(user && user.isActive && user.role === "CUSTOMER");
  return (
    <main className="custom-design-page">
      <header className="shop-topbar">
        <Link href={"/shop/" + product.slug} className="shop-back"><ArrowLeft size={16}/> BACK TO DESIGN</Link>
        <Link href="/" className="brand-lockup shop-brand-wordmark" aria-label="CROPPTECH COMMERCE home"><Image src="/brand/cropplogotextcommerce-transparent.png" alt="CroppTech Commerce" width={210} height={60} priority className="brand-text-logo"/></Link>
        <Link href="/shop" className="shop-cart-link">SHOP</Link>
      </header>
      <div className="custom-design-wrap">
        <div className="custom-design-intro">
          <p className="eyebrow">CROPPTECH / TAILOR-ON-DEMAND</p>
          <h1>Love the design.<br/><em>Make it yours.</em></h1>
          <p>Start with the design you selected. Tell us how you would like it made, and our team will review your request before confirming the price and production details.</p>
          <div className="custom-design-image"><Image src={product.images[0].secureUrl} alt={product.images[0].altText || product.name} fill sizes="(max-width: 900px) 100vw, 42vw" priority style={{objectFit:"cover"}}/></div>
        </div>
        <CustomDesignRequestForm product={{
          id: product.id,
          name: product.name,
          slug: product.slug,
          category: product.productType === "SETS" ? "Co-ord sets" : product.productType.charAt(0) + product.productType.slice(1).toLowerCase(),
          audience: product.category === "MEN" ? "Men" : product.category === "WOMEN" ? "Women" : "Unisex",
          supportsMadeToMeasure: product.supportsMadeToMeasure,
          supportsMadeToOrder: product.supportsMadeToOrder,
          supportsBespoke: product.supportsBespoke,
          customizationOptions: product.customizationOptions.map(option => ({ id: option.id, key: option.key, label: option.label, type: option.type, configuration: option.configuration, isRequired: option.isRequired })),
        }} customerSignedIn={customerSignedIn}/>
      </div>
      <footer className="shop-footer"><span>© {new Date().getFullYear()} CROPPTECH COMMERCE STORE</span><span>FASHION, MADE MORE PERSONAL.</span><Link href="/contact">CONTACT</Link></footer>
    </main>
  );
}
