import "./globals.css";
import "./mobile-collection-cards.css";
import { CartProvider } from "../components/CartProvider";
import { CurrencyProvider } from "../components/CurrencyProvider";
import MobileBottomNav from "../components/MobileBottomNav";
import FloatingTikTokFollow from "../components/FloatingTikTokFollow";
import CustomerThemeProvider from "../components/CustomerThemeProvider";
import { Analytics } from "@vercel/analytics/next";

export const metadata = {
  title: "CroppTech Commerce Store | Business Moves With Commerce",
  description:
    "Discover fashion for men, women and unisex. Shop ready-to-wear pieces or personalise selected designs with CroppTech.",
  applicationName: "CroppTech Commerce Store",
  icons: { icon: "/brand/cropplogo.jpeg" }
};

const PRIVATE_ANALYTICS_PATHS = [
  "/admin",
  "/account",
  "/cart",
  "/checkout",
  "/login",
  "/signup",
  "/forgot-password",
  "/reset-password"
];

function filterWebsiteAnalytics(event) {
  const path = (event.url || "/").split(/[?#]/, 1)[0];
  if (PRIVATE_ANALYTICS_PATHS.some((privatePath) =>
    path === privatePath || path.startsWith(`${privatePath}/`)
  )) {
    return null;
  }

  // Keep page paths, but never send query-string values to analytics.
  return { ...event, url: path };
}

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body><CustomerThemeProvider><CartProvider><CurrencyProvider>{children}<FloatingTikTokFollow /><MobileBottomNav /></CurrencyProvider></CartProvider></CustomerThemeProvider>
        <Analytics beforeSend={filterWebsiteAnalytics} />
      </body>
    </html>
  );
}
