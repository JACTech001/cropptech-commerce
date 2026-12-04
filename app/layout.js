import "./globals.css";
import "./mobile-collection-cards.css";
import { CartProvider } from "../components/CartProvider";
import { CurrencyProvider } from "../components/CurrencyProvider";
import MobileBottomNav from "../components/MobileBottomNav";
import FloatingTikTokFollow from "../components/FloatingTikTokFollow";
import CustomerThemeProvider from "../components/CustomerThemeProvider";
import WebsiteAnalytics from "../components/WebsiteAnalytics";

// Vercel supplies the current production domain automatically. This keeps
// canonical product URLs and social previews aligned when the domain changes.
const productionDomain = process.env.VERCEL_PROJECT_PRODUCTION_URL;
const configuredSiteUrl = productionDomain
  ? (productionDomain.startsWith("http") ? productionDomain : `https://${productionDomain}`)
  : process.env.NEXT_PUBLIC_SITE_URL || "https://cropptech-stores.vercel.app";

export const metadata = {
  metadataBase: new URL(configuredSiteUrl),
  title: "CroppTech Commerce Store | Business Moves With Commerce",
  description:
    "Discover fashion for men, women and unisex. Shop ready-to-wear pieces or personalise selected designs with CroppTech.",
  applicationName: "CroppTech Commerce Store",
  icons: { icon: "/brand/cropplogo.jpeg" }
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body><CustomerThemeProvider><CartProvider><CurrencyProvider>{children}<FloatingTikTokFollow /><MobileBottomNav /></CurrencyProvider></CartProvider></CustomerThemeProvider>
        <WebsiteAnalytics />
      </body>
    </html>
  );
}
