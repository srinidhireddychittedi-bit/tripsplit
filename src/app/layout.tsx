import type { Metadata, Viewport } from "next";
import { Cormorant_Garamond, Manrope } from "next/font/google";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "TripSplit", template: "%s · TripSplit" },
  description: "Plan group trips, split expenses and settle up.",
};

export const viewport: Viewport = { themeColor: "#f7f2e9" };

// Two families only. next/font serves them from this site and sizes a
// fallback to match, so text shows at once without jumping.
const sans = Manrope({ subsets: ["latin"], display: "swap" });
const display = Cormorant_Garamond({
  variable: "--font-display",
  subsets: ["latin"],
  weight: ["500", "600"],
  style: ["normal", "italic"],
  display: "swap",
});

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className={`${sans.className} ${display.variable} antialiased`}>{children}</body>
    </html>
  );
}
