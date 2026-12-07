import type { Metadata, Viewport } from "next";
import { Figtree, Instrument_Serif } from "next/font/google";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "TripSplit", template: "%s · TripSplit" },
  description: "Plan group trips, split expenses and settle up.",
};

export const viewport: Viewport = { themeColor: "#f7f2e9" };

// Two families only. next/font serves them from this site and sizes a
// fallback to match, so text shows at once without jumping.
const sans = Figtree({ subsets: ["latin"], display: "swap" });
const display = Instrument_Serif({
  variable: "--font-display",
  subsets: ["latin"],
  weight: "400",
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
