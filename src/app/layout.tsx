import type { Metadata } from "next";

import { SiteHeader } from "@/components/site-header";

import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Pulse Storefront",
    template: "%s – Pulse Storefront",
  },
  description: "A fast, headless storefront for a WooCommerce shop.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body>
        <a className="skip-link" href="#main">
          Skip to content
        </a>
        <SiteHeader />
        <main id="main">{children}</main>
        <footer className="site-footer">
          <p>Pulse Storefront: a headless storefront for WooCommerce. Orders are paid offline.</p>
        </footer>
      </body>
    </html>
  );
}
