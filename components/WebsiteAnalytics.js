"use client";

import { Analytics } from "@vercel/analytics/next";

const PRIVATE_ANALYTICS_PATHS = [
  "/admin",
  "/account",
  "/cart",
  "/checkout",
  "/login",
  "/signup",
  "/forgot-password",
  "/reset-password",
];

function filterWebsiteAnalytics(event) {
  const path = (event.url || "/").split(/[?#]/, 1)[0];
  if (PRIVATE_ANALYTICS_PATHS.some((privatePath) =>
    path === privatePath || path.startsWith(`${privatePath}/`)
  )) {
    return null;
  }

  return { ...event, url: path };
}

export default function WebsiteAnalytics() {
  return <Analytics beforeSend={filterWebsiteAnalytics} />;
}
