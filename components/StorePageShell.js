import Link from "next/link";
import StoreNavigation from "./StoreNavigation";

const footerLinks = [
  ["/about", "ABOUT"],
  ["/contact", "CONTACT"],
  ["/delivery-returns", "DELIVERY & RETURNS"],
  ["/privacy", "PRIVACY"],
  ["/terms", "TERMS"],
];

export default function StorePageShell({ eyebrow, title, intro, children }) {
  return (
    <main className="info-page">
      <StoreNavigation fallbackHref="/shop" fallbackLabel="BACK TO SHOP"/>
      <section className="info-hero">
        <p className="eyebrow">{eyebrow}</p>
        <h1>{title}</h1>
        <p>{intro}</p>
      </section>
      <section className="info-content">{children}</section>
      <footer className="info-footer">
        <span>© {new Date().getFullYear()} CROPPTECH COMMERCE STORE</span>
        <nav aria-label="Footer navigation">
          {footerLinks.map(([href, label]) => <Link href={href} key={href}>{label}</Link>)}
        </nav>
        <span>BUSINESS MOVES WITH COMMERCE.</span>
      </footer>
    </main>
  );
}
